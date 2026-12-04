import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  CURRENT_SCHEMA_VERSION,
  migratePersistedState,
  parseBackupBundle,
  serializeBackupBundle,
  type PersistedBrowserState,
} from '@/lib/storage/backup';
import { buildSpotifyPreviewSnapshot } from '@/lib/spotify/preview';

describe('Local browser backup bundle serializer & parser', () => {
  it('round-trips records, sources, and live platform snapshots', () => {
    const state: PersistedBrowserState = {
      isDemo: false,
      records: [
        {
          id: 'rec_1',
          trackName: 'Midnight Pretenders',
          artistName: 'Tomoko Aran',
          albumName: 'Fuyu-Kukan',
          playedAt: 1_760_000_000_000,
          msPlayed: 240_000,
          source: 'spotify',
          datasetId: 'src_1',
        },
      ],
      sources: [
        {
          id: 'src_1',
          fileName: 'Streaming_History.json',
          source: 'spotify',
          detectedFormatLabel: 'Spotify Extended History',
          recordCount: 1,
          skippedRows: 0,
          importedAt: 1_760_000_001_000,
        },
      ],
      appleMusicSnapshot: null,
      spotifySnapshot: buildSpotifyPreviewSnapshot('short_term', 1_760_000_002_000),
      neteaseSnapshot: null,
    };

    const json = serializeBackupBundle(state, 1_760_000_005_000);
    const parsedRaw = JSON.parse(json) as { format: string; exportedAt: number };
    expect(parsedRaw.format).toBe(BACKUP_FORMAT);
    expect(parsedRaw.exportedAt).toBe(1_760_000_005_000);

    const restored = parseBackupBundle(json);
    expect(restored.isDemo).toBe(false);
    expect(restored.records).toHaveLength(1);
    expect(restored.records[0].trackName).toBe('Midnight Pretenders');
    expect(restored.sources).toHaveLength(1);
    expect(restored.spotifySnapshot?.displayName).toBe('Yoin Listener');
  });

  it('rejects malformed or unsupported backup files', () => {
    expect(() => parseBackupBundle('not json')).toThrow();
    expect(() => parseBackupBundle(JSON.stringify({ format: 'other', records: [] }))).toThrow();
  });

  it('migrates v1 saves: drops NetEase records with invented timestamps and asks for a re-sync', () => {
    const base = { albumName: 'x', msPlayed: 1, trackName: 't', artistName: 'a' };
    const { state, needsNeteaseResync } = migratePersistedState({
      isDemo: false,
      records: [
        { ...base, id: '1', playedAt: 1, source: 'spotify', datasetId: 'src_1' },
        { ...base, id: '2', playedAt: 2, source: 'netease', datasetId: 'live_netease' },
      ],
      sources: [],
      appleMusicSnapshot: null,
      spotifySnapshot: null,
      neteaseSnapshot: null,
    });
    expect(state.records.map((r) => r.id)).toEqual(['1']);
    expect(state.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(needsNeteaseResync).toBe(true);
  });

  it('round-trips NetEase count history and aggregates', () => {
    const restored = parseBackupBundle(
      serializeBackupBundle({
        isDemo: false,
        records: [],
        sources: [],
        appleMusicSnapshot: null,
        spotifySnapshot: null,
        neteaseSnapshot: null,
        neteaseHistory: [
          { takenAt: 5, hasAll: true, week: [], all: [{ id: '1', name: 'A', artist: 'B', album: 'C', durationMs: 1, count: 3 }] },
        ],
      })
    );
    expect(restored.isDemo).toBe(false);
    expect(restored.neteaseHistory?.[0].all[0].count).toBe(3);
    expect(migratePersistedState(restored).needsNeteaseResync).toBe(false);
  });
});
