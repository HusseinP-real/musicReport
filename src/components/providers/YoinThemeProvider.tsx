'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  COLOR_ROLE_NAMES,
  COLOR_SEEDS,
  generateExpressiveScheme,
  seedFromHex,
  seedFromString,
  type ExpressiveScheme,
  type ExpressiveSeed,
} from '@/design/palette';

interface YoinThemeContextValue {
  seedKey: string;
  activeSeed: ExpressiveSeed;
  dark: boolean;
  customFocusLabel: string | null;
  scheme: ExpressiveScheme;
  setSeedKey: (key: string) => void;
  setDark: (dark: boolean) => void;
  toggleDark: () => void;
  focusDynamicEntity: (label: string | null, hexColor?: string) => void;
}

const YoinThemeContext = createContext<YoinThemeContextValue | null>(null);

const STORAGE_KEY_THEME = 'musicreport_theme_v1';

export function YoinThemeProvider({ children }: { children: React.ReactNode }) {
  const [seedKey, setSeedKeyState] = useState<string>('yoin');
  const [dark, setDarkState] = useState<boolean>(true);
  const [customFocusLabel, setCustomFocusLabel] = useState<string | null>(null);
  const [customFocusHex, setCustomFocusHex] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_THEME);
      if (raw) {
        const parsed = JSON.parse(raw) as { seedKey?: string; dark?: boolean };
        if (parsed.seedKey && COLOR_SEEDS[parsed.seedKey]) {
          setSeedKeyState(parsed.seedKey);
        }
        if (typeof parsed.dark === 'boolean') {
          setDarkState(parsed.dark);
        }
      }
    } catch {
      // Ignore storage read errors
    }
    setHydrated(true);
  }, []);

  const activeSeed = useMemo<ExpressiveSeed>(() => {
    if (customFocusLabel) {
      if (customFocusHex) {
        return seedFromHex(customFocusHex, customFocusLabel);
      }
      return seedFromString(customFocusLabel);
    }
    return COLOR_SEEDS[seedKey] ?? COLOR_SEEDS.yoin;
  }, [seedKey, customFocusLabel, customFocusHex]);

  const scheme = useMemo(() => generateExpressiveScheme(activeSeed, dark), [activeSeed, dark]);

  useEffect(() => {
    const root = document.documentElement;
    for (const role of COLOR_ROLE_NAMES) {
      root.style.setProperty(`--${role}`, scheme[role]);
    }
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.seed = activeSeed.key;
  }, [scheme, dark, activeSeed.key]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_THEME, JSON.stringify({ seedKey, dark }));
    } catch {
      // Ignore storage write errors
    }
  }, [seedKey, dark, hydrated]);

  const setSeedKey = useCallback((key: string) => {
    setCustomFocusLabel(null);
    setCustomFocusHex(null);
    setSeedKeyState(COLOR_SEEDS[key] ? key : 'yoin');
  }, []);

  const setDark = useCallback((nextDark: boolean) => {
    setDarkState(nextDark);
  }, []);

  const toggleDark = useCallback(() => {
    setDarkState((prev) => !prev);
  }, []);

  const focusDynamicEntity = useCallback((label: string | null, hexColor?: string) => {
    setCustomFocusLabel(label);
    setCustomFocusHex(label && hexColor ? hexColor : null);
  }, []);

  const value = useMemo<YoinThemeContextValue>(
    () => ({
      seedKey,
      activeSeed,
      dark,
      customFocusLabel,
      scheme,
      setSeedKey,
      setDark,
      toggleDark,
      focusDynamicEntity,
    }),
    [seedKey, activeSeed, dark, customFocusLabel, scheme, setSeedKey, setDark, toggleDark, focusDynamicEntity]
  );

  return <YoinThemeContext.Provider value={value}>{children}</YoinThemeContext.Provider>;
}

export function useYoinTheme() {
  const ctx = useContext(YoinThemeContext);
  if (!ctx) throw new Error('useYoinTheme must be used inside YoinThemeProvider');
  return ctx;
}
