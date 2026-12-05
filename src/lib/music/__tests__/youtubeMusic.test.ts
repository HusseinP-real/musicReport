import { describe, expect, it } from 'vitest';
import { buildMusicReport } from '@/lib/music/analytics';
import { parseMusicFile } from '@/lib/music/parsers';
import {
  YOUTUBE_MUSIC_ASSUMED_MS,
  cleanYoutubeArtist,
  cleanYoutubeTitle,
  parseTakeoutDate,
} from '@/lib/music/youtubeMusic';

const TAKEOUT_JSON = JSON.stringify([
  {
    header: 'YouTube Music',
    title: 'Watched Plastic Love',
    titleUrl: 'https://music.youtube.com/watch?v=abc',
    subtitles: [{ name: 'Mariya Takeuchi - Topic', url: 'https://www.youtube.com/channel/x' }],
    time: '2025-06-01T12:00:00.000Z',
    products: ['YouTube'],
  },
  {
    header: 'YouTube',
    title: 'Watched Some Vlog',
    titleUrl: 'https://www.youtube.com/watch?v=vlog',
    subtitles: [{ name: 'Vlogger' }],
    time: '2025-06-01T13:00:00.000Z',
    products: ['YouTube'],
  },
  {
    header: 'YouTube Music',
    title: 'Watched https://music.youtube.com/watch?v=deleted',
    titleUrl: 'https://music.youtube.com/watch?v=deleted',
    time: '2025-06-01T14:00:00.000Z',
    products: ['YouTube'],
  },
]);

const TAKEOUT_HTML = `<html><body><div class="mdl-grid">
<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">YouTube Music<br></p></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">Watched&nbsp;<a href="https://music.youtube.com/watch?v=abc">Ride on Time</a><br><a href="https://www.youtube.com/channel/y">Tatsuro Yamashita - Topic</a><br>Jun 1, 2025, 12:00:00 PM UTC<br></div></div></div>
<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">YouTube<br></p></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">Watched&nbsp;<a href="https://www.youtube.com/watch?v=v">Cooking &amp; Stuff</a><br><a href="https://www.youtube.com/channel/z">Chef</a><br>Jun 1, 2025, 1:00:00 PM UTC<br></div></div></div>
</div></body></html>`;

describe('YouTube Music (Google Takeout)', () => {
  it('cleans titles and artist channel names', () => {
    expect(cleanYoutubeTitle('Watched Plastic Love')).toBe('Plastic Love');
    expect(cleanYoutubeTitle('已观看 晴天')).toBe('晴天');
    expect(cleanYoutubeTitle('夜に駆ける を視聴しました')).toBe('夜に駆ける');
    expect(cleanYoutubeArtist('YOASOBI - Topic')).toBe('YOASOBI');
    expect(cleanYoutubeArtist('Official Channel')).toBe('Official Channel');
  });

  it('parses localized Takeout HTML dates', () => {
    expect(parseTakeoutDate('Jun 1, 2025, 12:00:00 PM UTC')).toBe(Date.UTC(2025, 5, 1, 12));
    expect(parseTakeoutDate('2025年6月1日 12:00:00 JST')).toBe(new Date(2025, 5, 1, 12).getTime());
    expect(Number.isNaN(parseTakeoutDate('not a date'))).toBe(true);
  });

  it('keeps only YouTube Music plays from watch-history.json', () => {
    const result = parseMusicFile('watch-history.json', TAKEOUT_JSON);
    expect(result.source).toBe('youtube_music');
    expect(result.records).toHaveLength(1);
    expect(result.skippedRows).toBe(2);
    expect(result.records[0]).toMatchObject({
      trackName: 'Plastic Love',
      artistName: 'Mariya Takeuchi',
      playedAt: Date.UTC(2025, 5, 1, 12),
      msPlayed: YOUTUBE_MUSIC_ASSUMED_MS,
      source: 'youtube_music',
    });
  });

  it('parses watch-history.html', () => {
    const result = parseMusicFile('watch-history.html', TAKEOUT_HTML);
    expect(result.source).toBe('youtube_music');
    expect(result.records).toHaveLength(1);
    expect(result.skippedRows).toBe(1);
    expect(result.records[0]).toMatchObject({
      trackName: 'Ride on Time',
      artistName: 'Tatsuro Yamashita',
      playedAt: Date.UTC(2025, 5, 1, 12),
    });
  });

  it('counts album-less plays for tracks and artists but not albums', () => {
    const { records } = parseMusicFile('watch-history.json', TAKEOUT_JSON);
    const report = buildMusicReport(records, { range: 'all', source: 'all' }, Date.UTC(2025, 6, 1));
    expect(report.topTracks[0]?.name).toBe('Plastic Love');
    expect(report.topArtists[0]?.name).toBe('Mariya Takeuchi');
    expect(report.topAlbums).toHaveLength(0);
  });
});
