import { describe, expect, it } from 'vitest';
import { filterRecords } from '@/lib/music/analytics';
import { buildNeteasePreviewSnapshot } from '@/lib/netease/preview';
import { replaceNeteaseLiveRecords, transformNeteasePayload } from '@/lib/netease/transform';

describe('NetEase Cloud Music preview snapshot builder', () => {
  it('builds a valid preview snapshot with hex colors, svg covers, and custom uid', () => {
    const now = 1_760_000_000_000;
    const snap = buildNeteasePreviewSnapshot(
      {
        rankType: 'week',
        loginMethod: 'cookie',
        uid: '99887766',
        nickname: '测试云村账号',
      },
      now
    );

    expect(snap.syncedAt).toBe(now);
    expect(snap.isPreview).toBe(true);
    expect(snap.uid).toBe('99887766');
    expect(snap.nickname).toBe('测试云村账号');
    expect(snap.loginMethod).toBe('cookie');
    expect(snap.rankType).toBe('week');
    expect(snap.topTracks.length).toBeGreaterThanOrEqual(6);

    for (const item of snap.topTracks) {
      expect(item.bgColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(item.artworkUrl).toMatch(/^data:image\/svg\+xml;utf8,/);
      expect(item.playCount).toBeGreaterThan(0);
    }
  });

  it('scales play counts higher for all-time ranking vs weekly ranking', () => {
    const weekSnap = buildNeteasePreviewSnapshot({ rankType: 'week' }, 1000);
    const allSnap = buildNeteasePreviewSnapshot({ rankType: 'all' }, 1000);

    expect(allSnap.topTracks[0].playCount).toBeGreaterThan(weekSnap.topTracks[0].playCount);
    expect(weekSnap.topTracks[0].playCount).toBeGreaterThanOrEqual(weekSnap.topTracks[1].playCount);
    expect(allSnap.topTracks[0].playCount).toBeGreaterThanOrEqual(allSnap.topTracks[1].playCount);
  });
});

describe('NetEase Cloud Music API payload transform & replacement', () => {
  it('transforms user detail and Top 100 record entries into snapshot and PlayRecords', () => {
    const now = 1_760_000_000_000;
    const { snapshot, records } = transformNeteasePayload(
      {
        uid: '32953014',
        detail: {
          level: 8,
          listenSongs: 9876,
          profile: {
            nickname: '余韻云村听众',
            vipType: 11,
          },
        },
        entries: [
          {
            playCount: 5,
            song: {
              id: 1001,
              name: '山海',
              dt: 251000,
              ar: [{ name: '草东没有派对' }],
              al: { name: '丑奴儿', picUrl: 'http://p1.music.126.net/cover.jpg' },
            },
          },
        ],
      },
      { rankType: 'week', loginMethod: 'cookie' },
      now
    );

    expect(snapshot.isPreview).toBe(false);
    expect(snapshot.nickname).toBe('余韻云村听众');
    expect(snapshot.vipLabel).toBe('黑胶 VIP');
    expect(snapshot.level).toBe(8);
    expect(snapshot.topTracks[0].artworkUrl).toBe('https://p1.music.126.net/cover.jpg?param=320y320');
    expect(snapshot.topTracks[0].bgColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(records).toHaveLength(5);
    expect(records[0].source).toBe('netease');
    expect(records[0].datasetId).toBe('live_netease');
  });

  it('replaces previous live_netease records while preserving other sources', () => {
    const existing = [
      {
        id: 'sp_keep',
        trackName: 'After Hours',
        artistName: 'The Weeknd',
        albumName: 'After Hours',
        playedAt: 1000,
        msPlayed: 200000,
        source: 'spotify' as const,
        datasetId: 'src_spotify',
      },
      {
        id: 'ne_old',
        trackName: 'Old Track',
        artistName: 'Old Artist',
        albumName: 'Old Album',
        playedAt: 2000,
        msPlayed: 200000,
        source: 'netease' as const,
        datasetId: 'live_netease',
      },
    ];
    const incoming = [
      {
        id: 'ne_new',
        trackName: '山海',
        artistName: '草东没有派对',
        albumName: '丑奴儿',
        playedAt: 3000,
        msPlayed: 251000,
        source: 'netease' as const,
        datasetId: 'live_netease',
      },
    ];

    const { merged, addedCount } = replaceNeteaseLiveRecords(existing, incoming);
    expect(addedCount).toBe(1);
    expect(merged.map((r) => r.id)).toEqual(['ne_new', 'sp_keep']);
  });

  it('preserves high play counts (>120) and places historical all-time plays strictly older than 30d when weekEntries is empty', () => {
    const now = 1_760_000_000_000;
    const { records } = transformNeteasePayload(
      {
        uid: '32953014',
        entries: [
          {
            playCount: 350,
            song: {
              id: 2002,
              name: '杀死那个石家庄人',
              dt: 280000,
              ar: [{ name: '万能青年旅店' }],
              al: { name: '万能青年旅店' },
            },
          },
        ],
        weekEntries: [],
      },
      { rankType: 'all', loginMethod: 'qr' },
      now
    );

    expect(records).toHaveLength(350);
    for (const r of records) {
      expect(r.playedAt).toBeLessThanOrEqual(now - 31 * 86_400_000);
    }

    expect(filterRecords(records, { range: '30d', source: 'all' }, now)).toHaveLength(0);
    expect(filterRecords(records, { range: 'all', source: 'all' }, now)).toHaveLength(350);
  });

  it('places only verified weekEntries inside the 30d window when rankType is all', () => {
    const now = 1_760_000_000_000;
    const song = {
      id: 2002,
      name: '杀死那个石家庄人',
      dt: 280000,
      ar: [{ name: '万能青年旅店' }],
      al: { name: '万能青年旅店' },
    };
    const { records } = transformNeteasePayload(
      {
        uid: '32953014',
        entries: [{ playCount: 350, song }],
        weekEntries: [{ playCount: 5, song }],
      },
      { rankType: 'all', loginMethod: 'qr' },
      now
    );

    expect(records).toHaveLength(350);
    expect(filterRecords(records, { range: '30d', source: 'all' }, now)).toHaveLength(5);
    expect(filterRecords(records, { range: 'all', source: 'all' }, now)).toHaveLength(350);
  });
});
