'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Album,
  Artist,
  Check,
  DarkMode,
  Database,
  Favorite,
  FavoriteFilled,
  History,
  Home,
  HomeFilled,
  Insights,
  Library,
  LibraryFilled,
  LightMode,
  MusicNote,
  Palette,
  Pause,
  PlayFilled,
  Search,
  Sparkle,
  Trophy,
  TrophyFilled,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { YoinMotion } from '@/design/motion';
import {
  COLOR_SEEDS,
  getServiceTone,
  SERVICE_HUE_SPECS,
  type ServiceId,
} from '@/design/palette';
import { SHAPE_NAMES } from '@/design/shapes';
import { YoinTokens } from '@/design/tokens';
import { getServiceLabel } from '@/lib/i18n/dictionaries';
import { triggerHaptic } from '@/lib/haptics';

const DEMO_ICONS = [
  { name: 'Home', Icon: Home },
  { name: 'HomeFilled', Icon: HomeFilled },
  { name: 'Library', Icon: Library },
  { name: 'LibraryFilled', Icon: LibraryFilled },
  { name: 'Trophy', Icon: Trophy },
  { name: 'TrophyFilled', Icon: TrophyFilled },
  { name: 'Search', Icon: Search },
  { name: 'Palette', Icon: Palette },
  { name: 'Sparkle', Icon: Sparkle },
  { name: 'MusicNote', Icon: MusicNote },
  { name: 'Album', Icon: Album },
  { name: 'Artist', Icon: Artist },
  { name: 'Insights', Icon: Insights },
  { name: 'History', Icon: History },
  { name: 'Favorite', Icon: Favorite },
  { name: 'FavoriteFilled', Icon: FavoriteFilled },
  { name: 'PlayFilled', Icon: PlayFilled },
  { name: 'Pause', Icon: Pause },
  { name: 'Database', Icon: Database },
  { name: 'DarkMode', Icon: DarkMode },
  { name: 'LightMode', Icon: LightMode },
];

export default function DesignLabPage() {
  const { seedKey, setSeedKey, dark, toggleDark, activeSeed, scheme } = useYoinTheme();
  const { locale, t } = useI18n();
  const [bounced, setBounced] = useState(false);

  const activeSeedName = locale === 'zh' ? activeSeed.name : activeSeed.englishName;

  const roleEntries = [
    { key: 'primary', bg: scheme.primary, fg: scheme.onPrimary },
    { key: 'primaryContainer', bg: scheme.primaryContainer, fg: scheme.onPrimaryContainer },
    { key: 'secondary', bg: scheme.secondary, fg: scheme.onSecondary },
    { key: 'secondaryContainer', bg: scheme.secondaryContainer, fg: scheme.onSecondaryContainer },
    { key: 'tertiary', bg: scheme.tertiary, fg: scheme.onTertiary },
    { key: 'tertiaryContainer', bg: scheme.tertiaryContainer, fg: scheme.onTertiaryContainer },
    { key: 'vivid', bg: scheme.vivid, fg: scheme.onVivid },
    { key: 'surfaceContainerLow', bg: scheme.surfaceContainerLow, fg: scheme.onSurface },
    { key: 'surfaceContainer', bg: scheme.surfaceContainer, fg: scheme.onSurface },
    { key: 'surfaceContainerHigh', bg: scheme.surfaceContainerHigh, fg: scheme.onSurface },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-rond text-[30px] font-semibold tracking-tight">{t.designPage.heading}</h1>
          <p className="mt-1 text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {t.designPage.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            toggleDark();
          }}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-transform active:scale-[0.97]"
          style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
        >
          {dark ? <LightMode size={18} /> : <DarkMode size={18} />}
          <span>{dark ? t.designPage.switchToLight : t.designPage.switchToDark}</span>
        </button>
      </section>

      {/* SPEC_2025 Color Palette */}
      <section className="space-y-3 rounded-[24px] p-5" style={{ background: 'var(--surfaceContainerLow)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-rond text-[18px] font-semibold">
            {t.designPage.sec1Prefix} ({t.designPage.sec1SeedPrefix}
            {activeSeedName} · H {activeSeed.h}°)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {Object.values(COLOR_SEEDS).map((seed) => (
              <button
                key={seed.key}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setSeedKey(seed.key);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium transition-transform active:scale-95"
                style={{
                  background: seedKey === seed.key ? 'var(--primary)' : 'var(--surfaceContainerHigh)',
                  color: seedKey === seed.key ? 'var(--onPrimary)' : 'var(--onSurfaceVariant)',
                }}
              >
                {seedKey === seed.key ? <Check size={13} /> : null}
                <span>{locale === 'zh' ? seed.name : seed.englishName}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {roleEntries.map((r) => (
            <div
              key={r.key}
              className="flex h-20 flex-col justify-between rounded-[16px] p-3"
              style={{ background: r.bg, color: r.fg }}
            >
              <span className="text-[12px] font-semibold">{r.key}</span>
              <span className="tabular-nums text-[10px] opacity-80">{r.bg}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Harmonized Service Hues */}
      <section className="space-y-3 rounded-[24px] p-5" style={{ background: 'var(--surfaceContainerLow)' }}>
        <h2 className="font-rond text-[18px] font-semibold">{t.designPage.sec2Title}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(SERVICE_HUE_SPECS) as ServiceId[]).map((id) => {
            const spec = SERVICE_HUE_SPECS[id];
            const tone = getServiceTone(id, activeSeed.h, dark);
            return (
              <div
                key={id}
                className="rounded-[18px] p-4"
                style={{ background: tone.container, color: tone.onContainer }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[15px] font-semibold">{getServiceLabel(id, locale)}</span>
                  <span
                    className="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{ background: tone.accent, color: tone.onAccent }}
                  >
                    {spec.sourceHue}° → {tone.harmonizedHue.toFixed(1)}°
                  </span>
                </div>
                <p className="mt-2 text-[12px] opacity-80">{t.designPage.sec2Desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Spring Physics Playground */}
      <section className="space-y-4 rounded-[24px] p-5" style={{ background: 'var(--surfaceContainerLow)' }}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-rond text-[18px] font-semibold">{t.designPage.sec3Title}</h2>
            <p className="text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.designPage.sec3Desc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('medium');
              setBounced((b) => !b);
            }}
            className="shrink-0 cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold transition-transform active:scale-[0.97]"
            style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
          >
            {t.designPage.triggerSpringBtn}
          </button>
        </div>

        <div className="space-y-2.5">
          {[
            { label: 'Expressive Fast Spatial (ζ=0.6, k=800)', spec: YoinMotion.expressiveFastSpatial, color: 'var(--primary)' },
            { label: 'Expressive Default Spatial (ζ=0.8, k=380)', spec: YoinMotion.expressiveDefaultSpatial, color: 'var(--tertiary)' },
            { label: 'Standard Default Spatial (ζ=0.9, k=700)', spec: YoinMotion.standardDefaultSpatial, color: 'var(--secondary)' },
            { label: 'Mascot Hop (ζ=0.42, k=520)', spec: YoinMotion.mascotHop, color: 'var(--vivid)' },
          ].map((row) => (
            <div key={row.label} className="rounded-[16px] p-3" style={{ background: 'var(--surfaceContainer)' }}>
              <div className="mb-2 text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
                {row.label}
              </div>
              <div className="relative h-9 w-full overflow-hidden rounded-full p-1" style={{ background: 'var(--surfaceContainerHigh)' }}>
                <motion.div
                  animate={{ x: bounced ? 'calc(100% + 140px)' : 0 }}
                  transition={row.spec}
                  className="h-7 w-16 rounded-full"
                  style={{ background: row.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 15 Decorative Shapes & 10-Level Radii */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-[24px] p-5" style={{ background: 'var(--surfaceContainerLow)' }}>
          <h2 className="font-rond mb-3 text-[18px] font-semibold">{t.designPage.sec4Title}</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {SHAPE_NAMES.map((shapeName) => (
              <div
                key={shapeName}
                className="flex flex-col items-center gap-1.5 rounded-[14px] p-2.5"
                style={{ background: 'var(--surfaceContainer)' }}
              >
                <MaterialShape shape={shapeName} size={42} fill="var(--primaryContainer)" />
                <span className="truncate text-[10px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                  {shapeName}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-[24px] p-5" style={{ background: 'var(--surfaceContainerLow)' }}>
          <h2 className="font-rond text-[18px] font-semibold">{t.designPage.sec5Title}</h2>
          <div className="grid grid-cols-5 gap-2">
            {Object.entries(YoinTokens.radius).map(([name, px]) => (
              <div
                key={name}
                className="flex h-14 flex-col items-center justify-center text-[11px]"
                style={{
                  borderRadius: Math.min(px, 24),
                  background: 'var(--surfaceContainerHigh)',
                }}
              >
                <b>{name}</b>
                <span style={{ color: 'var(--onSurfaceVariant)' }}>{px}dp</span>
              </div>
            ))}
          </div>

          <div className="rounded-[16px] p-4" style={{ background: 'var(--surfaceContainer)' }}>
            <div className="font-rond text-[24px] font-semibold">{t.designPage.typePreviewTitle}</div>
            <div className="groove-score mt-1 text-[34px] font-bold">
              9.6 / 10.0 · 284.5h (GrooveType)
            </div>
          </div>
        </div>
      </section>

      {/* Yoin Symbols Grid */}
      <section className="rounded-[24px] p-5" style={{ background: 'var(--surfaceContainerLow)' }}>
        <h2 className="font-rond mb-3 text-[18px] font-semibold">{t.designPage.sec6Title}</h2>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-7">
          {DEMO_ICONS.map(({ name, Icon }) => (
            <div
              key={name}
              className="flex flex-col items-center gap-1.5 rounded-[14px] p-3"
              style={{ background: 'var(--surfaceContainer)' }}
            >
              <Icon size={24} />
              <span className="truncate text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {name}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
