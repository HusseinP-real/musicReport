'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Artist,
  Calendar,
  Check,
  ChevronRight,
  History,
  Insights,
  LibraryAdd,
  MusicNote,
  Palette,
  Sparkle,
  Trophy,
  Info,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { EntityArtwork } from '@/components/report/EntityArtwork';
import { ReportFilterChips } from '@/components/report/ReportFilterChips';
import { ShareButton } from '@/components/share/ShareSheet';
import { MaterialShape, ShapeBadge } from '@/components/yoin/MaterialShape';
import { YoinMotion } from '@/design/motion';
import { cardPaletteForKey, getServiceTone } from '@/design/palette';
import { pickShapeForKey } from '@/design/shapes';
import { formatMonthLabel, getPersonaCopy, getServiceLabel } from '@/lib/i18n/dictionaries';
import { triggerHaptic } from '@/lib/haptics';
import { DEMO_REPLAY_SUMMARY } from '@/lib/music/demoData';

interface LiveShelfItem {
  id: string;
  name: string;
  artistName: string;
  artworkUrl: string | null;
  bgColor: string | null;
}

function LiveShelfSection({
  title,
  subtitle,
  manageHref,
  manageLabel,
  items,
  customFocusLabel,
  onSelectItem,
}: {
  title: string;
  subtitle: string;
  manageHref: string;
  manageLabel: string;
  items: LiveShelfItem[];
  customFocusLabel: string | null;
  onSelectItem: (item: LiveShelfItem) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section
      className="rounded-[24px] p-5"
      style={{ background: 'var(--surfaceContainerLow)' }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-rond text-[18px] font-semibold">{title}</h3>
          <p className="text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {subtitle}
          </p>
        </div>
        <Link
          href={manageHref}
          className="inline-flex items-center gap-1 text-[13px] font-medium"
          style={{ color: 'var(--primary)' }}
        >
          <span>{manageLabel}</span>
          <ChevronRight size={16} />
        </Link>
      </div>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {items.map((item) => {
          const focused = customFocusLabel === item.name;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              className="w-[116px] shrink-0 cursor-pointer text-left transition-transform active:scale-[0.97]"
            >
              <div
                className="relative h-[116px] w-[116px] overflow-hidden rounded-[12px]"
                style={{
                  background: item.bgColor ?? 'var(--surfaceContainerHigh)',
                  outline: focused ? '2px solid var(--primary)' : 'none',
                }}
              >
                {item.artworkUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.artworkUrl} alt={item.name} className="h-full w-full object-cover" />
                ) : null}
              </div>
              <div className="mt-1.5 truncate text-[13px] font-semibold">{item.name}</div>
              <div className="truncate text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {item.artistName}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function OverviewPage() {
  const {
    report,
    filter,
    setTimeRange,
    isDemo,
    appleMusicSnapshot,
    spotifySnapshot,
    neteaseSnapshot,
    artworkFor,
  } = useMusicReport();
  const { dark, activeSeed, customFocusLabel, focusDynamicEntity } = useYoinTheme();
  const { locale, t } = useI18n();

  const [trendMetric, setTrendMetric] = useState<'minutes' | 'plays'>('minutes');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  /** Persona, hourly rhythm, streaks and per-day stats need real per-play timestamps. */
  const hasTimeOfDay = report.fidelity.hasTimeOfDay;
  const exactBasisLabel =
    report.fidelity.approxPlays > 0
      ? `${t.overview.exactPlaysBasisPrefix} ${report.fidelity.exactPlays.toLocaleString()} ${t.overview.exactPlaysBasisSuffix}`
      : null;

  const topArtist = report.topArtists[0] ?? null;
  const topArtistPalette = useMemo(
    () => (topArtist ? cardPaletteForKey(topArtist.name, dark) : { pal: 'var(--primary)', acc: 'var(--primary)', hue: 288 }),
    [topArtist, dark]
  );

  const personaCopy = useMemo(
    () => getPersonaCopy(report.persona.id, locale),
    [report.persona.id, locale]
  );

  const denseTrend = report.monthlyTrend.length > 18;

  const maxMonthlyVal = useMemo(() => {
    const vals = report.monthlyTrend.map((m) => (trendMetric === 'minutes' ? m.totalMinutes : m.playCount));
    return Math.max(1, ...vals);
  }, [report.monthlyTrend, trendMetric]);

  const maxHourlyMins = useMemo(() => {
    return Math.max(1, ...report.hourlyDistribution.map((h) => h.totalMinutes));
  }, [report.hourlyDistribution]);

  const activeMonth =
    hoveredMonthIdx !== null
      ? report.monthlyTrend[hoveredMonthIdx]
      : report.monthlyTrend[report.monthlyTrend.length - 1] ?? null;

  const activeHourBucket =
    hoveredHour !== null
      ? report.hourlyDistribution[hoveredHour]
      : report.hourlyDistribution[report.highlights.peakHour] ?? null;

  const dateSpanLabel = useMemo(() => {
    if (filter.range === '2026') return t.overview.yearEnd2026RangeBadge;
    if (!report.dateSpan) return t.overview.noRecordsSpan;
    const fmt = (ts: number) => {
      const d = new Date(ts);
      return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    };
    return `${fmt(report.dateSpan.start)} — ${fmt(report.dateSpan.end)}`;
  }, [filter.range, report.dateSpan, t.overview.noRecordsSpan, t.overview.yearEnd2026RangeBadge]);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Editorial Hero Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex items-center gap-2 text-[12px] font-medium" style={{ color: 'var(--primary)' }}>
            <Calendar size={15} />
            <span className="tabular-nums">{dateSpanLabel}</span>
            {hasTimeOfDay ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {report.activeDays} {t.overview.activeDaysSuffix}
                </span>
              </>
            ) : null}
          </div>
          <h1 className="font-rond text-[32px] font-semibold leading-tight tracking-tight sm:text-[38px]">
            {filter.range === '2026' ? t.overview.yearEnd2026HeroTitle : t.overview.heroTitle}
          </h1>
          <p className="mt-1 text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {isDemo
              ? t.overview.demoNotice
              : neteaseSnapshot
                ? t.overview.neteaseCumulativeNotice
                : t.overview.localNotice}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <ShareButton />
          <Link
            href="/app/import"
            onClick={() => triggerHaptic('medium')}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-transform active:scale-[0.97]"
            style={{
              background: 'var(--primary)',
              color: 'var(--onPrimary)',
            }}
          >
            <LibraryAdd size={18} />
            <span>{isDemo ? t.overview.importCtaDemo : t.overview.importCtaAdd}</span>
          </Link>
        </div>
      </section>

      {/* Filters */}
      <ReportFilterChips />

      {/* Undated plays (NetEase history, first Apple Music sync) only fit under "All time". */}
      {filter.range !== 'all' && report.fidelity.undatedExcludedPlays > 0 ? (
        <div
          role="note"
          className="-mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-[16px] px-4 py-2.5 text-[12px] leading-relaxed"
          style={{ background: 'var(--surfaceContainerLow)', color: 'var(--onSurfaceVariant)' }}
        >
          <span className="flex items-start gap-2">
            <Info size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--primary)' }} />
            <span>
              <span className="tabular-nums font-semibold" style={{ color: 'var(--onSurface)' }}>
                {report.fidelity.undatedExcludedPlays.toLocaleString()}
              </span>{' '}
              {t.overview.undatedExcludedNotice}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setTimeRange('all');
            }}
            className="shrink-0 cursor-pointer rounded-full px-3 py-1 text-[12px] font-semibold transition-transform active:scale-[0.97]"
            style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
          >
            {t.overview.undatedExcludedCta}
          </button>
        </div>
      ) : null}

      {/* Yoin Activities Bento Grid */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-12">
        {/* Hero Card: Listening Time & Plays */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={YoinMotion.expressiveDefaultSpatial}
          className="yoin-card-wash relative flex flex-col justify-between overflow-hidden rounded-[24px] p-5 md:col-span-6"
          style={{ ['--card-pal' as string]: 'var(--primary)' }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span
                className="text-[12px] font-medium tracking-wide"
                style={{ color: 'var(--onSurfaceVariant)' }}
              >
                {t.overview.totalListeningLabel}
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="groove-score text-[46px] font-bold leading-none tracking-tight sm:text-[52px]">
                  {report.totalHours}
                </span>
                <span className="text-[16px] font-medium" style={{ color: 'var(--primary)' }}>
                  {t.overview.hoursUnit}
                </span>
              </div>
              <div className="tabular-nums mt-1.5 text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {report.totalMinutes.toLocaleString()} {t.overview.minutesUnit} ·{' '}
                {report.totalPlays.toLocaleString()} {t.overview.playsUnit}
              </div>
            </div>

            <ShapeBadge shape="Cookie12Sided" size={62}>
              <Insights size={26} />
            </ShapeBadge>
          </div>

          <div
            className="mt-5 grid grid-cols-3 gap-2 pt-3"
            style={{ borderTop: '1px solid color-mix(in oklab, var(--outlineVariant) 55%, transparent)' }}
          >
            <div>
              <div className="text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.dailyAvgLabel}
              </div>
              <div className="tabular-nums mt-0.5 text-[16px] font-semibold">
                {hasTimeOfDay ? `${report.avgDailyMinutes}m` : t.overview.emptyValue}
              </div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.uniqueTracksLabel}
              </div>
              <div className="tabular-nums mt-0.5 text-[16px] font-semibold">{report.uniqueTracks}</div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.discoveryRateLabel}
              </div>
              <div className="tabular-nums mt-0.5 text-[16px] font-semibold">{report.discoveryRatePercent}%</div>
            </div>
          </div>
        </motion.div>

        {/* Top Artist Card (click to shift global SPEC_2025 theme!) */}
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...YoinMotion.expressiveDefaultSpatial, delay: 0.04 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => {
            if (!topArtist) return;
            triggerHaptic('medium');
            focusDynamicEntity(customFocusLabel === topArtist.name ? null : topArtist.name);
          }}
          className="yoin-card-wash group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[24px] p-5 text-left md:col-span-3"
          style={{ ['--card-pal' as string]: topArtistPalette.pal }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.topArtistLabel}
              </span>
              <h2 className="font-rond mt-1 line-clamp-2 text-[20px] font-semibold leading-snug sm:text-[22px]">
                {topArtist ? topArtist.name : t.overview.noArtistFallback}
              </h2>
            </div>

            <EntityArtwork
              url={topArtist ? artworkFor('artist', topArtist.key) : null}
              kind="artist"
              alt={topArtist?.name ?? ''}
              size={52}
              fallback={
                <MaterialShape
                  shape={topArtist ? pickShapeForKey(topArtist.name) : 'Bun'}
                  size={52}
                  fill={topArtistPalette.pal}
                >
                  <span style={{ color: 'var(--surface)' }}>
                    <Artist size={22} />
                  </span>
                </MaterialShape>
              }
            />
          </div>

          <div className="mt-5 flex items-end justify-between gap-2">
            <div>
              <div className="tabular-nums text-[14px] font-semibold" style={{ color: topArtistPalette.acc }}>
                {topArtist
                  ? `${topArtist.totalMinutes.toLocaleString()} ${t.overview.minutesUnit} · ${topArtist.playCount.toLocaleString()} ${t.overview.playsUnit}`
                  : '—'}
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                <Palette size={13} />
                <span>
                  {topArtist && customFocusLabel === topArtist.name
                    ? t.overview.topArtistFocusedHint
                    : t.overview.topArtistTapHint}
                </span>
              </div>
            </div>
            {topArtist && customFocusLabel === topArtist.name ? (
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full"
                style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
              >
                <Check size={14} />
              </span>
            ) : null}
          </div>
        </motion.button>

        {/* Listening Persona Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...YoinMotion.expressiveDefaultSpatial, delay: 0.08 }}
          className="yoin-card-wash flex flex-col justify-between rounded-[24px] p-5 md:col-span-3"
          style={{ ['--card-pal' as string]: 'var(--tertiary)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.personaLabel}
              </span>
              <h2 className="font-rond mt-1 text-[20px] font-semibold sm:text-[22px]">
                {hasTimeOfDay ? personaCopy.title : t.overview.timestampsNeededTitle}
              </h2>
            </div>
            <MaterialShape
              shape={report.persona.badgeShape}
              size={48}
              fill="var(--tertiaryContainer)"
            >
              <span style={{ color: 'var(--onTertiaryContainer)' }}>
                <Sparkle size={20} />
              </span>
            </MaterialShape>
          </div>

          <p className="mt-2 text-[12px] leading-relaxed" style={{ color: 'var(--onSurfaceVariant)' }}>
            {hasTimeOfDay ? personaCopy.subtitle : t.overview.timestampsNeededBody}
          </p>

          <div className={`mt-4 items-center justify-between text-[12px] ${hasTimeOfDay ? 'flex' : 'hidden'}`}>
            <span
              className="tabular-nums rounded-full px-2.5 py-1 font-medium"
              style={{
                background: 'var(--surfaceContainerHigh)',
                color: 'var(--onSurface)',
              }}
            >
              {t.overview.streakPrefix} {report.longestStreakDays}
              {t.overview.streakSuffix}
            </span>
            <span className="tabular-nums font-semibold" style={{ color: 'var(--tertiary)' }}>
              {t.overview.lateNightPrefix} {report.lateNightRatioPercent}%
            </span>
          </div>
        </motion.div>

        {/* Bottom Highlight Strips (Yoin `act-strip`, height 44px, full pill) */}
        <div className="flex flex-col gap-2.5 sm:flex-row md:col-span-12">
          <div
            className="flex h-11 flex-1 items-center justify-between gap-3 rounded-full px-4"
            style={{ background: 'var(--surfaceContainerLow)' }}
          >
            <div className="flex min-w-0 items-center gap-2 text-[13px]">
              <MusicNote size={16} style={{ color: 'var(--primary)' }} />
              <span className="shrink-0" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.repeatChampionLabel}
              </span>
              <b className="truncate font-semibold">
                {report.highlights.repeatChampion
                  ? `${report.highlights.repeatChampion.trackName} — ${report.highlights.repeatChampion.artistName}`
                  : t.overview.emptyValue}
              </b>
            </div>
            <span className="tabular-nums shrink-0 text-[12px] font-semibold" style={{ color: 'var(--primary)' }}>
              {report.highlights.repeatChampion
                ? `${report.highlights.repeatChampion.playCount} ${t.overview.playsUnit}`
                : ''}
            </span>
          </div>

          <div
            className="flex h-11 flex-1 items-center justify-between gap-3 rounded-full px-4"
            style={{ background: 'var(--surfaceContainerLow)' }}
          >
            <div className="flex min-w-0 items-center gap-2 text-[13px]">
              <History size={16} style={{ color: 'var(--tertiary)' }} />
              <span className="shrink-0" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.mostIntenseDayLabel}
              </span>
              <b className="tabular-nums truncate font-semibold">
                {hasTimeOfDay && report.highlights.mostIntenseDay
                  ? report.highlights.mostIntenseDay.date
                  : t.overview.emptyValue}
              </b>
            </div>
            <span className="tabular-nums shrink-0 text-[12px] font-semibold" style={{ color: 'var(--tertiary)' }}>
              {hasTimeOfDay && report.highlights.mostIntenseDay
                ? `${report.highlights.mostIntenseDay.minutes} ${t.overview.minutesUnit} · ${report.highlights.mostIntenseDay.plays} ${t.overview.playsUnit}`
                : ''}
            </span>
          </div>
        </div>
      </section>

      {/* Live Streaming Shelves (Apple Music, Spotify, NetEase) */}
      {appleMusicSnapshot &&
      appleMusicSnapshot.heavyRotation.length > 0 &&
      (filter.source === 'all' || filter.source === 'apple_music') ? (
        <LiveShelfSection
          title={t.appleMusic.overviewShelfTitle}
          subtitle={t.appleMusic.overviewShelfSubtitle}
          manageHref="/app/import#apple-music"
          manageLabel={t.appleMusic.manageLink}
          items={appleMusicSnapshot.heavyRotation}
          customFocusLabel={customFocusLabel}
          onSelectItem={(item) => {
            triggerHaptic('selection');
            focusDynamicEntity(
              customFocusLabel === item.name ? null : item.name,
              item.bgColor ?? undefined
            );
          }}
        />
      ) : null}

      {spotifySnapshot &&
      spotifySnapshot.topTracks.length > 0 &&
      (filter.source === 'all' || filter.source === 'spotify') ? (
        <LiveShelfSection
          title={t.spotify.overviewShelfTitle}
          subtitle={t.spotify.overviewShelfSubtitle}
          manageHref="/app/import#spotify"
          manageLabel={t.spotify.manageLink}
          items={spotifySnapshot.topTracks}
          customFocusLabel={customFocusLabel}
          onSelectItem={(item) => {
            triggerHaptic('selection');
            focusDynamicEntity(
              customFocusLabel === item.name ? null : item.name,
              item.bgColor ?? undefined
            );
          }}
        />
      ) : null}

      {neteaseSnapshot &&
      neteaseSnapshot.topTracks.length > 0 &&
      (filter.source === 'all' || filter.source === 'netease') ? (
        <LiveShelfSection
          title={t.netease.overviewShelfTitle}
          subtitle={t.netease.overviewShelfSubtitle}
          manageHref="/app/import#netease"
          manageLabel={t.netease.manageLink}
          items={neteaseSnapshot.topTracks}
          customFocusLabel={customFocusLabel}
          onSelectItem={(item) => {
            triggerHaptic('selection');
            focusDynamicEntity(
              customFocusLabel === item.name ? null : item.name,
              item.bgColor ?? undefined
            );
          }}
        />
      ) : null}

      {/* Expressive Data Visualizations */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Monthly Trend Pill Chart */}
        <div
          className="min-w-0 overflow-hidden rounded-[24px] p-5 lg:col-span-7"
          style={{ background: 'var(--surfaceContainerLow)' }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-rond text-[18px] font-semibold">{t.overview.monthlyTrendTitle}</h3>
              <p className="tabular-nums text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {activeMonth
                  ? `${activeMonth.monthKey} · ${activeMonth.totalMinutes.toLocaleString()} ${t.overview.minutesUnit} · ${activeMonth.playCount.toLocaleString()} ${t.overview.playsUnit} · ${activeMonth.uniqueArtists} ${t.overview.artistsUnit}`
                  : t.overview.noMonthlyData}
              </p>
            </div>

            <div
              className="inline-flex rounded-full p-1 text-[12px] font-medium"
              style={{ background: 'var(--surfaceContainerHigh)' }}
            >
              {(['minutes', 'plays'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setTrendMetric(m);
                  }}
                  className="cursor-pointer rounded-full px-3 py-1 transition-all active:scale-95"
                  style={{
                    background: trendMetric === m ? 'var(--primary)' : 'transparent',
                    color: trendMetric === m ? 'var(--onPrimary)' : 'var(--onSurfaceVariant)',
                  }}
                >
                  {m === 'minutes' ? t.overview.metricMinutes : t.overview.metricPlays}
                </button>
              ))}
            </div>
          </div>

          {report.monthlyTrend.length > 0 ? (
            <div
              className={`flex h-48 min-w-0 items-end pt-4 ${denseTrend ? 'gap-[2px]' : 'gap-1 sm:gap-2'}`}
            >
              {report.monthlyTrend.map((m, idx) => {
                const value = trendMetric === 'minutes' ? m.totalMinutes : m.playCount;
                // Long histories (e.g. multi-year Apple Music exports) would overflow the card
                // if every month got a label, so dense charts only label each January with its year.
                const monthLabel = denseTrend
                  ? m.monthKey.endsWith('-01')
                    ? m.monthKey.slice(0, 4)
                    : ''
                  : formatMonthLabel(m.monthKey, locale);
                const heightPct = value === 0 ? 5 : Math.max(8, Math.round((value / maxMonthlyVal) * 100));
                const isActive =
                  hoveredMonthIdx !== null
                    ? hoveredMonthIdx === idx
                    : idx === report.monthlyTrend.length - 1;
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onFocus={() => setHoveredMonthIdx(idx)}
                    onClick={() => {
                      triggerHaptic('selection');
                      setHoveredMonthIdx(idx);
                    }}
                    aria-label={m.monthKey}
                    className="group flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 sm:gap-2"
                  >
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ ...YoinMotion.expressiveDefaultSpatial, delay: Math.min(idx * 0.02, 0.25) }}
                      className="w-full max-w-[30px] origin-bottom rounded-full transition-colors"
                      style={{
                        height: `${heightPct}%`,
                        background:
                          value === 0 && !isActive
                            ? 'var(--surfaceContainerHighest)'
                            : isActive
                              ? 'var(--primary)'
                              : 'var(--primaryContainer)',
                        opacity: value === 0 && !isActive ? 0.85 : isActive ? 1 : 0.45,
                      }}
                    />
                    <span
                      className={`tabular-nums text-[9px] sm:text-[11px] ${denseTrend ? 'h-[14px] overflow-visible whitespace-nowrap' : ''}`}
                      style={{
                        color: isActive ? 'var(--onSurface)' : 'var(--onSurfaceVariant)',
                        fontWeight: isActive ? 600 : 400,
                      }}
                    >
                      {monthLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex h-48 items-center justify-center text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.overview.filteredEmpty}
            </div>
          )}
        </div>

        {/* 24h Circadian Listening Rhythm */}
        <div
          className="rounded-[24px] p-5 lg:col-span-5"
          style={{ background: 'var(--surfaceContainerLow)' }}
        >
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="font-rond text-[18px] font-semibold">{t.overview.rhythmTitle}</h3>
              <p className="tabular-nums text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {!hasTimeOfDay
                  ? t.overview.timestampsNeededTitle
                  : activeHourBucket
                  ? `${activeHourBucket.label} · ${activeHourBucket.totalMinutes.toLocaleString()} ${t.overview.minutesUnit} · ${activeHourBucket.playCount.toLocaleString()} ${t.overview.playsUnit}`
                  : `${t.overview.peakLabel} ${report.highlights.peakHourLabel}`}
              </p>
            </div>
            {hasTimeOfDay ? (
              <span
                className="tabular-nums rounded-full px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  background: 'var(--tertiaryContainer)',
                  color: 'var(--onTertiaryContainer)',
                }}
              >
                {t.overview.peakLabel} {report.highlights.peakHourLabel}
              </span>
            ) : null}
          </div>

          {!hasTimeOfDay ? (
            <div
              className="flex h-40 items-center justify-center px-4 text-center text-[13px] leading-relaxed"
              style={{ color: 'var(--onSurfaceVariant)' }}
            >
              {t.overview.timestampsNeededBody}
            </div>
          ) : (
          <>
          <div className="flex h-40 items-end gap-[2px] pt-2 sm:gap-1">
            {report.hourlyDistribution.map((bucket) => {
              const pct = Math.max(6, Math.round((bucket.totalMinutes / maxHourlyMins) * 100));
              const isPeak = bucket.hour === report.highlights.peakHour;
              const isSelected = hoveredHour === bucket.hour;
              const isLateNight = bucket.hour >= 23 || bucket.hour < 4;
              return (
                <button
                  key={bucket.hour}
                  type="button"
                  onMouseEnter={() => setHoveredHour(bucket.hour)}
                  onFocus={() => setHoveredHour(bucket.hour)}
                  onClick={() => {
                    triggerHaptic('selection');
                    setHoveredHour(bucket.hour);
                  }}
                  aria-label={`${bucket.label} ${bucket.totalMinutes} ${t.overview.minutesUnit}`}
                  className="flex h-full flex-1 cursor-pointer flex-col items-center justify-end"
                >
                  <div
                    className="w-full rounded-full transition-all duration-200"
                    style={{
                      height: `${pct}%`,
                      background: isSelected
                        ? 'var(--primary)'
                        : isPeak
                          ? 'var(--vivid)'
                          : isLateNight
                            ? 'var(--tertiary)'
                            : 'var(--surfaceContainerHighest)',
                      opacity: isSelected || isPeak ? 1 : isLateNight ? 0.75 : 0.85,
                    }}
                  />
                </button>
              );
            })}
          </div>
          <div className="tabular-nums mt-2 flex justify-between text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>23:00</span>
          </div>
          {exactBasisLabel ? (
            <p className="tabular-nums mt-2 text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {exactBasisLabel}
            </p>
          ) : null}
          </>
          )}
        </div>
      </section>

      {/* Top 5 Previews & Platform Breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Top 5 Artists */}
        <div
          className="rounded-[24px] p-5 lg:col-span-5"
          style={{ background: 'var(--surfaceContainerLow)' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-rond text-[18px] font-semibold">{t.overview.topArtistsHeading}</h3>
            <Link
              href="/app/rankings?tab=artists"
              onClick={() => triggerHaptic('light')}
              className="inline-flex items-center gap-1 text-[13px] font-medium"
              style={{ color: 'var(--primary)' }}
            >
              <span>{t.overview.allRankingsLink}</span>
              <ChevronRight size={16} />
            </Link>
          </div>
          <div className="space-y-2">
            {report.topArtists.slice(0, 5).map((artist, idx) => {
              const pal = cardPaletteForKey(artist.name, dark);
              return (
                <div
                  key={artist.key}
                  className="flex items-center gap-3 rounded-[16px] p-2.5"
                  style={{ background: 'var(--surfaceContainer)' }}
                >
                  <span className="groove-score w-6 text-center text-[15px] font-bold" style={{ color: pal.acc }}>
                    {idx + 1}
                  </span>
                  <EntityArtwork
                    url={artworkFor('artist', artist.key)}
                    kind="artist"
                    alt={artist.name}
                    size={36}
                    fallback={
                      <MaterialShape shape={pickShapeForKey(artist.name)} size={36} fill={pal.pal}>
                        <span className="text-[12px] font-bold" style={{ color: 'var(--surface)' }}>
                          {artist.name.slice(0, 1)}
                        </span>
                      </MaterialShape>
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold">{artist.name}</div>
                    <div className="tabular-nums text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                      {artist.totalMinutes.toLocaleString()} {t.overview.minutesUnit} · {artist.playCount.toLocaleString()} {t.overview.playsUnit}
                    </div>
                  </div>
                  <span className="tabular-nums text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {artist.sharePercent}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top 5 Tracks */}
        <div
          className="rounded-[24px] p-5 lg:col-span-4"
          style={{ background: 'var(--surfaceContainerLow)' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-rond text-[18px] font-semibold">{t.overview.topTracksHeading}</h3>
            <Link
              href="/app/rankings?tab=tracks"
              onClick={() => triggerHaptic('light')}
              className="inline-flex items-center gap-1 text-[13px] font-medium"
              style={{ color: 'var(--primary)' }}
            >
              <span>{t.overview.viewDetailsLink}</span>
              <ChevronRight size={16} />
            </Link>
          </div>
          <div className="space-y-2">
            {report.topTracks.slice(0, 5).map((track, idx) => (
              <div
                key={track.key}
                className="flex items-center gap-3 rounded-[16px] p-2.5"
                style={{ background: 'var(--surfaceContainer)' }}
              >
                <span
                  className="groove-score flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
                  style={{
                    background: idx === 0 ? 'var(--primary)' : 'var(--surfaceContainerHigh)',
                    color: idx === 0 ? 'var(--onPrimary)' : 'var(--onSurfaceVariant)',
                  }}
                >
                  {idx + 1}
                </span>
                <EntityArtwork
                  url={artworkFor('track', track.key)}
                  kind="track"
                  alt={track.name}
                  size={36}
                  fallback={null}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold">{track.name}</div>
                  <div className="truncate text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {track.subtitle}
                  </div>
                </div>
                <div className="tabular-nums text-right text-[12px]">
                  <div className="font-semibold">
                    {track.playCount.toLocaleString()} {t.overview.playsUnit}
                  </div>
                  <div style={{ color: 'var(--onSurfaceVariant)' }}>{track.totalMinutes.toLocaleString()}m</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Source Distribution (Harmonized Service Hues) */}
        <div
          className="flex flex-col justify-between rounded-[24px] p-5 lg:col-span-3"
          style={{ background: 'var(--surfaceContainerLow)' }}
        >
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-rond text-[18px] font-semibold">{t.overview.sourceBreakdownHeading}</h3>
              <Trophy size={18} style={{ color: 'var(--primary)' }} />
            </div>

            <div className="space-y-3">
              {report.sourceBreakdown.map((item) => {
                const st = getServiceTone(item.source, activeSeed.h, dark);
                return (
                  <div key={item.source} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium">{getServiceLabel(item.source, locale)}</span>
                      <span className="tabular-nums" style={{ color: 'var(--onSurfaceVariant)' }}>
                        {item.sharePercent}% · {item.totalMinutes.toLocaleString()}m
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full"
                      style={{ background: 'var(--surfaceContainerHighest)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, item.sharePercent)}%`,
                          background: st.accent,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            className="mt-5 rounded-[16px] p-3 text-[12px]"
            style={{ background: 'var(--surfaceContainer)', color: 'var(--onSurfaceVariant)' }}
          >
            {t.overview.sourceBreakdownNote}
          </div>
        </div>
      </section>

      {/* Apple Music Replay 2026 Highlights (Genres, 2026 vs 2025, Monthly Champions) */}
      {isDemo && (filter.source === 'all' || filter.source === 'apple_music') ? (
        <section className="space-y-4">
          <div>
            <h2 className="font-rond text-[22px] font-semibold tracking-tight">
              {t.overview.replay2026.sectionTitle}
            </h2>
            <p className="text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.overview.replay2026.sectionSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Top 5 Genres of 2026 */}
            <div
              className="yoin-card-wash rounded-[24px] p-5 lg:col-span-4"
              style={{ ['--card-pal' as string]: 'var(--primary)' }}
            >
              <h3 className="font-rond mb-3 text-[18px] font-semibold">
                {t.overview.replay2026.genresTitle}
              </h3>
              <div className="space-y-2">
                {DEMO_REPLAY_SUMMARY.topGenres.map((genre, idx) => (
                  <div
                    key={genre}
                    className="flex items-center gap-3 rounded-[14px] px-3.5 py-2.5"
                    style={{ background: 'var(--surfaceContainer)' }}
                  >
                    <span
                      className="groove-score flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold"
                      style={{
                        background: idx === 0 ? 'var(--primary)' : 'var(--surfaceContainerHigh)',
                        color: idx === 0 ? 'var(--onPrimary)' : 'var(--onSurfaceVariant)',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span className="font-rond text-[15px] font-semibold">{genre}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Remember Last Year? (2026 vs 2025 Comparison) */}
            <div
              className="flex flex-col rounded-[24px] p-5 lg:col-span-8"
              style={{ background: 'var(--surfaceContainerLow)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-rond text-[16px] font-semibold sm:hidden">
                  {t.overview.replay2026.comparisonTitleShort}
                </h3>
                <h3 className="font-rond hidden text-[18px] font-semibold sm:block">
                  {t.overview.replay2026.comparisonTitle}
                </h3>
                <span className="text-[11px] font-medium sm:hidden" style={{ color: 'var(--onSurfaceVariant)' }}>
                  {t.overview.replay2026.comparisonSwipeHint}
                </span>
              </div>
              <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:flex-1 sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0">
                {DEMO_REPLAY_SUMMARY.yearComparison.map((item) => {
                  const label =
                    item.kind === 'artist'
                      ? t.overview.replay2026.comparisonArtistLabel
                      : item.kind === 'song'
                        ? t.overview.replay2026.comparisonSongLabel
                        : t.overview.replay2026.comparisonAlbumLabel;
                  const formatVal = (val: number, unit: 'minutes' | 'plays') =>
                    `${val.toLocaleString()} ${unit === 'minutes' ? t.overview.minutesUnit : t.overview.playsUnit}`;

                  return (
                    <div
                      key={item.kind}
                      className="flex w-[248px] shrink-0 snap-start flex-col justify-between gap-3 rounded-[18px] p-4 sm:w-auto"
                      style={{ background: 'var(--surfaceContainer)' }}
                    >
                      <span className="text-[11px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
                        {label}
                      </span>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold" style={{ color: 'var(--primary)' }}>
                            2026
                          </span>
                          <span className="tabular-nums font-semibold" style={{ color: 'var(--primary)' }}>
                            {formatVal(item.y2026.value, item.y2026.unit)}
                          </span>
                        </div>
                        <div className="truncate text-[15px] font-semibold">{item.y2026.title}</div>
                        {item.y2026.subtitle !== '2026' ? (
                          <div className="truncate text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                            {item.y2026.subtitle}
                          </div>
                        ) : null}
                      </div>

                      <div
                        className="space-y-1 pt-2.5"
                        style={{
                          borderTop: '1px solid color-mix(in oklab, var(--outlineVariant) 55%, transparent)',
                        }}
                      >
                        <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                          <span>2025</span>
                          <span className="tabular-nums">{formatVal(item.y2025.value, item.y2025.unit)}</span>
                        </div>
                        <div className="truncate text-[13px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
                          {item.y2025.title}
                        </div>
                        {item.y2025.subtitle !== '2025' ? (
                          <div className="truncate text-[11px] opacity-75" style={{ color: 'var(--onSurfaceVariant)' }}>
                            {item.y2025.subtitle}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Monthly #1 Champions (Jan – Nov 2026) */}
          <div
            className="rounded-[24px] p-5"
            style={{ background: 'var(--surfaceContainerLow)' }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-rond text-[16px] font-semibold sm:hidden">
                {t.overview.replay2026.monthlyChampionsTitleShort}
              </h3>
              <h3 className="font-rond hidden text-[18px] font-semibold sm:block">
                {t.overview.replay2026.monthlyChampionsTitle}
              </h3>
              <span className="text-[11px] font-medium sm:hidden" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.overview.replay2026.monthlyChampionsSwipeHint}
              </span>
            </div>
            <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-2.5 sm:overflow-visible sm:px-0 sm:pb-0 md:grid-cols-3 lg:grid-cols-4">
              {DEMO_REPLAY_SUMMARY.monthlyChampions.map((m) => (
                <div
                  key={m.monthKey}
                  className="w-[236px] shrink-0 snap-start rounded-[16px] p-3.5 sm:w-auto"
                  style={{ background: 'var(--surfaceContainer)' }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
                    >
                      {formatMonthLabel(m.monthKey, locale)}
                    </span>
                    <span className="tabular-nums text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                      {m.monthKey}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[12px]">
                    <div>
                      <span className="opacity-70" style={{ color: 'var(--onSurfaceVariant)' }}>
                        {t.overview.replay2026.monthlyArtistLabel}:{' '}
                      </span>
                      <span className="font-semibold">{m.topArtist}</span>
                    </div>
                    <div className="truncate">
                      <span className="opacity-70" style={{ color: 'var(--onSurfaceVariant)' }}>
                        {t.overview.replay2026.monthlySongLabel}:{' '}
                      </span>
                      <span className="font-medium">{m.topSong.trackName}</span>
                    </div>
                    <div className="truncate">
                      <span className="opacity-70" style={{ color: 'var(--onSurfaceVariant)' }}>
                        {t.overview.replay2026.monthlyAlbumLabel}:{' '}
                      </span>
                      <span className="font-medium">{m.topAlbum.albumName}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
