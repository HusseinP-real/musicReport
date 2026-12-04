import { describe, expect, it } from 'vitest';
import { transformAppleMusicPayload } from '@/lib/apple-music/transform';
import { buildMusicReport, filterRecords, getEntityDetail } from '@/lib/music/analytics';
import { buildDemoRecords } from '@/lib/music/demoData';
import { mergeLiveSyncIntoDataset } from '@/lib/music/liveSync';
import type { PlayRecord, ReportFilter } from '@/lib/music/types';
import { transformNeteasePayload } from '@/lib/netease/transform';
import { transformSpotifyPayload } from '@/lib/spotify/transform';

const NOW = Date.UTC(2026, 11, 4, 12, 0, 0);
const DAY = 86_400_000;
const DEMO = buildDemoRecords();

function netease() {
  return transformNeteasePayload(
    {
      uid: '1',
      entries: [
        { playCount: 40, song: { id: 1, name: 'NE Song A', dt: 200_000, ar: [{ name: 'NE Artist' }], al: { name: 'NE Album' } } },
        { playCount: 10, song: { id: 2, name: 'NE Song B', dt: 180_000, ar: [{ name: 'NE Artist 2' }], al: { name: 'NE Album 2' } } },
      ],
      // Only Song A was played in the last 7 days (3 times).
      weekEntries: [
        { playCount: 3, song: { id: 1, name: 'NE Song A', dt: 200_000, ar: [{ name: 'NE Artist' }], al: { name: 'NE Album' } } },
      ],
    },
    { rankType: 'all', loginMethod: 'qr' },
    NOW
  ).records;
}

function spotify() {
  const track = (id: string, name: string, artist: string) => ({
    id,
    name,
    duration_ms: 200_000,
    artists: [{ name: artist }],
    album: { name: `${name} Album`, images: [] },
  });
  return transformSpotifyPayload(
    {
      profile: { id: 'u', display_name: 'U' },
      recentlyPlayed: [
        { track: track('s1', 'SP Song A', 'SP Artist'), played_at: new Date(NOW - 2 * DAY).toISOString() },
        { track: track('s1', 'SP Song A', 'SP Artist'), played_at: new Date(NOW - 3 * DAY).toISOString() },
        { track: track('s2', 'SP Song B', 'SP Artist 2'), played_at: new Date(NOW - 60 * DAY).toISOString() },
      ],
      topTracks: [],
      topArtists: [],
      savedTracksTotal: 0,
    } as Parameters<typeof transformSpotifyPayload>[0],
    'short_term',
    NOW
  ).records;
}

function appleMusic() {
  return transformAppleMusicPayload(
    {
      recentTracks: [
        { id: 'a1', type: 'songs', attributes: { name: 'AM Song A', artistName: 'AM Artist', albumName: 'AM Album', durationInMillis: 240_000 } },
        { id: 'a2', type: 'songs', attributes: { name: 'AM Song B', artistName: 'AM Artist', albumName: 'AM Album', durationInMillis: 240_000 } },
      ],
      heavyRotation: [],
      recentlyAdded: [],
      librarySongs: [],
    },
    'us',
    NOW
  ).records;
}

const demoTrackNames = new Set(DEMO.map((r) => r.trackName));
const ALL: ReportFilter = { range: 'all', source: 'all' };

function expectNoDemo(records: PlayRecord[]) {
  expect(records.length).toBeGreaterThan(0);
  for (const r of records) {
    expect(r.datasetId?.startsWith('demo')).toBe(false);
    expect(demoTrackNames.has(r.trackName)).toBe(false);
  }
}

describe('live sync replaces demo data', () => {
  it.each([
    ['netease', netease],
    ['spotify', spotify],
    ['apple_music', appleMusic],
  ] as const)('%s: first sync drops every demo record from the report', (platform, build) => {
    const incoming = build();
    const { merged } = mergeLiveSyncIntoDataset({ isDemo: true, records: DEMO }, platform, incoming);

    expectNoDemo(merged);
    expect(merged).toHaveLength(incoming.length);

    const report = buildMusicReport(merged, ALL, NOW);
    expect(report.totalPlays).toBe(incoming.length);
    expect(report.sourceBreakdown.map((s) => s.source)).toEqual([platform]);
    for (const list of [report.topTracks, report.topArtists, report.topAlbums]) {
      for (const item of list) expect(demoTrackNames.has(item.name)).toBe(false);
    }
  });

  it('later syncs from other platforms keep the first platform and still never bring demo back', () => {
    let state = { isDemo: true, records: DEMO };
    for (const [platform, build] of [
      ['netease', netease],
      ['spotify', spotify],
      ['apple_music', appleMusic],
    ] as const) {
      const { merged } = mergeLiveSyncIntoDataset(state, platform, build());
      state = { isDemo: false, records: merged };
    }
    expectNoDemo(state.records);
    const sources = new Set(state.records.map((r) => r.source));
    expect(sources).toEqual(new Set(['netease', 'spotify', 'apple_music']));
  });

  it('re-syncing NetEase replaces (not duplicates) its own records', () => {
    const first = mergeLiveSyncIntoDataset({ isDemo: true, records: DEMO }, 'netease', netease()).merged;
    const second = mergeLiveSyncIntoDataset({ isDemo: false, records: first }, 'netease', netease()).merged;
    expect(second).toHaveLength(first.length);
  });
});

describe('filters on real (live) data', () => {
  const ne = netease();
  const sp = spotify();
  const am = appleMusic();
  let records = mergeLiveSyncIntoDataset({ isDemo: true, records: DEMO }, 'netease', ne).merged;
  records = mergeLiveSyncIntoDataset({ isDemo: false, records }, 'spotify', sp).merged;
  records = mergeLiveSyncIntoDataset({ isDemo: false, records }, 'apple_music', am).merged;

  it('source filter isolates each platform', () => {
    for (const [source, expected] of [
      ['netease', ne.length],
      ['spotify', sp.length],
      ['apple_music', am.length],
    ] as const) {
      const filtered = filterRecords(records, { range: 'all', source }, NOW);
      expect(filtered).toHaveLength(expected);
      expect(filtered.every((r) => r.source === source)).toBe(true);
      expect(buildMusicReport(records, { range: 'all', source }, NOW).totalPlays).toBe(expected);
    }
  });

  it('30d only counts NetEase weekData plays, never cumulative history', () => {
    const neLast30 = filterRecords(records, { range: '30d', source: 'netease' }, NOW);
    expect(neLast30).toHaveLength(3);
    expect(neLast30.every((r) => r.trackName === 'NE Song A')).toBe(true);
    expect(neLast30.every((r) => r.playedAt >= NOW - 7 * DAY)).toBe(true);
  });

  it('Spotify uses real played_at timestamps for 30d / 90d', () => {
    expect(filterRecords(records, { range: '30d', source: 'spotify' }, NOW)).toHaveLength(2);
    expect(filterRecords(records, { range: '90d', source: 'spotify' }, NOW)).toHaveLength(3);
  });

  it('time ranges are nested: 30d ⊆ 90d ⊆ 1y ⊆ all', () => {
    const count = (range: ReportFilter['range']) => filterRecords(records, { range, source: 'all' }, NOW).length;
    expect(count('30d')).toBeLessThanOrEqual(count('90d'));
    expect(count('90d')).toBeLessThanOrEqual(count('1y'));
    expect(count('1y')).toBeLessThanOrEqual(count('all'));
    expect(count('all')).toBe(records.length);
  });

  it('Rankings detail uses the same filtered set as the ranked list', () => {
    const filter: ReportFilter = { range: '30d', source: 'all' };
    const report = buildMusicReport(records, filter, NOW);
    const entity = report.topTracks.find((t) => t.name === 'NE Song A');
    expect(entity).toBeDefined();
    const detail = getEntityDetail(filterRecords(records, filter, NOW), 'track', entity!);
    const detailPlays = detail.sources.reduce((acc, s) => acc + s.plays, 0);
    expect(detailPlays).toBe(entity!.playCount);
  });
});
