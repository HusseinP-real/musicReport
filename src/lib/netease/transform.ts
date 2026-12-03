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
  };
}

export interface RawNeteaseSyncPayload {
  uid: string;
  detail?: NeteaseUserDetailRaw | null;
  nickname?: string;
  entries: NeteaseRecordEntryRaw[];
}

function normalizeCoverUrl(url?: string): string | null {
  if (!url) return null;
  const httpsUrl = url.trim().replace(/^http:\/\//i, 'https://');
  if (!httpsUrl) return null;
  return httpsUrl.includes('?') ? httpsUrl : `${httpsUrl}?param=320y320`;
}

export function transformNeteasePayload(
  payload: RawNeteaseSyncPayload,
  options: { rankType: NeteaseRankType; loginMethod: NeteaseLoginMethod },
  now = Date.now()
): { snapshot: NeteaseLiveSnapshot; records: PlayRecord[] } {
  const rankType = options.rankType;
  const windowSpanMs = rankType === 'week' ? 7 * 86_400_000 : 120 * 86_400_000;

  const topTracks: NeteaseRotationItem[] = [];
  const records: PlayRecord[] = [];
  const artistCounts = new Map<string, number>();

  payload.entries.forEach((entry, idx) => {
    const song = entry.song;
    const name = song?.name?.trim();
    if (!name) return;

    const artistList = song?.ar ?? song?.artists ?? [];
    const artistName =
      artistList
        .map((a) => a.name?.trim())
        .filter((x): x is string => Boolean(x))
        .join(' / ') || '未知艺人';

    for (const artist of artistList) {
      const aName = artist.name?.trim();
      if (aName) {
        artistCounts.set(aName, (artistCounts.get(aName) ?? 0) + 1);
      }
    }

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
    const bgColor = colorHexFromLabel(`${name}:${artistName}`);

    if (topTracks.length < 12) {
      topTracks.push({
        id: songId,
        name,
        artistName,
        albumName,
        playCount: effectivePlayCount,
        artworkUrl,
        bgColor,
      });
    }

    const cappedRepeats = Math.min(2000, Math.max(1, effectivePlayCount));
    const baseOffset = Math.floor((idx / Math.max(1, payload.entries.length)) * windowSpanMs * 0.08);
    const stepMs = Math.max(30_000, Math.floor((windowSpanMs * 0.9) / cappedRepeats));
    for (let i = 0; i < cappedRepeats; i++) {
      const playedAt = now - baseOffset - i * stepMs;
      records.push({
        id: `ne_live_${songId}_${rankType}_${i}`,
        trackName: name,
        artistName,
        albumName,
        playedAt,
        msPlayed: durationMs,
        source: 'netease',
        skipped: false,
        datasetId: 'live_netease',
      });
    }
  });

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
