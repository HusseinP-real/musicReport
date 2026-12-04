import type { AppleMusicLiveSnapshot } from '@/lib/apple-music/types';
import { sanitizeArtworkIndex, type ArtworkIndex } from '@/lib/music/artwork';
import type { ImportedSourceMeta, PlayAggregate, PlayRecord } from '@/lib/music/types';
import { sanitizeNeteaseHistory, type NeteaseCountSnapshot } from '@/lib/netease/history';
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
  /**
   * Data-model version. 1 (or missing) = NetEase stored as PlayRecords with invented
   * timestamps; 2 = NetEase stored as raw count snapshots + untimed plays as aggregates.
   */
  schemaVersion?: number;
  /** Raw NetEase count snapshots, one per sync. Plays are derived from these. */
  neteaseHistory?: NeteaseCountSnapshot[];
  /** Untimed plays that aren't derived from a snapshot history (Apple Music recents). */
  aggregates?: PlayAggregate[];
}

export const CURRENT_SCHEMA_VERSION = 2;

export function sanitizeAggregates(value: unknown): PlayAggregate[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (a): a is PlayAggregate =>
      isObjectRecord(a) &&
      typeof a.trackName === 'string' &&
      typeof a.artistName === 'string' &&
      typeof a.plays === 'number' &&
      typeof a.msPlayed === 'number' &&
      typeof a.to === 'number' &&
      (a.from === null || typeof a.from === 'number')
  );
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
    schemaVersion: CURRENT_SCHEMA_VERSION,
    neteaseHistory: state.neteaseHistory ?? [],
    aggregates: state.aggregates ?? [],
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

  const neteaseHistory = sanitizeNeteaseHistory(parsed.neteaseHistory);
  const aggregates = sanitizeAggregates(parsed.aggregates);
  const hasData = records.length > 0 || neteaseHistory.length > 0 || aggregates.length > 0;

  return {
    isDemo: Boolean(parsed.isDemo) && !hasData,
    records,
    sources,
    appleMusicSnapshot: sanitizeOptionalSnapshot<AppleMusicLiveSnapshot>(
      parsed.appleMusicSnapshot
    ),
    spotifySnapshot: sanitizeOptionalSnapshot<SpotifyLiveSnapshot>(parsed.spotifySnapshot),
    neteaseSnapshot: sanitizeOptionalSnapshot<NeteaseLiveSnapshot>(parsed.neteaseSnapshot),
    artwork: sanitizeArtworkIndex(parsed.artwork),
    schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
    neteaseHistory,
    aggregates,
  };
}

/**
 * Upgrade state saved by older app versions. v1 stored NetEase as PlayRecords with
 * invented timestamps; those are dropped (they'd double count once snapshots exist)
 * and the caller re-syncs NetEase to rebuild a real baseline.
 */
export function migratePersistedState(state: PersistedBrowserState): {
  state: PersistedBrowserState;
  needsNeteaseResync: boolean;
} {
  if ((state.schemaVersion ?? 1) >= CURRENT_SCHEMA_VERSION) {
    return { state, needsNeteaseResync: false };
  }
  const records = state.records.filter((r) => r.datasetId !== 'live_netease');
  const hadNetease = records.length !== state.records.length || Boolean(state.neteaseSnapshot);
  const sources = state.sources.filter((s) => s.id !== 'live_netease' || (state.neteaseHistory?.length ?? 0) > 0);
  return {
    state: {
      ...state,
      records,
      sources,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      neteaseHistory: state.neteaseHistory ?? [],
      aggregates: state.aggregates ?? [],
      isDemo: state.isDemo || (records.length === 0 && !(state.neteaseHistory?.length)),
    },
    needsNeteaseResync: hadNetease && !(state.neteaseHistory?.length),
  };
}
