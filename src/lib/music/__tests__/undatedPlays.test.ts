import { describe, expect, it } from 'vitest';
import { buildMusicReport, countUndatedExcludedPlays } from '@/lib/music/analytics';
import type { PlayAggregate, PlayRecord, ReportFilter } from '@/lib/music/types';

const NOW = new Date(2026, 11, 5, 12).getTime();
const DAY = 86_400_000;

function agg(partial: Partial<PlayAggregate> & Pick<PlayAggregate, 'plays' | 'from' | 'source'>): PlayAggregate {
  return {
    id: `a_${Math.random().toString(36).slice(2)}`,
    trackName: 'Song',
    artistName: 'Artist',
    albumName: 'Album',
    msPlayed: partial.plays * 200_000,
    to: NOW - 7 * DAY,
    datasetId: `live_${partial.source}`,
    ...partial,
  };
}

const AGGREGATES: PlayAggregate[] = [
  // NetEase first sync: cumulative history with unknown start + last 7 days.
  agg({ source: 'netease', plays: 120, from: null, trackName: 'Old Favourite' }),
  agg({ source: 'netease', plays: 8, from: NOW - 7 * DAY, to: NOW, trackName: 'This Week' }),
  // Apple Music first sync: untimed recents.
  agg({ source: 'apple_music', plays: 30, from: null, trackName: 'Apple Recent' }),
  // A dated delta between two NetEase syncs.
  agg({ source: 'netease', plays: 5, from: NOW - 40 * DAY, to: NOW - 20 * DAY, trackName: 'Between Syncs' }),
];

const RECORDS: PlayRecord[] = [
  {
    id: 'r1',
    trackName: 'Exact',
    artistName: 'Artist',
    albumName: 'Album',
    playedAt: NOW - 2 * DAY,
    msPlayed: 200_000,
    source: 'spotify',
  },
];

const f = (range: ReportFilter['range'], source: ReportFilter['source'] = 'all'): ReportFilter => ({ range, source });

describe('undated plays excluded from time-range views', () => {
  it('is zero for "all", where undated plays are included', () => {
    expect(countUndatedExcludedPlays(AGGREGATES, f('all'))).toBe(0);
    expect(countUndatedExcludedPlays(AGGREGATES, undefined)).toBe(0);
    const report = buildMusicReport(RECORDS, f('all'), NOW, AGGREGATES);
    expect(report.fidelity.undatedExcludedPlays).toBe(0);
    expect(report.totalPlays).toBe(1 + 120 + 8 + 30 + 5);
  });

  it('counts NetEase and Apple Music undated plays for 2026 / 1y / 90d / 30d', () => {
    for (const range of ['2026', '1y', '90d', '30d'] as const) {
      const report = buildMusicReport(RECORDS, f(range), NOW, AGGREGATES);
      expect(report.fidelity.undatedExcludedPlays).toBe(150);
    }
  });

  it('keeps dated aggregates in range and excludes only the undated ones', () => {
    // The between-syncs window starts 40 days ago: inside 90d, not inside 30d.
    expect(buildMusicReport(RECORDS, f('90d'), NOW, AGGREGATES).totalPlays).toBe(1 + 8 + 5);
    expect(buildMusicReport(RECORDS, f('30d'), NOW, AGGREGATES).totalPlays).toBe(1 + 8);
  });

  it('respects the source filter', () => {
    expect(countUndatedExcludedPlays(AGGREGATES, f('2026', 'netease'))).toBe(120);
    expect(countUndatedExcludedPlays(AGGREGATES, f('2026', 'apple_music'))).toBe(30);
    expect(countUndatedExcludedPlays(AGGREGATES, f('2026', 'spotify'))).toBe(0);
    expect(buildMusicReport(RECORDS, f('90d', 'netease'), NOW, AGGREGATES).fidelity.undatedExcludedPlays).toBe(120);
  });

  it('is zero when there are no undated aggregates', () => {
    const dated = AGGREGATES.filter((a) => a.from !== null);
    expect(buildMusicReport(RECORDS, f('2026'), NOW, dated).fidelity.undatedExcludedPlays).toBe(0);
  });
});
