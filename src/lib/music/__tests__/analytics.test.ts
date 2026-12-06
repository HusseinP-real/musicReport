import { describe, expect, it } from 'vitest';
import { buildMusicReport } from '@/lib/music/analytics';
import type { PlayRecord } from '@/lib/music/types';

describe('MusicReport analytics engine', () => {
  const day = 86_400_000;
  const baseNow = new Date(2026, 10, 10, 23, 0, 0).getTime();

  const sampleRecords: PlayRecord[] = [
    {
      id: '1',
      trackName: '山海',
      artistName: '草东没有派对',
      albumName: '丑奴儿',
      playedAt: new Date(2026, 10, 10, 23, 15).getTime(),
      msPlayed: 240_000,
      source: 'netease',
      skipped: false,
    },
    {
      id: '2',
      trackName: '山海',
      artistName: '草东没有派对',
      albumName: '丑奴儿',
      playedAt: new Date(2026, 10, 9, 23, 30).getTime(),
      msPlayed: 240_000,
      source: 'netease',
      skipped: false,
    },
    {
      id: '3',
      trackName: 'My Jinji',
      artistName: '落日飞车',
      albumName: 'JINJI KIKKO',
      playedAt: new Date(2026, 10, 8, 23, 45).getTime(),
      msPlayed: 300_000,
      source: 'spotify',
      skipped: false,
    },
    {
      id: '4',
      trackName: 'Nights',
      artistName: 'Frank Ocean',
      albumName: 'Blonde',
      playedAt: new Date(2026, 8, 1, 9, 0).getTime(),
      msPlayed: 180_000,
      source: 'apple_music',
      skipped: true,
    },
  ];

  it('computes accurate totals, streak, persona, and rankings', () => {
    const report = buildMusicReport(sampleRecords, { range: 'all', source: 'all' }, baseNow);

    expect(report.totalPlays).toBe(4);
    expect(report.totalMinutes).toBe(16); // (240+240+300+180)s = 960s = 16m
    expect(report.uniqueTracks).toBe(3);
    expect(report.uniqueArtists).toBe(3);
    expect(report.activeDays).toBe(4);
    expect(report.longestStreakDays).toBe(3); // Nov 8, 9, 10
    expect(report.topArtists[0].name).toBe('草东没有派对');
    expect(report.topTracks[0].name).toBe('山海');
    expect(report.highlights.repeatChampion?.trackName).toBe('山海');
    expect(report.highlights.peakHour).toBe(23);
    expect(report.persona.id).toBe('night_owl');
  });

  it('filters by time range and source accurately', () => {
    const recent = buildMusicReport(sampleRecords, { range: '30d', source: 'all' }, baseNow + 2 * day);
    expect(recent.totalPlays).toBe(3);

    const spotifyOnly = buildMusicReport(sampleRecords, { range: 'all', source: 'spotify' }, baseNow);
    expect(spotifyOnly.totalPlays).toBe(1);
    expect(spotifyOnly.topArtists[0].name).toBe('落日飞车');
  });

  it('filters strictly to 01/01/2026 - 31/12/2026 for 2026 year-end summary', () => {
    const boundaryRecords: PlayRecord[] = [
      {
        id: 'before_2026',
        trackName: 'Old Track',
        artistName: 'Artist A',
        albumName: 'Album A',
        playedAt: new Date(2025, 11, 31, 23, 59, 59).getTime(),
        msPlayed: 180_000,
        source: 'spotify',
      },
      {
        id: 'start_2026',
        trackName: 'Jan 1 Track',
        artistName: 'Artist B',
        albumName: 'Album B',
        playedAt: new Date(2026, 0, 1, 0, 0, 0).getTime(),
        msPlayed: 180_000,
        source: 'spotify',
      },
      {
        id: 'end_2026',
        trackName: 'Dec 31 Track',
        artistName: 'Artist B',
        albumName: 'Album B',
        playedAt: new Date(2026, 11, 31, 23, 59, 59).getTime(),
        msPlayed: 240_000,
        source: 'apple_music',
      },
      {
        id: 'after_2026',
        trackName: 'Future Track',
        artistName: 'Artist C',
        albumName: 'Album C',
        playedAt: new Date(2027, 0, 1, 0, 0, 0).getTime(),
        msPlayed: 180_000,
        source: 'spotify',
      },
    ];

    const report2026 = buildMusicReport(boundaryRecords, { range: '2026', source: 'all' });
    expect(report2026.totalPlays).toBe(2);
    expect(report2026.totalMinutes).toBe(7); // (180 + 240)s = 420s = 7m
    expect(report2026.topArtists[0].name).toBe('Artist B');
  });

  it('keeps plays with no known artist out of the artist ranking', () => {
    const at = new Date(2026, 5, 1, 12).getTime();
    const mk = (id: string, artistName: string): PlayRecord => ({
      id,
      trackName: `Song ${id}`,
      artistName,
      albumName: 'Album',
      playedAt: at,
      msPlayed: 200_000,
      source: 'apple_music',
      skipped: false,
    });
    const report = buildMusicReport(
      [mk('a', '未知艺人'), mk('b', '未知艺人'), mk('c', '未知艺人'), mk('d', 'Charlie Puth')],
      undefined,
      at
    );
    expect(report.totalPlays).toBe(4);
    expect(report.topTracks).toHaveLength(4);
    expect(report.topArtists.map((a) => a.name)).toEqual(['Charlie Puth']);
    expect(report.monthlyTrend[0].uniqueArtists).toBe(1);
  });
});
