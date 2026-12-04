import { describe, expect, it } from 'vitest';
import { buildMusicReport, filterAggregates } from '@/lib/music/analytics';
import { normalizeTitle, normalizeTrackKey, primaryArtist } from '@/lib/music/trackKey';
import type { PlayAggregate, PlayRecord } from '@/lib/music/types';

describe('cross-platform track identity', () => {
  it('folds platform-specific spellings of the same song onto one key', () => {
    const key = normalizeTrackKey('Blinding Lights', 'The Weeknd');
    expect(normalizeTrackKey('Blinding Lights - Remastered 2020', 'The Weeknd, Rosalía')).toBe(key);
    expect(normalizeTrackKey('Blinding Lights (feat. Rosalía)', 'The Weeknd & Rosalía')).toBe(key);
    expect(normalizeTrackKey('BLINDING  LIGHTS', 'the weeknd / Rosalía')).toBe(key);
  });

  it('keeps genuinely different versions apart', () => {
    expect(normalizeTitle('山海 (Live)')).not.toBe(normalizeTitle('山海'));
    expect(normalizeTitle('Song - Acoustic')).not.toBe(normalizeTitle('Song'));
  });

  it('normalizes full-width characters and Chinese artist separators', () => {
    expect(primaryArtist('周杰伦、费玉清')).toBe('周杰伦');
    expect(normalizeTitle('Ｈｅｌｌｏ')).toBe('hello');
  });
});

describe('analytics with exact records + windowed aggregates', () => {
  const NOW = Date.UTC(2026, 11, 4, 12);
  const DAY = 86_400_000;
  const rec = (i: number, ts: number): PlayRecord => ({
    id: `r${i}`,
    trackName: 'Blinding Lights',
    artistName: 'The Weeknd',
    albumName: 'After Hours',
    playedAt: ts,
    msPlayed: 200_000,
    source: 'spotify',
  });
  const agg = (plays: number, from: number | null, to: number): PlayAggregate => ({
    id: `a${plays}_${to}`,
    trackName: 'Blinding Lights (feat. Rosalía)',
    artistName: 'The Weeknd / Rosalía',
    albumName: 'After Hours',
    plays,
    msPlayed: plays * 200_000,
    from,
    to,
    source: 'netease',
    datasetId: 'live_netease',
  });

  const records = [rec(1, NOW - DAY), rec(2, NOW - 2 * DAY)];
  const aggregates = [agg(100, null, NOW - 40 * DAY), agg(6, NOW - 7 * DAY, NOW)];

  it('merges the same song across Spotify and NetEase into one ranked entry', () => {
    const report = buildMusicReport(records, { range: 'all', source: 'all' }, NOW, aggregates);
    expect(report.totalPlays).toBe(108);
    expect(report.topTracks).toHaveLength(1);
    expect(report.topTracks[0]).toMatchObject({ name: 'Blinding Lights', playCount: 108 });
    expect(report.topTracks[0].sources.sort()).toEqual(['netease', 'spotify']);
  });

  it('only counts aggregates whose whole window fits the range', () => {
    expect(filterAggregates(aggregates, { range: '30d', source: 'all' }, NOW)).toHaveLength(1);
    expect(buildMusicReport(records, { range: '30d', source: 'all' }, NOW, aggregates).totalPlays).toBe(8);
  });

  it('keeps time-of-day metrics to exact plays and reports fidelity', () => {
    const report = buildMusicReport(records, { range: 'all', source: 'all' }, NOW, aggregates);
    expect(report.hourlyDistribution.reduce((acc, h) => acc + h.playCount, 0)).toBe(2);
    expect(report.activeDays).toBe(2);
    expect(report.fidelity).toMatchObject({ exactPlays: 2, approxPlays: 106, exactSharePercent: 2, hasTimeOfDay: false });
  });

  it('spreads bounded windows across the months they cover', () => {
    const start = new Date(2026, 9, 25).getTime();
    const end = new Date(2026, 10, 4).getTime(); // 7 days in Oct, 3 in Nov
    const report = buildMusicReport([], undefined, NOW, [agg(10, start, end)]);
    expect(report.monthlyTrend.map((m) => [m.monthKey, m.playCount])).toEqual([
      ['2026-10', 7],
      ['2026-11', 3],
    ]);
  });
});
