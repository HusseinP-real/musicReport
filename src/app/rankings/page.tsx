'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'motion/react';
import {
  Album,
  Artist,
  Check,
  Close,
  History,
  Insights,
  MusicNote,
  Palette,
  Search,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { ExpressiveChipRow, type ChipOption } from '@/components/yoin/ExpressiveChipRow';
import { EntityArtwork } from '@/components/report/EntityArtwork';
import { ReportFilterChips } from '@/components/report/ReportFilterChips';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { SegmentedList, SegmentedRow } from '@/components/yoin/SegmentedList';
import { YoinMotion } from '@/design/motion';
import { cardPaletteForKey, getServiceTone } from '@/design/palette';
import { pickShapeForKey } from '@/design/shapes';
import { formatMonthLabel, getServiceLabel } from '@/lib/i18n/dictionaries';
import { triggerHaptic } from '@/lib/haptics';
import { getEntityDetail } from '@/lib/music/analytics';
import type { RankedEntity } from '@/lib/music/types';

type RankingTab = 'tracks' | 'artists' | 'albums';
type SortBy = 'duration' | 'plays';

export default function RankingsPage() {
  const { report, filteredRecords, filteredAggregates, artworkFor } = useMusicReport();
  const { dark, activeSeed, customFocusLabel, focusDynamicEntity } = useYoinTheme();
  const { locale, t } = useI18n();

  const [tab, setTab] = useState<RankingTab>('artists');
  const [sortBy, setSortBy] = useState<SortBy>('duration');
  const [query, setQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const dragControls = useDragControls();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramTab = params.get('tab');
    if (paramTab === 'tracks' || paramTab === 'artists' || paramTab === 'albums') {
      setTab(paramTab);
    }
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerHaptic('light');
        setDrawerOpen(false);
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen || typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  const tabOptions = useMemo<ChipOption<RankingTab>[]>(
    () => [
      { value: 'tracks', label: t.rankings.tabs.tracks },
      { value: 'artists', label: t.rankings.tabs.artists },
      { value: 'albums', label: t.rankings.tabs.albums },
    ],
    [t]
  );

  const rawList = useMemo(() => {
    const base =
      tab === 'tracks'
        ? report.topTracks
        : tab === 'artists'
          ? report.topArtists
          : report.topAlbums;

    const sorted = [...base].sort((a, b) =>
      sortBy === 'duration'
        ? b.totalMs - a.totalMs || b.playCount - a.playCount
        : b.playCount - a.playCount || b.totalMs - a.totalMs
    );

    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (item) => item.name.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
    );
  }, [tab, sortBy, query, report]);

  useEffect(() => {
    if (rawList.length === 0) {
      setSelectedKey(null);
      return;
    }
    if (!selectedKey || !rawList.some((item) => item.key === selectedKey)) {
      setSelectedKey(rawList[0].key);
    }
  }, [rawList, selectedKey]);

  const selectedEntity: RankedEntity | null = useMemo(() => {
    if (!selectedKey) return rawList[0] ?? null;
    return rawList.find((item) => item.key === selectedKey) ?? rawList[0] ?? null;
  }, [rawList, selectedKey]);

  const detail = useMemo(() => {
    if (!selectedEntity) return null;
    const kind = tab === 'artists' ? 'artist' : tab === 'tracks' ? 'track' : 'album';
    // Use the same filtered set as the ranked list so list and detail numbers agree.
    return getEntityDetail(filteredRecords, kind, selectedEntity, filteredAggregates);
  }, [selectedEntity, tab, filteredRecords, filteredAggregates]);

  const topMaxVal = useMemo(() => {
    if (rawList.length === 0) return 1;
    return Math.max(
      1,
      ...rawList.slice(0, 40).map((item) => (sortBy === 'duration' ? item.totalMs : item.playCount))
    );
  }, [rawList, sortBy]);

  const EntityIcon = tab === 'artists' ? Artist : tab === 'albums' ? Album : MusicNote;
  const artworkKind = tab === 'artists' ? 'artist' : tab === 'albums' ? 'album' : 'track';
  const listHeaderTitle = t.rankings.countPrefix
    ? `${t.rankings.countPrefix} ${rawList.length} ${t.rankings.countSuffix}`
    : `${rawList.length} ${t.rankings.countSuffix}`;

  const entityDetailContent =
    detail && selectedEntity ? (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
              {tab === 'artists'
                ? t.rankings.detailKind.artist
                : tab === 'tracks'
                  ? t.rankings.detailKind.track
                  : t.rankings.detailKind.album}
            </span>
            <h2 className="font-rond mt-0.5 truncate text-[22px] font-semibold">
              {selectedEntity.name}
            </h2>
            {tab !== 'artists' ? (
              <p className="truncate text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {selectedEntity.subtitle}
              </p>
            ) : null}
          </div>

          <EntityArtwork
            url={artworkFor(artworkKind, selectedEntity.key)}
            kind={artworkKind}
            alt={selectedEntity.name}
            size={72}
            fallback={
              <MaterialShape
                shape={pickShapeForKey(selectedEntity.name)}
                size={54}
                fill={cardPaletteForKey(selectedEntity.name, dark).pal}
              >
                <span style={{ color: 'var(--surface)' }}>
                  <EntityIcon size={22} />
                </span>
              </MaterialShape>
            }
          />
        </div>

        {/* Dynamic theme focus action */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            focusDynamicEntity(
              customFocusLabel === selectedEntity.name ? null : selectedEntity.name
            );
          }}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full py-2.5 text-[13px] font-semibold transition-transform active:scale-[0.98]"
          style={{
            background:
              customFocusLabel === selectedEntity.name
                ? 'var(--primary)'
                : 'var(--surfaceContainerHigh)',
            color:
              customFocusLabel === selectedEntity.name
                ? 'var(--onPrimary)'
                : 'var(--onSurface)',
          }}
        >
          {customFocusLabel === selectedEntity.name ? <Check size={16} /> : <Palette size={16} />}
          <span>
            {customFocusLabel === selectedEntity.name
              ? t.rankings.focusThemeActive
              : t.rankings.focusThemeApply}
          </span>
        </button>

        {/* Key Metrics */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[14px] p-3" style={{ background: 'var(--surfaceContainer)' }}>
            <div className="text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.rankings.metricDuration}
            </div>
            <div className="groove-score mt-0.5 text-[20px] font-bold">
              {selectedEntity.totalMinutes.toLocaleString()}m
            </div>
          </div>
          <div className="rounded-[14px] p-3" style={{ background: 'var(--surfaceContainer)' }}>
            <div className="text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.rankings.metricPlays}
            </div>
            <div className="groove-score mt-0.5 text-[20px] font-bold">
              {selectedEntity.playCount.toLocaleString()}
            </div>
          </div>
          <div className="rounded-[14px] p-3" style={{ background: 'var(--surfaceContainer)' }}>
            <div className="text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.rankings.metricCompletion}
            </div>
            <div className="groove-score mt-0.5 text-[20px] font-bold">
              {selectedEntity.completionRate}%
            </div>
          </div>
        </div>

        {/* Monthly spark bars */}
        {detail.monthlySeries.length > 0 ? (
          <div className="rounded-[16px] p-3.5" style={{ background: 'var(--surfaceContainer)' }}>
            <div className="mb-2 flex items-center justify-between text-[12px]">
              <span className="font-medium">{t.rankings.monthlyTrail}</span>
              <span className="tabular-nums" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.rankings.sharePrefix} {selectedEntity.sharePercent}%
              </span>
            </div>
            <div
              className={`flex h-16 min-w-0 items-end ${detail.monthlySeries.length > 18 ? 'gap-[2px]' : 'gap-1.5'}`}
            >
              {(() => {
                const maxM = Math.max(1, ...detail.monthlySeries.map((s) => s.minutes));
                const dense = detail.monthlySeries.length > 18;
                return detail.monthlySeries.map((s) => (
                  <div key={s.monthKey} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                    <div
                      className="w-full max-w-[16px] rounded-full"
                      style={{
                        height:
                          s.minutes === 0
                            ? '4px'
                            : `${Math.max(10, Math.round((s.minutes / maxM) * 100))}%`,
                        background:
                          s.minutes === 0 ? 'var(--surfaceContainerHighest)' : 'var(--primary)',
                      }}
                      title={`${s.monthKey}: ${s.minutes.toLocaleString()}m (${s.plays.toLocaleString()} ${t.overview.playsUnit})`}
                    />
                    <span
                      className={`text-[10px] ${dense ? 'h-[14px] whitespace-nowrap' : ''}`}
                      style={{ color: 'var(--onSurfaceVariant)' }}
                    >
                      {dense
                        ? s.monthKey.endsWith('-01')
                          ? s.monthKey.slice(0, 4)
                          : ''
                        : formatMonthLabel(s.monthKey, locale)}
                    </span>
                  </div>
                ));
              })()}
            </div>
          </div>
        ) : null}

        {/* Source pills */}
        <div className="flex flex-wrap gap-2">
          {detail.sources.map((src) => {
            const st = getServiceTone(src.source, activeSeed.h, dark);
            return (
              <span
                key={src.source}
                className="tabular-nums inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium"
                style={{ background: st.container, color: st.onContainer }}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: st.accent }} />
                {getServiceLabel(src.source, locale)} · {src.plays.toLocaleString()} {t.overview.playsUnit}
              </span>
            );
          })}
        </div>

        {/* Related Tracks */}
        {tab !== 'tracks' && detail.relatedTracks.length > 0 ? (
          <div>
            <div
              className="mb-2 flex items-center gap-1.5 text-[12px] font-medium"
              style={{ color: 'var(--onSurfaceVariant)' }}
            >
              <History size={14} />
              <span>{t.rankings.relatedTracksTitle}</span>
            </div>
            <div className="space-y-1.5">
              {detail.relatedTracks.slice(0, 5).map((trk, i) => (
                <div
                  key={trk.key}
                  className="flex items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-[13px]"
                  style={{ background: 'var(--surfaceContainer)' }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="tabular-nums text-[11px] opacity-60">{i + 1}</span>
                    <span className="truncate font-medium">{trk.name}</span>
                  </div>
                  <span className="tabular-nums shrink-0 text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {trk.playCount.toLocaleString()} {t.overview.playsUnit} · {trk.totalMinutes.toLocaleString()}m
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    ) : null;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-rond text-[30px] font-semibold tracking-tight">{t.rankings.heading}</h1>
          <p className="text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {t.rankings.subtitle}
          </p>
        </div>

        {/* Sort pill */}
        <div
          className="inline-flex self-start rounded-full p-1 text-[12px] font-medium"
          style={{ background: 'var(--surfaceContainerHigh)' }}
        >
          {(
            [
              { id: 'duration', label: t.rankings.sortDuration },
              { id: 'plays', label: t.rankings.sortPlays },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSortBy(s.id);
              }}
              className="cursor-pointer rounded-full px-3.5 py-1.5 transition-all active:scale-95"
              style={{
                background: sortBy === s.id ? 'var(--primary)' : 'transparent',
                color: sortBy === s.id ? 'var(--onPrimary)' : 'var(--onSurfaceVariant)',
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Same time-range / source filter as Overview */}
      <ReportFilterChips />

      {/* Mode Tabs + Search */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <ExpressiveChipRow options={tabOptions} value={tab} onChange={setTab} ariaLabel={t.rankings.tabsAria} />

        <div
          className="flex h-11 w-full items-center gap-2 rounded-full px-3.5 md:w-[300px]"
          style={{ background: 'var(--surfaceContainerHigh)' }}
        >
          <Search size={18} style={{ color: 'var(--onSurfaceVariant)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.rankings.searchPlaceholder}
            className="w-full bg-transparent text-[14px] outline-none placeholder:opacity-60"
            style={{ color: 'var(--onSurface)' }}
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setQuery('');
              }}
              aria-label={t.rankings.clearSearchAria}
              className="cursor-pointer rounded-full p-1 transition-transform active:scale-90"
              style={{ color: 'var(--onSurfaceVariant)' }}
            >
              <Close size={15} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Adaptive Two-Column Split (>= 1024px / lg) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_24px_380px] lg:items-start">
        {/* Left List Column */}
        <div>
          {rawList.length === 0 ? (
            <div
              className="flex h-48 flex-col items-center justify-center gap-2 rounded-[20px]"
              style={{ background: 'var(--surfaceContainerLow)', color: 'var(--onSurfaceVariant)' }}
            >
              <Insights size={28} />
              <span className="text-[14px]">{t.rankings.emptyMatches}</span>
            </div>
          ) : (
            <SegmentedList
              title={listHeaderTitle}
              action={
                <span className="text-[11px] font-medium lg:hidden" style={{ color: 'var(--onSurfaceVariant)' }}>
                  {t.rankings.tapToOpenInsights}
                </span>
              }
            >
              {rawList.slice(0, 60).map((item, idx) => {
                const isSelected = selectedEntity?.key === item.key;
                const val = sortBy === 'duration' ? item.totalMs : item.playCount;
                const ratio = Math.max(6, Math.round((val / topMaxVal) * 100));
                const pal = cardPaletteForKey(item.name, dark);

                return (
                  <SegmentedRow
                    key={item.key}
                    selected={isSelected}
                    onClick={() => {
                      setSelectedKey(item.key);
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        triggerHaptic('medium');
                        setDrawerOpen(true);
                      }
                    }}
                    leading={
                      <EntityArtwork
                        url={artworkFor(artworkKind, item.key)}
                        kind={artworkKind}
                        alt={item.name}
                        size={40}
                        badge={idx + 1}
                        fallback={
                          <span
                            className="groove-score text-[16px] font-bold"
                            style={{ color: isSelected ? 'var(--primary)' : 'var(--onSurfaceVariant)' }}
                          >
                            {idx + 1}
                          </span>
                        }
                      />
                    }
                    title={
                      <div className="flex items-center gap-2">
                        <span className="truncate">{item.name}</span>
                      </div>
                    }
                    subtitle={
                      <div className="mt-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="truncate">
                            {tab === 'artists'
                              ? `${item.sources.length} ${t.rankings.sourceCountSuffix}`
                              : item.subtitle}
                          </span>
                          <span className="tabular-nums shrink-0">
                            {item.totalMinutes.toLocaleString()} {t.overview.minutesUnit} · {item.playCount.toLocaleString()} {t.overview.playsUnit}
                          </span>
                        </div>
                        <div
                          className="h-1.5 w-full overflow-hidden rounded-full"
                          style={{ background: 'var(--surfaceContainerLow)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${ratio}%`,
                              background: isSelected ? 'var(--primary)' : pal.acc,
                              opacity: isSelected ? 1 : 0.72,
                            }}
                          />
                        </div>
                      </div>
                    }
                  />
                );
              })}
            </SegmentedList>
          )}
        </div>

        {/* Seamless M3 Drag-Handle Gap (no harsh divider, Yoin Adaptive Principle #3) */}
        <div className="sticky top-48 hidden h-40 items-center justify-center lg:flex" aria-hidden="true">
          <div
            className="h-14 w-1.5 rounded-full opacity-50"
            style={{ background: 'var(--outlineVariant)' }}
          />
        </div>

        {/* Right Detail Column (sticky on desktop; mobile uses InsightBottomSheet drawer) */}
        <div className="hidden lg:sticky lg:top-24 lg:block">
          {detail && selectedEntity ? (
            <motion.div
              key={selectedEntity.key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={YoinMotion.expressiveDefaultSpatial}
              className="yoin-card-wash rounded-[24px] p-5"
              style={{
                ['--card-pal' as string]: cardPaletteForKey(selectedEntity.name, dark).pal,
              }}
            >
              {entityDetailContent}
            </motion.div>
          ) : null}
        </div>
      </div>

      {/* Mobile Bottom Sheet Insight Drawer (Figma node 25:803) */}
      <AnimatePresence>
        {drawerOpen && detail && selectedEntity ? (
          <>
            <motion.div
              key="insight-drawer-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={YoinMotion.expressiveFastEffects}
              onClick={() => {
                triggerHaptic('light');
                setDrawerOpen(false);
              }}
              className="fixed inset-0 z-40 lg:hidden"
              style={{
                background: 'rgba(15, 13, 31, 0.42)',
                backdropFilter: 'blur(2px)',
              }}
              aria-hidden="true"
            />
            <motion.div
              key="insight-bottom-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={selectedEntity.name}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={YoinMotion.expressiveDefaultSpatial}
              drag="y"
              dragControls={dragControls}
              dragListener={false}
              dragConstraints={{ top: 0 }}
              dragElastic={{ top: 0, bottom: 0.2 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90 || info.velocity.y > 500) {
                  triggerHaptic('light');
                  setDrawerOpen(false);
                }
              }}
              className="yoin-card-wash fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-[28px] lg:hidden"
              style={{
                ['--card-pal' as string]: cardPaletteForKey(selectedEntity.name, dark).pal,
                boxShadow: '0px -8px 28px 0px rgba(13, 10, 31, 0.22)',
              }}
            >
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="relative h-[42px] w-full shrink-0 touch-none"
              >
                <div
                  className="mx-auto mt-3 h-1 w-9 rounded-full opacity-75"
                  style={{ background: 'var(--onSurfaceVariant)' }}
                />
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    triggerHaptic('light');
                    setDrawerOpen(false);
                  }}
                  aria-label={t.rankings.closeInsightsAria}
                  className="absolute right-4 top-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-90"
                  style={{
                    background: 'var(--surfaceContainerHigh)',
                    color: 'var(--onSurface)',
                  }}
                >
                  <Close size={16} />
                </button>
              </div>
              <div className="overflow-y-auto px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-1">
                {entityDetailContent}
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
