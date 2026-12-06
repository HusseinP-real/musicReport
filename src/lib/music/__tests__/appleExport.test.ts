import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import {
  buildAppleAlbumIndex,
  parseAppleDailyTracks,
  parseArchiveFiles,
  splitTrackDescription,
} from '@/lib/music/appleExport';
import { buildMusicReport, getEntityDetail } from '@/lib/music/analytics';
import { extractArchive } from '@/lib/music/archive';
import { creditedArtists } from '@/lib/music/trackKey';
import { parseMusicFile } from '@/lib/music/parsers';

const DAILY = [
  'Country,"Track Identifier","Media type","Date Played",Hours,"Play Duration Milliseconds","End Reason Type","Source Type","Play Count","Skip Count","Ignore For Recommendations","Track Reference","Track Description"',
  'Australia,111,AUDIO,20260310,"3, 5",600000,NATURAL_END_OF_TRACK,IPHONE,3,0,false,111,"Billy Joel - Piano Man"',
  'Australia,222,AUDIO,20260310,4,0,TRACK_SKIPPED_FORWARDS,IPHONE,0,1,false,222,"ABBA - I Still Have Faith In You"',
  'Australia,333,VIDEO,20260310,4,200000,NATURAL_END_OF_TRACK,IPHONE,1,0,false,333,"Someone - A Video"',
  'China,444,AUDIO,20250101,23,180000,NATURAL_END_OF_TRACK,ANDROID,1,0,false,444,"AC/DC - Back In Black - Remastered"',
].join('\n');

const LIBRARY = JSON.stringify([
  { Title: 'Piano Man', Artist: 'Billy Joel', Album: 'Piano Man (Legacy Edition)', 'Apple Music Track Identifier': 111 },
  { Title: 'Back In Black - Remastered', Artist: 'AC/DC', Album: 'Back In Black' },
]);

const PLAY_ACTIVITY = [
  '"Album Name","Container Artist Name","Event Start Timestamp","Event Type","Play Duration Milliseconds","Song Name","End Reason Type"',
  '"","Some Playlist Owner","2026-03-10T03:00:00Z","PLAY_START","","Piano Man",""',
  '"Piano Man","Some Playlist Owner","2026-03-10T03:00:00Z","PLAY_END","200000","Piano Man","NATURAL_END_OF_TRACK"',
  '"","","2026-03-10T03:01:00Z","LYRIC_DISPLAY","","Piano Man",""',
].join('\n');

describe('Apple Music Daily Tracks', () => {
  it('splits "Artist - Title" on the first separator only', () => {
    expect(splitTrackDescription('AC/DC - Back In Black - Remastered')).toEqual({ artist: 'AC/DC', title: 'Back In Black - Remastered' });
    expect(splitTrackDescription('No separator')).toEqual({ artist: '', title: 'No separator' });
  });

  it('turns play counts into timestamped plays in the listed UTC hours, skips into skip records, and drops video', () => {
    const res = parseAppleDailyTracks(DAILY, buildAppleAlbumIndex(LIBRARY));
    expect(res.source).toBe('apple_music');
    expect(res.records).toHaveLength(5);
    const skip = res.records.find((r) => r.skipped);
    expect(skip).toMatchObject({ trackName: 'I Still Have Faith In You', artistName: 'ABBA', msPlayed: 0 });
    expect(res.records.filter((r) => r.artistName === 'Someone')).toHaveLength(0);
    const piano = res.records.filter((r) => r.trackName === 'Piano Man');
    expect(piano).toHaveLength(3);
    expect(piano.every((r) => r.artistName === 'Billy Joel' && r.msPlayed === 200_000)).toBe(true);
    expect(piano.map((r) => new Date(r.playedAt).getUTCHours()).sort()).toEqual([3, 3, 5]);
    expect(piano.every((r) => r.albumName === 'Piano Man (Legacy Edition)')).toBe(true);
    const acdc = res.records.find((r) => r.artistName === 'AC/DC');
    expect(acdc?.trackName).toBe('Back In Black - Remastered');
    expect(acdc?.albumName).toBe('Back In Black'); // matched by title + artist
    expect(res.warnings).toEqual([]);
  });

  it('is detected by parseMusicFile and warns when there is no library', () => {
    const res = parseMusicFile('Apple Music - Play History Daily Tracks.csv', DAILY);
    expect(res.records).toHaveLength(5);
    expect(res.records[0].albumName).toBe('');
    expect(res.warnings).toEqual(['apple_no_library']);
  });
});

describe('Apple Music Play Activity (legacy / standalone)', () => {
  it('counts only PLAY_END rows and never uses the container artist', () => {
    const res = parseMusicFile('Apple Music Play Activity.csv', PLAY_ACTIVITY);
    expect(res.records).toHaveLength(1);
    expect(res.records[0].msPlayed).toBe(200_000);
    expect(res.records[0].artistName).toBe('未知艺人');
    expect(res.warnings).toEqual(['apple_no_artist']);
  });
});

describe('Apple export zip', () => {
  it('prefers Daily Tracks over Play Activity and uses the nested library for albums', () => {
    const inner = zipSync({ 'Apple Music Library Tracks.json': strToU8(LIBRARY) });
    const zip = zipSync({
      'Apple_Media_Services/Apple Music Activity/Apple Music - Play History Daily Tracks.csv': strToU8(DAILY),
      'Apple_Media_Services/Apple Music Activity/Apple Music Play Activity.csv': strToU8(PLAY_ACTIVITY),
      'Apple_Media_Services/Apple Music Activity/Apple Music Library Tracks.json.zip': inner,
      'Apple_Media_Services/Apple Media Services/Billing Information History.csv': strToU8('a,b\n1,2'),
    });
    const { files, issues } = extractArchive('Apple_Media_Services.zip', zip);
    expect(issues).toEqual([]);
    expect(files.map((f) => f.path.split('/').pop()).sort()).toEqual([
      'Apple Music - Play History Daily Tracks.csv',
      'Apple Music Library Tracks.json',
    ]);
    const parsed = parseArchiveFiles(files, parseMusicFile);
    expect(parsed).toHaveLength(1);
    const plays = parsed[0].result.records.filter((r) => !r.skipped);
    expect(plays).toHaveLength(4);
    expect(plays.every((r) => r.albumName)).toBe(true);
  });
});

describe('skips and joint credits in the report', () => {
  it('counts skip attempts in skip / completion rates but not as plays or time', () => {
    const res = parseAppleDailyTracks(DAILY, buildAppleAlbumIndex(LIBRARY));
    const report = buildMusicReport(res.records);
    expect(report.totalPlays).toBe(4);
    expect(report.totalMinutes).toBe(13); // 600 000 + 180 000 ms
    expect(report.skipRatePercent).toBe(20); // 1 skip out of 5 attempts
    expect(report.uniqueTracks).toBe(2); // the skip-only ABBA track is not ranked
    expect(report.topArtists.map((a) => a.name)).not.toContain('ABBA');
  });

  it('keeps a skip heard for 30 s or more as a play, and lowers the track completion rate', () => {
    const base = { trackName: 'Song', artistName: 'A', albumName: 'Al', source: 'spotify' as const };
    const report = buildMusicReport([
      { ...base, id: '1', playedAt: 1_000, msPlayed: 200_000 },
      { ...base, id: '2', playedAt: 2_000, msPlayed: 45_000, skipped: true },
      { ...base, id: '3', playedAt: 3_000, msPlayed: 5_000, skipped: true },
    ]);
    expect(report.totalPlays).toBe(2);
    expect(report.topTracks[0].playCount).toBe(2);
    expect(report.topTracks[0].completionRate).toBe(33); // 1 of 3 attempts finished
  });

  it('splits a joint credit only when every artist also appears on their own', () => {
    expect(creditedArtists('Charlie Puth & Jung Kook', new Set(['charlie puth', 'jung kook']))).toEqual([
      'Charlie Puth',
      'Jung Kook',
    ]);
    expect(creditedArtists('伍佰 & China Blue', new Set(['伍佰']))).toEqual(['伍佰 & China Blue']);
    expect(creditedArtists('AC/DC', new Set(['ac/dc']))).toEqual(['AC/DC']);

    const rec = (id: string, artistName: string) => ({
      id,
      trackName: `T${id}`,
      artistName,
      albumName: '',
      playedAt: Number(id) * 1000,
      msPlayed: 60_000,
      source: 'apple_music' as const,
    });
    const records = [rec('1', 'Charlie Puth'), rec('2', 'Jung Kook'), rec('3', 'Charlie Puth & Jung Kook'), rec('4', 'Simon & Garfunkel')];
    const report = buildMusicReport(records);
    const minutes = Object.fromEntries(report.topArtists.map((a) => [a.name, a.totalMinutes]));
    expect(minutes).toEqual({ 'Charlie Puth': 2, 'Jung Kook': 2, 'Simon & Garfunkel': 1 });

    const charlie = report.topArtists.find((a) => a.name === 'Charlie Puth')!;
    expect(getEntityDetail(records, 'artist', charlie).relatedTracks.map((t) => t.name).sort()).toEqual(['T1', 'T3']);
  });
});
