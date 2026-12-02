'use client';

import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle,
  ChevronDown,
  ChevronUp,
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
} from 'yoin-symbols/react';
import { AppleMusicConnectCard } from '@/components/apple-music/AppleMusicConnectCard';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { SegmentedList, SegmentedRow } from '@/components/yoin/SegmentedList';
import { YoinMotion } from '@/design/motion';
import { getServiceTone, type ServiceId } from '@/design/palette';
import type { MaterialShapeName } from '@/design/shapes';
import { getServiceLabel, localizeDemoSourceMeta } from '@/lib/i18n/dictionaries';
import { triggerHaptic } from '@/lib/haptics';
import { generateSampleExport, parseMusicFile } from '@/lib/music/parsers';
import type { ParseMusicResult } from '@/lib/music/types';

interface StagedImport {
  fileName: string;
  result: ParseMusicResult;
}

const SERVICE_SHAPES: { id: ServiceId; shape: MaterialShapeName }[] = [
  { id: 'spotify', shape: 'Cookie6Sided' },
  { id: 'apple_music', shape: 'Clover4Leaf' },
  { id: 'netease', shape: 'Gem' },
  { id: 'custom', shape: 'Arch' },
];

export default function ImportPage() {
  const { sources, records, isDemo, importRecords, removeSource, resetToDemo } = useMusicReport();
  const { dark, activeSeed } = useYoinTheme();
  const { locale, t } = useI18n();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [staged, setStaged] = useState<StagedImport[]>([]);
  const [statusMessage, setStatusMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [openGuide, setOpenGuide] = useState<ServiceId | null>('spotify');

  const countByService = useMemo(() => {
    const map: Record<ServiceId, number> = { spotify: 0, apple_music: 0, netease: 0, custom: 0 };
    for (const r of records) map[r.source] = (map[r.source] ?? 0) + 1;
    return map;
  }, [records]);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const parsed: StagedImport[] = [];
    for (const file of files) {
      const content = await file.text();
      const result = parseMusicFile(file.name, content);
      parsed.push({ fileName: file.name, result });
    }
    setStaged(parsed);
    const totalValid = parsed.reduce((acc, p) => acc + p.result.records.length, 0);
    if (totalValid > 0) {
      triggerHaptic('success', { force: true });
      setStatusMessage({
        kind: 'ok',
        text: `${t.importPage.parsedOkPrefix} ${parsed.length} ${t.importPage.parsedOkMiddle} ${totalValid} ${t.importPage.parsedOkSuffix}`,
      });
    } else {
      triggerHaptic('error', { force: true });
      setStatusMessage({
        kind: 'err',
        text: t.importPage.parsedEmptyErr,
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
          recordCount: item.result.records.length,
          skippedRows: item.result.skippedRows,
        },
        mode === 'replace' && idx === 0 ? 'replace' : 'merge'
      );
    });

    const totalAdded = valid.reduce((sum, s) => sum + s.result.records.length, 0);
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

  return (
    <div className="space-y-5 sm:space-y-7">
      <section>
        <h1 className="font-rond text-[30px] font-semibold tracking-tight">{t.importPage.heading}</h1>
        <p className="mt-1 text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }}>
          {t.importPage.subtitle}
        </p>
      </section>

      {/* Primary Live Login Integration: Apple MusicKit JS v3 */}
      <AppleMusicConnectCard />

      {/* Yoin Service Cards Row (harmonized custom hues per SettingsColors.kt) */}
      <section className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
        {SERVICE_SHAPES.map((card) => {
          const label = getServiceLabel(card.id, locale);
          const tone = getServiceTone(card.id, activeSeed.h, dark);
          const count = countByService[card.id] ?? 0;
          const active = count > 0;

          return (
            <div
              key={card.id}
              className="flex min-h-[174px] w-[220px] shrink-0 snap-start flex-col justify-between rounded-[20px] p-4 sm:w-auto"
              style={{
                background: active ? tone.container : 'var(--surfaceContainerLow)',
                color: active ? tone.onContainer : 'var(--onSurface)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <MaterialShape shape={card.shape} size={44} fill={tone.accent}>
                  <span className="text-[14px] font-bold" style={{ color: tone.onAccent }}>
                    {label.slice(0, 1)}
                  </span>
                </MaterialShape>
                <span
                  className="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    background: active
                      ? 'color-mix(in oklab, currentColor 14%, transparent)'
                      : 'var(--surfaceContainerHighest)',
                    color: active ? tone.onContainer : 'var(--onSurfaceVariant)',
                  }}
                >
                  {count.toLocaleString()} {t.importPage.recordsCountSuffix}
                </span>
              </div>

              <div className="mt-4">
                <div className="text-[16px] font-semibold">{label}</div>
                <div className="mt-0.5 text-[12px] opacity-80">{t.services.cardDescriptions[card.id]}</div>
                <div className="mt-2 truncate text-[11px] opacity-65">{t.services.cardFormats[card.id]}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Drag & Drop File Zone */}
      <section>
        <div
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
            borderColor: dragActive ? 'var(--primary)' : 'var(--outlineVariant)',
            background: dragActive ? 'var(--wash)' : 'var(--surfaceContainerLow)',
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
            accept=".json,.csv,application/json,text/csv"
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
              onClick={() => {
                triggerHaptic('medium');
                fileInputRef.current?.click();
              }}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-[14px] font-semibold"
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
            color: statusMessage.kind === 'ok' ? 'var(--onSecondaryContainer)' : 'var(--error)',
          }}
        >
          {statusMessage.kind === 'ok' ? <CheckCircle size={18} /> : <ErrorIcon size={18} />}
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
            {staged.map((item) => (
              <div
                key={item.fileName}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] p-3 text-[13px]"
                style={{ background: 'var(--surfaceBright)' }}
              >
                <div>
                  <div className="font-semibold">{item.fileName}</div>
                  <div className="text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {t.importPage.detectedFormatPrefix}
                    {item.result.detectedFormatLabel}
                    {item.result.skippedRows > 0
                      ? ` · ${t.importPage.skippedRowsPrefix} ${item.result.skippedRows} ${t.importPage.skippedRowsSuffix}`
                      : ''}
                  </div>
                </div>
                <span
                  className="tabular-nums rounded-full px-3 py-1 text-[12px] font-semibold"
                  style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
                >
                  {item.result.records.length} {t.importPage.recordsCountSuffix}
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
      <SegmentedList title={t.importPage.guidesTitle}>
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
                </div>
              ) : null}
            </div>
          );
        })}
      </SegmentedList>
    </div>
  );
}
