import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ARTWORK_MISS_EPOCH,
  ARTWORK_MISS_TTL_MS,
  buildAlbumCoverFallback,
  collectArtworkLookups,
  emptyArtworkIndex,
  isAllowedArtworkUrl,
  mergeArtworkIndex,
  normalizeForMatch,
  primaryArtist,
  resolveArtwork,
  sanitizeArtworkIndex,
} from '@/lib/music/artwork';
import { parseBackupBundle, serializeBackupBundle } from '@/lib/storage/backup';
import { transformNeteasePayload } from '@/lib/netease/transform';
import { transformSpotifyPayload } from '@/lib/spotify/transform';

const NOW = 1_800_000_000_000;
const COVER = 'https://p3.music.126.net/abc==/1.jpg?param=300y300';
const PHOTO = 'https://i.scdn.co/image/artist300';

describe('artwork index helpers', () => {
  it('only allows https URLs from known music CDNs', () => {
    expect(isAllowedArtworkUrl(COVER)).toBe(true);
    expect(isAllowedArtworkUrl('https://is1-ssl.mzstatic.com/x/600x600bb.jpg')).toBe(true);
    expect(isAllowedArtworkUrl(PHOTO)).toBe(true);
    expect(isAllowedArtworkUrl('https://cdn-images.dzcdn.net/images/artist/a/1000x1000.jpg')).toBe(true);
    expect(isAllowedArtworkUrl('http://p3.music.126.net/a.jpg')).toBe(false);
    expect(isAllowedArtworkUrl('https://evil.example.com/a.jpg')).toBe(false);
    expect(isAllowedArtworkUrl('https://music.126.net.evil.com/a.jpg')).toBe(false);
    expect(isAllowedArtworkUrl('javascript:alert(1)')).toBe(false);
  });

  it('a known URL is never overwritten by a later miss', () => {
    let idx = mergeArtworkIndex(emptyArtworkIndex(), {
      artists: { Jay: { url: PHOTO, origin: 'spotify', checkedAt: NOW } },
    });
    idx = mergeArtworkIndex(idx, { artists: { Jay: { url: null, checkedAt: NOW + 1 } } });
    expect(idx.artists.Jay.url).toBe(PHOTO);
  });

  it('drops disallowed URLs when merging or loading a backup', () => {
    const idx = sanitizeArtworkIndex({
      albums: { 'A::B': { url: 'https://evil.example.com/x.jpg', checkedAt: NOW } },
    });
    expect(idx.albums['A::B'].url).toBeNull();
  });

  it('tracks fall back to their album cover; artists never borrow covers', () => {
    const idx = mergeArtworkIndex(emptyArtworkIndex(), {
      albums: { 'Album::Artist': { url: COVER, checkedAt: NOW } },
    });
    expect(resolveArtwork(idx, 'track', 'Song::Artist', 'Album::Artist')).toBe(COVER);
    expect(resolveArtwork(idx, 'album', 'Album::Artist')).toBe(COVER);
    expect(resolveArtwork(idx, 'artist', 'Artist')).toBeNull();
  });

  it('collects only missing / stale entities, routing tracks through their album', () => {
    const idx = mergeArtworkIndex(emptyArtworkIndex(), {
      artists: {
        Known: { url: PHOTO, checkedAt: NOW },
        RecentMiss: { url: null, checkedAt: NOW - 1000 },
        OldMiss: { url: null, checkedAt: NOW - ARTWORK_MISS_TTL_MS - 1 },
      },
    });
    const req = collectArtworkLookups(
      {
        artists: [{ name: 'Known' }, { name: 'RecentMiss' }, { name: 'OldMiss' }, { name: 'New' }],
        albums: [],
        tracks: [
          { name: 'T1', artist: 'A', album: 'Real Album' },
          { name: 'T2', artist: 'A', album: '未知专辑' },
          { name: 'T3', artist: 'A', album: 'A · 单曲集' },
        ],
      },
      idx,
      NOW
    );
    expect(req.artists).toEqual(['OldMiss', 'New']);
    expect(req.albums).toEqual([{ album: 'Real Album', artist: 'A' }]);
    expect(req.tracks).toEqual([
      { track: 'T2', artist: 'A' },
      { track: 'T3', artist: 'A' },
    ]);
  });

  it('normalizes names for matching and picks the primary artist', () => {
    expect(normalizeForMatch('1989 (Deluxe Edition)')).toBe(normalizeForMatch('1989'));
    expect(normalizeForMatch('ＡＢＣ')).toBe('abc');
    expect(primaryArtist('Taylor Swift, Ed Sheeran')).toBe('Taylor Swift');
    expect(primaryArtist('周杰伦 / 费玉清')).toBe('周杰伦');
    expect(primaryArtist('Drake feat. Rihanna')).toBe('Drake');
  });

  it('round-trips through the JSON backup file', () => {
    const artwork = mergeArtworkIndex(emptyArtworkIndex(), {
      artists: { Jay: { url: PHOTO, origin: 'spotify', checkedAt: NOW } },
    });
    const restored = parseBackupBundle(
      serializeBackupBundle({
        isDemo: false,
        records: [],
        sources: [],
        appleMusicSnapshot: null,
        spotifySnapshot: null,
        neteaseSnapshot: null,
        artwork,
      })
    );
    expect(restored.artwork?.artists.Jay.url).toBe(PHOTO);
  });
});

describe('live sync artwork', () => {
  it('NetEase sync yields album covers keyed like ranked entities, plus the profile avatar', () => {
    const { artwork, snapshot, counts } = transformNeteasePayload(
      {
        uid: '1',
        detail: { profile: { nickname: 'n', avatarUrl: 'http://p1.music.126.net/av.jpg' } },
        entries: [
          {
            playCount: 2,
            song: { id: 1, name: 'S', ar: [{ name: 'A' }, { name: 'B' }], al: { name: 'Al', picUrl: 'http://p1.music.126.net/c.jpg' } },
          },
        ],
      },
      { rankType: 'all', loginMethod: 'qr' },
      NOW
    );
    const r = { trackName: counts.all[0].name, artistName: counts.all[0].artist, albumName: counts.all[0].album };
    expect(artwork.tracks?.[`${r.trackName}::${r.artistName}`]?.url).toMatch(/^https:\/\/p1\.music\.126\.net\/c\.jpg/);
    expect(artwork.albums?.[`${r.albumName}::${r.artistName}`]?.url).toMatch(/^https:/);
    expect(snapshot.avatarUrl).toMatch(/^https:\/\/p1\.music\.126\.net\/av\.jpg/);
  });

  it('Spotify sync yields covers, primary-artist photos and the profile avatar', () => {
    const { artwork, snapshot, records } = transformSpotifyPayload(
      {
        profile: { id: 'u', images: [{ url: 'https://i.scdn.co/image/me', width: 300 }] },
        recentlyPlayed: [
          {
            played_at: new Date(NOW).toISOString(),
            track: {
              id: 't',
              name: 'Song',
              artists: [{ id: 'a1', name: 'Main' }, { id: 'a2', name: 'Guest' }],
              album: { name: 'Alb', images: [{ url: 'https://i.scdn.co/image/cover', width: 300 }] },
            },
          },
        ],
        topTracks: [],
        topArtists: [],
        savedTracksTotal: 0,
        artistDetails: [{ id: 'a1', name: 'Main', images: [{ url: PHOTO, width: 320 }] }],
      },
      'short_term',
      NOW
    );
    const r = records[0];
    expect(r.artistName).toBe('Main, Guest');
    expect(artwork.artists?.['Main, Guest']?.url).toBe(PHOTO);
    expect(artwork.artists?.Main?.url).toBe(PHOTO);
    expect(artwork.tracks?.['Song::Main, Guest']?.url).toBe('https://i.scdn.co/image/cover');
    expect(snapshot.avatarUrl).toBe('https://i.scdn.co/image/me');
  });
});

describe('server lookup matching (mocked upstreams)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    vi.doUnmock('@/lib/netease/weapi');
  });

  it('accepts only exact (normalized) name matches and ignores the NetEase default avatar', async () => {
    vi.doMock('@/lib/netease/weapi', () => ({
      weapiPost: vi.fn(async (_url: string, payload: { s: string; type: number }) => {
        if (payload.type === 100) {
          return {
            data: {
              code: 200,
              result: {
                artists: [
                  { name: 'Someone Else', picUrl: 'http://p3.music.126.net/wrong.jpg' },
                  { name: '周杰伦', alias: ['Jay Chou'], picUrl: 'http://p4.music.126.net/jay.jpg' },
                  { name: 'No Photo', picUrl: 'http://p3.music.126.net/x/5639395138885805.jpg' },
                ],
              },
            },
          };
        }
        return { data: { code: 200, result: {} } };
      }),
    }));
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ results: [] })));
    const { lookupArtistPhoto, lookupAlbumCover } = await import('@/lib/artwork/lookup');

    expect((await lookupArtistPhoto('Jay Chou')).url).toBe('https://p4.music.126.net/jay.jpg?param=300y300');
    expect((await lookupArtistPhoto('周杰伦, 费玉清')).url).toBe('https://p4.music.126.net/jay.jpg?param=300y300');
    expect((await lookupArtistPhoto('No Photo')).url).toBeNull();
    expect((await lookupArtistPhoto('Unknown Person')).url).toBeNull();
    expect((await lookupAlbumCover('Anything', 'Anyone')).url).toBeNull();
  });

  it('falls back to a Deezer artist photo when NetEase has no exact match', async () => {
    vi.doMock('@/lib/netease/weapi', () => ({
      weapiPost: vi.fn(async () => ({ data: { code: 200, result: { artists: [] } } })),
    }));
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const q = new URL(url).searchParams.get('q');
      const data =
        q === 'Carly Rae Jepsen'
          ? [
              { name: 'Carly Rae Jepsen Tribute', picture_xl: 'https://cdn-images.dzcdn.net/images/artist/wrong/1000x1000.jpg' },
              { name: 'Carly Rae Jepsen', picture_xl: 'https://cdn-images.dzcdn.net/images/artist/crj/1000x1000.jpg' },
            ]
          : [{ name: 'Faceless', picture_xl: 'https://cdn-images.dzcdn.net/images/artist//1000x1000.jpg' }];
      return new Response(JSON.stringify({ data }));
    });
    const { lookupArtistPhoto } = await import('@/lib/artwork/lookup');

    expect(await lookupArtistPhoto('Carly Rae Jepsen')).toEqual({
      url: 'https://cdn-images.dzcdn.net/images/artist/crj/1000x1000.jpg',
      origin: 'deezer',
    });
    // Deezer's blank placeholder is not a photo, and a clean "not found" is a real miss.
    expect(await lookupArtistPhoto('Faceless')).toEqual({ url: null, failed: false });
  });

  it('flags lookups as failed (not a miss) when every upstream errors', async () => {
    vi.doMock('@/lib/netease/weapi', () => ({
      weapiPost: vi.fn(async () => {
        throw new Error('risk control');
      }),
    }));
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const { lookupArtistPhoto, lookupAlbumCover } = await import('@/lib/artwork/lookup');

    expect(await lookupArtistPhoto('Anyone')).toEqual({ url: null, failed: true });
    expect(await lookupAlbumCover('Album', 'Anyone')).toEqual({ url: null, failed: true });
  });

  it('does not cache a miss when only one upstream errored', async () => {
    vi.doMock('@/lib/netease/weapi', () => ({
      weapiPost: vi.fn(async () => {
        throw new Error('risk control');
      }),
    }));
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ data: [], results: [] })));
    const { lookupArtistPhoto, lookupAlbumCover } = await import('@/lib/artwork/lookup');

    expect(await lookupArtistPhoto('Charlie Puth')).toEqual({ url: null, failed: true });
    expect(await lookupAlbumCover('CHARLIE', 'Charlie Puth')).toEqual({ url: null, failed: true });
  });
});

describe('artwork fallbacks across editions and stale misses', () => {
  it('lets a track borrow the cover of another edition of its album', () => {
    const index = mergeArtworkIndex(emptyArtworkIndex(), {
      albums: {
        'After Hours::The Weeknd': { url: COVER, checkedAt: NOW },
        '- (Deluxe)::Ed Sheeran': { url: PHOTO, checkedAt: NOW },
      },
    });
    const fallback = buildAlbumCoverFallback(index);
    expect(resolveArtwork(index, 'track', 'After Hours::The Weeknd', 'After Hours (Deluxe)::The Weeknd', fallback)).toBe(COVER);
    expect(resolveArtwork(index, 'album', 'After Hours - Single::The Weeknd & Someone', undefined, fallback)).toBe(COVER);
    // Names that normalize to nothing never match each other.
    expect(resolveArtwork(index, 'album', '+ (Deluxe)::Ed Sheeran', undefined, fallback)).toBeNull();
    expect(resolveArtwork(index, 'track', 'X::The Weeknd', 'Starboy::The Weeknd', fallback)).toBeNull();
  });

  it('retries misses cached before the miss epoch', () => {
    const index = mergeArtworkIndex(emptyArtworkIndex(), {
      artists: {
        Old: { url: null, checkedAt: ARTWORK_MISS_EPOCH - 1 },
        Fresh: { url: null, checkedAt: ARTWORK_MISS_EPOCH + 1 },
      },
    });
    const req = collectArtworkLookups(
      { artists: [{ name: 'Old' }, { name: 'Fresh' }], albums: [], tracks: [] },
      index,
      ARTWORK_MISS_EPOCH + 2
    );
    expect(req.artists).toEqual(['Old']);
  });
});
