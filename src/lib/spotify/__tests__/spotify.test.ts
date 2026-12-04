import { afterEach, describe, expect, it } from 'vitest';
import { buildSpotifyPreviewSnapshot } from '@/lib/spotify/preview';
import { resolveSpotifyRedirectUri } from '@/lib/spotify/serverConfig';
import { mergeSpotifyLiveRecords, transformSpotifyPayload } from '@/lib/spotify/transform';

describe('Spotify preview snapshot builder', () => {
  it('builds a valid preview snapshot with hex colors and inline svg covers', () => {
    const now = 1_760_000_000_000;
    const snap = buildSpotifyPreviewSnapshot('short_term', now);

    expect(snap.syncedAt).toBe(now);
    expect(snap.isPreview).toBe(true);
    expect(snap.timeRange).toBe('short_term');
    expect(snap.topTracks.length).toBeGreaterThanOrEqual(6);
    expect(snap.topGenres.length).toBeGreaterThanOrEqual(3);

    for (const track of snap.topTracks) {
      expect(track.bgColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(track.artworkUrl).toMatch(/^data:image\/svg\+xml;utf8,/);
    }
  });

  it('varies track ordering and genre counts across time ranges', () => {
    const shortSnap = buildSpotifyPreviewSnapshot('short_term', 1000);
    const mediumSnap = buildSpotifyPreviewSnapshot('medium_term', 1000);
    const longSnap = buildSpotifyPreviewSnapshot('long_term', 1000);

    expect(shortSnap.topTracks[0].id).not.toBe(mediumSnap.topTracks[0].id);
    expect(mediumSnap.topTracks[0].id).not.toBe(longSnap.topTracks[0].id);
    expect(shortSnap.topGenres[0].name).not.toBe(longSnap.topGenres[0].name);
  });
});

describe('Spotify Web API payload transform & deduplication', () => {
  it('transforms profile, recent plays, top tracks, and genres into live snapshot and PlayRecords', () => {
    const now = 1_760_000_000_000;
    const { snapshot, records } = transformSpotifyPayload(
      {
        profile: {
          id: 'sp_user_1',
          display_name: 'Hussein',
          country: 'AU',
          product: 'premium',
        },
        recentlyPlayed: [
          {
            played_at: '2026-12-01T10:00:00.000Z',
            track: {
              id: 't1',
              name: 'After Hours',
              duration_ms: 361000,
              artists: [{ name: 'The Weeknd' }],
              album: {
                name: 'After Hours',
                images: [{ url: 'https://i.scdn.co/image/test.jpg' }],
              },
            },
          },
        ],
        topTracks: [
          {
            id: 't1',
            name: 'After Hours',
            duration_ms: 361000,
            artists: [{ name: 'The Weeknd' }],
            album: {
              name: 'After Hours',
              images: [{ url: 'https://i.scdn.co/image/test.jpg' }],
            },
          },
        ],
        topArtists: [
          { id: 'a1', name: 'The Weeknd', genres: ['canadian pop', 'r&b'] },
          { id: 'a2', name: 'Tomoko Aran', genres: ['city pop', 'r&b'] },
        ],
        savedTracksTotal: 420,
      },
      'medium_term',
      now
    );

    expect(snapshot.isPreview).toBe(false);
    expect(snapshot.displayName).toBe('Hussein');
    expect(snapshot.product).toBe('premium');
    expect(snapshot.savedTracksCount).toBe(420);
    expect(snapshot.topTracks[0].artworkUrl).toBe('https://i.scdn.co/image/test.jpg');
    expect(snapshot.topTracks[0].bgColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(snapshot.topGenres[0]).toEqual({ name: 'r&b', count: 2 });

    expect(records).toHaveLength(1);
    expect(records[0].source).toBe('spotify');
    expect(records[0].datasetId).toBe('live_spotify');
  });

  it('deduplicates overlapping Spotify live plays within 60 seconds', () => {
    const baseTime = 1_760_000_000_000;
    const existing = [
      {
        id: 'sp_1',
        trackName: 'After Hours',
        artistName: 'The Weeknd',
        albumName: 'After Hours',
        playedAt: baseTime,
        msPlayed: 361000,
        source: 'spotify' as const,
        datasetId: 'live_spotify',
      },
    ];
    const incoming = [
      {
        id: 'sp_dup',
        trackName: 'After Hours',
        artistName: 'The Weeknd',
        albumName: 'After Hours',
        playedAt: baseTime + 15_000,
        msPlayed: 361000,
        source: 'spotify' as const,
        datasetId: 'live_spotify',
      },
      {
        id: 'sp_new',
        trackName: 'Plastic Love',
        artistName: 'Mariya Takeuchi',
        albumName: 'Variety',
        playedAt: baseTime + 300_000,
        msPlayed: 295000,
        source: 'spotify' as const,
        datasetId: 'live_spotify',
      },
    ];

    const { merged, addedCount } = mergeSpotifyLiveRecords(existing, incoming);
    expect(addedCount).toBe(1);
    expect(merged).toHaveLength(2);
    expect(merged[0].trackName).toBe('Plastic Love');
  });
});

describe('Spotify redirect URI resolution', () => {
  const original = process.env.SPOTIFY_REDIRECT_URI;
  afterEach(() => {
    if (original === undefined) delete process.env.SPOTIFY_REDIRECT_URI;
    else process.env.SPOTIFY_REDIRECT_URI = original;
  });

  it('derives the callback from the request origin by default', () => {
    delete process.env.SPOTIFY_REDIRECT_URI;
    expect(resolveSpotifyRedirectUri('https://yoin.example')).toBe('https://yoin.example/api/spotify/callback');
  });

  it('uses the configured URI only when it matches the request origin', () => {
    process.env.SPOTIFY_REDIRECT_URI = 'http://127.0.0.1:3000/api/spotify/callback';
    expect(resolveSpotifyRedirectUri('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000/api/spotify/callback');
    // A dev value left in production env must not break the production sign-in.
    expect(resolveSpotifyRedirectUri('https://yoin.example')).toBe('https://yoin.example/api/spotify/callback');
  });
});
