export type HapticStyle = 'selection' | 'light' | 'medium' | 'heavy' | 'success' | 'error';

/**
 * Crisp linear-motor (LRA) vibration durations/waveforms in milliseconds.
 * Kept intentionally brief (8–22ms) to mimic a sharp mechanical click rather than a soft buzz.
 */
export const HAPTIC_PATTERNS: Record<HapticStyle, number | number[]> = {
  selection: 8,
  light: 10,
  medium: 15,
  heavy: 22,
  success: [10, 40, 18],
  error: [18, 35, 18, 35, 24],
};

const DEDUPE_WINDOW_MS = 50;
const INTERACTIVE_SELECTOR = 'button, a, [role="button"], [role="tab"], summary';

let lastHapticAt = -Infinity;
let isSynthesizingHaptic = false;
let iosSwitchLabel: HTMLLabelElement | null = null;

function isAppleTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/i.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1);
}

function getOrCreateIosSwitchLabel(): HTMLLabelElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (iosSwitchLabel && document.body.contains(iosSwitchLabel)) {
    return iosSwitchLabel;
  }

  const label = document.createElement('label');
  label.setAttribute('data-haptic-proxy', 'true');
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText =
    'position:fixed;left:-9999px;top:-9999px;width:0;height:0;opacity:0;pointer-events:none;overflow:hidden;';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;

  label.appendChild(input);
  document.body.appendChild(label);
  iosSwitchLabel = label;
  return label;
}

/**
 * Triggers linear-motor haptic feedback across Android/Chromium (`navigator.vibrate`)
 * and iOS Safari 17.4+ (`<input type="checkbox" switch>` Taptic Engine proxy).
 * Safely no-ops on SSR or unsupported desktop browsers.
 */
export function triggerHaptic(
  style: HapticStyle = 'light',
  options?: { force?: boolean }
): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const now = Date.now();
  if (!options?.force && now - lastHapticAt < DEDUPE_WINDOW_MS) {
    return false;
  }

  // Path A: Android / Chromium Web Vibration API
  if (typeof navigator.vibrate === 'function') {
    try {
      const invoked = navigator.vibrate(HAPTIC_PATTERNS[style]);
      if (invoked !== false) {
        lastHapticAt = now;
        return true;
      }
    } catch {
      // Ignore vibration errors in restricted contexts
    }
  }

  // Path B: iOS Safari 17.4+ Taptic Engine fallback via hidden <input type="checkbox" switch>
  if (isAppleTouchDevice() && typeof document !== 'undefined') {
    const label = getOrCreateIosSwitchLabel();
    if (label) {
      isSynthesizingHaptic = true;
      try {
        label.click();
        lastHapticAt = now;
        return true;
      } catch {
        return false;
      } finally {
        isSynthesizingHaptic = false;
      }
    }
  }

  return false;
}

/**
 * Installs a document-level bubble-phase click listener so all standard interactive
 * controls automatically receive light linear-motor feedback unless a component's
 * own handler already fired a semantic haptic within the 50ms dedupe window.
 */
export function installGlobalClickHaptics(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  const onDocumentClick = (event: MouseEvent) => {
    if (isSynthesizingHaptic) return;

    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-haptic-proxy="true"]')) return;

    const interactive = target.closest(INTERACTIVE_SELECTOR);
    if (!interactive) return;

    if (
      (interactive as HTMLButtonElement).disabled ||
      interactive.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }

    triggerHaptic('light');
  };

  document.addEventListener('click', onDocumentClick, { passive: true });
  return () => {
    document.removeEventListener('click', onDocumentClick);
  };
}

/**
 * Resets internal haptic state for deterministic unit tests.
 */
export function _resetHapticsForTest(): void {
  lastHapticAt = -Infinity;
  isSynthesizingHaptic = false;
  if (iosSwitchLabel && iosSwitchLabel.parentNode) {
    iosSwitchLabel.parentNode.removeChild(iosSwitchLabel);
  }
  iosSwitchLabel = null;
}
