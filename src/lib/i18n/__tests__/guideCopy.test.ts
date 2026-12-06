import { describe, expect, it } from 'vitest';
import { GUIDE_COPY, GUIDE_CSV_TEMPLATE } from '@/lib/i18n/guideCopy';
import { parseMusicFile } from '@/lib/music/parsers';

describe('export guide', () => {
  it('ships a CSV template the generic parser reads in full', () => {
    const result = parseMusicFile('musicreport-template.csv', `﻿${GUIDE_CSV_TEMPLATE}\n`);
    expect(result.source).toBe('custom');
    // 1 + 1 + 2 (Play Count) rows.
    expect(result.records).toHaveLength(4);
    const first = result.records.find((r) => r.trackName === '晴天')!;
    expect(first.artistName).toBe('周杰伦');
    expect(first.albumName).toBe('叶惠美');
    expect(first.msPlayed).toBe(269_000);
    expect(first.playedAt).toBe(Date.parse('2026-03-01T21:30:00+08:00'));
  });

  it('has the same platforms and step counts in both languages', () => {
    const shape = (l: 'zh' | 'en') => GUIDE_COPY[l].platforms.map((p) => [p.id, p.steps.length, p.pitfalls.length]);
    expect(shape('en')).toEqual(shape('zh'));
    expect(GUIDE_COPY.en.faq).toHaveLength(GUIDE_COPY.zh.faq.length);
    expect(GUIDE_COPY.en.templateColumns).toHaveLength(GUIDE_COPY.zh.templateColumns.length);
  });
});
