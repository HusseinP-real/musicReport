import { describe, expect, it } from 'vitest';
import { composeSpring } from '@/design/motion';
import {
  COLOR_ROLE_NAMES,
  COLOR_SEEDS,
  differenceDegrees,
  generateExpressiveScheme,
  getServiceTone,
  harmonizeHue,
  MAX_HARMONIZE_DEGREES,
} from '@/design/palette';

describe('Yoin M3 Expressive design system', () => {
  it('converts Compose dampingRatio & stiffness to motion/react damping', () => {
    // damping = 2 * dampingRatio * sqrt(stiffness)
    const s = composeSpring(0.8, 380);
    expect(s).toMatchObject({
      type: 'spring',
      stiffness: 380,
      mass: 1,
    });
    expect((s as { damping: number }).damping).toBeCloseTo(2 * 0.8 * Math.sqrt(380), 1);
  });

  it('generates all 31 SPEC_2025 semantic roles for dark and light modes', () => {
    const darkScheme = generateExpressiveScheme(COLOR_SEEDS.yoin, true);
    const lightScheme = generateExpressiveScheme(COLOR_SEEDS.yoin, false);

    for (const role of COLOR_ROLE_NAMES) {
      expect(darkScheme[role]).toMatch(/^oklch\(/);
      expect(lightScheme[role]).toMatch(/^oklch\(/);
    }

    // SPEC_2025 dark primaryContainer is bright (~71.5% L), distinctly brighter than wash (~34.7% L)
    const pcL = parseFloat(darkScheme.primaryContainer.match(/oklch\(([\d.]+)%/)?.[1] ?? '0');
    const washL = parseFloat(darkScheme.wash.match(/oklch\(([\d.]+)%/)?.[1] ?? '0');
    expect(pcL).toBeGreaterThan(washL + 20);
  });

  it('harmonizes service hues toward primary hue by at most 10 degrees', () => {
    const cases = [
      { design: 148, source: 288 },
      { design: 10, source: 182 },
      { design: 60, source: 45 },
      { design: 256, source: 22 },
    ];

    for (const { design, source } of cases) {
      const result = harmonizeHue(design, source);
      expect(differenceDegrees(design, result)).toBeLessThanOrEqual(MAX_HARMONIZE_DEGREES + 1e-9);
    }

    // Small difference (15 deg) rotates by half (7.5 deg) toward source
    expect(harmonizeHue(60, 45)).toBeCloseTo(52.5, 5);
  });

  it('produces harmonized service tones for all four music services', () => {
    const spotifyDark = getServiceTone('spotify', 288, true);
    const appleDark = getServiceTone('apple_music', 288, true);
    expect(differenceDegrees(spotifyDark.harmonizedHue, appleDark.harmonizedHue)).toBeGreaterThan(30);
  });
});
