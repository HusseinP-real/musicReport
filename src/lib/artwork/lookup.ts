/**
 * Server-side artwork lookup for records that came from file imports (Apple Music
 * CSV/JSON, Spotify exports, custom CSV) and therefore carry no image URLs.
 *
 * Sources (no developer account / API key required):
 *  - NetEase Cloud Music public search (weapi `search/get`): artist photos + album covers.
 *    Reachable from mainland China.
 *  - iTunes Search API: album / song covers (fallback; ~20 req/min per IP, so used sparingly).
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
}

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

async function neteaseSearch<T>(keywords: string, type: 1 | 10 | 100, limit: number): Promise<T | null> {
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
    return res.data.code === 200 && res.data.result ? res.data.result : null;
  } catch {
    return null;
  }
}

async function itunesSearch(
  term: string,
  entity: 'album' | 'song'
): Promise<{ collectionName?: string; trackName?: string; artistName?: string; artworkUrl100?: string }[]> {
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
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: [] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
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
  return url ? { url, origin: 'netease' } : { url: null };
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
  const itHit = itunes.find((r) => sameName(r.collectionName, album) && artistMatches(r.artistName, artist));
  const itUrl = itunesImage(itHit?.artworkUrl100);
  return itUrl ? { url: itUrl, origin: 'itunes' } : { url: null };
}

/** For tracks whose album is unknown: find the song, then its album cover. */
export async function lookupTrackCover(track: string, artist: string): Promise<LookupHit> {
  const wantedArtist = primaryArtist(artist);
  const itunes = await itunesSearch(`${track} ${wantedArtist}`, 'song');
  const itHit = itunes.find((r) => sameName(r.trackName, track) && artistMatches(r.artistName, artist));
  const itUrl = itunesImage(itHit?.artworkUrl100);
  if (itUrl) return { url: itUrl, origin: 'itunes' };

  const songs = await neteaseSearch<{ songs?: NeteaseSearchSong[] }>(`${track} ${wantedArtist}`, 1, 5);
  const song = songs?.songs?.find(
    (s) => sameName(s.name, track) && (s.artists ?? []).some((a) => artistMatches(a.name, artist))
  );
  if (song?.album?.name) {
    return lookupAlbumCover(song.album.name, artist);
  }
  return { url: null };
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
