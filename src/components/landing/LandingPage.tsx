'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  ChevronRight,
  Devices,
  Insights,
  Lock,
  PersonCheck,
  Share,
  Trophy,
  VisibilityOff,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { LanguageToggle } from '@/components/yoin/LanguageToggle';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { YoinMotion } from '@/design/motion';
import { getServiceTone, type ServiceId } from '@/design/palette';
import { triggerHaptic } from '@/lib/haptics';
import { LANDING_COPY } from '@/lib/i18n/landingCopy';
import { StoryDeck } from './StoryDeck';
import { StoryViewer } from './StoryViewer';

const PLATFORMS: Exclude<ServiceId, 'custom'>[] = ['spotify', 'apple_music', 'youtube_music', 'netease'];
const TREND = [0.28, 0.36, 0.5, 0.4, 0.33, 0.46, 0.3, 0.38, 0.44, 0.54, 0.92, 0.12];
const FEATURE_ICONS = [Devices, Insights, Trophy, Share];
const PRIVACY_ICONS = [Lock, PersonCheck, VisibilityOff];

function CtaButton({
  href,
  children,
  tonal = false,
  block = false,
  small = false,
}: {
  href: string;
  children: React.ReactNode;
  tonal?: boolean;
  block?: boolean;
  small?: boolean;
}) {
  return (
    <motion.div whileTap={{ scale: 0.96 }} transition={YoinMotion.expressiveFastSpatial} className={block ? 'w-full sm:w-auto' : ''}>
      <Link
        href={href}
        onClick={() => triggerHaptic('medium')}
        className={`inline-flex items-center justify-center whitespace-nowrap rounded-full font-semibold transition-[filter] hover:brightness-110 ${
          small ? 'h-10 px-4 text-[14px]' : 'h-14 px-7 text-[16px]'
        } ${block ? 'w-full sm:w-auto' : ''}`}
        style={
          tonal
            ? { background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }
            : { background: 'var(--primary)', color: 'var(--onPrimary)' }
        }
      >
        {children}
      </Link>
    </motion.div>
  );
}

function IconBadge({ Icon }: { Icon: typeof Lock }) {
  return (
    <MaterialShape shape="Cookie9Sided" size={48} fill="var(--primaryContainer)">
      <Icon size={22} style={{ color: 'var(--onPrimaryContainer)' }} />
    </MaterialShape>
  );
}

function SectionHeader({ eyebrow, title, body, center = false }: { eyebrow: string; title: string; body?: string; center?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 ${center ? 'items-center text-center' : ''}`}>
      <span className="text-[14px] font-medium sm:text-[15px]" style={{ color: 'var(--primary)' }}>
        {eyebrow}
      </span>
      <h2 className="font-rond whitespace-pre-line text-[28px] font-bold leading-[1.25] tracking-tight sm:text-[40px]">{title}</h2>
      {body ? (
        <p className={`text-[15px] leading-[1.6] sm:text-[17px] ${center ? 'max-w-[760px]' : ''}`} style={{ color: 'var(--onSurfaceVariant)' }}>
          {body}
        </p>
      ) : null}
    </div>
  );
}

function HeroPreview({ p }: { p: (typeof LANDING_COPY)['zh']['hero']['preview'] }) {
  return (
    <div className="relative mx-auto w-full max-w-[540px] lg:mx-0">
      <div
        className="pointer-events-none absolute -right-6 -top-8 opacity-60"
        aria-hidden
      >
        <MaterialShape shape="SoftBurst" size={288} fill="var(--primaryContainer)" />
      </div>
      <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-[24px] p-5 shadow-[0_12px_32px_rgba(28,25,51,0.10)]" style={{ background: 'var(--surfaceContainerLowest)' }}>
          <div className="text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
            {p.timeLabel}
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="font-rond tabular-nums text-[40px] font-bold leading-none tracking-tight sm:text-[48px]">{p.hours}</span>
            <span className="text-[14px] font-semibold" style={{ color: 'var(--primary)' }}>
              {p.hoursUnit}
            </span>
          </div>
          <div className="mt-2 text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {p.timeMeta}
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="rounded-[24px] p-4" style={{ background: 'var(--tertiaryContainer)', color: 'var(--onTertiaryContainer)' }}>
            <div className="text-[11px] font-medium opacity-80">{p.artistLabel}</div>
            <div className="font-rond mt-0.5 text-[17px] font-bold leading-tight sm:text-[20px]">{p.artist}</div>
            <div className="mt-1 text-[11px] opacity-80">{p.artistMeta}</div>
          </div>
          <div className="rounded-[24px] p-4" style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}>
            <div className="text-[11px] font-medium opacity-80">{p.personaLabel}</div>
            <div className="font-rond mt-0.5 text-[17px] font-bold leading-tight">{p.persona}</div>
          </div>
        </div>
        <div className="col-span-2 rounded-[24px] p-5 shadow-[0_12px_32px_rgba(28,25,51,0.10)]" style={{ background: 'var(--surfaceContainerLowest)' }}>
          <div className="text-[13px] font-semibold">{p.trendLabel}</div>
          <div className="mt-3 flex h-24 items-end gap-1.5 sm:gap-2" aria-hidden>
            {TREND.map((v, i) => (
              <span
                key={i}
                className="flex-1 rounded-full"
                style={{
                  height: `${v * 100}%`,
                  background: i === TREND.length - 2 ? 'var(--primary)' : 'var(--primaryContainer)',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { locale } = useI18n();
  const copy = LANDING_COPY[locale];
  const { isDemo, hydrated } = useMusicReport();
  const { dark, activeSeed } = useYoinTheme();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Returning visitors with their own data go straight to their report.
  const hasOwnData = hydrated && !isDemo;
  const primary = hasOwnData ? { href: '/app', label: copy.nav.openReport } : { href: '/app/import', label: copy.hero.start };
  const secondary = hasOwnData ? { href: '/app/import', label: copy.hero.importMore } : { href: '/app', label: copy.hero.demo };

  const [titleBefore, titleAfter] = copy.hero.title.split(copy.hero.highlight);

  return (
    <div className="min-h-screen w-full overflow-x-clip" style={{ background: 'var(--surface)', color: 'var(--onSurface)' }}>
      {/* Nav */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          background: 'color-mix(in oklab, var(--surface) 88%, transparent)',
          borderColor: 'color-mix(in oklab, var(--outlineVariant) 60%, transparent)',
        }}
      >
        <div className="mx-auto flex h-16 w-full max-w-[1264px] items-center justify-between gap-3 px-5 lg:h-20 sm:px-8">
          <Link href="/" className="font-rond text-[19px] font-bold tracking-tight lg:text-[20px]">
            MusicReport
          </Link>
          <nav className="hidden items-center gap-8 text-[14px] font-medium md:flex" style={{ color: 'var(--onSurfaceVariant)' }}>
            <a href="#features" className="hover:text-[var(--onSurface)]">
              {copy.nav.features}
            </a>
            <a href="#how" className="hover:text-[var(--onSurface)]">
              {copy.nav.how}
            </a>
            <a href="#privacy" className="hover:text-[var(--onSurface)]">
              {copy.nav.privacy}
            </a>
            <Link href="/app/import/guide" className="hover:text-[var(--onSurface)]">
              {copy.nav.guide}
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <span className="hidden sm:inline">
              <CtaButton href="/app" small>
                {copy.nav.openReport}
              </CtaButton>
            </span>
            <span className="sm:hidden">
              <CtaButton href="/app" small>
                {copy.nav.openReportShort}
              </CtaButton>
            </span>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid w-full max-w-[1264px] items-center gap-10 px-5 pb-12 pt-6 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:gap-10 sm:px-8 lg:pb-24 lg:pt-16">
          <div className="flex flex-col items-start gap-5 lg:gap-7">
            <span
              className="rounded-full px-3 py-1.5 text-[13px] font-medium lg:text-[14px]"
              style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
            >
              {copy.hero.eyebrow}
            </span>
            <h1 className="font-rond whitespace-pre-line text-[34px] font-bold leading-[1.2] tracking-tight sm:text-[44px] lg:text-[50px]">
              {titleBefore}
              <span style={{ color: 'var(--primary)' }}>{copy.hero.highlight}</span>
              {titleAfter}
            </h1>
            <p className="text-[16px] leading-[1.65] lg:text-[19px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {copy.hero.lead}
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <CtaButton href={primary.href} block>
                {primary.label}
              </CtaButton>
              <CtaButton href={secondary.href} tonal block>
                {secondary.label}
              </CtaButton>
            </div>
            <p className="text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {copy.hero.note}
            </p>
          </div>
          <HeroPreview p={copy.hero.preview} />
        </section>

        {/* Platforms */}
        <section className="mx-auto flex w-full max-w-[1264px] flex-col items-center gap-4 px-5 pb-10 lg:gap-5 sm:px-8 lg:pb-12">
          <p className="text-center text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {copy.platforms.lead}
          </p>
          <ul className="flex flex-wrap justify-center gap-2.5">
            {PLATFORMS.map((id) => {
              const tone = getServiceTone(id, activeSeed.h, dark);
              return (
                <li
                  key={id}
                  className="flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-medium"
                  style={{ background: tone.container, color: tone.onContainer }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: tone.accent }} />
                  {copy.platforms.names[id]}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Story demo */}
        <section id="demo" className="scroll-mt-20 px-5 py-12 sm:px-8 lg:py-24" style={{ background: 'var(--surfaceContainerLow)' }}>
          <div className="mx-auto flex w-full max-w-[1264px] flex-col items-center gap-8 lg:gap-10">
            <div className="w-full">
              <div className="hidden md:block">
                <SectionHeader eyebrow={copy.story.eyebrow} title={copy.story.title} body={copy.story.body} center />
              </div>
              <div className="md:hidden">
                <SectionHeader eyebrow={copy.story.eyebrow} title={copy.story.title} body={copy.story.bodyTouch} />
              </div>
            </div>
            <StoryDeck copy={copy.story} onOpen={setViewerIndex} />
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto w-full max-w-[1264px] scroll-mt-20 px-5 py-12 sm:px-8 lg:py-24">
          <SectionHeader eyebrow={copy.features.eyebrow} title={copy.features.title} body={copy.features.body} />
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:mt-12 lg:gap-6">
            {copy.features.items.map((f, i) => (
              <div key={f.title} className="flex flex-col gap-4 rounded-[28px] p-6 lg:p-8" style={{ background: 'var(--surfaceContainer)' }}>
                <IconBadge Icon={FEATURE_ICONS[i]} />
                <div>
                  <h3 className="font-rond text-[20px] font-semibold lg:text-[22px]">{f.title}</h3>
                  <p className="mt-2 text-[14px] leading-[1.6] lg:text-[15px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {f.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 px-5 py-12 sm:px-8 lg:py-24" style={{ background: 'var(--surfaceContainerLow)' }}>
          <div className="mx-auto w-full max-w-[1264px]">
            <SectionHeader eyebrow={copy.how.eyebrow} title={copy.how.title} />
            <ol className="mt-8 grid gap-4 md:grid-cols-3 lg:mt-12 lg:gap-6">
              {copy.how.steps.map((s, i) => (
                <li key={s.title} className="flex flex-col gap-4 rounded-[28px] p-6 lg:p-7" style={{ background: 'var(--surfaceContainerLowest)' }}>
                  <span
                    className="tabular-nums flex h-9 w-9 items-center justify-center rounded-full text-[15px] font-bold"
                    style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-rond text-[19px] font-semibold">{s.title}</h3>
                    <p className="mt-2 text-[14px] leading-[1.6]" style={{ color: 'var(--onSurfaceVariant)' }}>
                      {s.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <Link
              href="/app/import/guide"
              className="mt-8 inline-flex items-center gap-1 text-[16px] font-medium hover:underline"
              style={{ color: 'var(--primary)' }}
            >
              {copy.how.guideLink}
              <ChevronRight size={20} />
            </Link>
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="mx-auto w-full max-w-[1264px] scroll-mt-20 px-5 py-12 sm:px-8 lg:py-24">
          <div
            className="grid items-center gap-8 rounded-[32px] p-6 sm:p-10 lg:grid-cols-2 lg:gap-12 lg:p-14"
            style={{ background: 'var(--primaryContainer)', color: 'var(--onPrimaryContainer)' }}
          >
            <div className="flex flex-col gap-3">
              <span className="text-[14px] font-medium opacity-80">{copy.privacy.eyebrow}</span>
              <h2 className="font-rond whitespace-pre-line text-[28px] font-bold leading-[1.25] tracking-tight sm:text-[36px]">
                {copy.privacy.title}
              </h2>
              <p className="text-[15px] leading-[1.6] opacity-85 sm:text-[16px]">{copy.privacy.body}</p>
            </div>
            <div className="flex flex-col gap-3">
              {copy.privacy.items.map((item, i) => (
                <div key={item.title} className="flex flex-col gap-3 rounded-[24px] p-5 sm:p-6" style={{ background: 'var(--surfaceContainerLowest)', color: 'var(--onSurface)' }}>
                  <IconBadge Icon={PRIVACY_ICONS[i]} />
                  <div>
                    <h3 className="font-rond text-[18px] font-semibold">{item.title}</h3>
                    <p className="mt-1.5 text-[14px] leading-[1.6]" style={{ color: 'var(--onSurfaceVariant)' }}>
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto flex w-full max-w-[1264px] flex-col items-center gap-4 px-5 py-14 text-center lg:gap-5 lg:py-28">
          <h2 className="font-rond text-[28px] font-bold tracking-tight sm:text-[40px]">{copy.cta.title}</h2>
          <p className="text-[15px] sm:text-[17px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {copy.cta.body}
          </p>
          <div className="mt-2 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
            <CtaButton href={primary.href} block>
              {primary.label}
            </CtaButton>
            <CtaButton href={secondary.href} tonal block>
              {secondary.label}
            </CtaButton>
          </div>
        </section>
      </main>

      <footer className="border-t" style={{ borderColor: 'var(--outlineVariant)' }}>
        <div className="mx-auto flex w-full max-w-[1264px] flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:py-10">
          <div>
            <div className="font-rond text-[16px] font-bold">MusicReport</div>
            <div className="mt-0.5 text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {copy.footer.tagline}
            </div>
          </div>
          <div className="flex items-center gap-6 text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            <Link href="/app/import/guide" className="hover:underline">
              {copy.footer.guide}
            </Link>
            <a href="#privacy" className="hover:underline">
              {copy.footer.privacy}
            </a>
          </div>
        </div>
      </footer>

      <StoryViewer
        index={viewerIndex}
        onIndexChange={setViewerIndex}
        onClose={() => setViewerIndex(null)}
        copy={copy.story}
        ctaHref={primary.href}
      />
    </div>
  );
}
