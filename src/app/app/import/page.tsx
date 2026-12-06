'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Close,
  Database,
  Delete,
  Download,
  ErrorIcon,
  Folder,
  Info,
  LibraryAdd,
  LibraryAdded,
  Refresh,
  Sparkle,
  Storage,
} from 'yoin-symbols/react';
import { AppleMusicConnectCard } from '@/components/apple-music/AppleMusicConnectCard';
import { NeteaseConnectCard } from '@/components/netease/NeteaseConnectCard';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { SpotifyConnectCard } from '@/components/spotify/SpotifyConnectCard';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { SegmentedList, SegmentedRow } from '@/components/yoin/SegmentedList';
import { YoinMotion } from '@/design/motion';
import { getServiceTone, type ServiceId } from '@/design/palette';
import type { MaterialShapeName } from '@/design/shapes';
import { getServiceLabel, localizeDemoSourceMeta } from '@/lib/i18n/dictionaries';
import { triggerHaptic } from '@/lib/haptics';
import { countsAsPlay } from '@/lib/music/analytics';
import { parseArchiveFiles } from '@/lib/music/appleExport';
import { extractArchive, isArchiveFileName, type ArchiveIssue } from '@/lib/music/archive';
import { generateSampleExport, parseMusicFile } from '@/lib/music/parsers';
import type { ParseMusicResult } from '@/lib/music/types';

const playsIn = (records: ParseMusicResult['records']) => records.filter(countsAsPlay).length;

interface StagedImport {
  fileName: string;
  result: ParseMusicResult;
}

const SERVICE_SHAPES: { id: ServiceId; shape: MaterialShapeName }[] = [
  { id: 'spotify', shape: 'Cookie6Sided' },
  { id: 'apple_music', shape: 'Clover4Leaf' },
  { id: 'netease', shape: 'Gem' },
  { id: 'youtube_music', shape: 'Sunny' },
  { id: 'custom', shape: 'Arch' },
];

/** Services without a live sign-in: their card just points at the file drop zone. */
const FILE_ONLY_SERVICES = new Set<ServiceId>(['youtube_music', 'custom']);

/** Archive members are shown as "archive.zip › file.json". */
function displayPath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  if (parts.length <= 1) return path;
  return `${parts[0]} › ${parts[parts.length - 1]}`;
}

export default function ImportPage() {
  const {
    sources,
    records,
    aggregates,
    isDemo,
    storageBackend,
    appleMusicSnapshot,
    spotifySnapshot,
    neteaseSnapshot,
    importRecords,
    removeSource,
    resetToDemo,
    exportBackupJson,
    importBackupJson,
  } = useMusicReport();
  const { dark, activeSeed } = useYoinTheme();
  const { locale, t } = useI18n();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const dropzoneRef = useRef<HTMLDivElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [dropzonePulse, setDropzonePulse] = useState(false);
  const [staged, setStaged] = useState<StagedImport[]>([]);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'ok' | 'err' | 'busy'; text: string } | null>(null);
  const [parsing, setParsing] = useState(false);
  const [openGuide, setOpenGuide] = useState<ServiceId | null>('spotify');
  const [activePlatform, setActivePlatform] = useState<'spotify' | 'apple_music' | 'netease' | null>(null);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === '#apple-music') setActivePlatform('apple_music');
      else if (hash === '#spotify') setActivePlatform('spotify');
      else if (hash === '#netease') setActivePlatform('netease');
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    if (!dropzonePulse) return;
    const timer = window.setTimeout(() => setDropzonePulse(false), 1200);
    return () => window.clearTimeout(timer);
  }, [dropzonePulse]);

  const countByService = useMemo(() => {
    const map: Record<ServiceId, number> = {
      spotify: 0,
      apple_music: 0,
      netease: 0,
      youtube_music: 0,
      custom: 0,
    };
    for (const r of records) if (countsAsPlay(r)) map[r.source] = (map[r.source] ?? 0) + 1;
    for (const a of aggregates) map[a.source] = (map[a.source] ?? 0) + a.plays;
    return map;
  }, [aggregates, records]);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0 || parsing) return;

    setParsing(true);
    setStatusMessage({ kind: 'busy', text: t.importPage.extractingArchive });
    // Let the busy banner paint before the (synchronous) unzip / parse work.
    await new Promise((resolve) => window.setTimeout(resolve, 30));

    const parsed: StagedImport[] = [];
    const issues: ArchiveIssue[] = [];
    try {
      for (const file of files) {
        if (isArchiveFileName(file.name)) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const extracted = extractArchive(file.name, bytes);
          issues.push(...extracted.issues);
          // Parsed together so Apple library files can lend album names to Daily Tracks.
          for (const { path, result } of parseArchiveFiles(extracted.files, parseMusicFile)) {
            // Archives often hold unrelated JSON/CSV; only list files that yielded plays.
            if (result.records.length > 0) parsed.push({ fileName: displayPath(path), result });
          }
        } else {
          const content = await file.text();
          parsed.push({ fileName: file.name, result: parseMusicFile(file.name, content) });
        }
      }
    } finally {
      setParsing(false);
    }

    setStaged(parsed);
    const totalValid = parsed.reduce((acc, p) => acc + playsIn(p.result.records), 0);
    const issueText = issues
      .map((issue) => `${t.importPage.archiveIssues[issue.kind]} ${issue.name}`)
      .join(' · ');
    if (totalValid > 0) {
      triggerHaptic('success', { force: true });
      setStatusMessage({
        kind: 'ok',
        text: `${t.importPage.parsedOkPrefix} ${parsed.length} ${t.importPage.parsedOkMiddle} ${totalValid.toLocaleString()} ${t.importPage.parsedOkSuffix}${issueText ? ` (${issueText})` : ''}`,
      });
    } else {
      triggerHaptic('error', { force: true });
      setStatusMessage({
        kind: 'err',
        text: issueText || t.importPage.parsedEmptyErr,
      });
    }
  };

  const commitStaged = (mode: 'merge' | 'replace') => {
    const valid = staged.filter((s) => s.result.records.length > 0);
    if (valid.length === 0) return;

    triggerHaptic(mode === 'replace' ? 'heavy' : 'success');

    valid.forEach((item, idx) => {
      importRecords(
        item.result.records,
        {
          fileName: item.fileName,
          source: item.result.source,
          detectedFormatLabel: item.result.detectedFormatLabel,
          recordCount: playsIn(item.result.records),
          skippedRows: item.result.skippedRows,
        },
        mode === 'replace' && idx === 0 ? 'replace' : 'merge'
      );
    });

    const totalAdded = valid.reduce((sum, s) => sum + playsIn(s.result.records), 0);
    setStaged([]);
    setStatusMessage({
      kind: 'ok',
      text: `${
        mode === 'replace' ? t.importPage.committedReplacePrefix : t.importPage.committedMergePrefix
      } ${totalAdded} ${t.importPage.committedSuffix}`,
    });
  };

  const handleLoadSample = (platform: 'spotify' | 'apple_music' | 'netease') => {
    triggerHaptic('light');
    const sample = generateSampleExport(platform);
    const result = parseMusicFile(sample.fileName, sample.content);
    setStaged([{ fileName: sample.fileName, result }]);
    setStatusMessage({
      kind: 'ok',
      text: `${t.importPage.sampleLoadedPrefix} ${getServiceLabel(platform, locale)} (${result.records.length} ${t.importPage.sampleLoadedSuffix}`,
    });
  };

  const handleDownloadSample = (platform: 'spotify' | 'apple_music' | 'netease') => {
    triggerHaptic('light');
    const sample = generateSampleExport(platform);
    const blob = new Blob([sample.content], { type: sample.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sample.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = () => {
    triggerHaptic('medium');
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `musicreport-backup-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({ kind: 'ok', text: t.importPage.backupExportedToast });
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const content = await file.text();
      const { recordCount } = importBackupJson(content);
      triggerHaptic('success', { force: true });
      setStatusMessage({
        kind: 'ok',
        text: `${t.importPage.backupRestoredPrefix} ${recordCount.toLocaleString()} ${t.importPage.backupRestoredSuffix}`,
      });
    } catch {
      triggerHaptic('error', { force: true });
      setStatusMessage({ kind: 'err', text: t.importPage.backupInvalidErr });
    }
  };

  return (
    <div className="space-y-5 sm:space-y-7">
      <section>
        <h1 className="font-rond text-[30px] font-semibold tracking-tight">{t.importPage.heading}</h1>
        <p className="mt-1 text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }}>
          {t.importPage.subtitle}
        </p>
        <Link
          href="/app/import/guide"
          className="mt-3 inline-flex max-w-full items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium"
          style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
        >
          <Info size={16} className="shrink-0" />
          <span className="min-w-0">{t.importPage.guideBanner}</span>
          <ChevronRight size={16} className="shrink-0" />
        </Link>
      </section>

      {/* Yoin Service Selector Cards Row (tap to expand platform login card below) */}
      <section className="space-y-3">
        <p className="text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
          {t.importPage.serviceSelectorHint}
        </p>

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-5">
          {SERVICE_SHAPES.map((card) => {
            const label = getServiceLabel(card.id, locale);
            const tone = getServiceTone(card.id, activeSeed.h, dark);
            const count = countByService[card.id] ?? 0;
            const active = count > 0;
            const isSelected = activePlatform === card.id;
            const isLiveConnected =
              card.id === 'spotify'
                ? Boolean(spotifySnapshot)
                : card.id === 'apple_music'
                  ? Boolean(appleMusicSnapshot)
                  : card.id === 'netease'
                    ? Boolean(neteaseSnapshot)
                    : false;
            const highlighted = isSelected || active || isLiveConnected;

            return (
              <motion.button
                key={card.id}
                type="button"
                whileTap={{ scale: 0.975 }}
                transition={YoinMotion.expressiveFastSpatial}
                aria-expanded={FILE_ONLY_SERVICES.has(card.id) ? undefined : isSelected}
                onClick={() => {
                  if (FILE_ONLY_SERVICES.has(card.id)) {
                    triggerHaptic('light');
                    setActivePlatform(null);
                    setDropzonePulse(true);
                    dropzoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    return;
                  }
                  const target = card.id as 'spotify' | 'apple_music' | 'netease';
                  triggerHaptic('selection');
                  setActivePlatform((prev) => (prev === target ? null : target));
                }}
                className="flex min-h-[188px] w-[228px] shrink-0 cursor-pointer snap-start flex-col justify-between rounded-[20px] p-4 text-left transition-colors sm:w-auto"
                style={{
                  background: highlighted ? tone.container : 'var(--surfaceContainerLow)',
                  color: highlighted ? tone.onContainer : 'var(--onSurface)',
                  outline: isSelected ? `2px solid ${tone.accent}` : '2px solid transparent',
                  outlineOffset: '-2px',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <MaterialShape shape={card.shape} size={44} fill={tone.accent}>
                    <span className="text-[14px] font-bold" style={{ color: tone.onAccent }}>
                      {label.slice(0, 1)}
                    </span>
                  </MaterialShape>
                  <div className="flex flex-col items-end gap-1">
                    {card.id === 'netease' ? (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          background: 'var(--surfaceContainerHighest)',
                          color: 'var(--onSurfaceVariant)',
                        }}
                      >
                        {t.importPage.cardExperimentalTag}
                      </span>
                    ) : null}
                    {isLiveConnected ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ background: tone.accent, color: tone.onAccent }}
                      >
                        <CheckCircle size={11} />
                        <span>{t.importPage.cardConnectedTag}</span>
                      </span>
                    ) : null}
                    <span
                      className="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        background: highlighted
                          ? 'color-mix(in oklab, currentColor 14%, transparent)'
                          : 'var(--surfaceContainerHighest)',
                        color: highlighted ? tone.onContainer : 'var(--onSurfaceVariant)',
                      }}
                    >
                      {count.toLocaleString()} {t.importPage.recordsCountSuffix}
                    </span>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="text-[16px] font-semibold">{label}</div>
                  <div className="mt-0.5 text-[12px] opacity-80">{t.services.cardDescriptions[card.id]}</div>
                  <div className="mt-2 truncate text-[11px] opacity-65">{t.services.cardFormats[card.id]}</div>
                </div>

                <div
                  className="mt-3 flex items-center justify-between pt-2 text-[12px] font-semibold"
                  style={{
                    borderTop: '1px solid color-mix(in oklab, currentColor 12%, transparent)',
                    color: FILE_ONLY_SERVICES.has(card.id) ? 'var(--onSurfaceVariant)' : tone.accent,
                  }}
                >
                  <span>
                    {FILE_ONLY_SERVICES.has(card.id)
                      ? t.importPage.cardLocalHint
                      : isSelected
                        ? t.importPage.cardTapToCollapse
                        : t.importPage.cardTapToConnect}
                  </span>
                  {FILE_ONLY_SERVICES.has(card.id) ? null : isSelected ? (
                    <ChevronUp size={15} />
                  ) : (
                    <ChevronDown size={15} />
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Pop-out Login Card for the selected streaming platform */}
        <AnimatePresence mode="wait">
          {activePlatform !== null ? (
            <motion.div
              key={activePlatform}
              initial={{ opacity: 0, y: -12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.985 }}
              transition={YoinMotion.expressiveDefaultSpatial}
              className="space-y-2 pt-1"
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setActivePlatform(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium transition-colors"
                  style={{
                    background: 'var(--surfaceContainerHigh)',
                    color: 'var(--onSurfaceVariant)',
                  }}
                >
                  <Close size={14} />
                  <span>{t.importPage.collapsePanelBtn}</span>
                </button>
              </div>
              {activePlatform === 'spotify' ? <SpotifyConnectCard /> : null}
              {activePlatform === 'apple_music' ? <AppleMusicConnectCard /> : null}
              {activePlatform === 'netease' ? <NeteaseConnectCard /> : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </section>

      {/* Drag & Drop File Zone */}
      <section>
        <div
          ref={dropzoneRef}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files) void handleFiles(e.dataTransfer.files);
          }}
          className="flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed p-8 text-center transition-colors"
          style={{
            borderColor: dragActive || dropzonePulse ? 'var(--primary)' : 'var(--outlineVariant)',
            background: dragActive || dropzonePulse ? 'var(--wash)' : 'var(--surfaceContainerLow)',
          }}
        >
          <MaterialShape shape="Cookie9Sided" size={60} fill="var(--primaryContainer)">
            <span style={{ color: 'var(--onPrimaryContainer)' }}>
              <Folder size={26} />
            </span>
          </MaterialShape>

          <h2 className="font-rond mt-4 text-[20px] font-semibold">{t.importPage.dropzoneTitle}</h2>
          <p className="mt-1 max-w-md text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {t.importPage.dropzoneSubtitle}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".json,.csv,.html,.htm,.zip,.tgz,.gz,.tar,application/json,text/csv,text/html,application/zip,application/gzip"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={YoinMotion.expressiveFastSpatial}
              disabled={parsing}
              onClick={() => {
                triggerHaptic('medium');
                fileInputRef.current?.click();
              }}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:cursor-wait disabled:opacity-60"
              style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
            >
              <LibraryAdd size={18} />
              <span>{t.importPage.chooseFilesBtn}</span>
            </motion.button>
          </div>
        </div>
      </section>

      {/* Status Banner */}
      {statusMessage ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={YoinMotion.expressiveDefaultSpatial}
          className="flex items-center gap-3 rounded-[18px] px-4 py-3 text-[13px] font-medium"
          style={{
            background: statusMessage.kind === 'ok' ? 'var(--secondaryContainer)' : 'var(--surfaceContainerHigh)',
            color:
              statusMessage.kind === 'ok'
                ? 'var(--onSecondaryContainer)'
                : statusMessage.kind === 'busy'
                  ? 'var(--onSurface)'
                  : 'var(--error)',
          }}
        >
          {statusMessage.kind === 'ok' ? (
            <CheckCircle size={18} className="shrink-0" />
          ) : statusMessage.kind === 'busy' ? (
            <Refresh size={18} className="shrink-0 animate-spin" />
          ) : (
            <ErrorIcon size={18} className="shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </motion.div>
      ) : null}

      {/* Staged Parse Preview */}
      {staged.length > 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={YoinMotion.expressiveDefaultSpatial}
          className="rounded-[24px] p-5"
          style={{ background: 'var(--surfaceContainer)' }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-rond text-[18px] font-semibold">{t.importPage.previewTitle}</h3>
              <p className="text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {t.importPage.previewSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => commitStaged('merge')}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-transform active:scale-[0.97]"
                style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
              >
                <LibraryAdded size={16} />
                <span>{t.importPage.mergeBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => commitStaged('replace')}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-transform active:scale-[0.97]"
                style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
              >
                <Refresh size={16} />
                <span>{t.importPage.replaceBtn}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {staged.map((item, idx) => (
              <div
                key={`${idx}_${item.fileName}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] p-3 text-[13px]"
                style={{ background: 'var(--surfaceBright)' }}
              >
                <div className="min-w-0">
                  <div className="break-all font-semibold">{item.fileName}</div>
                  <div className="text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {t.importPage.detectedFormatPrefix}
                    {item.result.detectedFormatLabel}
                    {item.result.skippedRows > 0
                      ? ` · ${t.importPage.skippedRowsPrefix} ${item.result.skippedRows} ${t.importPage.skippedRowsSuffix}`
                      : ''}
                  </div>
                  {item.result.warnings.map((w) => (
                    <div key={w} role="note" className="mt-1 text-[12px]" style={{ color: 'var(--error)' }}>
                      {t.importPage.parserWarnings[w] ?? w}
                    </div>
                  ))}
                </div>
                <span
                  className="tabular-nums rounded-full px-3 py-1 text-[12px] font-semibold"
                  style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
                >
                  {playsIn(item.result.records).toLocaleString()} {t.importPage.recordsCountSuffix}
                </span>
              </div>
            ))}
          </div>
        </motion.section>
      ) : null}

      {/* Sample Files Quick Try */}
      <section
        className="rounded-[24px] p-5"
        style={{ background: 'var(--surfaceContainerLow)' }}
      >
        <div className="mb-3 flex items-center gap-2">
          <Sparkle size={18} style={{ color: 'var(--primary)' }} />
          <h3 className="font-rond text-[17px] font-semibold">{t.importPage.samplesHeading}</h3>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(['spotify', 'apple_music', 'netease'] as const).map((plat) => {
            const label = getServiceLabel(plat, locale);
            return (
              <div
                key={plat}
                className="flex items-center justify-between gap-2 rounded-[16px] p-3"
                style={{ background: 'var(--surfaceContainer)' }}
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-medium">{label}</div>
                  <div className="text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {plat === 'apple_music' ? t.importPage.csvSampleLabel : t.importPage.jsonSampleLabel}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLoadSample(plat)}
                    className="cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold transition-transform active:scale-[0.97]"
                    style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
                  >
                    {t.importPage.tryImportBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadSample(plat)}
                    aria-label={`${t.importPage.downloadSampleAriaPrefix} ${label}`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-[0.94]"
                    style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurfaceVariant)' }}
                  >
                    <Download size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Browser Local Vault (IndexedDB + Portable JSON Backup) */}
      <section
        className="flex flex-col justify-between gap-4 rounded-[24px] p-5 sm:flex-row sm:items-center"
        style={{ background: 'var(--surfaceContainerLow)' }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
          >
            <Storage size={19} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-rond text-[17px] font-semibold">{t.importPage.vaultTitle}</h3>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  background:
                    storageBackend === 'indexeddb'
                      ? 'var(--secondaryContainer)'
                      : 'var(--surfaceContainerHighest)',
                  color:
                    storageBackend === 'indexeddb'
                      ? 'var(--onSecondaryContainer)'
                      : 'var(--onSurfaceVariant)',
                }}
              >
                {storageBackend === 'indexeddb'
                  ? t.importPage.vaultBadgeIdb
                  : t.importPage.vaultBadgeFallback}
              </span>
            </div>
            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.importPage.vaultSubtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleRestoreBackup(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-transform active:scale-[0.97]"
            style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
          >
            <Download size={15} />
            <span>{t.importPage.exportBackupBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              backupInputRef.current?.click();
            }}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-transform active:scale-[0.97]"
            style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurface)' }}
          >
            <LibraryAdd size={15} />
            <span>{t.importPage.importBackupBtn}</span>
          </button>
        </div>
      </section>

      {/* Active Sources Management */}
      <SegmentedList
        title={`${t.importPage.sourcesTitlePrefix} (${isDemo ? t.importPage.modeDemo : t.importPage.modeLocal})`}
        action={
          !isDemo ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                resetToDemo();
              }}
              className="inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium transition-transform active:scale-[0.97]"
              style={{ color: 'var(--primary)' }}
            >
              <Refresh size={15} />
              <span>{t.importPage.restoreDemoBtn}</span>
            </button>
          ) : null
        }
      >
        {sources.map((src) => {
          const tone = getServiceTone(src.source, activeSeed.h, dark);
          const localizedMeta = localizeDemoSourceMeta(
            src.id,
            src.fileName,
            src.detectedFormatLabel,
            locale
          );
          return (
            <SegmentedRow
              key={src.id}
              leading={
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full"
                  style={{ background: tone.iconContainer, color: tone.iconContent }}
                >
                  <Database size={18} />
                </span>
              }
              title={localizedMeta.fileName}
              subtitle={`${getServiceLabel(src.source, locale)} · ${localizedMeta.detectedFormatLabel} · ${src.recordCount.toLocaleString()} ${t.importPage.recordsCountSuffix}`}
              trailing={
                !isDemo ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('heavy');
                      removeSource(src.id);
                    }}
                    aria-label={`${t.importPage.removeSourceAriaPrefix} ${localizedMeta.fileName}`}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-[0.94]"
                    style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurfaceVariant)' }}
                  >
                    <Delete size={17} />
                  </button>
                ) : (
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-medium"
                    style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurfaceVariant)' }}
                  >
                    {t.importPage.builtInBadge}
                  </span>
                )
              }
            />
          );
        })}
      </SegmentedList>

      {/* Platform Export Instructions */}
      <SegmentedList
        title={t.importPage.guidesTitle}
        action={
          <Link
            href="/app/import/guide"
            className="inline-flex items-center gap-0.5 text-[13px] font-medium"
            style={{ color: 'var(--primary)' }}
          >
            {t.importPage.guideFullLink}
            <ChevronRight size={15} />
          </Link>
        }
      >
        {(
          [
            {
              id: 'spotify' as const,
              title: t.importPage.guides.spotifyTitle,
              steps: t.importPage.guides.spotifySteps,
            },
            {
              id: 'apple_music' as const,
              title: t.importPage.guides.appleTitle,
              steps: t.importPage.guides.appleSteps,
            },
            {
              id: 'youtube_music' as const,
              title: t.importPage.guides.youtubeTitle,
              steps: t.importPage.guides.youtubeSteps,
            },
            {
              id: 'netease' as const,
              title: t.importPage.guides.neteaseTitle,
              steps: t.importPage.guides.neteaseSteps,
            },
          ]
        ).map((guide) => {
          const isOpen = openGuide === guide.id;
          return (
            <div key={guide.id} className="yoin-seg-row overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setOpenGuide(isOpen ? null : guide.id);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-4 text-left"
              >
                <div className="flex items-center gap-3">
                  <Info size={18} style={{ color: 'var(--primary)' }} />
                  <span className="text-[15px] font-medium">{guide.title}</span>
                </div>
                {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
              {isOpen ? (
                <div
                  className="px-4 pb-4 pl-11 text-[13px] leading-relaxed"
                  style={{ color: 'var(--onSurfaceVariant)' }}
                >
                  {guide.steps}
                  <Link
                    href={`/app/import/guide#guide-${guide.id.replace('_', '-')}`}
                    className="mt-2 flex w-fit items-center gap-0.5 font-medium"
                    style={{ color: 'var(--primary)' }}
                  >
                    {t.importPage.guideFullLink}
                    <ChevronRight size={14} />
                  </Link>
                </div>
              ) : null}
            </div>
          );
        })}
      </SegmentedList>
    </div>
  );
}
