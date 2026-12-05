/**
 * SPEC_2025 Expressive Dynamic Color & Service Custom Hues.
 * Ported from Yoin's `design/hifi/src/base/palette.js`, `DefaultColorScheme.kt`, and `SettingsColors.kt`.
 */

export interface ExpressiveSeed {
  key: string;
  name: string;
  englishName: string;
  h: number;
  c: number;
  s: number;
  sc: number;
  t: number;
  tc: number;
  n: number;
}

export const COLOR_SEEDS: Record<string, ExpressiveSeed> = {
  yoin: {
    key: 'yoin',
    name: '余韻紫',
    englishName: 'Yoin Violet',
    h: 288,
    c: 0.145,
    s: 256,
    sc: 0.055,
    t: 336,
    tc: 0.11,
    n: 0.022,
  },
  wallpaper: {
    key: 'wallpaper',
    name: '松石青',
    englishName: 'Teal Mist',
    h: 182,
    c: 0.105,
    s: 198,
    sc: 0.04,
    t: 244,
    tc: 0.085,
    n: 0.026,
  },
  glass: {
    key: 'glass',
    name: '璃果橙',
    englishName: 'Glass Orchard',
    h: 22,
    c: 0.13,
    s: 236,
    sc: 0.05,
    t: 212,
    tc: 0.12,
    n: 0.02,
  },
  yehang: {
    key: 'yehang',
    name: '夜航蓝绿',
    englishName: 'Night Flight',
    h: 174,
    c: 0.1,
    s: 200,
    sc: 0.04,
    t: 64,
    tc: 0.095,
    n: 0.016,
  },
  harbor: {
    key: 'harbor',
    name: '港湾琥珀',
    englishName: 'Harbor Lights',
    h: 48,
    c: 0.11,
    s: 40,
    sc: 0.045,
    t: 195,
    tc: 0.07,
    n: 0.014,
  },
  north: {
    key: 'north',
    name: '北境原野',
    englishName: 'Northern Field',
    h: 272,
    c: 0.1,
    s: 150,
    sc: 0.05,
    t: 215,
    tc: 0.07,
    n: 0.016,
  },
};

export const COLOR_ROLE_NAMES = [
  'primary',
  'onPrimary',
  'primaryContainer',
  'onPrimaryContainer',
  'wash',
  'secondary',
  'onSecondary',
  'secondaryContainer',
  'onSecondaryContainer',
  'tertiary',
  'onTertiary',
  'tertiaryContainer',
  'onTertiaryContainer',
  'vivid',
  'onVivid',
  'surface',
  'surfaceDim',
  'surfaceBright',
  'surfaceContainerLowest',
  'surfaceContainerLow',
  'surfaceContainer',
  'surfaceContainerHigh',
  'surfaceContainerHighest',
  'onSurface',
  'surfaceVariant',
  'onSurfaceVariant',
  'outline',
  'outlineVariant',
  'inverseSurface',
  'inverseOnSurface',
  'error',
] as const;

export type ColorRoleName = (typeof COLOR_ROLE_NAMES)[number];
export type ExpressiveScheme = Record<ColorRoleName, string>;

/** Converts M3 HCT-style tone [0..100] to OKLab perceptual lightness L [0..1]. */
export function toneL(t: number): number {
  const clamped = Math.max(0, Math.min(100, t));
  const y = clamped > 8 ? Math.pow((clamped + 16) / 116, 3) : clamped / 903.3;
  return Math.cbrt(y);
}

/** Generates an OKLCH color string at hue h, chroma ceiling c, and tone t. */
export function tone(h: number, c: number, t: number): string {
  const L = toneL(t);
  const k = Math.min(1, Math.sqrt(Math.max(0, 5 * L * (1 - L))));
  const hue = sanitizeHue(h);
  return `oklch(${(L * 100).toFixed(1)}% ${(c * k).toFixed(3)} ${hue.toFixed(1)})`;
}

export function sanitizeHue(degrees: number): number {
  const mod = degrees % 360;
  return mod < 0 ? mod + 360 : mod;
}

/**
 * Generates Yoin's SPEC_2025 Expressive scheme from a seed.
 * Dark `primaryContainer` uses the bright expressive tone (74) with dark ink (12),
 * while `wash` preserves T30/T90 for subtle decorative background tints.
 */
export function generateExpressiveScheme(seed: ExpressiveSeed, dark: boolean): ExpressiveScheme {
  const P = (t: number) => tone(seed.h, seed.c, t);
  const S = (t: number) => tone(seed.s, seed.sc, t);
  const T = (t: number) => tone(seed.t, seed.tc, t);
  const N = (t: number) => tone(seed.h, seed.n, t);
  const V = (t: number) => tone(seed.h, seed.n * 2, t);

  if (dark) {
    return {
      primary: P(82),
      onPrimary: P(20),
      primaryContainer: tone(seed.h, seed.c * 1.1, 74),
      onPrimaryContainer: P(12),
      wash: P(30),
      secondary: S(80),
      onSecondary: S(20),
      secondaryContainer: S(30),
      onSecondaryContainer: S(90),
      tertiary: T(80),
      onTertiary: T(20),
      tertiaryContainer: T(30),
      onTertiaryContainer: T(90),
      vivid: tone(seed.t, seed.tc * 1.25, 80),
      onVivid: T(15),
      surface: N(6),
      surfaceDim: N(6),
      surfaceBright: N(24),
      surfaceContainerLowest: N(4),
      surfaceContainerLow: N(10),
      surfaceContainer: N(12),
      surfaceContainerHigh: N(17),
      surfaceContainerHighest: N(22),
      onSurface: N(92),
      surfaceVariant: V(28),
      onSurfaceVariant: V(78),
      outline: V(60),
      outlineVariant: V(30),
      inverseSurface: N(90),
      inverseOnSurface: N(20),
      error: tone(25, 0.14, 80),
    };
  }

  return {
    primary: P(42),
    onPrimary: P(100),
    primaryContainer: P(90),
    onPrimaryContainer: P(28),
    wash: P(90),
    secondary: S(40),
    onSecondary: S(100),
    secondaryContainer: S(90),
    onSecondaryContainer: S(28),
    tertiary: T(40),
    onTertiary: T(100),
    tertiaryContainer: T(90),
    onTertiaryContainer: T(28),
    vivid: tone(seed.t, seed.tc * 1.3, 76),
    onVivid: T(15),
    surface: N(98),
    surfaceDim: N(87),
    surfaceBright: N(98),
    surfaceContainerLowest: N(100),
    surfaceContainerLow: N(96),
    surfaceContainer: N(94),
    surfaceContainerHigh: N(92),
    surfaceContainerHighest: N(90),
    onSurface: N(10),
    surfaceVariant: V(90),
    onSurfaceVariant: V(32),
    outline: V(50),
    outlineVariant: V(80),
    inverseSurface: N(20),
    inverseOnSurface: N(95),
    error: tone(25, 0.16, 40),
  };
}

/**
 * Deterministically derives a SPEC_2025 ExpressiveSeed from any artist/album/track string
 * so cards and entity detail views get cohesive dynamic themes without external images.
 */
export function seedFromString(label: string): ExpressiveSeed {
  let hash = 2166136261;
  for (let i = 0; i < label.length; i++) {
    hash ^= label.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const h = (unsigned % 360);
  const c = 0.105 + ((unsigned >>> 9) % 35) / 1000;
  const s = sanitizeHue(h + 24 + ((unsigned >>> 15) % 36));
  const t = sanitizeHue(h + 115 + ((unsigned >>> 21) % 60));

  return {
    key: `dynamic:${label}`,
    name: label,
    englishName: label,
    h,
    c: Number(c.toFixed(3)),
    s,
    sc: 0.048,
    t,
    tc: 0.095,
    n: 0.018,
  };
}

/**
 * Extracts perceptual-ish hue [0, 360) from a 6-digit hex color (e.g. Apple Music artwork `bgColor`).
 */
export function hexToHue(hex: string): number | null {
  const clean = hex.replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.05) return null; // near-grey cover
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return sanitizeHue(h);
}

/**
 * Derives a SPEC_2025 ExpressiveSeed directly from a real album cover `bgColor` hex.
 */
export function seedFromHex(hex: string, label: string): ExpressiveSeed {
  const h = hexToHue(hex);
  if (h === null) return seedFromString(label);
  return {
    key: `artwork:${label}`,
    name: label,
    englishName: label,
    h: Math.round(h),
    c: 0.125,
    s: sanitizeHue(Math.round(h + 28)),
    sc: 0.05,
    t: sanitizeHue(Math.round(h + 135)),
    tc: 0.1,
    n: 0.018,
  };
}

/**
 * Produces decorative backdrop & bright accent tokens for cards (mirrors Yoin's `--pal` / `--acc`).
 */
export function cardPaletteForKey(label: string, dark: boolean): { pal: string; acc: string; hue: number } {
  const seed = seedFromString(label);
  return {
    pal: dark ? tone(seed.h, seed.c * 0.9, 52) : tone(seed.h, seed.c * 0.85, 62),
    acc: dark ? tone(seed.h, seed.c * 1.08, 82) : tone(seed.h, seed.c, 42),
    hue: seed.h,
  };
}

/** MCU Blend.harmonize capped at MaxHarmonizeDegrees (10 deg) per Yoin's SettingsColors.kt. */
export const MAX_HARMONIZE_DEGREES = 10;

export function differenceDegrees(a: number, b: number): number {
  return 180 - Math.abs(Math.abs(sanitizeHue(a) - sanitizeHue(b)) - 180);
}

export function rotationDirection(from: number, to: number): number {
  const increasingDifference = sanitizeHue(to - from);
  return increasingDifference <= 180 ? 1 : -1;
}

export function harmonizeHue(designHue: number, sourceHue: number): number {
  const difference = differenceDegrees(designHue, sourceHue);
  const rotation = Math.min(difference * 0.5, MAX_HARMONIZE_DEGREES);
  return sanitizeHue(designHue + rotation * rotationDirection(designHue, sourceHue));
}

export type ServiceId = 'spotify' | 'apple_music' | 'netease' | 'youtube_music' | 'custom';

export interface ServiceHueSpec {
  id: ServiceId;
  label: string;
  sourceHue: number;
  chroma: number;
}

export const SERVICE_HUE_SPECS: Record<ServiceId, ServiceHueSpec> = {
  spotify: { id: 'spotify', label: 'Spotify', sourceHue: 148, chroma: 0.115 },
  apple_music: { id: 'apple_music', label: 'Apple Music', sourceHue: 10, chroma: 0.13 },
  netease: { id: 'netease', label: '网易云音乐', sourceHue: 60, chroma: 0.115 },
  youtube_music: { id: 'youtube_music', label: 'YouTube Music', sourceHue: 32, chroma: 0.14 },
  custom: { id: 'custom', label: '通用 / 本地', sourceHue: 256, chroma: 0.11 },
};

export interface ServiceTone {
  container: string;
  onContainer: string;
  accent: string;
  onAccent: string;
  iconContainer: string;
  iconContent: string;
  harmonizedHue: number;
}

/**
 * Generates harmonized service tones (matching Yoin's `SettingsColors.kt` T30/T90/T80/T20/T40/T100 pairings).
 */
export function getServiceTone(service: ServiceId, sourceHue: number | null, dark: boolean): ServiceTone {
  const spec = SERVICE_HUE_SPECS[service];
  const harmonizedHue = sourceHue === null ? spec.sourceHue : harmonizeHue(spec.sourceHue, sourceHue);
  const t = (val: number) => tone(harmonizedHue, spec.chroma, val);

  if (dark) {
    return {
      container: t(30),
      onContainer: t(90),
      accent: t(80),
      onAccent: t(20),
      iconContainer: t(80),
      iconContent: t(30),
      harmonizedHue,
    };
  }

  return {
    container: t(90),
    onContainer: t(30),
    accent: t(40),
    onAccent: t(100),
    iconContainer: t(90),
    iconContent: t(30),
    harmonizedHue,
  };
}
