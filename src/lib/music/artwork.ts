/**
 * Local artwork index: maps the same keys the analytics engine uses for ranked
 * entities to image URLs (album covers, artist photos).
 *
 * - artists: key = artistName                       (RankedEntity.key for artists)
 * - albums:  key = `${albumName}::${artistName}`    (RankedEntity.key for albums)
 * - tracks:  key = `${trackName}::${artistName}`    (RankedEntity.key for tracks)
 *
 * Only URLs are stored (never image bytes). `url: null` is a negative-cache entry
 * meaning "we looked and found nothing", so we don't hammer lookups.
 */

export type ArtworkKind = 'artist' | 'album' | 'track';
export type ArtworkOrigin = 'netease' | 'spotify' | 'apple_music' | 'itunes' | 'deezer';

export interface ArtworkEntry {
  url: string | null;
  origin?: ArtworkOrigin;
  checkedAt: number;
}

export interface ArtworkIndex {
  artists: Record<string, ArtworkEntry>;
  albums: Record<string, ArtworkEntry>;
  tracks: Record<string, ArtworkEntry>;
}

export type ArtworkPatch = Partial<Record<keyof ArtworkIndex, Record<string, ArtworkEntry>>>;

/** Retry "not found" lookups after a week (new artist photos, better matches). */
export const ARTWORK_MISS_TTL_MS = 7 * 86_400_000;

const ALLOWED_HOST_SUFFIXES = ['music.126.net', 'mzstatic.com', 'scdn.co', 'spotifycdn.com', 'dzcdn.net'];

export function emptyArtworkIndex(): ArtworkIndex {
  return { artists: {}, albums: {}, tracks: {} };
}

/** Only render https images from known music CDNs. */
export function isAllowedArtworkUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 1000) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_HOST_SUFFIXES.some(
      (suffix) => parsed.hostname === suffix || parsed.hostname.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export function artworkKey(kind: ArtworkKind, name: string, artistName?: string): string {
  return kind === 'artist' ? name : `${name}::${artistName ?? ''}`;
}

/**
 * Merge a patch into the index. A real URL always wins over a miss; a newer miss
 * never erases a known URL.
 */
export function mergeArtworkIndex(base: ArtworkIndex, patch: ArtworkPatch | null | undefined): ArtworkIndex {
  if (!patch) return base;
  let changed = false;
  const next: ArtworkIndex = { ...base };
  for (const bucket of ['artists', 'albums', 'tracks'] as const) {
    const incoming = patch[bucket];
    if (!incoming) continue;
    let target = next[bucket];
    for (const [key, entry] of Object.entries(incoming)) {
      if (!entry || typeof entry.checkedAt !== 'number') continue;
      const url = isAllowedArtworkUrl(entry.url) ? entry.url : null;
      const existing = target[key];
      if (existing?.url && !url) continue;
      if (existing && existing.url === url && existing.checkedAt >= entry.checkedAt) continue;
      if (target === base[bucket]) target = { ...target };
      target[key] = { url, origin: entry.origin, checkedAt: entry.checkedAt };
      changed = true;
    }
    next[bucket] = target;
  }
  return changed ? next : base;
}

/** Sanitize an index loaded from IndexedDB / a backup file. */
export function sanitizeArtworkIndex(value: unknown): ArtworkIndex {
  const out = emptyArtworkIndex();
  if (typeof value !== 'object' || value === null) return out;
  return mergeArtworkIndex(out, value as ArtworkPatch);
}

/**
 * Misses cached before this time may stem from an upstream error that was wrongly
 * cached as "not found" (fixed 2026-12-06), so they are retried once.
 */
export const ARTWORK_MISS_EPOCH = Date.UTC(2026, 11, 6, 12);

function needsLookup(entry: ArtworkEntry | undefined, now: number): boolean {
  if (!entry) return true;
  if (entry.url) return false;
  if (entry.checkedAt < ARTWORK_MISS_EPOCH) return true;
  return now - entry.checkedAt > ARTWORK_MISS_TTL_MS;
}

const PLACEHOLDER_ALBUM = /^(未知专辑|unknown album|unknown)$/i;

/** Parsers fill missing albums with placeholders; those can't be searched as albums. */
const PLACEHOLDER_ARTIST = /^(未知艺人|未知歌手|unknown artist|unknown)$/i;

/** Placeholder artist names that parsers emit when a source has no artist (e.g. Apple Play Activity). */
export function isPlaceholderArtist(artistName: string): boolean {
  const a = artistName.trim();
  return !a || PLACEHOLDER_ARTIST.test(a);
}

export function isPlaceholderAlbum(albumName: string, artistName: string): boolean {
  const a = albumName.trim();
  return !a || PLACEHOLDER_ALBUM.test(a) || a === `${artistName} · 单曲集`;
}

export interface ArtworkLookupRequest {
  artists: string[];
  albums: { album: string; artist: string }[];
  tracks: { track: string; artist: string }[];
}

export interface ArtworkLookupCandidates {
  artists: { name: string }[];
  albums: { name: string; artist: string }[];
  tracks: { name: string; artist: string; album: string }[];
}

/**
 * Decide which top entities still need artwork. Tracks reuse their album cover,
 * so a track is only looked up on its own when its album is unknown/placeholder.
 */
export function collectArtworkLookups(
  candidates: ArtworkLookupCandidates,
  index: ArtworkIndex,
  now: number,
  limits = { artists: 30, albums: 40, tracks: 40 }
): ArtworkLookupRequest {
  const artists: string[] = [];
  for (const a of candidates.artists) {
    if (artists.length >= limits.artists) break;
    if (needsLookup(index.artists[a.name], now)) artists.push(a.name);
  }

  const albums: ArtworkLookupRequest['albums'] = [];
  const queuedAlbums = new Set<string>();
  const queueAlbum = (album: string, artist: string) => {
    const key = artworkKey('album', album, artist);
    if (queuedAlbums.has(key) || albums.length >= limits.albums) return;
    if (isPlaceholderAlbum(album, artist) || !needsLookup(index.albums[key], now)) return;
    queuedAlbums.add(key);
    albums.push({ album, artist });
  };
  for (const a of candidates.albums) queueAlbum(a.name, a.artist);

  const tracks: ArtworkLookupRequest['tracks'] = [];
  for (const t of candidates.tracks) {
    if (tracks.length >= limits.tracks) break;
    const trackKey = artworkKey('track', t.name, t.artist);
    if (!needsLookup(index.tracks[trackKey], now)) continue;
    if (!isPlaceholderAlbum(t.album, t.artist)) {
      // Covered by the album cover.
      queueAlbum(t.album, t.artist);
      continue;
    }
    tracks.push({ track: t.name, artist: t.artist });
  }

  return { artists, albums, tracks };
}

/**
 * Resolve the image for a ranked entity. Tracks fall back to their album's cover.
 * Artists never borrow an album cover (it would look like a mismatch).
 */
export function resolveArtwork(
  index: ArtworkIndex,
  kind: ArtworkKind,
  key: string,
  trackAlbumKey?: string,
  albumFallback?: AlbumCoverFallback
): string | null {
  if (kind === 'artist') return index.artists[key]?.url ?? null;
  const albumCover = (albumKey: string) =>
    index.albums[albumKey]?.url ?? albumFallback?.get(looseAlbumKey(albumKey)) ?? null;
  if (kind === 'album') return albumCover(key);
  return index.tracks[key]?.url ?? (trackAlbumKey ? albumCover(trackAlbumKey) : null);
}

/** Album covers keyed loosely, so editions and joint credits share one cover. */
export type AlbumCoverFallback = Map<string, string>;

/**
 * `${album}::${artist}` → a key that ignores edition suffixes ("(Deluxe)", "- Single")
 * and featured artists, e.g. "After Hours (Deluxe)::The Weeknd" ≍ "After Hours::The Weeknd".
 */
export function looseAlbumKey(albumKey: string): string {
  const idx = albumKey.lastIndexOf('::');
  const album = idx >= 0 ? albumKey.slice(0, idx) : albumKey;
  const artist = idx >= 0 ? albumKey.slice(idx + 2) : '';
  return `${normalizeForMatch(album)}::${normalizeForMatch(primaryArtist(artist))}`;
}

export function buildAlbumCoverFallback(index: ArtworkIndex): AlbumCoverFallback {
  const out: AlbumCoverFallback = new Map();
  for (const [key, entry] of Object.entries(index.albums)) {
    if (!entry.url) continue;
    const loose = looseAlbumKey(key);
    // Skip names that normalize to nothing (e.g. "- (Deluxe)") to avoid false matches.
    if (loose.startsWith('::') || loose.endsWith('::')) continue;
    if (!out.has(loose)) out.set(loose, entry.url);
  }
  return out;
}

/** Split "A, B" / "A / B" / "A feat. B" / "A & B" and return the primary artist. */
export function primaryArtist(artistName: string): string {
  const first = artistName.split(/\s*(?:,|\/|、|;|&|\bfeat\.?|\bft\.?|×|\bx\b)\s*/i)[0];
  return (first || artistName).trim();
}

/** Loose comparison for matching search results to the user's names. */
export function normalizeForMatch(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[([{（【].*?[)\]}）】]/g, ' ')
    .replace(/\s+-\s+.*$/, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

/** Max names per kind in one /api/artwork/lookup request (client batches to this). */
export const ARTWORK_LOOKUP_BATCH_SIZE = 20;
