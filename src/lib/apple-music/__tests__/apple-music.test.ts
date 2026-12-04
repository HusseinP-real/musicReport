import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { seedFromHex } from '@/design/palette';
import {
  inspectDeveloperTokenExpiry,
  normalizePrivateKey,
  signAppleMusicDeveloperToken,
} from '@/lib/apple-music/jwt';
import {
  formatArtworkUrl,
  deriveAppleRecentAggregates,
  mergeAppleMusicLiveRecords,
  transformAppleMusicPayload,
} from '@/lib/apple-music/transform';

describe('Apple Music ES256 JWT & Live Data Transform', () => {
  it('signs a verifiable ES256 developer token from .p8 PEM (including escaped newlines)', () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    });

    const rawPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const escapedPem = rawPem.replace(/\n/g, '\\n');

    expect(normalizePrivateKey(escapedPem)).toContain('-----BEGIN PRIVATE KEY-----');

    const nowSec = 1_764_000_000;
    const { token, expiresAt } = signAppleMusicDeveloperToken({
      teamId: 'TEAM123456',
      keyId: 'KEY9876543',
      privateKey: escapedPem,
      ttlSeconds: 7200,
      nowEpochSeconds: nowSec,
    });

    expect(expiresAt).toBe(nowSec + 7200);
    expect(inspectDeveloperTokenExpiry(token)).toBe(expiresAt);

    const [hB64, pB64, sB64] = token.split('.');
    const header = JSON.parse(Buffer.from(hB64, 'base64url').toString('utf8')) as {
      alg: string;
      kid: string;
    };
    const payload = JSON.parse(Buffer.from(pB64, 'base64url').toString('utf8')) as {
      iss: string;
      iat: number;
      exp: number;
    };

    expect(header).toEqual({ alg: 'ES256', kid: 'KEY9876543' });
    expect(payload).toEqual({ iss: 'TEAM123456', iat: nowSec, exp: expiresAt });

    const valid = crypto.verify(
      'sha256',
      Buffer.from(`${hB64}.${pB64}`, 'utf8'),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(sB64, 'base64url')
    );
    expect(valid).toBe(true);
  });

  it('transforms MusicKit API responses into snapshot and artwork URLs without inventing play times', () => {
    const url = formatArtworkUrl({ url: 'https://is1-ssl.mzstatic.com/image/thumb/{w}x{h}bb.jpg' }, 320);
    expect(url).toBe('https://is1-ssl.mzstatic.com/image/thumb/320x320bb.jpg');

    const now = Date.UTC(2026, 11, 1, 22, 0, 0);
    const { snapshot, records } = transformAppleMusicPayload(
      {
        recentTracks: [
          {
            id: 'trk_1',
            attributes: {
              name: 'First Love',
              artistName: '宇多田光',
              albumName: 'First Love',
              durationInMillis: 258_000,
              genreNames: ['J-Pop', 'Music'],
              artwork: {
                url: 'https://example.com/{w}x{h}.jpg',
                bgColor: '8a4fff',
              },
            },
          },
        ],
        heavyRotation: [
          {
            id: 'alb_1',
            type: 'albums',
            attributes: {
              name: 'Blonde',
              artistName: 'Frank Ocean',
              artwork: { url: 'https://example.com/{w}x{h}.jpg', bgColor: '1a3f2d' },
            },
          },
        ],
        recentlyAdded: [],
        librarySongs: [
          { attributes: { genreNames: ['J-Pop', 'Music'] } },
          { attributes: { genreNames: ['Electronic', 'Music'] } },
        ],
      },
      'jp',
      now
    );

    expect(snapshot.storefront).toBe('jp');
    expect(snapshot.recentTracks).toHaveLength(1);
    expect(snapshot.recentTracks[0].bgColor).toBe('#8a4fff');
    expect(snapshot.heavyRotation[0].artworkUrl).toBe('https://example.com/360x360bb.jpg'.replace('bb.jpg', '.jpg'));
    expect(snapshot.libraryStats.songCount).toBe(2);
    expect(snapshot.libraryStats.topGenres[0]).toEqual({ name: 'J-Pop', count: 2 });

    // No lastPlayedDate → no fake timestamped record; it becomes a windowed aggregate instead.
    expect(records).toHaveLength(0);
    expect(snapshot.recentTracks[0].playedAt).toBeNull();
    const aggs = deriveAppleRecentAggregates(null, snapshot);
    expect(aggs).toHaveLength(1);
    expect(aggs[0]).toMatchObject({ plays: 1, msPlayed: 258_000, from: null, to: now, source: 'apple_music' });
  });

  it('only counts recently-played items that are new since the previous sync', () => {
    const item = (id: string, name: string) => ({
      id,
      attributes: { name, artistName: 'A', albumName: 'Al', durationInMillis: 200_000 },
    });
    const empty = { heavyRotation: [], recentlyAdded: [], librarySongs: [] };
    const t1 = Date.UTC(2026, 11, 1);
    const t2 = Date.UTC(2026, 11, 2);
    const first = transformAppleMusicPayload({ ...empty, recentTracks: [item('b', 'B'), item('a', 'A')] }, 'us', t1).snapshot;
    const second = transformAppleMusicPayload(
      { ...empty, recentTracks: [item('d', 'D'), item('c', 'C'), item('b', 'B'), item('a', 'A')] },
      'us',
      t2
    ).snapshot;
    const aggs = deriveAppleRecentAggregates(first, second);
    expect(aggs.map((a) => a.trackName)).toEqual(['D', 'C']);
    expect(aggs.every((a) => a.from === t1 && a.to === t2)).toBe(true);
  });

  it('deduplicates overlapping Apple Music live plays within 4 hours while keeping new ones', () => {
    const t0 = Date.UTC(2026, 11, 1, 20, 0, 0);
    const existing = [
      {
        id: 'ex_1',
        trackName: 'First Love',
        artistName: '宇多田光',
        albumName: 'First Love',
        playedAt: t0,
        msPlayed: 258_000,
        source: 'apple_music' as const,
      },
    ];
    const incoming = [
      {
        id: 'inc_dup',
        trackName: 'First Love',
        artistName: '宇多田光',
        albumName: 'First Love',
        playedAt: t0 + 30 * 60_000, // within 4h window -> duplicate
        msPlayed: 258_000,
        source: 'apple_music' as const,
      },
      {
        id: 'inc_new',
        trackName: 'Automatic',
        artistName: '宇多田光',
        albumName: 'First Love',
        playedAt: t0 + 35 * 60_000,
        msPlayed: 311_000,
        source: 'apple_music' as const,
      },
    ];

    const { merged, addedCount } = mergeAppleMusicLiveRecords(existing, incoming);
    expect(addedCount).toBe(1);
    expect(merged).toHaveLength(2);
  });

  it('derives ExpressiveSeed from artwork bgColor hex', () => {
    const seed = seedFromHex('#ff3b30', 'Blonde');
    expect(seed.key).toBe('artwork:Blonde');
    expect(seed.h).toBeGreaterThanOrEqual(0);
    expect(seed.h).toBeLessThan(360);
  });
});
