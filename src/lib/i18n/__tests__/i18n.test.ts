import { describe, expect, it } from 'vitest';
import {
  DICTIONARIES,
  formatMonthLabel,
  getPersonaCopy,
  getServiceLabel,
} from '@/lib/i18n/dictionaries';

function collectLeafPaths(obj: Record<string, unknown>, prefix = ''): string[] {
  const paths: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const keyPath = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      paths.push(keyPath);
    } else if (typeof v === 'object' && v !== null) {
      paths.push(...collectLeafPaths(v as Record<string, unknown>, keyPath));
    }
  }
  return paths;
}

describe('i18n dictionaries and formatting helpers', () => {
  it('has identical key paths between zh and en dictionaries', () => {
    const zhPaths = collectLeafPaths(DICTIONARIES.zh as unknown as Record<string, unknown>).sort();
    const enPaths = collectLeafPaths(DICTIONARIES.en as unknown as Record<string, unknown>).sort();
    expect(zhPaths).toEqual(enPaths);
    expect(zhPaths.length).toBeGreaterThan(80);
  });

  it('formats month labels in both zh and en', () => {
    expect(formatMonthLabel('2026-01', 'zh')).toBe('1月');
    expect(formatMonthLabel('2026-01', 'en')).toBe('Jan');
    expect(formatMonthLabel('2026-12', 'zh')).toBe('12月');
    expect(formatMonthLabel('2026-12', 'en')).toBe('Dec');
  });

  it('localizes service labels and personas in both zh and en', () => {
    expect(getServiceLabel('netease', 'zh')).toBe('网易云音乐');
    expect(getServiceLabel('netease', 'en')).toBe('NetEase Cloud');

    expect(getPersonaCopy('night_owl', 'zh').title).toBe('深夜余韵');
    expect(getPersonaCopy('night_owl', 'en').title).toBe('Midnight Echoes');
  });
});
