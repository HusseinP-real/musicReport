import type { AppleMusicLiveSnapshot } from '@/lib/apple-music/types';
import { sanitizeArtworkIndex, type ArtworkIndex } from '@/lib/music/artwork';
import type { ImportedSourceMeta, PlayRecord } from '@/lib/music/types';
import type { NeteaseLiveSnapshot } from '@/lib/netease/types';
import type { SpotifyLiveSnapshot } from '@/lib/spotify/types';

export const BACKUP_FORMAT = 'musicreport-backup-v1' as const;

export interface PersistedBrowserState {
  isDemo: boolean;
  records: PlayRecord[];
  sources: ImportedSourceMeta[];
  appleMusicSnapshot: AppleMusicLiveSnapshot | null;
  spotifySnapshot: SpotifyLiveSnapshot | null;
  neteaseSnapshot: NeteaseLiveSnapshot | null;
  /** Cover / artist photo URLs keyed like RankedEntity keys. Optional for older saves. */
  artwork?: ArtworkIndex;
}

export interface MusicReportBackupBundle extends PersistedBrowserState {
  format: typeof BACKUP_FORMAT;
  exportedAt: number;
}

export function serializeBackupBundle(
  state: PersistedBrowserState,
  now = Date.now()
): string {
  const bundle: MusicReportBackupBundle = {
    format: BACKUP_FORMAT,
    exportedAt: now,
    isDemo: state.isDemo,
    records: state.records,
    sources: state.sources,
    appleMusicSnapshot: state.appleMusicSnapshot,
    spotifySnapshot: state.spotifySnapshot,
    neteaseSnapshot: state.neteaseSnapshot,
    artwork: state.artwork,
  };
  return JSON.stringify(bundle);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeOptionalSnapshot<T extends { syncedAt?: unknown }>(value: unknown): T | null {
  if (!isObjectRecord(value)) return null;
  if (typeof value.syncedAt !== 'number') return null;
  return value as unknown as T;
}

export function parseBackupBundle(rawJson: string): PersistedBrowserState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON backup file.');
  }

  if (!isObjectRecord(parsed) || parsed.format !== BACKUP_FORMAT) {
    throw new Error('Unsupported backup file format.');
  }
  if (!Array.isArray(parsed.records) || !Array.isArray(parsed.sources)) {
    throw new Error('Backup file is missing records or sources.');
  }

  const records = parsed.records.filter(
    (item): item is PlayRecord =>
      isObjectRecord(item) &&
      typeof item.trackName === 'string' &&
      typeof item.artistName === 'string' &&
      typeof item.playedAt === 'number' &&
      typeof item.msPlayed === 'number'
  );

  const sources = parsed.sources.filter(
    (item): item is ImportedSourceMeta =>
      isObjectRecord(item) &&
      typeof item.id === 'string' &&
      typeof item.fileName === 'string' &&
      typeof item.source === 'string'
  );

  return {
    isDemo: Boolean(parsed.isDemo) && records.length === 0,
    records,
    sources,
    appleMusicSnapshot: sanitizeOptionalSnapshot<AppleMusicLiveSnapshot>(
      parsed.appleMusicSnapshot
    ),
    spotifySnapshot: sanitizeOptionalSnapshot<SpotifyLiveSnapshot>(parsed.spotifySnapshot),
    neteaseSnapshot: sanitizeOptionalSnapshot<NeteaseLiveSnapshot>(parsed.neteaseSnapshot),
    artwork: sanitizeArtworkIndex(parsed.artwork),
  };
}
