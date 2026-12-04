import { artworkKey, type ArtworkPatch } from '@/lib/music/artwork';
import type { PlayRecord } from '@/lib/music/types';
import { colorHexFromLabel } from '@/lib/spotify/transform';
import type {
  NeteaseLiveSnapshot,
  NeteaseLoginMethod,
  NeteaseRankType,
  NeteaseRotationItem,
} from './types';

export interface NeteaseArtistRaw {
  id?: number | string;
  name?: string;
}

export interface NeteaseAlbumRaw {
  id?: number | string;
  name?: string;
  picUrl?: string;
}

export interface NeteaseSongRaw {
  id?: number | string;
  name?: string;
  dt?: number;
  duration?: number;
  ar?: NeteaseArtistRaw[];
  artists?: NeteaseArtistRaw[];
  al?: NeteaseAlbumRaw;
  album?: NeteaseAlbumRaw;
}

export interface NeteaseRecordEntryRaw {
  playCount?: number;
  score?: number;
  song?: NeteaseSongRaw;
}

export interface NeteaseUserDetailRaw {
  level?: number;
  listenSongs?: number;
  profile?: {
    userId?: number | string;
    nickname?: string;
    vipType?: number;
    avatarUrl?: string;
  };
}

export interface RawNeteaseSyncPayload {
  uid: string;
  detail?: NeteaseUserDetailRaw | null;
  nickname?: string;
  entries: NeteaseRecordEntryRaw[];
  weekEntries?: NeteaseRecordEntryRaw[];
  isPlaylistFallback?: boolean;
}

const WEEK_WINDOW_MS = 7 * 86_400_000;
const HISTORICAL_END_OFFSET_MS = 31 * 86_400_000;
const HISTORICAL_SPAN_MS = 364 * 86_400_000;

function normalizeCoverUrl(url?: string): string | null {
  if (!url) return null;
  const httpsUrl = url.trim().replace(/^http:\/\//i, 'https://');
  if (!httpsUrl) return null;
  return httpsUrl.includes('?') ? httpsUrl : `${httpsUrl}?param=320y320`;
}

function extractEntryFields(entry: NeteaseRecordEntryRaw, idx: number) {
  const song = entry.song;
  const name = song?.name?.trim();
  if (!name) return null;

  const artistList = song?.ar ?? song?.artists ?? [];
  const artistName =
    artistList
      .map((a) => a.name?.trim())
      .filter((x): x is string => Boolean(x))
      .join(' / ') || '未知艺人';

  const albumObj = song?.al ?? song?.album;
  const albumName = albumObj?.name?.trim() || name;
  const artworkUrl = normalizeCoverUrl(albumObj?.picUrl);
  const durationMs =
    typeof song?.dt === 'number' && song.dt > 0
      ? song.dt
      : typeof song?.duration === 'number' && song.duration > 0
        ? song.duration
        : 210_000;

  const effectivePlayCount =
    typeof entry.playCount === 'number' && entry.playCount > 0
      ? Math.round(entry.playCount)
      : Math.max(1, Math.round((entry.score ?? 50) / 5));

  const songId = String(song?.id ?? `ne_${idx}_${name}`);
  const trackKey = `${name}::${artistName}`;

  return {
    name,
    artistList,
    artistName,
    albumName,
    artworkUrl,
    durationMs,
    effectivePlayCount,
    songId,
    trackKey,
  };
}

export function transformNeteasePayload(
  payload: RawNeteaseSyncPayload,
  options: { rankType: NeteaseRankType; loginMethod: NeteaseLoginMethod },
  now = Date.now()
): { snapshot: NeteaseLiveSnapshot; records: PlayRecord[]; artwork: ArtworkPatch } {
  const rankType = options.rankType;
  const isPlaylistFallback = Boolean(payload.isPlaylistFallback);

  const topTracks: NeteaseRotationItem[] = [];
  const records: PlayRecord[] = [];
  const artistCounts = new Map<string, number>();

  // Build verified last-7-day play counts from weekEntries when available
  const weekCountsById = new Map<string, number>();
  const weekCountsByTrackKey = new Map<string, number>();
  if (!isPlaylistFallback && Array.isArray(payload.weekEntries)) {
    payload.weekEntries.forEach((wEntry, idx) => {
      const parsed = extractEntryFields(wEntry, idx);
      if (!parsed) return;
      weekCountsById.set(parsed.songId, parsed.effectivePlayCount);
      weekCountsByTrackKey.set(parsed.trackKey, parsed.effectivePlayCount);
    });
  }

  const artwork: Required<Pick<ArtworkPatch, 'albums' | 'tracks'>> = { albums: {}, tracks: {} };
  const rememberArtwork = (parsed: NonNullable<ReturnType<typeof extractEntryFields>>) => {
    if (!parsed.artworkUrl) return;
    const entry = { url: parsed.artworkUrl, origin: 'netease' as const, checkedAt: now };
    artwork.tracks[artworkKey('track', parsed.name, parsed.artistName)] = entry;
    artwork.albums[artworkKey('album', parsed.albumName, parsed.artistName)] = entry;
  };

  const emittedSongIds = new Set<string>();
  const emittedTrackKeys = new Set<string>();

  const pushPlaysInWindow = (
    count: number,
    windowStartOffsetMs: number,
    windowDurationMs: number,
    songIdx: number,
    totalSongs: number,
    parsed: NonNullable<ReturnType<typeof extractEntryFields>>,
    idTag: string
  ) => {
    if (count <= 0) return;
    const baseOffset = Math.floor((songIdx / Math.max(1, totalSongs)) * windowDurationMs * 0.08);
    const usableSpan = Math.max(60_000, windowDurationMs * 0.9);
    const stepMs = Math.max(30_000, Math.floor(usableSpan / count));
    for (let i = 0; i < count; i++) {
      const offset = Math.min(windowDurationMs, baseOffset + i * stepMs);
      const playedAt = now - windowStartOffsetMs - offset;
      records.push({
        id: `ne_live_${parsed.songId}_${idTag}_${i}`,
        trackName: parsed.name,
        artistName: parsed.artistName,
        albumName: parsed.albumName,
        playedAt,
        msPlayed: parsed.durationMs,
        source: 'netease',
        skipped: false,
        datasetId: 'live_netease',
      });
    }
  };

  payload.entries.forEach((entry, idx) => {
    const parsed = extractEntryFields(entry, idx);
    if (!parsed) return;

    emittedSongIds.add(parsed.songId);
    emittedTrackKeys.add(parsed.trackKey);
    rememberArtwork(parsed);

    for (const artist of parsed.artistList) {
      const aName = artist.name?.trim();
      if (aName) {
        artistCounts.set(aName, (artistCounts.get(aName) ?? 0) + 1);
      }
    }

    const bgColor = colorHexFromLabel(`${parsed.name}:${parsed.artistName}`);
    if (topTracks.length < 12) {
      topTracks.push({
        id: parsed.songId,
        name: parsed.name,
        artistName: parsed.artistName,
        albumName: parsed.albumName,
        playCount: parsed.effectivePlayCount,
        artworkUrl: parsed.artworkUrl,
        bgColor,
      });
    }

    const cappedRepeats = Math.min(2000, Math.max(1, parsed.effectivePlayCount));

    if (rankType === 'week' && !isPlaylistFallback) {
      pushPlaysInWindow(
        cappedRepeats,
        0,
        WEEK_WINDOW_MS,
        idx,
        payload.entries.length,
        parsed,
        'week'
      );
      return;
    }

    const verifiedWeekCount = isPlaylistFallback
      ? 0
      : weekCountsById.get(parsed.songId) ?? weekCountsByTrackKey.get(parsed.trackKey) ?? 0;
    const recentCount = Math.min(cappedRepeats, verifiedWeekCount);
    const historicalCount = cappedRepeats - recentCount;

    if (recentCount > 0) {
      pushPlaysInWindow(
        recentCount,
        0,
        WEEK_WINDOW_MS,
        idx,
        payload.entries.length,
        parsed,
        'recent'
      );
    }

    if (historicalCount > 0) {
      pushPlaysInWindow(
        historicalCount,
        HISTORICAL_END_OFFSET_MS,
        HISTORICAL_SPAN_MS,
        idx,
        payload.entries.length,
        parsed,
        'hist'
      );
    }
  });

  // Also emit verified recent plays from weekEntries that didn't make the All-Time Top 100
  if (rankType === 'all' && !isPlaylistFallback && Array.isArray(payload.weekEntries)) {
    payload.weekEntries.forEach((wEntry, idx) => {
      const parsed = extractEntryFields(wEntry, idx);
      if (!parsed) return;
      if (emittedSongIds.has(parsed.songId) || emittedTrackKeys.has(parsed.trackKey)) return;
      rememberArtwork(parsed);

      const recentCount = Math.min(2000, Math.max(1, parsed.effectivePlayCount));
      pushPlaysInWindow(
        recentCount,
        0,
        WEEK_WINDOW_MS,
        idx,
        payload.weekEntries?.length ?? 1,
        parsed,
        'week_extra'
      );
    });
  }

  const vipType = payload.detail?.profile?.vipType ?? 0;
  const vipLabel = vipType > 0 ? '黑胶 VIP' : '云村会员';
  const topGenres = Array.from(artistCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    snapshot: {
      syncedAt: now,
      nickname:
        payload.detail?.profile?.nickname?.trim() ||
        payload.nickname?.trim() ||
        `UID ${payload.uid}`,
      uid: payload.uid,
      avatarUrl: normalizeCoverUrl(payload.detail?.profile?.avatarUrl),
      vipLabel,
      level: payload.detail?.level ?? 1,
      listenSongsCount: payload.detail?.listenSongs ?? payload.entries.length,
      rankType,
      loginMethod: options.loginMethod,
      topTracks,
      topGenres,
      isPreview: false,
    },
    records: records.sort((a, b) => b.playedAt - a.playedAt),
    artwork,
  };
}

export function replaceNeteaseLiveRecords(
  existing: PlayRecord[],
  incoming: PlayRecord[]
): { merged: PlayRecord[]; addedCount: number } {
  const withoutOld = existing.filter((r) => r.datasetId !== 'live_netease');
  const merged = [...incoming, ...withoutOld].sort((a, b) => b.playedAt - a.playedAt);
  return { merged, addedCount: incoming.length };
}
