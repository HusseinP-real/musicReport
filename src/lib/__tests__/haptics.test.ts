import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  _resetHapticsForTest,
  HAPTIC_PATTERNS,
  triggerHaptic,
  type HapticStyle,
} from '@/lib/haptics';

describe('linear motor haptics utility', () => {
  const originalWindow = globalThis.window;
  const originalNavigator = globalThis.navigator;

  beforeEach(() => {
    _resetHapticsForTest();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
  });

  it('dispatches exact vibration patterns for every HapticStyle', () => {
    const vibrateMock = vi.fn(() => true);
    Object.defineProperty(globalThis, 'window', {
      value: {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { vibrate: vibrateMock, userAgent: 'Mozilla/5.0 (Linux; Android 15)', maxTouchPoints: 5 },
      configurable: true,
      writable: true,
    });

    const styles: HapticStyle[] = ['selection', 'light', 'medium', 'heavy', 'success', 'error'];
    for (const style of styles) {
      vi.advanceTimersByTime(100);
      const fired = triggerHaptic(style);
      expect(fired).toBe(true);
      expect(vibrateMock).toHaveBeenLastCalledWith(HAPTIC_PATTERNS[style]);
    }
    expect(vibrateMock).toHaveBeenCalledTimes(styles.length);
  });

  it('deduplicates repeated calls within 50ms unless force is true', () => {
    const vibrateMock = vi.fn(() => true);
    Object.defineProperty(globalThis, 'window', {
      value: {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { vibrate: vibrateMock, userAgent: 'Mozilla/5.0 (Linux; Android 15)', maxTouchPoints: 5 },
      configurable: true,
      writable: true,
    });

    expect(triggerHaptic('medium')).toBe(true);
    expect(vibrateMock).toHaveBeenCalledTimes(1);

    // Within 50ms window -> skipped
    vi.advanceTimersByTime(25);
    expect(triggerHaptic('light')).toBe(false);
    expect(vibrateMock).toHaveBeenCalledTimes(1);

    // Forced call overrides dedupe
    expect(triggerHaptic('success', { force: true })).toBe(true);
    expect(vibrateMock).toHaveBeenCalledTimes(2);
    expect(vibrateMock).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.success);

    // After 50ms -> fires normally again
    vi.advanceTimersByTime(55);
    expect(triggerHaptic('selection')).toBe(true);
    expect(vibrateMock).toHaveBeenCalledTimes(3);
  });

  it('safely no-ops when navigator.vibrate is unavailable on non-iOS devices', () => {
    Object.defineProperty(globalThis, 'window', {
      value: {},
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0 },
      configurable: true,
      writable: true,
    });

    expect(triggerHaptic('medium')).toBe(false);
  });

  it('safely no-ops during SSR when window is undefined', () => {
    Object.defineProperty(globalThis, 'window', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    expect(triggerHaptic('light')).toBe(false);
  });
});
