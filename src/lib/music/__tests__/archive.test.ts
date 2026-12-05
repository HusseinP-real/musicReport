import { describe, expect, it } from 'vitest';
import { gzipSync, strToU8, zipSync } from 'fflate';
import { extractArchive, isArchiveFileName, isKnownHistoryPath } from '@/lib/music/archive';
import { parseMusicFile } from '@/lib/music/parsers';

const SPOTIFY_JSON = JSON.stringify([
  {
    ts: '2025-03-01T10:00:00Z',
    ms_played: 200_000,
    master_metadata_track_name: 'Song A',
    master_metadata_album_artist_name: 'Artist A',
    master_metadata_album_album_name: 'Album A',
  },
]);

/** Builds a minimal ustar archive. */
function makeTar(files: Record<string, string>): Uint8Array {
  const blocks: Uint8Array[] = [];
  for (const [name, content] of Object.entries(files)) {
    const body = strToU8(content);
    const header = new Uint8Array(512);
    header.set(strToU8(name), 0);
    header.set(strToU8(body.length.toString(8).padStart(11, '0')), 124);
    header[156] = '0'.charCodeAt(0);
    header.set(strToU8('ustar'), 257);
    blocks.push(header);
    const padded = new Uint8Array(Math.ceil(body.length / 512) * 512);
    padded.set(body);
    blocks.push(padded);
  }
  blocks.push(new Uint8Array(1024));
  const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let offset = 0;
  for (const b of blocks) {
    out.set(b, offset);
    offset += b.length;
  }
  return out;
}

describe('archive extraction', () => {
  it('recognises archive names and known history paths', () => {
    expect(isArchiveFileName('my_spotify_data.zip')).toBe(true);
    expect(isArchiveFileName('takeout-001.tgz')).toBe(true);
    expect(isArchiveFileName('export.rar')).toBe(true);
    expect(isArchiveFileName('history.json')).toBe(false);
    expect(isKnownHistoryPath('Spotify Extended Streaming History/Streaming_History_Audio_2024.json')).toBe(true);
    expect(isKnownHistoryPath('Spotify Extended Streaming History/Streaming_History_Video_2024.json')).toBe(false);
    expect(isKnownHistoryPath('Takeout/YouTube and YouTube Music/history/watch-history.json')).toBe(true);
    expect(isKnownHistoryPath('Apple Music Activity/Apple Music Play Activity.csv')).toBe(true);
  });

  it('extracts only history files from a Spotify zip', () => {
    const zip = zipSync({
      'Spotify Extended Streaming History/Streaming_History_Audio_2025.json': strToU8(SPOTIFY_JSON),
      'Spotify Extended Streaming History/Streaming_History_Video_2025.json': strToU8('[]'),
      'Spotify Account Data/Userdata.json': strToU8('{"username":"x"}'),
      '__MACOSX/._Streaming_History_Audio_2025.json': strToU8('junk'),
    });
    const { files, issues } = extractArchive('my_spotify_data.zip', zip);
    expect(issues).toEqual([]);
    expect(files.map((f) => f.path)).toEqual([
      'my_spotify_data.zip/Spotify Extended Streaming History/Streaming_History_Audio_2025.json',
    ]);
    const parsed = parseMusicFile(files[0].path, files[0].text);
    expect(parsed.source).toBe('spotify');
    expect(parsed.records).toHaveLength(1);
  });

  it('recurses into nested zips (Apple privacy export)', () => {
    const csv = 'Song Name,Artist Name,Event Start Timestamp,Play Duration Milliseconds\nTrack,Band,2025-01-01T00:00:00Z,180000\n';
    const inner = zipSync({
      'Apple_Media_Services/Apple Music Activity/Apple Music Play Activity.csv': strToU8(csv),
      'Apple_Media_Services/Other/Account.csv': strToU8('a,b\n1,2\n'),
    });
    const outer = zipSync({ 'Apple Media Services information/Apple_Media_Services.zip': inner, 'README.txt': strToU8('hi') });
    const { files } = extractArchive('privacy.zip', outer);
    expect(files).toHaveLength(1);
    expect(files[0].path).toMatch(/Apple Music Play Activity\.csv$/);
    expect(parseMusicFile(files[0].path, files[0].text).source).toBe('apple_music');
  });

  it('reads Google Takeout .tgz archives', () => {
    const tar = makeTar({
      'Takeout/YouTube and YouTube Music/history/watch-history.json': '[]',
      'Takeout/archive_browser.html': '<html></html>',
    });
    const { files, issues } = extractArchive('takeout.tgz', gzipSync(tar));
    expect(issues).toEqual([]);
    expect(files.map((f) => f.path)).toEqual([
      'takeout.tgz/Takeout/YouTube and YouTube Music/history/watch-history.json',
    ]);
  });

  it('falls back to every data file when nothing is recognised', () => {
    const zip = zipSync({ 'my-plays.csv': strToU8('title,artist\nA,B\n'), 'notes.txt': strToU8('x') });
    const { files } = extractArchive('custom.zip', zip);
    expect(files.map((f) => f.path)).toEqual(['custom.zip/my-plays.csv']);
  });

  it('reports unsupported, corrupt and empty archives', () => {
    expect(extractArchive('export.rar', strToU8('Rar!')).issues[0].kind).toBe('unsupported');
    expect(extractArchive('broken.zip', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2])).issues[0].kind).toBe('corrupt');
    expect(extractArchive('empty.zip', zipSync({ 'a.txt': strToU8('x') })).issues[0].kind).toBe('empty');
  });
});
