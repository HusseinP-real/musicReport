import type { Transition } from 'motion/react';

/**
 * Converts Jetpack Compose's (dampingRatio, stiffness) spring parameters
 * into `motion/react` physics (damping = 2 * dampingRatio * sqrt(stiffness * mass)).
 */
export function composeSpring(dampingRatio: number, stiffness: number, mass = 1): Transition {
  const damping = Number((2 * dampingRatio * Math.sqrt(stiffness * mass)).toFixed(2));
  return {
    type: 'spring',
    stiffness,
    damping,
    mass,
  };
}

/**
 * Yoin Material 3 Expressive spring physics tokens ported from `YoinTokens.Motion`.
 */
export const YoinMotion = {
  // MD3 Expressive MotionScheme
  expressiveFastSpatial: composeSpring(0.6, 800),
  expressiveDefaultSpatial: composeSpring(0.8, 380),
  expressiveSlowSpatial: composeSpring(0.8, 200),
  expressiveFastEffects: composeSpring(1.0, 3800),
  expressiveDefaultEffects: composeSpring(1.0, 1600),
  expressiveSlowEffects: composeSpring(1.0, 800),

  // MD3 Standard MotionScheme
  standardFastSpatial: composeSpring(0.9, 1400),
  standardDefaultSpatial: composeSpring(0.9, 700),
  standardSlowSpatial: composeSpring(0.9, 300),

  // Yoin custom choreography springs
  stageSettle: composeSpring(0.85, 700),
  mascotLand: composeSpring(0.62, 340),
  mascotHop: composeSpring(0.42, 520),
} as const;

export const CSS_SPRINGS = {
  expressive: 'cubic-bezier(.34, 1.36, .64, 1)',
  standard: 'cubic-bezier(.2, 0, 0, 1)',
} as const;
