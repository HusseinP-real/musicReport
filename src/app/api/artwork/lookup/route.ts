import { NextResponse } from 'next/server';
import {
  lookupAlbumCover,
  lookupArtistPhoto,
  lookupTrackCover,
  mapWithConcurrency,
  type LookupHit,
} from '@/lib/artwork/lookup';
import { ARTWORK_LOOKUP_BATCH_SIZE, artworkKey, type ArtworkPatch } from '@/lib/music/artwork';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Run next to NetEase: Vercel's default US region is a frequent risk-control trigger.
export const preferredRegion = 'hkg1';

/** Per-request caps keep each call short and polite to upstream search APIs. */
const ARTWORK_LOOKUP_MAX_PER_KIND = ARTWORK_LOOKUP_BATCH_SIZE;
const MAX_NAME_LENGTH = 200;
const CONCURRENCY = 4;

function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= MAX_NAME_LENGTH ? trimmed : null;
}

function cleanPairs(value: unknown, nameField: 'album' | 'track') {
  if (!Array.isArray(value)) return [];
  const out: { name: string; artist: string }[] = [];
  for (const item of value.slice(0, ARTWORK_LOOKUP_MAX_PER_KIND)) {
    if (typeof item !== 'object' || item === null) continue;
    const name = cleanName((item as Record<string, unknown>)[nameField]);
    const artist = cleanName((item as Record<string, unknown>).artist);
    if (name && artist) out.push({ name, artist });
  }
  return out;
}

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const artists = (Array.isArray(body.artists) ? body.artists : [])
    .slice(0, ARTWORK_LOOKUP_MAX_PER_KIND)
    .map(cleanName)
    .filter((x): x is string => Boolean(x));
  const albums = cleanPairs(body.albums, 'album');
  const tracks = cleanPairs(body.tracks, 'track');

  type Job = { bucket: keyof ArtworkPatch; key: string; run: () => Promise<LookupHit> };
  const jobs: Job[] = [
    ...artists.map((name) => ({
      bucket: 'artists' as const,
      key: artworkKey('artist', name),
      run: () => lookupArtistPhoto(name),
    })),
    ...albums.map((a) => ({
      bucket: 'albums' as const,
      key: artworkKey('album', a.name, a.artist),
      run: () => lookupAlbumCover(a.name, a.artist),
    })),
    ...tracks.map((t) => ({
      bucket: 'tracks' as const,
      key: artworkKey('track', t.name, t.artist),
      run: () => lookupTrackCover(t.name, t.artist),
    })),
  ];

  const now = Date.now();
  const hits = await mapWithConcurrency(jobs, CONCURRENCY, (job) =>
    job.run().catch((): LookupHit => ({ url: null, failed: true }))
  );

  const artwork: Required<ArtworkPatch> = { artists: {}, albums: {}, tracks: {} };
  jobs.forEach((job, idx) => {
    // Upstream errors are left out so the client retries later instead of caching a week-long miss.
    if (hits[idx].failed) return;
    artwork[job.bucket][job.key] = { url: hits[idx].url, origin: hits[idx].origin, checkedAt: now };
  });

  return NextResponse.json({ artwork }, { headers: { 'Cache-Control': 'no-store' } });
}
