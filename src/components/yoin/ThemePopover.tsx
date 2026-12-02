'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronRight,
  DarkMode,
  LightMode,
  Palette,
  Sparkle,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { YoinMotion } from '@/design/motion';
import { COLOR_SEEDS, generateExpressiveScheme } from '@/design/palette';
import { triggerHaptic } from '@/lib/haptics';

export function ThemePopover() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { locale, t } = useI18n();
  const {
    seedKey,
    dark,
    customFocusLabel,
    setSeedKey,
    toggleDark,
    focusDynamicEntity,
  } = useYoinTheme();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const currentSeed = COLOR_SEEDS[seedKey] ?? COLOR_SEEDS.yoin;
  const activeSeedName = locale === 'zh' ? currentSeed.name : currentSeed.englishName;

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5 sm:gap-2">
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        transition={YoinMotion.expressiveFastSpatial}
        onClick={() => {
          triggerHaptic('light');
          toggleDark();
        }}
        aria-label={dark ? t.theme.toLightAria : t.theme.toDarkAria}
        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors"
        style={{
          background: 'var(--surfaceContainerHigh)',
          color: 'var(--onSurface)',
        }}
      >
        {dark ? <LightMode size={20} /> : <DarkMode size={20} />}
      </motion.button>

      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        transition={YoinMotion.expressiveFastSpatial}
        onClick={() => {
          triggerHaptic('light');
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-label={t.theme.popoverAria}
        className="flex h-10 w-10 cursor-pointer items-center justify-center gap-2 rounded-full px-0 text-[13px] font-medium transition-colors sm:w-auto sm:px-3.5"
        style={{
          background: open ? 'var(--primaryContainer)' : 'var(--surfaceContainerHigh)',
          color: open ? 'var(--onPrimaryContainer)' : 'var(--onSurface)',
        }}
      >
        <Palette size={18} />
        <span className="hidden sm:inline">
          {customFocusLabel ? `${t.theme.focusPrefix} · ${customFocusLabel}` : activeSeedName}
        </span>
      </motion.button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -6 }}
            transition={YoinMotion.expressiveDefaultSpatial}
            className="absolute right-0 top-12 z-50 w-[300px] origin-top-right rounded-[24px] p-4"
            style={{
              background: 'var(--surfaceContainerHigh)',
              color: 'var(--onSurface)',
              border: '1px solid var(--outlineVariant)',
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-rond text-[15px] font-semibold">{t.theme.heading}</div>
                <div className="text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                  {t.theme.subtitle}
                </div>
              </div>
              {customFocusLabel ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    focusDynamicEntity(null);
                  }}
                  className="shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    background: 'var(--secondaryContainer)',
                    color: 'var(--onSecondaryContainer)',
                  }}
                >
                  {t.theme.resetFocus}
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {Object.values(COLOR_SEEDS).map((seed) => {
                const preview = generateExpressiveScheme(seed, dark);
                const selected = !customFocusLabel && seedKey === seed.key;
                const primaryName = locale === 'zh' ? seed.name : seed.englishName;
                const secondaryName = locale === 'zh' ? seed.englishName : seed.name;
                return (
                  <button
                    key={seed.key}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setSeedKey(seed.key);
                    }}
                    className="flex cursor-pointer items-center gap-2.5 rounded-[14px] p-2.5 text-left transition-transform active:scale-[0.97]"
                    style={{
                      background: selected ? 'var(--surfaceContainerHighest)' : 'var(--surfaceContainerLow)',
                      outline: selected ? '1.5px solid var(--primary)' : '1px solid transparent',
                    }}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{ background: preview.primary, color: preview.onPrimary }}
                    >
                      {selected ? <Check size={15} strokeWidth={2.2} /> : null}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">{primaryName}</div>
                      <div className="truncate text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                        {secondaryName}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--outlineVariant)' }}>
              <Link
                href="/design"
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-[14px] px-3 py-2.5 text-[13px] font-medium transition-colors"
                style={{
                  background: 'var(--surfaceContainerLow)',
                  color: 'var(--primary)',
                }}
              >
                <span className="flex items-center gap-2">
                  <Sparkle size={18} />
                  <span>{t.theme.designLabLink}</span>
                </span>
                <ChevronRight size={18} />
              </Link>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
