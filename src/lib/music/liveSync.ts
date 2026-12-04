import { mergeAppleMusicLiveRecords } from '@/lib/apple-music/transform';
import { replaceNeteaseLiveRecords } from '@/lib/netease/transform';
import { mergeSpotifyLiveRecords } from '@/lib/spotify/transform';
import type { PlayRecord } from './types';

export type LivePlatform = 'apple_music' | 'spotify' | 'netease';

/**
 * Merge freshly synced live records into the current dataset.
 *
 * When the app is still showing the built-in demo, the demo records are dropped
 * entirely so the report (Overview + Rankings) is built only from the user's own data.
 */
export function mergeLiveSyncIntoDataset(
  current: { isDemo: boolean; records: PlayRecord[] },
  platform: LivePlatform,
  incoming: PlayRecord[]
): { merged: PlayRecord[]; addedCount: number } {
  const base = current.isDemo ? [] : current.records;
  switch (platform) {
    case 'apple_music':
      return mergeAppleMusicLiveRecords(base, incoming);
    case 'spotify':
      return mergeSpotifyLiveRecords(base, incoming);
    case 'netease':
      return replaceNeteaseLiveRecords(base, incoming);
  }
}
