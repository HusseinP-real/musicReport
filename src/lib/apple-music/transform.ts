import type { PlayRecord } from '@/lib/music/types';
import type {
  AppleMusicArtwork,
  AppleMusicLiveSnapshot,
  AppleMusicRawResource,
  AppleMusicRotationItem,
  AppleMusicTrackItem,
} from './types';

export function formatArtworkUrl(artwork?: AppleMusicArtwork, size = 300): string | null {
  if (!artwork?.url) return null;
  return artwork.url
    .replace(/\{w\}/g, String(size))
    .replace(/\{h\}/g, String(size));
}

function normalizeHexBg(bg?: string): string | null {
  if (!bg) return null;
  const clean = bg.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean}`;
  return null;
}

function parseOptionalDate(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export interface RawAppleMusicPayload {
  recentTracks: AppleMusicRawResource[];
  heavyRotation: AppleMusicRawResource[];
  recentlyAdded: AppleMusicRawResource[];
  librarySongs: AppleMusicRawResource[];
}

export function transformAppleMusicPayload(
  payload: RawAppleMusicPayload,
  storefront: string,
  now = Date.now()
): { snapshot: AppleMusicLiveSnapshot; records: PlayRecord[] } {
  const genreCounts = new Map<string, number>();
  const countGenres = (genres?: string[]) => {
    if (!Array.isArray(genres)) return;
    for (const g of genres) {
      if (!g || g.toLowerCase() === 'music') continue;
      genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    }
  };

  let cursorTime = now;
  const recentTracks: AppleMusicTrackItem[] = [];
  const records: PlayRecord[] = [];

  payload.recentTracks.forEach((raw, idx) => {
    const attr = raw.attributes;
    const name = attr?.name?.trim();
    if (!name) return;

    const artistName = attr?.artistName?.trim() || 'Unknown Artist';
    const albumName = attr?.albumName?.trim() || name;
    const durationMs =
      typeof attr?.durationInMillis === 'number' && attr.durationInMillis > 0
        ? attr.durationInMillis
        : 210_000;

    // Apple Music recent/played/tracks returns items newest-first without exact per-play timestamps;
    // step backward cleanly by track duration (or use lastPlayedDate if provided).
    const stepMs = Math.max(60_000, durationMs);
    const playedAt = idx === 0
      ? parseOptionalDate(attr?.lastPlayedDate, cursorTime)
      : parseOptionalDate(attr?.lastPlayedDate, cursorTime);
    cursorTime = playedAt - stepMs;

    const genres = Array.isArray(attr?.genreNames) ? attr.genreNames : [];
    countGenres(genres);

    const id = raw.id || `am_recent_${idx}_${name}`;
    recentTracks.push({
      id,
      name,
      artistName,
      albumName,
      durationMs,
      artworkUrl: formatArtworkUrl(attr?.artwork, 320),
      bgColor: normalizeHexBg(attr?.artwork?.bgColor),
      genres,
      playedAt,
    });

    records.push({
      id: `am_live_${id}_${playedAt}`,
      trackName: name,
      artistName,
      albumName,
      playedAt,
      msPlayed: durationMs,
      source: 'apple_music',
      skipped: false,
      datasetId: 'live_apple_music',
    });
  });

  const toRotationItem = (raw: AppleMusicRawResource, idx: number, prefix: string): AppleMusicRotationItem | null => {
    const attr = raw.attributes;
    const name = attr?.name?.trim();
    if (!name) return null;
    return {
      id: raw.id || `${prefix}_${idx}`,
      type: raw.type || 'albums',
      name,
      artistName: attr?.artistName?.trim() || 'Apple Music',
      artworkUrl: formatArtworkUrl(attr?.artwork, 360),
      bgColor: normalizeHexBg(attr?.artwork?.bgColor),
    };
  };

  const heavyRotation = payload.heavyRotation
    .map((item, idx) => toRotationItem(item, idx, 'hr'))
    .filter((x): x is AppleMusicRotationItem => x !== null);

  const recentlyAdded = payload.recentlyAdded
    .map((item, idx) => toRotationItem(item, idx, 'ra'))
    .filter((x): x is AppleMusicRotationItem => x !== null);

  for (const song of payload.librarySongs) {
    countGenres(song.attributes?.genreNames);
  }

  const topGenres = Array.from(genreCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    snapshot: {
      syncedAt: now,
      storefront: storefront || 'us',
      recentTracks,
      heavyRotation,
      recentlyAdded,
      libraryStats: {
        songCount: payload.librarySongs.length,
        topGenres,
      },
    },
    records,
  };
}

const DEDUPE_WINDOW_MS = 4 * 3_600_000;

/**
 * Merges incoming live Apple Music records into existing records while deduplicating
 * overlapping recent plays from repeated syncs within a 4-hour window.
 */
export function mergeAppleMusicLiveRecords(
  existing: PlayRecord[],
  incoming: PlayRecord[]
): { merged: PlayRecord[]; addedCount: number } {
  const newOnes: PlayRecord[] = [];

  for (const inc of incoming) {
    const isDuplicate = existing.some(
      (ex) =>
        ex.source === 'apple_music' &&
        ex.trackName === inc.trackName &&
        ex.artistName === inc.artistName &&
        Math.abs(ex.playedAt - inc.playedAt) <= DEDUPE_WINDOW_MS
    );
    if (!isDuplicate) {
      newOnes.push(inc);
    }
  }

  const merged = [...newOnes, ...existing].sort((a, b) => b.playedAt - a.playedAt);
  return { merged, addedCount: newOnes.length };
}
