import { mergeAppleMusicLiveRecords } from '@/lib/apple-music/transform';
import { mergeSpotifyLiveRecords } from '@/lib/spotify/transform';
import type { PlayRecord } from './types';

/** Platforms whose live sync yields exact, timestamped PlayRecords. */
export type TimestampedLivePlatform = 'apple_music' | 'spotify';
export type LivePlatform = TimestampedLivePlatform | 'netease';

/**
 * Merge freshly synced timestamped records into the current dataset.
 *
 * When the app is still showing the built-in demo, the demo records are dropped
 * entirely so the report (Overview + Rankings) is built only from the user's own data.
 * NetEase does not go through here: it has no timestamps and is stored as count
 * snapshots (see `@/lib/netease/history`).
 */
export function mergeLiveSyncIntoDataset(
  current: { isDemo: boolean; records: PlayRecord[] },
  platform: TimestampedLivePlatform,
  incoming: PlayRecord[]
): { merged: PlayRecord[]; addedCount: number } {
  const base = current.isDemo ? [] : current.records;
  switch (platform) {
    case 'apple_music':
      return mergeAppleMusicLiveRecords(base, incoming);
    case 'spotify':
      return mergeSpotifyLiveRecords(base, incoming);
  }
}
