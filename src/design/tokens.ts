/**
 * Yoin Material 3 Expressive design tokens ported from Yoin's KMP shared `YoinTokens.kt`.
 * Lengths represent logical dp/pt (1 dp = 1 px on web @1x).
 */
export const YoinTokens = {
  /** 10-level Material 3 Expressive corner radius scale (px). */
  radius: {
    none: 0,
    xs: 4,
    s: 8,
    m: 12,
    l: 16,
    li: 20,
    xl: 28,
    xli: 32,
    xxl: 48,
    full: 999,
  },

  /** Floating bottom bar tokens (FloatingBottomBar.kt & bar.css). */
  bar: {
    height: 68,
    buttonHeight: 48,
    rowPadding: 10,
    horizontalMargin: 16,
    portraitVerticalMargin: 12,
    itemGap: 8,
    centeredHeight: 60,
    centeredButtonHeight: 44,
    centeredMaxWidth: 600,
    centeredCombinedMaxWidth: 720,
    centeredBottomMargin: 24,
    centeredBottomMarginWide: 28,
    centeredHorizontalMargin: 20,
    detailPillWidth: 200,
  },

  /** Semantic surface/artwork corner radii (Shape.kt). */
  shape: {
    thumb: 4,
    cover: 4,
    hero: 8,
    nowPlayingCover: 16,
    nowPlayingCoverDocked: 8,
    card: 16,
    panel: 20,
    listRow: 12,
    segmentedOuter: 20,
    segmentedInner: 4,
    segmentedSelected: 28,
    segmentedGap: 2,
  },

  /** Home Bento & shelf tokens. */
  home: {
    activityRowHeight: 118,
    activityRowGap: 10,
    cardWashFraction: 0.3,
    jbiCover: 100,
    jbiColumnGap: 12,
    jbiRowGap: 16,
    recentlyAddedTrackCover: 52,
    recentlyAddedAlbumCover: 82,
    recentlyAddedTileGap: 8,
  },

  /** Library chips & rows. */
  library: {
    chipHeight: 44,
    chipCorner: 18,
    chipPaddingH: 16,
    chipPaddingV: 10,
    chipGap: 8,
    bottomGroupPadding: 108,
    rowThumb: 48,
    rowGap: 12,
  },

  /** Adaptive breakpoints matching Yoin's adaptive-principles.md ("height first, then width"). */
  breakpoints: {
    compactMax: 599,
    mediumMin: 600,
    wideMin: 840,
    shortHeightMax: 479,
  },

  /** Google Sans Flex M3 type scale & variable font axes. */
  typography: {
    displayLarge: { size: 57, lineHeight: 64, weight: 400, letterSpacing: 0 },
    displayMedium: { size: 45, lineHeight: 52, weight: 400, letterSpacing: 0 },
    displaySmall: { size: 36, lineHeight: 44, weight: 400, letterSpacing: 0 },
    headlineLarge: { size: 32, lineHeight: 40, weight: 400, letterSpacing: 0 },
    headlineMedium: { size: 28, lineHeight: 36, weight: 400, letterSpacing: 0 },
    headlineSmall: { size: 24, lineHeight: 32, weight: 400, letterSpacing: 0 },
    titleLarge: { size: 22, lineHeight: 28, weight: 400, letterSpacing: 0 },
    titleMedium: { size: 16, lineHeight: 24, weight: 500, letterSpacing: 0 },
    titleSmall: { size: 14, lineHeight: 20, weight: 500, letterSpacing: 0 },
    bodyLarge: { size: 16, lineHeight: 24, weight: 400, letterSpacing: 0 },
    bodyMedium: { size: 14, lineHeight: 20, weight: 400, letterSpacing: 0 },
    bodySmall: { size: 12, lineHeight: 16, weight: 400, letterSpacing: 0 },
    labelLarge: { size: 14, lineHeight: 20, weight: 500, letterSpacing: 0 },
    labelMedium: { size: 12, lineHeight: 16, weight: 500, letterSpacing: 0.1 },
    labelSmall: { size: 11, lineHeight: 16, weight: 500, letterSpacing: 0.1 },
    axes: {
      roundedMedium: { weight: 500, width: 100, round: 100 },
      roundedSemiBold: { weight: 600, width: 100, round: 100 },
      scoreWeightAlbum: 690,
      scoreWeightAverage: 640,
      scoreRound: 50,
      scoreWidthFourChars: 76,
      scoreWidth: 92,
    },
  },
} as const;

export type YoinTokensType = typeof YoinTokens;
