'use client';

import React, { useMemo } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { ExpressiveChipRow, type ChipOption } from '@/components/yoin/ExpressiveChipRow';
import { getServiceTone } from '@/design/palette';
import { getServiceLabel } from '@/lib/i18n/dictionaries';
import type { MusicSource, TimeRangeFilter } from '@/lib/music/types';

const ALL_SOURCES: MusicSource[] = ['spotify', 'apple_music', 'netease', 'youtube_music'];
/** The demo has no file-only (YouTube Music) data, so it keeps the live-platform chips. */
const DEMO_SOURCES: MusicSource[] = ['spotify', 'apple_music', 'netease'];

/**
 * Time-range + source filter chips shared by Overview and Rankings, so both pages
 * always show (and control) the same filter that drives `report`.
 */
export function ReportFilterChips({ className }: { className?: string }) {
  const { filter, setTimeRange, setSourceFilter, isDemo, availableSources } = useMusicReport();
  const { dark, activeSeed } = useYoinTheme();
  const { locale, t } = useI18n();

  const rangeOptions = useMemo<ChipOption<TimeRangeFilter>[]>(
    () => [
      { value: 'all', label: t.overview.ranges.all },
      { value: '2026', label: t.overview.ranges['2026'] },
      { value: '1y', label: t.overview.ranges['1y'] },
      { value: '90d', label: t.overview.ranges['90d'] },
      { value: '30d', label: t.overview.ranges['30d'] },
    ],
    [t]
  );

  const sourceOptions = useMemo<ChipOption<'all' | MusicSource>[]>(() => {
    // With real data, only offer sources the user actually has; the demo keeps all chips.
    const shown = isDemo ? DEMO_SOURCES : ALL_SOURCES.filter((s) => availableSources.includes(s));
    return [
      { value: 'all', label: t.overview.allSourcesLabel },
      ...shown.map((source) => ({
        value: source,
        label: getServiceLabel(source, locale),
        accentColor: getServiceTone(source, activeSeed.h, dark).accent,
      })),
    ];
  }, [activeSeed.h, availableSources, dark, isDemo, locale, t.overview.allSourcesLabel]);

  return (
    <section
      className={`flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between ${className ?? ''}`}
    >
      <ExpressiveChipRow
        ariaLabel={t.overview.rangeAria}
        options={rangeOptions}
        value={filter.range}
        onChange={setTimeRange}
        className="-mx-4 px-4 sm:mx-0 sm:px-0"
      />
      {isDemo || availableSources.length > 1 ? (
        <ExpressiveChipRow
          ariaLabel={t.overview.sourceAria}
          options={sourceOptions}
          value={filter.source}
          onChange={setSourceFilter}
          className="-mx-4 px-4 sm:mx-0 sm:px-0"
        />
      ) : null}
    </section>
  );
}
