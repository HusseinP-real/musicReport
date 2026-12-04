'use client';

import {
  ARTWORK_LOOKUP_BATCH_SIZE,
  type ArtworkLookupRequest,
  type ArtworkPatch,
} from './artwork';

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Ask the server to find covers / artist photos for names that have none yet.
 * Sends only names (never play history). Batches sequentially to stay polite.
 * Resolves with whatever succeeded; failed batches are simply skipped.
 */
export async function fetchArtworkLookups(
  request: ArtworkLookupRequest,
  signal?: AbortSignal
): Promise<ArtworkPatch> {
  const size = ARTWORK_LOOKUP_BATCH_SIZE;
  const artistBatches = chunk(request.artists, size);
  const albumBatches = chunk(request.albums, size);
  const trackBatches = chunk(request.tracks, size);
  const rounds = Math.max(artistBatches.length, albumBatches.length, trackBatches.length);

  const merged: Required<ArtworkPatch> = { artists: {}, albums: {}, tracks: {} };
  for (let i = 0; i < rounds; i++) {
    if (signal?.aborted) break;
    try {
      const res = await fetch('/api/artwork/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          artists: artistBatches[i] ?? [],
          albums: albumBatches[i] ?? [],
          tracks: trackBatches[i] ?? [],
        }),
        cache: 'no-store',
        signal,
      });
      if (!res.ok) break;
      const data = (await res.json()) as { artwork?: ArtworkPatch };
      Object.assign(merged.artists, data.artwork?.artists);
      Object.assign(merged.albums, data.artwork?.albums);
      Object.assign(merged.tracks, data.artwork?.tracks);
    } catch {
      break;
    }
  }
  return merged;
}
