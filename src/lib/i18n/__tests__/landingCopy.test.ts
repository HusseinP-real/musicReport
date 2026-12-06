import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LANDING_COPY, STORY_CARDS } from '../landingCopy';

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  }
  return typeof value;
}

describe('landing copy', () => {
  it('has the same shape in zh and en', () => {
    expect(shape(LANDING_COPY.en)).toEqual(shape(LANDING_COPY.zh));
  });

  it('highlights a phrase that occurs in the hero title', () => {
    for (const copy of Object.values(LANDING_COPY)) {
      expect(copy.hero.title).toContain(copy.hero.highlight);
    }
  });

  it('ships every story card image and an alt text for it', () => {
    for (const card of STORY_CARDS) {
      expect(existsSync(path.join(process.cwd(), 'public', card.src))).toBe(true);
      for (const copy of Object.values(LANDING_COPY)) expect(copy.story.alts[card.id]).toBeTruthy();
    }
  });
});
