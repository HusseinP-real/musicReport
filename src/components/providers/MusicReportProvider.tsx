'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AppleMusicLiveSnapshot } from '@/lib/apple-music/types';
import { deriveAppleRecentAggregates } from '@/lib/apple-music/transform';
import { buildMusicReport, filterAggregates, filterRecords } from '@/lib/music/analytics';
import {
  collectArtworkLookups,
  emptyArtworkIndex,
  mergeArtworkIndex,
  resolveArtwork,
  buildAlbumCoverFallback,
  sanitizeArtworkIndex,
  type ArtworkIndex,
  type ArtworkKind,
  type ArtworkPatch,
} from '@/lib/music/artwork';
import { fetchArtworkLookups } from '@/lib/music/artworkClient';
import { buildDemoRecords } from '@/lib/music/demoData';
import { mergeLiveSyncIntoDataset } from '@/lib/music/liveSync';
import type {
  ImportedSourceMeta,
  MusicReport,
  MusicSource,
  PlayAggregate,
  PlayRecord,
  ReportFilter,
  TimeRangeFilter,
} from '@/lib/music/types';
import { syncNeteaseLive } from '@/lib/netease/client';
import {
  appendNeteaseSnapshot,
  deriveNeteaseAggregates,
  sumAggregatePlays,
  type NeteaseCountSnapshot,
} from '@/lib/netease/history';
import { stripLegacyNeteaseRecords } from '@/lib/netease/transform';
import { syncSpotifyLive } from '@/lib/spotify/client';
import type { NeteaseLiveSnapshot } from '@/lib/netease/types';
import type { SpotifyLiveSnapshot } from '@/lib/spotify/types';
import {
  CURRENT_SCHEMA_VERSION,
  migratePersistedState,
  parseBackupBundle,
  serializeBackupBundle,
} from '@/lib/storage/backup';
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
  /** False until IndexedDB has been read; UI should not render report data before this. */
  hydrated: boolean;
  storageBackend: BrowserStorageBackend;
  filter: ReportFilter;
  /** Records after applying the active time-range + source filter (same set the report uses). */
  filteredRecords: PlayRecord[];
  /** Untimed plays (NetEase deltas, Apple Music recents) known only within a time window. */
  aggregates: PlayAggregate[];
  /** Aggregates after the active filter (same set the report uses). */
  filteredAggregates: PlayAggregate[];
  /** Sources that actually have records in the current dataset. */
  availableSources: MusicSource[];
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
    incomingRecords: PlayRecord[],
    artwork?: ArtworkPatch
  ) => { addedCount: number };
  disconnectSpotify: () => void;
  saveNeteaseSnapshot: (snapshot: NeteaseLiveSnapshot) => void;
  applyNeteaseSync: (
    snapshot: NeteaseLiveSnapshot,
    counts: NeteaseCountSnapshot,
    artwork?: ArtworkPatch
  ) => { addedCount: number };
  /** Cover / artist-photo URLs (never set for the demo). */
  artwork: ArtworkIndex;
  /** Image URL for a ranked entity key, or null when unknown. */
  artworkFor: (kind: ArtworkKind, key: string) => string | null;
  mergeArtwork: (patch: ArtworkPatch) => void;
  disconnectNetease: () => void;
  removeSource: (sourceId: string) => void;
  resetToDemo: () => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => { recordCount: number; sourceCount: number };
}

const MusicReportContext = createContext<MusicReportContextValue | null>(null);

const SPOTIFY_AUTO_SYNC_INTERVAL_MS = 30 * 60_000;

const DEMO_RECORDS = buildDemoRecords();
const DEMO_REFERENCE_NOW = Date.UTC(2026, 11, 1, 22, 30);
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
  // Several files are imported in one synchronous loop; the `isDemo` captured by that
  // render stays true throughout, which would make every file replace the previous one.
  const isDemoRef = useRef(isDemo);
  useEffect(() => {
    isDemoRef.current = isDemo;
  }, [isDemo]);
  const [storageBackend, setStorageBackend] = useState<BrowserStorageBackend>('indexeddb');
  const [records, setRecords] = useState<PlayRecord[]>(DEMO_RECORDS);
  const [sources, setSources] = useState<ImportedSourceMeta[]>(DEMO_SOURCES);
  const [appleMusicSnapshot, setAppleMusicSnapshot] = useState<AppleMusicLiveSnapshot | null>(null);
  const [spotifySnapshot, setSpotifySnapshot] = useState<SpotifyLiveSnapshot | null>(null);
  const [neteaseSnapshot, setNeteaseSnapshot] = useState<NeteaseLiveSnapshot | null>(null);
  const [artwork, setArtwork] = useState<ArtworkIndex>(emptyArtworkIndex);
  const [neteaseHistory, setNeteaseHistory] = useState<NeteaseCountSnapshot[]>([]);
  /** Untimed Apple Music plays (NetEase aggregates are derived from history instead). */
  const [appleAggregates, setAppleAggregates] = useState<PlayAggregate[]>([]);
  const [filter, setFilter] = useState<ReportFilter>({ range: 'all', source: 'all' });
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadBrowserState()
      .then(async ({ state: stored, backend }) => {
        if (cancelled) return;
        setStorageBackend(backend);
        if (!stored) return;
        const { state, needsNeteaseResync } = migratePersistedState(stored);

        const realSpotify = state.spotifySnapshot?.isPreview ? null : state.spotifySnapshot;
        const realNetease = state.neteaseSnapshot?.isPreview ? null : state.neteaseSnapshot;
        const history = state.neteaseHistory ?? [];
        const storedAggregates = state.aggregates ?? [];

        if (state.appleMusicSnapshot) setAppleMusicSnapshot(state.appleMusicSnapshot);
        if (realSpotify) setSpotifySnapshot(realSpotify);
        if (realNetease) setNeteaseSnapshot(realNetease);
        if (state.artwork) setArtwork(sanitizeArtworkIndex(state.artwork));
        setNeteaseHistory(history);
        setAppleAggregates(storedAggregates);

        const hasData = state.records.length > 0 || history.length > 0 || storedAggregates.length > 0;
        if (!state.isDemo && hasData) {
          setIsDemo(false);
          setRecords(state.records);
          setSources(state.sources);
        }

        // Older saves held NetEase plays with invented timestamps (now dropped), or a
        // NetEase login without any data: re-sync once to build a real count baseline.
        if (realNetease && (needsNeteaseResync || history.length === 0)) {
          try {
            const recovered = await syncNeteaseLive({
              rankType: 'all',
              loginMethod: realNetease.loginMethod,
              uid: realNetease.uid,
            });
            if (cancelled) return;
            const nextHistory = appendNeteaseSnapshot([], recovered.counts);
            const plays = sumAggregatePlays(deriveNeteaseAggregates(nextHistory));
            if (plays === 0) return;

            const liveMeta: ImportedSourceMeta = {
              id: 'live_netease',
              fileName: '网易云音乐实时同步',
              source: 'netease',
              detectedFormatLabel: 'NetEase Top 100 Live Sync',
              recordCount: plays,
              skippedRows: 0,
              importedAt: recovered.snapshot.syncedAt,
            };
            setNeteaseSnapshot(recovered.snapshot);
            setNeteaseHistory(nextHistory);
            setArtwork((prev) => mergeArtworkIndex(prev, recovered.artwork));
            if (hasData && !state.isDemo) {
              setSources((prev) => [liveMeta, ...prev.filter((x) => x.id !== 'live_netease')]);
            } else {
              setIsDemo(false);
              setRecords([]);
              setSources([liveMeta]);
              setFilter({ range: 'all', source: 'all' });
            }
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
      neteaseHistory.length > 0 ||
      Boolean(appleMusicSnapshot) ||
      Boolean(spotifySnapshot) ||
      Boolean(neteaseSnapshot) ||
      // Keep looked-up covers / artist photos (demo included) so they are not re-fetched every visit.
      Object.keys(artwork.artists).length + Object.keys(artwork.albums).length + Object.keys(artwork.tracks).length > 0;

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
      artwork,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      neteaseHistory,
      aggregates: appleAggregates,
    });
  }, [
    isDemo,
    records,
    sources,
    appleMusicSnapshot,
    spotifySnapshot,
    neteaseSnapshot,
    artwork,
    neteaseHistory,
    appleAggregates,
    hydrated,
  ]);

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

      const replacing = mode === 'replace' || isDemoRef.current;
      isDemoRef.current = false;
      if (replacing) {
        setIsDemo(false);
        setRecords(tagged.sort((a, b) => b.playedAt - a.playedAt));
        setSources([nextMeta]);
        setNeteaseHistory([]);
        setAppleAggregates([]);
        setFilter({ range: 'all', source: 'all' });
      } else {
        setIsDemo(false);
        setRecords((prev) => [...tagged, ...prev].sort((a, b) => b.playedAt - a.playedAt));
        setSources((prev) => [nextMeta, ...prev]);
      }
    },
    []
  );

  const commitLiveSourceRecords = useCallback(
    (
      datasetId: string,
      merged: PlayRecord[],
      meta: Omit<ImportedSourceMeta, 'id' | 'recordCount' | 'skippedRows'>,
      playCountOverride?: number
    ) => {
      const liveCount = playCountOverride ?? merged.filter((r) => r.datasetId === datasetId).length;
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
      if (sourceId === 'live_apple_music') {
        setAppleMusicSnapshot(null);
        setAppleAggregates([]);
      }
      if (sourceId === 'live_spotify') setSpotifySnapshot(null);
      if (sourceId === 'live_netease') {
        setNeteaseSnapshot(null);
        setNeteaseHistory([]);
      }

      const nextSources = sources.filter((s) => s.id !== sourceId);
      if (nextSources.length === 0) {
        setIsDemo(true);
        setRecords(DEMO_RECORDS);
        setSources(DEMO_SOURCES);
        setNeteaseHistory([]);
        setAppleAggregates([]);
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
      const newAggregates = deriveAppleRecentAggregates(appleMusicSnapshot, snapshot);
      setAppleMusicSnapshot(snapshot);
      setAppleAggregates((prev) => [...(isDemo ? [] : prev), ...newAggregates]);
      const { merged, addedCount: addedRecords } = mergeLiveSyncIntoDataset(
        { isDemo, records },
        'apple_music',
        incomingRecords
      );
      const addedCount = addedRecords + newAggregates.length;

      commitLiveSourceRecords('live_apple_music', merged, {
        fileName: 'Apple Music 实时同步',
        source: 'apple_music',
        detectedFormatLabel: 'MusicKit JS v3 Live Sync',
        importedAt: snapshot.syncedAt,
      });

      return { addedCount };
    },
    [appleMusicSnapshot, commitLiveSourceRecords, isDemo, records]
  );

  const disconnectAppleMusic = useCallback(() => {
    setAppleMusicSnapshot(null);
    removeSource('live_apple_music');
  }, [removeSource]);

  const saveSpotifySnapshot = useCallback((snapshot: SpotifyLiveSnapshot) => {
    setSpotifySnapshot(snapshot);
  }, []);

  const applySpotifySync = useCallback(
    (snapshot: SpotifyLiveSnapshot, incomingRecords: PlayRecord[], patch?: ArtworkPatch) => {
      setSpotifySnapshot(snapshot);
      setArtwork((prev) => mergeArtworkIndex(prev, patch));
      const { merged, addedCount } = mergeLiveSyncIntoDataset({ isDemo, records }, 'spotify', incomingRecords);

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
    (snapshot: NeteaseLiveSnapshot, counts: NeteaseCountSnapshot, patch?: ArtworkPatch) => {
      setNeteaseSnapshot(snapshot);
      setArtwork((prev) => mergeArtworkIndex(prev, patch));

      const baseHistory = isDemo ? [] : neteaseHistory;
      const nextHistory = appendNeteaseSnapshot(baseHistory, counts);
      const before = sumAggregatePlays(deriveNeteaseAggregates(baseHistory));
      const after = sumAggregatePlays(deriveNeteaseAggregates(nextHistory));
      setNeteaseHistory(nextHistory);

      commitLiveSourceRecords('live_netease', stripLegacyNeteaseRecords(isDemo ? [] : records), {
        fileName: '网易云音乐实时同步',
        source: 'netease',
        detectedFormatLabel: 'NetEase Top 100 Live Sync',
        importedAt: snapshot.syncedAt,
      }, after);
      if (isDemo) setAppleAggregates([]);

      return { addedCount: Math.max(0, after - before) };
    },
    [commitLiveSourceRecords, isDemo, neteaseHistory, records]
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
    setArtwork(emptyArtworkIndex());
    setNeteaseHistory([]);
    setAppleAggregates([]);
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
      artwork,
      neteaseHistory: isDemo ? [] : neteaseHistory,
      aggregates: isDemo ? [] : appleAggregates,
    });
  }, [appleAggregates, appleMusicSnapshot, artwork, isDemo, neteaseHistory, neteaseSnapshot, records, sources, spotifySnapshot]);

  const importBackupJson = useCallback((rawJson: string) => {
    const { state: restored } = migratePersistedState(parseBackupBundle(rawJson));
    const hasRecords = !restored.isDemo;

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
    setNeteaseHistory(hasRecords ? (restored.neteaseHistory ?? []) : []);
    setAppleAggregates(hasRecords ? (restored.aggregates ?? []) : []);
    setArtwork(restored.artwork ?? emptyArtworkIndex());
    setFilter({ range: 'all', source: 'all' });

    return {
      recordCount: restored.records.length,
      sourceCount: restored.sources.length,
    };
  }, []);

  const mergeArtwork = useCallback((patch: ArtworkPatch) => {
    setArtwork((prev) => mergeArtworkIndex(prev, patch));
  }, []);

  // Most common album per track, so a track can fall back to its album cover.
  const trackAlbumKeys = useMemo(() => {
    const counts = new Map<string, Map<string, number>>();
    for (const r of records) {
      const trackKey = `${r.trackName}::${r.artistName}`;
      const albumKey = `${r.albumName}::${r.artistName}`;
      let perTrack = counts.get(trackKey);
      if (!perTrack) counts.set(trackKey, (perTrack = new Map()));
      perTrack.set(albumKey, (perTrack.get(albumKey) ?? 0) + 1);
    }
    const out = new Map<string, string>();
    for (const [trackKey, perTrack] of counts) {
      let best = '';
      let bestCount = -1;
      for (const [albumKey, n] of perTrack) {
        if (n > bestCount) {
          best = albumKey;
          bestCount = n;
        }
      }
      out.set(trackKey, best);
    }
    return out;
  }, [records]);

  const albumCoverFallback = useMemo(() => buildAlbumCoverFallback(artwork), [artwork]);

  const artworkFor = useCallback(
    (kind: ArtworkKind, key: string) => {
      return resolveArtwork(
        artwork,
        kind,
        key,
        kind === 'track' ? trackAlbumKeys.get(key) : undefined,
        albumCoverFallback
      );
    },
    [albumCoverFallback, artwork, trackAlbumKeys]
  );

  const neteaseAggregates = useMemo(() => deriveNeteaseAggregates(neteaseHistory), [neteaseHistory]);
  const aggregates = useMemo(
    () => (isDemo ? [] : [...neteaseAggregates, ...appleAggregates]),
    [appleAggregates, isDemo, neteaseAggregates]
  );

  const reportReferenceNow = useMemo(() => {
    let latest = Date.now();
    for (const r of records.slice(0, 50)) latest = Math.max(latest, r.playedAt);
    for (const a of aggregates) latest = Math.max(latest, a.to);
    return latest;
  }, [aggregates, records]);

  const reportNow = isDemo ? DEMO_REFERENCE_NOW : reportReferenceNow;

  const report = useMemo(
    () => buildMusicReport(records, filter, reportNow, aggregates),
    [records, filter, reportNow, aggregates]
  );

  const filteredRecords = useMemo(
    () => filterRecords(records, filter, reportNow),
    [records, filter, reportNow]
  );

  const filteredAggregates = useMemo(
    () => filterAggregates(aggregates, filter, reportNow),
    [aggregates, filter, reportNow]
  );

  const availableSources = useMemo(() => {
    const present = new Set<MusicSource>();
    for (const r of records) present.add(r.source);
    for (const a of aggregates) present.add(a.source);
    return Array.from(present);
  }, [aggregates, records]);

  // If the selected source no longer has any records (e.g. it was disconnected or
  // replaced), fall back to "all" so the report never silently shows an empty view.
  // Demo view is left untouched on purpose.
  useEffect(() => {
    if (isDemo) return;
    if (filter.source !== 'all' && !availableSources.includes(filter.source)) {
      setFilter((prev) => ({ ...prev, source: 'all' }));
    }
  }, [availableSources, filter.source, isDemo]);

  // Spotify only exposes the last 50 plays, so top up quietly on each visit while
  // connected; repeated syncs accumulate a longer, exact history over time.
  const applySpotifySyncRef = useRef(applySpotifySync);
  useEffect(() => {
    applySpotifySyncRef.current = applySpotifySync;
  }, [applySpotifySync]);
  const spotifyAutoSyncStarted = useRef(false);
  useEffect(() => {
    if (!hydrated || spotifyAutoSyncStarted.current) return;
    if (!spotifySnapshot || spotifySnapshot.isPreview) return;
    if (Date.now() - spotifySnapshot.syncedAt < SPOTIFY_AUTO_SYNC_INTERVAL_MS) return;
    // The OAuth return flow on /import runs its own sync.
    if (typeof window !== 'undefined' && window.location.search.includes('spotify_')) return;
    spotifyAutoSyncStarted.current = true;
    syncSpotifyLive({ timeRange: spotifySnapshot.timeRange })
      .then((res) => applySpotifySyncRef.current(res.snapshot, res.records, res.artwork))
      .catch(() => {
        // Silent: the Spotify card surfaces errors when the user syncs manually.
      });
  }, [hydrated, spotifySnapshot]);

  // Fill in covers / artist photos for top entities that have none (file imports
  // and the demo, whose names are real artists). Genuine misses are cached for a
  // week, so this settles quickly instead of re-querying on every render.
  const artworkLookupBusy = useRef(false);
  useEffect(() => {
    if (!hydrated || artworkLookupBusy.current) return;

    const request = collectArtworkLookups(
      {
        artists: report.topArtists.map((a) => ({ name: a.name })),
        albums: report.topAlbums.map((a) => ({ name: a.name, artist: a.subtitle })),
        tracks: report.topTracks.map((t) => {
          const albumKey = trackAlbumKeys.get(t.key) ?? '';
          const suffix = `::${t.subtitle}`;
          const album = albumKey.endsWith(suffix) ? albumKey.slice(0, -suffix.length) : '';
          return { name: t.name, artist: t.subtitle, album };
        }),
      },
      artwork,
      Date.now()
    );
    if (request.artists.length + request.albums.length + request.tracks.length === 0) return;

    // Debounce while the user flips filters; an in-flight batch is never aborted,
    // and when it lands the artwork update re-runs this effect for anything left.
    const timer = window.setTimeout(() => {
      artworkLookupBusy.current = true;
      void fetchArtworkLookups(request)
        .then((patch) => setArtwork((prev) => mergeArtworkIndex(prev, patch)))
        .finally(() => {
          artworkLookupBusy.current = false;
        });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [artwork, hydrated, report, trackAlbumKeys]);

  const value = useMemo<MusicReportContextValue>(
    () => ({
      records,
      sources,
      isDemo,
      hydrated,
      storageBackend,
      filter,
      filteredRecords,
      aggregates,
      filteredAggregates,
      availableSources,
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
      artwork,
      artworkFor,
      mergeArtwork,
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
      hydrated,
      storageBackend,
      filter,
      filteredRecords,
      aggregates,
      filteredAggregates,
      availableSources,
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
      artwork,
      artworkFor,
      mergeArtwork,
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
