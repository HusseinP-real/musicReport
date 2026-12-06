import { describe, expect, it } from 'vitest';
import { buildMusicReport } from '@/lib/music/analytics';
import { buildDemoRecords } from '@/lib/music/demoData';
import type { PlayAggregate } from '@/lib/music/types';
import { SHARE_COPY } from '@/lib/share/copy';
import { contentBox, formatForPlatform, SHARE_FORMATS, SHARE_PLATFORMS } from '@/lib/share/formats';
import { buildStoryCards, sourcePercents, storyTitleFor } from '@/lib/share/storyCards';

const NOW = new Date(2026, 11, 6, 12).getTime();
const noArt = () => null;

describe('share formats', () => {
  it('maps each platform to its poster ratio', () => {
    expect(formatForPlatform('instagram_story').id).toBe('9:16');
    expect(formatForPlatform('instagram_post').id).toBe('4:5');
    expect(formatForPlatform('xiaohongshu').id).toBe('3:4');
    expect(formatForPlatform('wechat_moments').id).toBe('1:1');
    for (const p of SHARE_PLATFORMS) expect(SHARE_FORMATS[p.format].width).toBe(1080);
  });

  it('keeps the 9:16 safe area of the Figma story frame', () => {
    expect(contentBox(SHARE_FORMATS['9:16'])).toEqual({ x: 72, y: 250, w: 868, h: 1190 });
    expect(contentBox(SHARE_FORMATS['1:1'])).toEqual({ x: 72, y: 72, w: 936, h: 936 });
  });
});

describe('buildStoryCards', () => {
  const report = buildMusicReport(buildDemoRecords(), { range: '2026', source: 'all' }, NOW);

  it('orders the demo set like the Figma story set', () => {
    const cards = buildStoryCards(report, { filter: { range: '2026', source: 'all' }, artworkFor: noArt, handle: null, now: NOW });
    expect(cards.map((c) => c.kind)).toEqual(['cover', 'total', 'artist', 'tracks', 'albums', 'persona', 'mix']);
    const tracks = cards.find((c) => c.kind === 'tracks');
    expect(tracks && tracks.kind === 'tracks' ? tracks.items.length : 0).toBe(5);
    const cover = cards[0];
    expect(cover.kind === 'cover' && cover.title).toEqual({ kind: 'year', year: 2026 });
    const mix = cards[cards.length - 1];
    expect(mix.kind === 'mix' && mix.outroYear).toBe(2027);
  });

  it('uses the count-only persona fallback when there are no timestamps', () => {
    const aggregates: PlayAggregate[] = Array.from({ length: 8 }, (_, i) => ({
      id: `a${i}`,
      trackName: `Song ${i}`,
      artistName: `Artist ${i % 4}`,
      albumName: `Album ${i}`,
      plays: 40 - i,
      msPlayed: (40 - i) * 200_000,
      from: null,
      to: NOW,
      source: 'netease',
      datasetId: 'live_netease',
    }));
    const counts = buildMusicReport([], { range: 'all', source: 'all' }, NOW, aggregates);
    const cards = buildStoryCards(counts, { filter: { range: 'all', source: 'all' }, artworkFor: noArt, handle: '@me', now: NOW });
    const kinds = cards.map((c) => c.kind);
    expect(kinds).toContain('personaFallback');
    expect(kinds).not.toContain('persona');
  });

  it('returns nothing for an empty report', () => {
    const empty = buildMusicReport([], { range: 'all', source: 'all' }, NOW);
    expect(buildStoryCards(empty, { filter: { range: 'all', source: 'all' }, artworkFor: noArt, handle: null, now: NOW })).toEqual([]);
  });

  it('passes artwork URLs through', () => {
    const cards = buildStoryCards(report, {
      filter: { range: '2026', source: 'all' },
      artworkFor: (kind, key) => `https://is1-ssl.mzstatic.com/${kind}/${encodeURIComponent(key)}.jpg`,
      handle: null,
      now: NOW,
    });
    const artist = cards.find((c) => c.kind === 'artist');
    expect(artist && artist.kind === 'artist' ? artist.art.url : null).toMatch(/^https:\/\/is1-ssl\.mzstatic\.com\/artist\//);
  });
});

describe('storyTitleFor', () => {
  const report = buildMusicReport(buildDemoRecords(), { range: 'all', source: 'all' }, NOW);
  it('names relative ranges and spans', () => {
    expect(storyTitleFor(report, { range: '30d', source: 'all' }, NOW)).toEqual({ kind: 'recent', days: 30 });
    expect(storyTitleFor(report, { range: 'all', source: 'all' }, NOW)).toEqual({ kind: 'year', year: 2026 });
  });
});

describe('sourcePercents', () => {
  it('rounds to a total of exactly 100', () => {
    const out = sourcePercents([
      { source: 'spotify', playCount: 1 },
      { source: 'apple_music', playCount: 1 },
      { source: 'netease', playCount: 1 },
    ]);
    expect(out.reduce((s, i) => s + i.percent, 0)).toBe(100);
    expect(out).toHaveLength(3);
  });
  it('handles empty input', () => {
    expect(sourcePercents([])).toEqual([]);
  });
});

describe('share copy', () => {
  it('has matching keys in zh and en', () => {
    const keys = (o: object): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map((s) => `${k}.${s}`) : [k])).sort();
    expect(keys(SHARE_COPY.zh)).toEqual(keys(SHARE_COPY.en));
  });
  it('never mentions the Yoin brand on posters', () => {
    for (const copy of Object.values(SHARE_COPY)) {
      expect(copy.poster.eyebrow).not.toMatch(/yoin|余韻/i);
      expect(copy.poster.title({ kind: 'year', year: 2026 })).not.toMatch(/yoin|余韻/i);
    }
  });
});
