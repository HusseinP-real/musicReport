'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { mergeAppleMusicLiveRecords } from '@/lib/apple-music/transform';
import type { AppleMusicLiveSnapshot } from '@/lib/apple-music/types';
import { buildMusicReport } from '@/lib/music/analytics';
import { buildDemoRecords } from '@/lib/music/demoData';
import type {
  ImportedSourceMeta,
  MusicReport,
  MusicSource,
  PlayRecord,
  ReportFilter,
  TimeRangeFilter,
} from '@/lib/music/types';

interface StoredState {
  isDemo: boolean;
  records: PlayRecord[];
  sources: ImportedSourceMeta[];
}

interface MusicReportContextValue {
  records: PlayRecord[];
  sources: ImportedSourceMeta[];
  isDemo: boolean;
  filter: ReportFilter;
  report: MusicReport;
  appleMusicSnapshot: AppleMusicLiveSnapshot | null;
  setTimeRange: (range: TimeRangeFilter) => void;
  setSourceFilter: (source: 'all' | MusicSource) => void;
  importRecords: (
    newRecords: PlayRecord[],
    meta: Omit<ImportedSourceMeta, 'id' | 'importedAt'>,
    mode: 'replace' | 'merge'
  ) => void;
  applyAppleMusicSync: (
    snapshot: AppleMusicLiveSnapshot,
    incomingRecords: PlayRecord[]
  ) => { addedCount: number };
  disconnectAppleMusic: () => void;
  removeSource: (sourceId: string) => void;
  resetToDemo: () => void;
}

const MusicReportContext = createContext<MusicReportContextValue | null>(null);

const STORAGE_KEY = 'musicreport_dataset_v1';
const STORAGE_KEY_APPLE_LIVE = 'musicreport_apple_live_v1';

const DEMO_RECORDS = buildDemoRecords();
const DEMO_SOURCES: ImportedSourceMeta[] = [
  {
    id: 'demo_spotify',
    fileName: 'Spotify 示例听歌历史',
    source: 'spotify',
    detectedFormatLabel: '内置演示数据集',
    recordCount: DEMO_RECORDS.filter((r) => r.source === 'spotify').length,
    skippedRows: 0,
    importedAt: Date.UTC(2026, 11, 1),
  },
  {
    id: 'demo_apple_music',
    fileName: 'Apple Music 示例活动记录',
    source: 'apple_music',
    detectedFormatLabel: '内置演示数据集',
    recordCount: DEMO_RECORDS.filter((r) => r.source === 'apple_music').length,
    skippedRows: 0,
    importedAt: Date.UTC(2026, 11, 1),
  },
  {
    id: 'demo_netease',
    fileName: '网易云音乐示例导出',
    source: 'netease',
    detectedFormatLabel: '内置演示数据集',
    recordCount: DEMO_RECORDS.filter((r) => r.source === 'netease').length,
    skippedRows: 0,
    importedAt: Date.UTC(2026, 11, 1),
  },
];

export function MusicReportProvider({ children }: { children: React.ReactNode }) {
  const [isDemo, setIsDemo] = useState(true);
  const [records, setRecords] = useState<PlayRecord[]>(DEMO_RECORDS);
  const [sources, setSources] = useState<ImportedSourceMeta[]>(DEMO_SOURCES);
  const [appleMusicSnapshot, setAppleMusicSnapshot] = useState<AppleMusicLiveSnapshot | null>(null);
  const [filter, setFilter] = useState<ReportFilter>({ range: 'all', source: 'all' });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredState;
        if (Array.isArray(parsed.records) && parsed.records.length > 0 && !parsed.isDemo) {
          setIsDemo(false);
          setRecords(parsed.records);
          setSources(Array.isArray(parsed.sources) ? parsed.sources : []);
        }
      }
      const rawApple = localStorage.getItem(STORAGE_KEY_APPLE_LIVE);
      if (rawApple) {
        const parsedApple = JSON.parse(rawApple) as AppleMusicLiveSnapshot;
        if (parsedApple && typeof parsedApple.syncedAt === 'number') {
          setAppleMusicSnapshot(parsedApple);
        }
      }
    } catch {
      // Ignore invalid persisted state
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (isDemo) {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        const payload = JSON.stringify({ isDemo, records: records.slice(0, 12000), sources });
        if (payload.length < 4_200_000) {
          localStorage.setItem(STORAGE_KEY, payload);
        }
      }
      if (appleMusicSnapshot) {
        localStorage.setItem(STORAGE_KEY_APPLE_LIVE, JSON.stringify(appleMusicSnapshot));
      } else {
        localStorage.removeItem(STORAGE_KEY_APPLE_LIVE);
      }
    } catch {
      // Ignore storage quota exceeded errors
    }
  }, [isDemo, records, sources, appleMusicSnapshot, hydrated]);

  const setTimeRange = useCallback((range: TimeRangeFilter) => {
    setFilter((prev) => ({ ...prev, range }));
  }, []);

  const setSourceFilter = useCallback((source: 'all' | MusicSource) => {
    setFilter((prev) => ({ ...prev, source }));
  }, []);

  const importRecords = useCallback(
    (
      newRecords: PlayRecord[],
      meta: Omit<ImportedSourceMeta, 'id' | 'importedAt'>,
      mode: 'replace' | 'merge'
    ) => {
      const datasetId = `src_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const tagged = newRecords.map((r) => ({ ...r, datasetId }));

      let minDate: number | undefined;
      let maxDate: number | undefined;
      for (const r of tagged) {
        if (minDate === undefined || r.playedAt < minDate) minDate = r.playedAt;
        if (maxDate === undefined || r.playedAt > maxDate) maxDate = r.playedAt;
      }

      const nextMeta: ImportedSourceMeta = {
        ...meta,
        id: datasetId,
        importedAt: Date.now(),
        minDate,
        maxDate,
      };

      if (mode === 'replace' || isDemo) {
        setIsDemo(false);
        setRecords(tagged.sort((a, b) => b.playedAt - a.playedAt));
        setSources([nextMeta]);
        setFilter({ range: 'all', source: 'all' });
      } else {
        setIsDemo(false);
        setRecords((prev) => [...tagged, ...prev].sort((a, b) => b.playedAt - a.playedAt));
        setSources((prev) => [nextMeta, ...prev]);
      }
    },
    [isDemo]
  );

  const applyAppleMusicSync = useCallback(
    (snapshot: AppleMusicLiveSnapshot, incomingRecords: PlayRecord[]) => {
      setAppleMusicSnapshot(snapshot);

      const baseRecords = isDemo ? [] : records;
      const { merged, addedCount } = mergeAppleMusicLiveRecords(baseRecords, incomingRecords);

      const liveAppleCount = merged.filter((r) => r.datasetId === 'live_apple_music').length;
      const liveMeta: ImportedSourceMeta = {
        id: 'live_apple_music',
        fileName: 'Apple Music 实时同步',
        source: 'apple_music',
        detectedFormatLabel: 'MusicKit JS v3 Live Sync',
        recordCount: liveAppleCount,
        skippedRows: 0,
        importedAt: snapshot.syncedAt,
      };

      setIsDemo(false);
      setRecords(merged);
      setSources((prev) => {
        const withoutOldLive = isDemo ? [] : prev.filter((s) => s.id !== 'live_apple_music');
        return [liveMeta, ...withoutOldLive];
      });
      if (isDemo) {
        setFilter({ range: 'all', source: 'all' });
      }

      return { addedCount };
    },
    [isDemo, records]
  );

  const disconnectAppleMusic = useCallback(() => {
    setAppleMusicSnapshot(null);
  }, []);

  const removeSource = useCallback(
    (sourceId: string) => {
      if (isDemo) return;
      if (sourceId === 'live_apple_music') {
        setAppleMusicSnapshot(null);
      }
      const nextSources = sources.filter((s) => s.id !== sourceId);
      if (nextSources.length === 0) {
        setIsDemo(true);
        setRecords(DEMO_RECORDS);
        setSources(DEMO_SOURCES);
        setFilter({ range: 'all', source: 'all' });
        return;
      }
      setSources(nextSources);
      setRecords((prev) => prev.filter((r) => r.datasetId !== sourceId));
    },
    [isDemo, sources]
  );

  const resetToDemo = useCallback(() => {
    setIsDemo(true);
    setAppleMusicSnapshot(null);
    setRecords(DEMO_RECORDS);
    setSources(DEMO_SOURCES);
    setFilter({ range: 'all', source: 'all' });
  }, []);

  const reportReferenceNow = useMemo(() => {
    if (records.length === 0) return Date.now();
    return Math.max(...records.slice(0, 50).map((r) => r.playedAt), Date.now() - 86_400_000 * 365);
  }, [records]);

  const report = useMemo(
    () => buildMusicReport(records, filter, isDemo ? Date.UTC(2026, 11, 1, 22, 30) : reportReferenceNow),
    [records, filter, isDemo, reportReferenceNow]
  );

  const value = useMemo<MusicReportContextValue>(
    () => ({
      records,
      sources,
      isDemo,
      filter,
      report,
      appleMusicSnapshot,
      setTimeRange,
      setSourceFilter,
      importRecords,
      applyAppleMusicSync,
      disconnectAppleMusic,
      removeSource,
      resetToDemo,
    }),
    [
      records,
      sources,
      isDemo,
      filter,
      report,
      appleMusicSnapshot,
      setTimeRange,
      setSourceFilter,
      importRecords,
      applyAppleMusicSync,
      disconnectAppleMusic,
      removeSource,
      resetToDemo,
    ]
  );

  return <MusicReportContext.Provider value={value}>{children}</MusicReportContext.Provider>;
}

export function useMusicReport() {
  const ctx = useContext(MusicReportContext);
  if (!ctx) throw new Error('useMusicReport must be used inside MusicReportProvider');
  return ctx;
}
