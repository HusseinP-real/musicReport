import { artworkKey, type ArtworkPatch } from '@/lib/music/artwork';
import type { PlayRecord } from '@/lib/music/types';
import { colorHexFromLabel } from '@/lib/spotify/transform';
import { NETEASE_DATASET_ID, type NeteaseCountItem, type NeteaseCountSnapshot } from './history';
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

  // Only real counts. `score` is a relative ranking weight, not a number of plays.
  const playCount =
    typeof entry.playCount === 'number' && entry.playCount > 0 ? Math.round(entry.playCount) : 0;

  const songId = String(song?.id ?? `ne_${idx}_${name}`);

  return {
    name,
    artistList,
    artistName,
    albumName,
    artworkUrl,
    durationMs,
    playCount,
    songId,
  };
}

export function transformNeteasePayload(
  payload: RawNeteaseSyncPayload,
  options: { rankType: NeteaseRankType; loginMethod: NeteaseLoginMethod },
  now = Date.now()
): { snapshot: NeteaseLiveSnapshot; counts: NeteaseCountSnapshot; artwork: ArtworkPatch } {
  const rankType = options.rankType;
  const isPlaylistFallback = Boolean(payload.isPlaylistFallback);

  const topTracks: NeteaseRotationItem[] = [];
  const artistCounts = new Map<string, number>();
  const artwork: Required<Pick<ArtworkPatch, 'albums' | 'tracks'>> = { albums: {}, tracks: {} };

  const toCountItem = (entry: NeteaseRecordEntryRaw, idx: number): NeteaseCountItem | null => {
    const parsed = extractEntryFields(entry, idx);
    if (!parsed) return null;
    if (parsed.artworkUrl) {
      const art = { url: parsed.artworkUrl, origin: 'netease' as const, checkedAt: now };
      artwork.tracks[artworkKey('track', parsed.name, parsed.artistName)] = art;
      artwork.albums[artworkKey('album', parsed.albumName, parsed.artistName)] = art;
    }
    return {
      id: parsed.songId,
      name: parsed.name,
      artist: parsed.artistName,
      album: parsed.albumName,
      durationMs: parsed.durationMs,
      count: parsed.playCount,
    };
  };

  payload.entries.forEach((entry, idx) => {
    const parsed = extractEntryFields(entry, idx);
    if (!parsed) return;
    for (const artist of parsed.artistList) {
      const aName = artist.name?.trim();
      if (aName) artistCounts.set(aName, (artistCounts.get(aName) ?? 0) + 1);
    }
    if (topTracks.length < 12) {
      topTracks.push({
        id: parsed.songId,
        name: parsed.name,
        artistName: parsed.artistName,
        albumName: parsed.albumName,
        playCount: parsed.playCount,
        artworkUrl: parsed.artworkUrl,
        bgColor: colorHexFromLabel(`${parsed.name}:${parsed.artistName}`),
      });
    }
  });

  const mainItems = payload.entries
    .map(toCountItem)
    .filter((x): x is NeteaseCountItem => x !== null && x.count > 0);
  const weekItems = (payload.weekEntries ?? [])
    .map(toCountItem)
    .filter((x): x is NeteaseCountItem => x !== null && x.count > 0);

  const hasAll = rankType === 'all' && !isPlaylistFallback;
  const counts: NeteaseCountSnapshot = isPlaylistFallback
    ? { takenAt: now, all: [], week: [], hasAll: false, isPlaylistFallback: true }
    : {
        takenAt: now,
        all: hasAll ? mainItems : [],
        // In weekly mode the main list *is* the weekly list.
        week: hasAll ? weekItems : mainItems,
        hasAll,
      };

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
    counts,
    artwork,
  };
}

/** Drop NetEase PlayRecords from older app versions, which carried invented timestamps. */
export function stripLegacyNeteaseRecords(records: PlayRecord[]): PlayRecord[] {
  return records.filter((r) => r.datasetId !== NETEASE_DATASET_ID);
}
