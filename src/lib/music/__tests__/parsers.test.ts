import { describe, expect, it } from 'vitest';
import { generateSampleExport, parseCsv, parseMusicFile } from '@/lib/music/parsers';

describe('Music history parsers', () => {
  it('parses RFC-4180 CSV with BOM, quoted commas, and escaped quotes', () => {
    const csv = '\uFEFFSong Name,Artist Name,Album Name\n"Hello, ""World""","Artist, A","Album 1"\n';
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(['Hello, "World"', 'Artist, A', 'Album 1']);
  });

  it('detects and parses Spotify Extended Streaming History JSON', () => {
    const json = JSON.stringify([
      {
        ts: '2026-10-01T14:20:00Z',
        ms_played: 215000,
        master_metadata_track_name: 'My Jinji',
        master_metadata_album_artist_name: '落日飞车',
        master_metadata_album_album_name: 'JINJI KIKKO',
        skipped: false,
      },
      {
        ts: '2026-10-01T14:24:00Z',
        ms_played: 500,
        master_metadata_track_name: null,
        master_metadata_album_artist_name: null,
        master_metadata_album_album_name: null,
      },
    ]);

    const res = parseMusicFile('Streaming_History_Audio_2026.json', json);
    expect(res.source).toBe('spotify');
    expect(res.records).toHaveLength(1);
    expect(res.skippedRows).toBe(1);
    expect(res.records[0].trackName).toBe('My Jinji');
    expect(res.records[0].artistName).toBe('落日飞车');
  });

  it('detects and parses Spotify Account Data JSON', () => {
    const json = JSON.stringify([
      {
        endTime: '2026-09-12 21:15',
        artistName: 'Radiohead',
        trackName: 'Nude',
        msPlayed: 255000,
      },
    ]);
    const res = parseMusicFile('StreamingHistory0.json', json);
    expect(res.source).toBe('spotify');
    expect(res.records).toHaveLength(1);
    expect(res.records[0].trackName).toBe('Nude');
    expect(res.records[0].msPlayed).toBe(255000);
  });

  it('detects and parses Apple Music Play Activity CSV', () => {
    const csv = [
      'Song Name,Artist Name,Album Name,Event Start Timestamp,Play Duration Milliseconds,End Reason Type',
      '"Nights","Frank Ocean","Blonde","2026-10-10T23:10:00Z",307000,NATURAL_END_OF_TRACK',
      '"Short Skip","Frank Ocean","Blonde","2026-10-10T23:16:00Z",400,TRACK_SKIPPED_FORWARDS',
    ].join('\n');

    const res = parseMusicFile('Apple Music Play Activity.csv', csv);
    expect(res.source).toBe('apple_music');
    expect(res.records).toHaveLength(1);
    expect(res.skippedRows).toBe(1);
    expect(res.records[0].albumName).toBe('Blonde');
  });

  it('parses NetEase JSON and Chinese CSV exports including playCount expansion', () => {
    const neteaseCsv = [
      '歌曲名,歌手,专辑,播放时间,时长,播放次数',
      '大风吹,草东没有派对,丑奴儿,2026-11-01T22:00:00Z,248000,3',
    ].join('\n');

    const res = parseMusicFile('netease_export.csv', neteaseCsv);
    expect(res.source).toBe('netease');
    expect(res.records).toHaveLength(3);
    expect(res.records[0].trackName).toBe('大风吹');
  });

  it('handles malformed JSON gracefully', () => {
    const res = parseMusicFile('broken.json', '{ invalid json');
    expect(res.records).toHaveLength(0);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('generates valid sample exports for all 3 platforms', () => {
    for (const plat of ['spotify', 'apple_music', 'netease'] as const) {
      const sample = generateSampleExport(plat);
      const parsed = parseMusicFile(sample.fileName, sample.content);
      expect(parsed.source).toBe(plat);
      expect(parsed.records.length).toBeGreaterThan(0);
    }
  });
});
