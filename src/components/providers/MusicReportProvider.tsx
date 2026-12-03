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
import { syncNeteaseLive } from '@/lib/netease/client';
import { replaceNeteaseLiveRecords } from '@/lib/netease/transform';
import type { NeteaseLiveSnapshot } from '@/lib/netease/types';
import { mergeSpotifyLiveRecords } from '@/lib/spotify/transform';
import type { SpotifyLiveSnapshot } from '@/lib/spotify/types';
import { parseBackupBundle, serializeBackupBundle } from '@/lib/storage/backup';
import {
  clearBrowserState,
  loadBrowserState,
  saveBrowserState,
  type BrowserStorageBackend,
} from '@/lib/storage/browserDb';

interface MusicReportContextValue {
  records: PlayRecord[];
  sources: ImportedSourceMeta[];
  isDemo: boolean;
  storageBackend: BrowserStorageBackend;
  filter: ReportFilter;
  report: MusicReport;
  appleMusicSnapshot: AppleMusicLiveSnapshot | null;
  spotifySnapshot: SpotifyLiveSnapshot | null;
  neteaseSnapshot: NeteaseLiveSnapshot | null;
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
  saveSpotifySnapshot: (snapshot: SpotifyLiveSnapshot) => void;
  applySpotifySync: (
    snapshot: SpotifyLiveSnapshot,
    incomingRecords: PlayRecord[]
  ) => { addedCount: number };
  disconnectSpotify: () => void;
  saveNeteaseSnapshot: (snapshot: NeteaseLiveSnapshot) => void;
  applyNeteaseSync: (
    snapshot: NeteaseLiveSnapshot,
    incomingRecords: PlayRecord[]
  ) => { addedCount: number };
  disconnectNetease: () => void;
  removeSource: (sourceId: string) => void;
  resetToDemo: () => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => { recordCount: number; sourceCount: number };
}

const MusicReportContext = createContext<MusicReportContextValue | null>(null);

const DEMO_RECORDS = buildDemoRecords();
const DEMO_SOURCES: ImportedSourceMeta[] = [
  {
    id: 'demo_apple_music',
    fileName: 'Apple Music Replay 2026 听歌统计',
    source: 'apple_music',
    detectedFormatLabel: 'Apple Music Replay 2026 整理数据集',
    recordCount: DEMO_RECORDS.length,
    skippedRows: 0,
    importedAt: Date.UTC(2026, 11, 2),
  },
];

export function MusicReportProvider({ children }: { children: React.ReactNode }) {
  const [isDemo, setIsDemo] = useState(true);
  const [storageBackend, setStorageBackend] = useState<BrowserStorageBackend>('indexeddb');
  const [records, setRecords] = useState<PlayRecord[]>(DEMO_RECORDS);
  const [sources, setSources] = useState<ImportedSourceMeta[]>(DEMO_SOURCES);
  const [appleMusicSnapshot, setAppleMusicSnapshot] = useState<AppleMusicLiveSnapshot | null>(null);
  const [spotifySnapshot, setSpotifySnapshot] = useState<SpotifyLiveSnapshot | null>(null);
  const [neteaseSnapshot, setNeteaseSnapshot] = useState<NeteaseLiveSnapshot | null>(null);
  const [filter, setFilter] = useState<ReportFilter>({ range: 'all', source: 'all' });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadBrowserState()
      .then(async ({ state, backend }) => {
        if (cancelled) return;
        setStorageBackend(backend);
        if (!state) return;

        const realSpotify = state.spotifySnapshot?.isPreview ? null : state.spotifySnapshot;
        const realNetease = state.neteaseSnapshot?.isPreview ? null : state.neteaseSnapshot;

        if (state.appleMusicSnapshot) setAppleMusicSnapshot(state.appleMusicSnapshot);
        if (realSpotify) setSpotifySnapshot(realSpotify);
        if (realNetease) setNeteaseSnapshot(realNetease);

        if (!state.isDemo && state.records.length > 0) {
          setIsDemo(false);
          setRecords(state.records);
          setSources(state.sources);
          return;
        }

        // Auto-recover if a user had an earlier real NetEase login without persisted PlayRecords
        if (realNetease) {
          try {
            const recovered = await syncNeteaseLive({
              rankType: 'all',
              loginMethod: realNetease.loginMethod,
              uid: realNetease.uid,
            });
            if (cancelled || recovered.records.length === 0) return;

            const liveMeta: ImportedSourceMeta = {
              id: 'live_netease',
              fileName: '网易云音乐实时同步',
              source: 'netease',
              detectedFormatLabel: 'NetEase Top 100 Live Sync',
              recordCount: recovered.records.length,
              skippedRows: 0,
              importedAt: recovered.snapshot.syncedAt,
            };
            setNeteaseSnapshot(recovered.snapshot);
            setIsDemo(false);
            setRecords(recovered.records);
            setSources([liveMeta]);
            setFilter({ range: 'all', source: 'all' });
          } catch {
            // Keep existing state if silent recovery fails
          }
        }
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const hasAnyState =
      !isDemo ||
      Boolean(appleMusicSnapshot) ||
      Boolean(spotifySnapshot) ||
      Boolean(neteaseSnapshot);

    if (!hasAnyState) {
      void clearBrowserState();
      return;
    }

    void saveBrowserState({
      isDemo,
      records: isDemo ? [] : records,
      sources: isDemo ? [] : sources,
      appleMusicSnapshot,
      spotifySnapshot,
      neteaseSnapshot,
    });
  }, [isDemo, records, sources, appleMusicSnapshot, spotifySnapshot, neteaseSnapshot, hydrated]);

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

  const commitLiveSourceRecords = useCallback(
    (
      datasetId: string,
      merged: PlayRecord[],
      meta: Omit<ImportedSourceMeta, 'id' | 'recordCount' | 'skippedRows'>
    ) => {
      const liveCount = merged.filter((r) => r.datasetId === datasetId).length;
      const liveMeta: ImportedSourceMeta = {
        ...meta,
        id: datasetId,
        recordCount: liveCount,
        skippedRows: 0,
      };

      setIsDemo(false);
      setRecords(merged);
      setSources((prev) => {
        const withoutOldLive = isDemo ? [] : prev.filter((s) => s.id !== datasetId);
        return [liveMeta, ...withoutOldLive];
      });
      if (isDemo) {
        setFilter({ range: 'all', source: 'all' });
      }
    },
    [isDemo]
  );

  const removeSource = useCallback(
    (sourceId: string) => {
      if (isDemo) return;
      if (sourceId === 'live_apple_music') setAppleMusicSnapshot(null);
      if (sourceId === 'live_spotify') setSpotifySnapshot(null);
      if (sourceId === 'live_netease') setNeteaseSnapshot(null);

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

  const applyAppleMusicSync = useCallback(
    (snapshot: AppleMusicLiveSnapshot, incomingRecords: PlayRecord[]) => {
      setAppleMusicSnapshot(snapshot);
      const baseRecords = isDemo ? [] : records;
      const { merged, addedCount } = mergeAppleMusicLiveRecords(baseRecords, incomingRecords);

      commitLiveSourceRecords('live_apple_music', merged, {
        fileName: 'Apple Music 实时同步',
        source: 'apple_music',
        detectedFormatLabel: 'MusicKit JS v3 Live Sync',
        importedAt: snapshot.syncedAt,
      });

      return { addedCount };
    },
    [commitLiveSourceRecords, isDemo, records]
  );

  const disconnectAppleMusic = useCallback(() => {
    setAppleMusicSnapshot(null);
    removeSource('live_apple_music');
  }, [removeSource]);

  const saveSpotifySnapshot = useCallback((snapshot: SpotifyLiveSnapshot) => {
    setSpotifySnapshot(snapshot);
  }, []);

  const applySpotifySync = useCallback(
    (snapshot: SpotifyLiveSnapshot, incomingRecords: PlayRecord[]) => {
      setSpotifySnapshot(snapshot);
      const baseRecords = isDemo ? [] : records;
      const { merged, addedCount } = mergeSpotifyLiveRecords(baseRecords, incomingRecords);

      commitLiveSourceRecords('live_spotify', merged, {
        fileName: 'Spotify 实时同步',
        source: 'spotify',
        detectedFormatLabel: 'Spotify Web API Live Sync',
        importedAt: snapshot.syncedAt,
      });

      return { addedCount };
    },
    [commitLiveSourceRecords, isDemo, records]
  );

  const disconnectSpotify = useCallback(() => {
    setSpotifySnapshot(null);
    removeSource('live_spotify');
  }, [removeSource]);

  const saveNeteaseSnapshot = useCallback((snapshot: NeteaseLiveSnapshot) => {
    setNeteaseSnapshot(snapshot);
  }, []);

  const applyNeteaseSync = useCallback(
    (snapshot: NeteaseLiveSnapshot, incomingRecords: PlayRecord[]) => {
      setNeteaseSnapshot(snapshot);
      const baseRecords = isDemo ? [] : records;
      const { merged, addedCount } = replaceNeteaseLiveRecords(baseRecords, incomingRecords);

      commitLiveSourceRecords('live_netease', merged, {
        fileName: '网易云音乐实时同步',
        source: 'netease',
        detectedFormatLabel: 'NetEase Top 100 Live Sync',
        importedAt: snapshot.syncedAt,
      });

      return { addedCount };
    },
    [commitLiveSourceRecords, isDemo, records]
  );

  const disconnectNetease = useCallback(() => {
    setNeteaseSnapshot(null);
    removeSource('live_netease');
  }, [removeSource]);

  const resetToDemo = useCallback(() => {
    setIsDemo(true);
    setAppleMusicSnapshot(null);
    setSpotifySnapshot(null);
    setNeteaseSnapshot(null);
    setRecords(DEMO_RECORDS);
    setSources(DEMO_SOURCES);
    setFilter({ range: 'all', source: 'all' });
    void clearBrowserState();
  }, []);

  const exportBackupJson = useCallback(() => {
    return serializeBackupBundle({
      isDemo,
      records: isDemo ? [] : records,
      sources: isDemo ? [] : sources,
      appleMusicSnapshot,
      spotifySnapshot,
      neteaseSnapshot,
    });
  }, [appleMusicSnapshot, isDemo, neteaseSnapshot, records, sources, spotifySnapshot]);

  const importBackupJson = useCallback((rawJson: string) => {
    const restored = parseBackupBundle(rawJson);
    const hasRecords = restored.records.length > 0 && !restored.isDemo;

    setIsDemo(!hasRecords);
    setRecords(hasRecords ? restored.records : DEMO_RECORDS);
    setSources(
      hasRecords
        ? restored.sources.length > 0
          ? restored.sources
          : [
              {
                id: 'restored_backup',
                fileName: 'Restored Backup',
                source: 'custom',
                detectedFormatLabel: 'MusicReport Backup',
                recordCount: restored.records.length,
                skippedRows: 0,
                importedAt: Date.now(),
              },
            ]
        : DEMO_SOURCES
    );
    setAppleMusicSnapshot(restored.appleMusicSnapshot);
    setSpotifySnapshot(restored.spotifySnapshot);
    setNeteaseSnapshot(restored.neteaseSnapshot);
    setFilter({ range: 'all', source: 'all' });

    return {
      recordCount: restored.records.length,
      sourceCount: restored.sources.length,
    };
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
      storageBackend,
      filter,
      report,
      appleMusicSnapshot,
      spotifySnapshot,
      neteaseSnapshot,
      setTimeRange,
      setSourceFilter,
      importRecords,
      applyAppleMusicSync,
      disconnectAppleMusic,
      saveSpotifySnapshot,
      applySpotifySync,
      disconnectSpotify,
      saveNeteaseSnapshot,
      applyNeteaseSync,
      disconnectNetease,
      removeSource,
      resetToDemo,
      exportBackupJson,
      importBackupJson,
    }),
    [
      records,
      sources,
      isDemo,
      storageBackend,
      filter,
      report,
      appleMusicSnapshot,
      spotifySnapshot,
      neteaseSnapshot,
      setTimeRange,
      setSourceFilter,
      importRecords,
      applyAppleMusicSync,
      disconnectAppleMusic,
      saveSpotifySnapshot,
      applySpotifySync,
      disconnectSpotify,
      saveNeteaseSnapshot,
      applyNeteaseSync,
      disconnectNetease,
      removeSource,
      resetToDemo,
      exportBackupJson,
      importBackupJson,
    ]
  );

  return <MusicReportContext.Provider value={value}>{children}</MusicReportContext.Provider>;
}

export function useMusicReport() {
  const ctx = useContext(MusicReportContext);
  if (!ctx) throw new Error('useMusicReport must be used inside MusicReportProvider');
  return ctx;
}
