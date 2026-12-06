import { describe, expect, it } from 'vitest';
import { buildMusicReport } from '@/lib/music/analytics';
import {
  buildDemoRecords,
  DEMO_REPLAY_SUMMARY,
  TOP_20_ARTISTS_2026,
  TOP_SONGS_2026,
} from '@/lib/music/demoData';

describe('Apple Music Replay 2026 demo dataset', () => {
  const records = buildDemoRecords();
  const report = buildMusicReport(records, { range: '2026', source: 'all' });

  it('produces exclusively apple_music records within Jan–Nov 2026', () => {
    expect(records.length).toBeGreaterThan(5000);
    expect(records.every((r) => r.source === 'apple_music')).toBe(true);
    expect(report.sourceBreakdown).toHaveLength(1);
    expect(report.sourceBreakdown[0].source).toBe('apple_music');
    expect(report.monthlyTrend.map((m) => m.monthKey)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
    ]);
  });

  it('matches all Top 20 Artists and exact minute totals', () => {
    const actualTop20 = report.topArtists.slice(0, 20).map((a) => ({
      artistName: a.name,
      minutes: a.totalMinutes,
    }));
    // Replay credits a duet to its first-listed artist only; the report credits every
    // artist, so Westlife also gets "Diana Ross & Westlife" (48 plays, 150 min).
    expect(actualTop20).toEqual(
      TOP_20_ARTISTS_2026.map((a) => (a.artistName === 'Westlife' ? { ...a, minutes: a.minutes + 150 } : a))
    );
  });

  it('matches all Top 100 Songs in exact rank order by both duration and plays', () => {
    const byDuration = report.topTracks.slice(0, 100);
    const byPlays = [...report.topTracks]
      .sort((a, b) => b.playCount - a.playCount || b.totalMs - a.totalMs)
      .slice(0, 100);

    expect(byDuration.map((t) => [t.name, t.subtitle, t.playCount])).toEqual(
      TOP_SONGS_2026.map((t) => [t.trackName, t.artistName, t.plays])
    );
    expect(byPlays.map((t) => [t.name, t.subtitle, t.playCount])).toEqual(
      TOP_SONGS_2026.map((t) => [t.trackName, t.artistName, t.plays])
    );
    expect(report.highlights.repeatChampion).toEqual({
      trackName: 'Piano Man',
      artistName: 'Billy Joel',
      playCount: 138,
    });
  });

  it('orders Top 3 Albums correctly and includes all 12 Replay albums', () => {
    // "Whatever's Clever!" tracks credited to "Charlie Puth & <feature>" fold into one album.
    expect(report.topAlbums.slice(0, 3).map((a) => `${a.name}::${a.subtitle}`)).toEqual([
      "Whatever's Clever!::Charlie Puth",
      'Day and Night::Carly Rae Jepsen',
      'Hurry Up Tomorrow (Video Edition)::The Weeknd',
    ]);

    const albumKeys = new Set(report.topAlbums.map((a) => `${a.name}::${a.subtitle}`));
    for (const album of DEMO_REPLAY_SUMMARY.topAlbumsReplay) {
      expect(albumKeys.has(`${album.albumName}::${album.artistName}`)).toBe(true);
    }
  });

  it('matches Jan–Nov 2026 monthly #1 artists and #1 songs', () => {
    for (const champ of DEMO_REPLAY_SUMMARY.monthlyChampions) {
      const monthRecords = records.filter((r) => {
        const d = new Date(r.playedAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        return key === champ.monthKey;
      });
      const sub = buildMusicReport(monthRecords);
      expect(sub.topArtists[0]?.name).toBe(champ.topArtist);
      const topSongByPlays = [...sub.topTracks].sort(
        (a, b) => b.playCount - a.playCount || b.totalMs - a.totalMs
      )[0];
      expect(topSongByPlays?.name).toBe(champ.topSong.trackName);
    }
  });

  it('exposes complete Replay 2026 summary metadata', () => {
    expect(DEMO_REPLAY_SUMMARY.topGenres).toHaveLength(5);
    expect(DEMO_REPLAY_SUMMARY.monthlyChampions).toHaveLength(11);
    expect(DEMO_REPLAY_SUMMARY.yearComparison).toHaveLength(3);
  });
});
