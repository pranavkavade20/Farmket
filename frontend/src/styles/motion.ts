/**
 * Shared Motion & Transition Standards for Framer Motion & JS choreography.
 * Mirrors CSS variables in styles/tokens.json & styles/tokens.css:
 * - fast: 120ms, base: 240ms, slow: 360ms
 * - standard: [0.2, 0, 0, 1], decelerate: [0, 0, 0, 1], accelerate: [0.3, 0, 1, 1]
 */

export const MOTION_DURATION = {
  instant: 0,
  fast: 0.12,
  base: 0.24,
  slow: 0.36,
} as const;

export const MOTION_EASE = {
  standard: [0.2, 0, 0, 1] as const,
  decelerate: [0, 0, 0, 1] as const,
  accelerate: [0.3, 0, 1, 1] as const,
};

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.25,
} as const;

export function getFadeUpMotion(reducedMotion: boolean | null, delay = 0) {
  if (reducedMotion) {
    return {
      initial: false as const,
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0 },
    };
  }
  return {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: MOTION_DURATION.base,
      delay,
      ease: MOTION_EASE.standard,
    },
  };
}

export function getDrawerTransition(reducedMotion: boolean | null) {
  if (reducedMotion) {
    return { duration: 0 };
  }
  return {
    type: 'spring' as const,
    damping: 28,
    stiffness: 260,
  };
}
