import { describe, expect, it } from 'vitest';
import { buildMusicReport } from '@/lib/music/analytics';
import type { PlayAggregate } from '@/lib/music/types';
import {
  appendNeteaseSnapshot,
  deriveNeteaseAggregates,
  type NeteaseCountSnapshot,
} from '@/lib/netease/history';
import { buildNeteasePreviewSnapshot } from '@/lib/netease/preview';
import { stripLegacyNeteaseRecords, transformNeteasePayload } from '@/lib/netease/transform';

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

const DAY = 86_400_000;

function song(id: number, name: string, artist = '万能青年旅店', dt = 200_000) {
  return { id, name, dt, ar: [{ name: artist }], al: { name: `${name} 专辑` } };
}

function sync(
  now: number,
  all: [number, string, number][],
  week: [number, string, number][] = []
): NeteaseCountSnapshot {
  return transformNeteasePayload(
    {
      uid: '1',
      entries: all.map(([id, name, playCount]) => ({ playCount, song: song(id, name) })),
      weekEntries: week.map(([id, name, playCount]) => ({ playCount, song: song(id, name) })),
    },
    { rankType: 'all', loginMethod: 'qr' },
    now
  ).counts;
}

const plays = (aggs: PlayAggregate[], name?: string) =>
  aggs.filter((a) => !name || a.trackName === name).reduce((acc, a) => acc + a.plays, 0);

describe('NetEase payload transform', () => {
  it('turns user detail and Top 100 entries into a profile snapshot and raw count snapshot', () => {
    const now = 1_760_000_000_000;
    const { snapshot, counts } = transformNeteasePayload(
      {
        uid: '32953014',
        detail: { level: 8, listenSongs: 9876, profile: { nickname: '余韻云村听众', vipType: 11 } },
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
    // Weekly mode: the main list is the weekly list, there is no cumulative data.
    expect(counts).toMatchObject({ takenAt: now, hasAll: false, all: [] });
    expect(counts.week[0]).toMatchObject({ id: '1001', name: '山海', count: 5, durationMs: 251000 });
  });

  it('never invents counts from the ranking score or from playlist fallbacks', () => {
    const { counts } = transformNeteasePayload(
      { uid: '1', entries: [{ score: 100, song: song(1, 'Liked') }], isPlaylistFallback: true },
      { rankType: 'all', loginMethod: 'qr' },
      1000
    );
    expect(counts.isPlaylistFallback).toBe(true);
    expect(deriveNeteaseAggregates([counts])).toEqual([]);
  });

  it('strips legacy NetEase PlayRecords (invented timestamps) but keeps other sources', () => {
    const base = { albumName: 'x', msPlayed: 1, trackName: 't', artistName: 'a' };
    const kept = stripLegacyNeteaseRecords([
      { ...base, id: '1', playedAt: 1, source: 'spotify', datasetId: 'src_1' },
      { ...base, id: '2', playedAt: 2, source: 'netease', datasetId: 'live_netease' },
    ]);
    expect(kept.map((r) => r.id)).toEqual(['1']);
  });
});

describe('NetEase snapshot history → windowed play aggregates', () => {
  const T0 = Date.UTC(2026, 9, 1);

  it('first sync: weekData lands in the last 7 days, the rest has unknown time', () => {
    const aggs = deriveNeteaseAggregates([sync(T0, [[1, '杀死那个石家庄人', 350]], [[1, '杀死那个石家庄人', 5]])]);
    expect(plays(aggs)).toBe(350);
    const recent = aggs.filter((a) => a.from !== null);
    expect(plays(recent)).toBe(5);
    expect(recent[0]).toMatchObject({ from: T0 - 7 * DAY, to: T0 });
    expect(aggs.find((a) => a.from === null)).toMatchObject({ plays: 345, to: T0 - 7 * DAY });
  });

  it('later syncs add only the real delta, inside the window between syncs', () => {
    const T1 = T0 + 3 * DAY;
    const history = [sync(T0, [[1, 'A', 100], [2, 'B', 50]]), sync(T1, [[1, 'A', 112], [2, 'B', 50]], [[1, 'A', 12]])];
    const aggs = deriveNeteaseAggregates(history);
    expect(plays(aggs, 'A')).toBe(112);
    expect(plays(aggs, 'B')).toBe(50);
    const delta = aggs.filter((a) => a.trackName === 'A' && a.from === T0);
    expect(delta).toHaveLength(1);
    expect(delta[0]).toMatchObject({ plays: 12, to: T1 });
  });

  it('splits a long gap using weekData so 30d stays honest', () => {
    const T1 = T0 + 60 * DAY;
    const aggs = deriveNeteaseAggregates([sync(T0, [[1, 'A', 100]]), sync(T1, [[1, 'A', 130]], [[1, 'A', 4]])]);
    expect(aggs.find((a) => a.from === T1 - 7 * DAY)).toMatchObject({ plays: 4, to: T1 });
    expect(aggs.find((a) => a.from === T0)).toMatchObject({ plays: 26, to: T1 - 7 * DAY });
    const report = buildMusicReport([], { range: '30d', source: 'all' }, T1, aggs);
    expect(report.totalPlays).toBe(4);
  });

  it('does not double count a song that drops out of the Top 100 and comes back', () => {
    const history = [
      sync(T0, [[1, 'A', 40], [2, 'B', 10]]),
      sync(T0 + 10 * DAY, [[1, 'A', 45]]), // B fell out of the list
      sync(T0 + 20 * DAY, [[1, 'A', 45], [2, 'B', 13]]),
    ];
    expect(plays(deriveNeteaseAggregates(history), 'B')).toBe(13);
  });

  it('counts week-only songs once, then only their growth when they enter the Top 100', () => {
    const history = [
      sync(T0, [[1, 'A', 40]], [[9, 'New', 3]]),
      sync(T0 + 2 * DAY, [[1, 'A', 40]], [[9, 'New', 5]]),
      sync(T0 + 9 * DAY, [[1, 'A', 40], [9, 'New', 8]], [[9, 'New', 3]]),
    ];
    expect(plays(deriveNeteaseAggregates(history), 'New')).toBe(8);
  });

  it('appendNeteaseSnapshot coalesces quick re-syncs and caps history keeping the baseline', () => {
    let history: NeteaseCountSnapshot[] = [];
    for (let i = 0; i < 10; i++) history = appendNeteaseSnapshot(history, sync(T0 + i * DAY, [[1, 'A', 10 + i]]), 5);
    expect(history).toHaveLength(5);
    expect(history[0].takenAt).toBe(T0);
    expect(history[4].takenAt).toBe(T0 + 9 * DAY);
    // Dropping middle snapshots widens windows but keeps the total exact.
    expect(plays(deriveNeteaseAggregates(history))).toBe(19);

    const quick = appendNeteaseSnapshot(history, sync(T0 + 9 * DAY + 60_000, [[1, 'A', 20]]), 5);
    expect(quick).toHaveLength(5);
    expect(plays(deriveNeteaseAggregates(quick))).toBe(20);
  });
});
