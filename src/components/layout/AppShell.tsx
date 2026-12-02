'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { FloatingBottomBar } from '@/components/yoin/FloatingBottomBar';
import { LanguageToggle } from '@/components/yoin/LanguageToggle';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { ThemePopover } from '@/components/yoin/ThemePopover';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isDemo } = useMusicReport();
  const { t } = useI18n();

  const subtitle =
    pathname === '/rankings'
      ? t.shell.subtitles.rankings
      : pathname === '/import'
        ? t.shell.subtitles.import
        : pathname === '/design'
          ? t.shell.subtitles.design
          : t.shell.subtitles.overview;

  return (
    <div className="min-h-screen w-full" style={{ background: 'var(--surface)', color: 'var(--onSurface)' }}>
      {/* Sticky Top Chrome with Yoin Top Tide Seam */}
      <header
        className="yoin-top-tide sticky top-0 z-30 backdrop-blur-md"
        style={{
          background: 'color-mix(in oklab, var(--surface) 88%, transparent)',
        }}
      >
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            <MaterialShape shape="Cookie9Sided" size={38} fill="var(--primary)">
              <span
                className="font-rond text-[16px] font-bold"
                style={{ color: 'var(--onPrimary)' }}
              >
                {t.shell.brandGlyph}
              </span>
            </MaterialShape>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-rond text-[18px] font-semibold tracking-tight">
                  MusicReport
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    background: isDemo ? 'var(--secondaryContainer)' : 'var(--tertiaryContainer)',
                    color: isDemo ? 'var(--onSecondaryContainer)' : 'var(--onTertiaryContainer)',
                  }}
                >
                  {isDemo ? t.shell.demoBadge : t.shell.localBadge}
                </span>
              </div>
              <div className="truncate text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {subtitle}
              </div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <LanguageToggle />
            <ThemePopover />
          </div>
        </div>
      </header>

      {/* Main Content Container: respects Yoin's 16px Compact / 32px Wide padding and bottom bar clearance */}
      <main className="mx-auto w-full max-w-[1200px] px-4 pb-32 pt-5 sm:px-6 lg:px-8">
        {children}
      </main>

      {/* Single window-owned FloatingBottomBar */}
      <FloatingBottomBar />
    </div>
  );
}
