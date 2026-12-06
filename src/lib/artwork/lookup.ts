/**
 * Server-side artwork lookup for records that came from file imports (Apple Music
 * CSV/JSON, Spotify exports, custom CSV) and therefore carry no image URLs.
 *
 * Sources (no developer account / API key required):
 *  - NetEase Cloud Music public search (weapi `search/get`): artist photos + album covers.
 *    Reachable from mainland China.
 *  - iTunes Search API: album / song covers (fallback; ~20 req/min per IP, so used sparingly).
 *  - Deezer public search: artist photos (fallback when NetEase has no exact match).
 *
 * Only artist / album / track *names* are sent upstream — never play history.
 * A result is accepted only when the names match after normalization, so we
 * prefer "no image" over a wrong image.
 */
import {
  isAllowedArtworkUrl,
  normalizeForMatch,
  primaryArtist,
  type ArtworkOrigin,
} from '@/lib/music/artwork';
import { weapiPost } from '@/lib/netease/weapi';

export interface LookupHit {
  url: string | null;
  origin?: ArtworkOrigin;
  /**
   * Every upstream errored (timeout, risk control, network), so "no image" is
   * not a real answer. Callers must not cache it as a miss.
   */
  failed?: boolean;
}

/** `undefined` = the request failed; `null` = it worked and found nothing. */
type Upstream<T> = T | null | undefined;

const UPSTREAM_TIMEOUT_MS = 6_000;
/** NetEase's generic "no photo" avatar. */
const NETEASE_DEFAULT_AVATAR_ID = '5639395138885805';

function neteaseImage(url: unknown, size = 300): string | null {
  if (typeof url !== 'string' || !url || url.includes(NETEASE_DEFAULT_AVATAR_ID)) return null;
  const https = url.replace(/^http:\/\//i, 'https://').split('?')[0];
  const sized = `${https}?param=${size}y${size}`;
  return isAllowedArtworkUrl(sized) ? sized : null;
}

function itunesImage(url: unknown): string | null {
  if (typeof url !== 'string' || !url) return null;
  const sized = url.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/600x600bb.$1');
  return isAllowedArtworkUrl(sized) ? sized : null;
}

function sameName(a: string | undefined, b: string): boolean {
  if (!a) return false;
  const na = normalizeForMatch(a);
  const nb = normalizeForMatch(b);
  return na.length > 0 && na === nb;
}

function artistMatches(candidate: string | undefined, wanted: string): boolean {
  if (!candidate) return false;
  return sameName(candidate, wanted) || sameName(primaryArtist(candidate), primaryArtist(wanted));
}

interface NeteaseSearchArtist {
  name?: string;
  alias?: string[];
  trans?: string;
  picUrl?: string;
}
interface NeteaseSearchAlbum {
  name?: string;
  picUrl?: string;
  artist?: { name?: string };
  artists?: { name?: string }[];
}
interface NeteaseSearchSong {
  name?: string;
  artists?: { name?: string }[];
  album?: { name?: string };
}

async function neteaseSearch<T>(keywords: string, type: 1 | 10 | 100, limit: number): Promise<Upstream<T>> {
  try {
    const res = await Promise.race([
      weapiPost<{ code?: number; result?: T }>('https://music.163.com/weapi/search/get', {
        s: keywords,
        type,
        limit,
        offset: 0,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), UPSTREAM_TIMEOUT_MS)
      ),
    ]);
    if (res.data.code !== 200) return undefined;
    return res.data.result ?? null;
  } catch {
    return undefined;
  }
}

async function itunesSearch(
  term: string,
  entity: 'album' | 'song'
): Promise<Upstream<{ collectionName?: string; trackName?: string; artistName?: string; artworkUrl100?: string }[]>> {
  try {
    const url = new URL('https://itunes.apple.com/search');
    url.searchParams.set('term', term);
    url.searchParams.set('entity', entity);
    url.searchParams.set('limit', '5');
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { results?: [] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return undefined;
  }
}

interface DeezerArtist {
  name?: string;
  picture_xl?: string;
  picture_big?: string;
}

/** Deezer artist search (public, no key). Artists without a photo get a blank-hash URL. */
async function deezerArtistSearch(name: string): Promise<Upstream<DeezerArtist[]>> {
  try {
    const url = new URL('https://api.deezer.com/search/artist');
    url.searchParams.set('q', name);
    url.searchParams.set('limit', '5');
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { data?: DeezerArtist[]; error?: unknown };
    if (data.error) return undefined;
    return Array.isArray(data.data) ? data.data : [];
  } catch {
    return undefined;
  }
}

function deezerImage(url: unknown): string | null {
  if (typeof url !== 'string' || !url || url.includes('/images/artist//')) return null;
  return isAllowedArtworkUrl(url) ? url : null;
}

export async function lookupArtistPhoto(artist: string): Promise<LookupHit> {
  const wanted = primaryArtist(artist);
  const result = await neteaseSearch<{ artists?: NeteaseSearchArtist[] }>(wanted, 100, 5);
  const hit = result?.artists?.find(
    (a) =>
      sameName(a.name, wanted) ||
      (a.alias ?? []).some((alias) => sameName(alias, wanted)) ||
      sameName(a.trans, wanted)
  );
  const url = neteaseImage(hit?.picUrl);
  if (url) return { url, origin: 'netease' };

  const deezer = await deezerArtistSearch(wanted);
  const dzHit = deezer?.find((a) => sameName(a.name, wanted));
  const dzUrl = deezerImage(dzHit?.picture_xl ?? dzHit?.picture_big);
  if (dzUrl) return { url: dzUrl, origin: 'deezer' };

  // Cache a miss only when every upstream answered: a NetEase risk-control error or a
  // Deezer timeout must not hide a known artist's photo for a week.
  return { url: null, failed: result === undefined || deezer === undefined };
}

export async function lookupAlbumCover(album: string, artist: string): Promise<LookupHit> {
  const wantedArtist = primaryArtist(artist);
  const netease = await neteaseSearch<{ albums?: NeteaseSearchAlbum[] }>(`${album} ${wantedArtist}`, 10, 8);
  const neHit = netease?.albums?.find(
    (a) =>
      sameName(a.name, album) &&
      (artistMatches(a.artist?.name, artist) || (a.artists ?? []).some((x) => artistMatches(x.name, artist)))
  );
  const neUrl = neteaseImage(neHit?.picUrl);
  if (neUrl) return { url: neUrl, origin: 'netease' };

  const itunes = await itunesSearch(`${album} ${wantedArtist}`, 'album');
  const itHit = itunes?.find((r) => sameName(r.collectionName, album) && artistMatches(r.artistName, artist));
  const itUrl = itunesImage(itHit?.artworkUrl100);
  if (itUrl) return { url: itUrl, origin: 'itunes' };
  return { url: null, failed: netease === undefined || itunes === undefined };
}

/** For tracks whose album is unknown: find the song, then its album cover. */
export async function lookupTrackCover(track: string, artist: string): Promise<LookupHit> {
  const wantedArtist = primaryArtist(artist);
  const itunes = await itunesSearch(`${track} ${wantedArtist}`, 'song');
  const itHit = itunes?.find((r) => sameName(r.trackName, track) && artistMatches(r.artistName, artist));
  const itUrl = itunesImage(itHit?.artworkUrl100);
  if (itUrl) return { url: itUrl, origin: 'itunes' };

  const songs = await neteaseSearch<{ songs?: NeteaseSearchSong[] }>(`${track} ${wantedArtist}`, 1, 5);
  const song = songs?.songs?.find(
    (s) => sameName(s.name, track) && (s.artists ?? []).some((a) => artistMatches(a.name, artist))
  );
  if (song?.album?.name) {
    return lookupAlbumCover(song.album.name, artist);
  }
  return { url: null, failed: itunes === undefined || songs === undefined };
}

/** Run async jobs with a small concurrency cap (be polite to upstreams). */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}
