'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Back, Download, ErrorIcon, Folder, Launch, Lock, WatchLater } from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { SegmentedList } from '@/components/yoin/SegmentedList';
import { YoinMotion } from '@/design/motion';
import { getServiceTone } from '@/design/palette';
import type { MaterialShapeName } from '@/design/shapes';
import { triggerHaptic } from '@/lib/haptics';
import { GUIDE_COPY, GUIDE_CSV_TEMPLATE, type GuidePlatformId, type PlatformGuide } from '@/lib/i18n/guideCopy';

const PLATFORM_SHAPES: Record<GuidePlatformId, MaterialShapeName> = {
  spotify: 'Cookie6Sided',
  apple_music: 'Clover4Leaf',
  youtube_music: 'Sunny',
  netease: 'Gem',
};

const anchorId = (id: GuidePlatformId) => `guide-${id.replace('_', '-')}`;

function downloadTemplate() {
  // BOM so Excel opens the Chinese sample rows as UTF-8.
  const blob = new Blob(['﻿', GUIDE_CSV_TEMPLATE, '\n'], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'musicreport-template.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PlatformSection({ guide, labels }: { guide: PlatformGuide; labels: { wait: string; drop: string; steps: string; pitfalls: string } }) {
  const { dark, activeSeed } = useYoinTheme();
  const tone = getServiceTone(guide.id, activeSeed.h, dark);

  return (
    <section
      id={anchorId(guide.id)}
      className="scroll-mt-24 rounded-[24px] p-5 sm:p-6"
      style={{ background: 'var(--surfaceContainerLow)' }}
    >
      <div className="flex items-start gap-3">
        <MaterialShape shape={PLATFORM_SHAPES[guide.id]} size={44} fill={tone.accent}>
          <span className="text-[14px] font-bold" style={{ color: tone.onAccent }}>
            {guide.name.slice(0, 1)}
          </span>
        </MaterialShape>
        <div className="min-w-0">
          <h2 className="font-rond text-[22px] font-semibold leading-tight">{guide.name}</h2>
          <p className="mt-1 text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {guide.tagline}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {[
          { icon: <WatchLater size={16} />, label: labels.wait, value: guide.wait },
          { icon: <Folder size={16} />, label: labels.drop, value: guide.drop },
        ].map((fact) => (
          <div
            key={fact.label}
            className="flex items-start gap-2.5 rounded-[16px] px-3.5 py-3"
            style={{ background: tone.container, color: tone.onContainer }}
          >
            <span className="mt-0.5 shrink-0">{fact.icon}</span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide opacity-75">{fact.label}</div>
              <div className="mt-0.5 break-words text-[13px] font-medium">{fact.value}</div>
            </div>
          </div>
        ))}
      </div>

      <h3 className="mt-5 text-[13px] font-semibold" style={{ color: 'var(--primary)' }}>
        {labels.steps}
      </h3>
      <ol className="mt-2 space-y-2">
        {guide.steps.map((step, idx) => (
          <li
            key={step.title}
            className="flex gap-3 rounded-[16px] px-3.5 py-3"
            style={{ background: 'var(--surfaceContainer)' }}
          >
            <span
              className="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold"
              style={{ background: tone.accent, color: tone.onAccent }}
            >
              {idx + 1}
            </span>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold">{step.title}</div>
              <p className="mt-0.5 text-[13px] leading-relaxed" style={{ color: 'var(--onSurfaceVariant)' }}>
                {step.body}
              </p>
              {step.link ? (
                <a
                  href={step.link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold underline-offset-2 hover:underline"
                  style={{ color: tone.accent }}
                >
                  {step.link.label}
                  <Launch size={13} />
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {guide.pitfalls.length > 0 ? (
        <>
          <h3 className="mt-5 text-[13px] font-semibold" style={{ color: 'var(--error)' }}>
            {labels.pitfalls}
          </h3>
          <ul className="mt-2 space-y-1.5">
            {guide.pitfalls.map((p) => (
              <li key={p} className="flex gap-2 text-[13px] leading-relaxed" style={{ color: 'var(--onSurfaceVariant)' }}>
                <ErrorIcon size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--error)' }} />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

export default function ImportGuidePage() {
  const { locale } = useI18n();
  const copy = GUIDE_COPY[locale];
  const labels = { wait: copy.waitLabel, drop: copy.dropLabel, steps: copy.stepsLabel, pitfalls: copy.pitfallsLabel };

  return (
    <div className="space-y-5 sm:space-y-7">
      <section>
        <Link
          href="/app/import"
          className="mb-3 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium"
          style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurfaceVariant)' }}
        >
          <Back size={14} />
          <span>{copy.backToImport}</span>
        </Link>
        <h1 className="font-rond text-[30px] font-semibold tracking-tight">{copy.heading}</h1>
        <p className="mt-1 text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }}>
          {copy.subtitle}
        </p>
      </section>

      <section
        className="flex items-start gap-3 rounded-[20px] px-4 py-3.5"
        style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
      >
        <Lock size={18} className="mt-0.5 shrink-0" />
        <div>
          <div className="text-[14px] font-semibold">{copy.privacyTitle}</div>
          <p className="mt-0.5 text-[13px] leading-relaxed opacity-85">{copy.privacyBody}</p>
        </div>
      </section>

      <nav aria-label={copy.jumpLabel} className="flex flex-wrap gap-2">
        {copy.platforms.map((p) => (
          <a
            key={p.id}
            href={`#${anchorId(p.id)}`}
            onClick={() => triggerHaptic('selection')}
            className="rounded-full px-4 py-2 text-[13px] font-medium transition-colors"
            style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurface)' }}
          >
            {p.name}
          </a>
        ))}
        <a
          href="#guide-template"
          onClick={() => triggerHaptic('selection')}
          className="rounded-full px-4 py-2 text-[13px] font-medium"
          style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurface)' }}
        >
          {copy.templateTitle}
        </a>
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        {copy.platforms.map((p) => (
          <PlatformSection key={p.id} guide={p} labels={labels} />
        ))}
      </div>

      <section
        id="guide-template"
        className="scroll-mt-24 rounded-[24px] p-5 sm:p-6"
        style={{ background: 'var(--surfaceContainerLow)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-xl">
            <h2 className="font-rond text-[22px] font-semibold">{copy.templateTitle}</h2>
            <p className="mt-1 text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {copy.templateBody}
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={YoinMotion.expressiveFastSpatial}
            onClick={() => {
              triggerHaptic('medium');
              downloadTemplate();
            }}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-5 text-[14px] font-semibold"
            style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
          >
            <Download size={18} />
            <span>{copy.templateDownload}</span>
          </motion.button>
        </div>
        <dl className="mt-4 grid gap-2 sm:grid-cols-2">
          {copy.templateColumns.map((c) => (
            <div key={c.name} className="rounded-[14px] px-3.5 py-2.5" style={{ background: 'var(--surfaceContainer)' }}>
              <dt className="font-mono text-[12px] font-semibold">{c.name}</dt>
              <dd className="mt-0.5 text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {c.desc}
              </dd>
            </div>
          ))}
        </dl>
        <pre
          className="mt-3 overflow-x-auto rounded-[14px] px-3.5 py-3 text-[11px] leading-relaxed"
          style={{ background: 'var(--surfaceContainerHighest)', color: 'var(--onSurfaceVariant)' }}
        >
          {GUIDE_CSV_TEMPLATE}
        </pre>
      </section>

      <SegmentedList title={copy.faqTitle}>
        {copy.faq.map((item) => (
          <details key={item.q} className="yoin-seg-row group px-4 py-3.5">
            <summary className="cursor-pointer list-none text-[14px] font-medium marker:hidden">
              <span className="flex items-center justify-between gap-3">
                <span>{item.q}</span>
                <span className="shrink-0 text-[18px] leading-none transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </span>
            </summary>
            <p className="mt-2 text-[13px] leading-relaxed" style={{ color: 'var(--onSurfaceVariant)' }}>
              {item.a}
            </p>
          </details>
        ))}
      </SegmentedList>

      <section
        className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] p-5"
        style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
      >
        <div>
          <div className="font-rond text-[18px] font-semibold">{copy.ctaTitle}</div>
          <p className="mt-0.5 text-[13px] opacity-85">{copy.ctaBody}</p>
        </div>
        <Link
          href="/app/import"
          className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-semibold"
          style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
        >
          <Folder size={18} />
          <span>{copy.ctaBtn}</span>
        </Link>
      </section>
    </div>
  );
}
