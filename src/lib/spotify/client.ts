'use client';

import type { ArtworkPatch } from '@/lib/music/artwork';
import type { PlayRecord } from '@/lib/music/types';
import type { SpotifyLiveSnapshot, SpotifyTimeRange } from './types';

export interface SpotifyStatusResponse {
  configured: boolean;
  hasSession: boolean;
  redirectUri: string;
}

export async function fetchSpotifyStatus(): Promise<SpotifyStatusResponse> {
  const res = await fetch('/api/spotify/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    return { configured: false, hasSession: false, redirectUri: '' };
  }
  return (await res.json()) as SpotifyStatusResponse;
}

export class SpotifySyncError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
    readonly status: number
  ) {
    super(message);
    this.name = 'SpotifySyncError';
  }
}

export async function syncSpotifyLive(options: {
  timeRange: SpotifyTimeRange;
  accessToken?: string;
}): Promise<{ snapshot: SpotifyLiveSnapshot; records: PlayRecord[]; artwork?: ArtworkPatch }> {
  const res = await fetch('/api/spotify/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(options),
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => ({}))) as {
    snapshot?: SpotifyLiveSnapshot;
    records?: PlayRecord[];
    artwork?: ArtworkPatch;
    error?: string;
    code?: string;
  };

  if (!res.ok || !data.snapshot || !Array.isArray(data.records)) {
    throw new SpotifySyncError(
      data.error || `Spotify sync failed (HTTP ${res.status})`,
      data.code ?? null,
      res.status
    );
  }

  return {
    snapshot: data.snapshot,
    records: data.records,
    artwork: data.artwork,
  };
}

export async function logoutSpotifySession(): Promise<void> {
  await fetch('/api/spotify/logout', {
    method: 'POST',
    cache: 'no-store',
  }).catch(() => undefined);
}
