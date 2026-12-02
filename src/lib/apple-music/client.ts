'use client';

import type { PlayRecord } from '@/lib/music/types';
import { transformAppleMusicPayload } from './transform';
import type {
  AppleMusicLiveSnapshot,
  AppleMusicRawResource,
  AppleMusicTokenResponse,
} from './types';

interface MusicKitInstance {
  isAuthorized: boolean;
  storefrontId?: string;
  authorize: () => Promise<string>;
  unauthorize: () => Promise<void>;
  api: {
    music: (
      path: string,
      queryParameters?: Record<string, string | number>
    ) => Promise<{ data?: { data?: AppleMusicRawResource[] } }>;
  };
}

interface MusicKitStatic {
  configure: (config: {
    developerToken: string;
    app: { name: string; build: string };
  }) => Promise<MusicKitInstance> | MusicKitInstance;
  getInstance: () => MusicKitInstance;
}

declare global {
  interface Window {
    MusicKit?: MusicKitStatic;
  }
}

const MUSICKIT_CDN_URL = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';

export async function fetchServerDeveloperToken(): Promise<AppleMusicTokenResponse> {
  const res = await fetch('/api/apple-music/token', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  return (await res.json()) as AppleMusicTokenResponse;
}

export function loadMusicKitScript(): Promise<MusicKitStatic> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('MusicKit JS can only run in the browser'));
  }
  if (window.MusicKit) {
    return Promise.resolve(window.MusicKit);
  }

  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      reject(new Error('Timed out loading Apple MusicKit JS v3'));
    }, 15_000);

    const onLoaded = () => {
      window.clearTimeout(timeout);
      if (window.MusicKit) {
        resolve(window.MusicKit);
      } else {
        reject(new Error('MusicKit loaded event fired without window.MusicKit'));
      }
    };

    document.addEventListener('musickitloaded', onLoaded, { once: true });

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${MUSICKIT_CDN_URL}"]`
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = MUSICKIT_CDN_URL;
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        document.removeEventListener('musickitloaded', onLoaded);
        reject(new Error('Failed to load MusicKit JS v3 from js-cdn.music.apple.com'));
      };
      document.head.appendChild(script);
    }
  });
}

async function safeGetInstance(
  mk: MusicKitStatic,
  developerToken: string
): Promise<MusicKitInstance> {
  try {
    const existing = mk.getInstance();
    if (existing) return existing;
  } catch {
    // Not configured yet
  }
  const configured = await mk.configure({
    developerToken,
    app: {
      name: 'MusicReport',
      build: '0.1.0',
    },
  });
  return configured ?? mk.getInstance();
}

export async function authorizeAndSyncAppleMusic(developerToken: string): Promise<{
  snapshot: AppleMusicLiveSnapshot;
  records: PlayRecord[];
}> {
  const mk = await loadMusicKitScript();
  const music = await safeGetInstance(mk, developerToken);

  const userToken = await music.authorize();
  if (!userToken) {
    throw new Error('Apple Music authorization was cancelled or returned no user token');
  }

  const [recentRes, heavyRes, addedRes, libraryRes] = await Promise.allSettled([
    music.api.music('/v1/me/recent/played/tracks', { limit: 30 }),
    music.api.music('/v1/me/history/heavy-rotation', { limit: 10 }),
    music.api.music('/v1/me/library/recently-added', { limit: 25 }),
    music.api.music('/v1/me/library/songs', { limit: 100 }),
  ]);

  const extractList = (
    settled: PromiseSettledResult<{ data?: { data?: AppleMusicRawResource[] } }>
  ): AppleMusicRawResource[] => {
    if (settled.status !== 'fulfilled') return [];
    return settled.value?.data?.data ?? [];
  };

  const recentTracks = extractList(recentRes);
  const heavyRotation = extractList(heavyRes);
  const recentlyAdded = extractList(addedRes);
  const librarySongs = extractList(libraryRes);

  if (
    recentTracks.length === 0 &&
    heavyRotation.length === 0 &&
    recentlyAdded.length === 0 &&
    librarySongs.length === 0
  ) {
    const firstErr = [recentRes, heavyRes, addedRes, libraryRes].find(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    );
    if (firstErr) {
      throw new Error(
        firstErr.reason instanceof Error
          ? firstErr.reason.message
          : 'Apple Music API request failed'
      );
    }
  }

  return transformAppleMusicPayload(
    { recentTracks, heavyRotation, recentlyAdded, librarySongs },
    music.storefrontId || 'us'
  );
}

export async function unauthorizeAppleMusic(): Promise<void> {
  if (typeof window === 'undefined' || !window.MusicKit) return;
  try {
    const instance = window.MusicKit.getInstance();
    if (instance?.isAuthorized) {
      await instance.unauthorize();
    }
  } catch {
    // Ignore unconfigured instance
  }
}
