'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import {
  Database,
  Home,
  HomeFilled,
  Trophy,
  TrophyFilled,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { YoinMotion } from '@/design/motion';
import { triggerHaptic } from '@/lib/haptics';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  activeIcon: typeof HomeFilled;
}

/**
 * Yoin FloatingBottomBar (Button Group with click-driven Shape Morph):
 * - Only the selected item is expanded (icon + label); all others rest as icon-only circles.
 * - Clicking another item triggers the M3 Expressive spring: the tapped pill widens and reveals
 *   its label while the previously selected one shrinks back. Hover does nothing.
 * - Zero drop shadow, backed by the `.yoin-bottom-dissolve` halftone field.
 */
export function FloatingBottomBar() {
  const pathname = usePathname();
  const { t } = useI18n();

  const navItems: NavItem[] = [
    { href: '/app', label: t.nav.overview, icon: Home, activeIcon: HomeFilled },
    { href: '/app/rankings', label: t.nav.rankings, icon: Trophy, activeIcon: TrophyFilled },
    { href: '/app/import', label: t.nav.import, icon: Database, activeIcon: Database },
  ];

  return (
    <>
      {/* 6px staggered halftone dissolve field behind the floating bar */}
      <div className="yoin-bottom-dissolve" aria-hidden="true" />

      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-4 sm:bottom-6 sm:px-5 lg:bottom-7">
        <motion.nav
          layout
          transition={YoinMotion.expressiveDefaultSpatial}
          aria-label={t.nav.ariaLabel}
          className="pointer-events-auto flex h-[60px] w-fit items-center gap-2 rounded-[30px] p-2"
          style={{ background: 'var(--surfaceContainer)' }}
        >
          {navItems.map((item) => {
            const active =
              item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
            const IconComp = active ? item.activeIcon : item.icon;

            return (
              <motion.div
                key={item.href}
                layout
                transition={YoinMotion.expressiveDefaultSpatial}
                whileTap={{ scale: 0.92 }}
                className="shrink-0"
              >
                <Link
                  href={item.href}
                  onClick={() => triggerHaptic('medium')}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex h-[44px] items-center justify-center rounded-[22px] text-[14px] font-medium ${
                    active ? 'pl-3.5 pr-4' : 'w-[44px] px-0'
                  }`}
                  style={{
                    color: active ? 'var(--onPrimary)' : 'var(--onSurfaceVariant)',
                    background: active ? 'transparent' : 'var(--surfaceContainerHigh)',
                  }}
                >
                  {active ? (
                    <motion.span
                      layoutId="yoin-bbar-active-pill"
                      transition={YoinMotion.expressiveDefaultSpatial}
                      className="absolute inset-0 rounded-[22px]"
                      style={{ background: 'var(--primary)' }}
                    />
                  ) : null}

                  <span className="relative z-10 flex items-center">
                    <IconComp size={20} strokeWidth={1.6} className="shrink-0" />
                    <motion.span
                      initial={false}
                      animate={{
                        width: active ? 'auto' : 0,
                        opacity: active ? 1 : 0,
                        marginLeft: active ? 8 : 0,
                      }}
                      transition={YoinMotion.expressiveDefaultSpatial}
                      className="overflow-hidden whitespace-nowrap font-semibold"
                      aria-hidden={!active}
                    >
                      {item.label}
                    </motion.span>
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </motion.nav>
      </div>
    </>
  );
}
