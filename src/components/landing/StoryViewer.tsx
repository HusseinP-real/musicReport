'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Close } from 'yoin-symbols/react';
import { triggerHaptic } from '@/lib/haptics';
import { STORY_CARDS, type LandingCopy } from '@/lib/i18n/landingCopy';

interface StoryViewerProps {
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  copy: LandingCopy['story'];
  ctaHref: string;
}

const SWIPE_PX = 60;

/**
 * Full-screen story viewer for the landing page demo cards.
 * Desktop: dimmed overlay with arrows. Touch: Instagram-style, tap left 35% / right 65%, swipe to flip.
 * Arrow keys flip, Escape closes, focus returns to the element that opened it.
 */
export function StoryViewer({ index, onIndexChange, onClose, copy, ctaHref }: StoryViewerProps) {
  const open = index !== null;
  const total = STORY_CARDS.length;
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const direction = useRef(1);

  const go = useCallback(
    (next: number) => {
      if (index === null || next < 0 || next >= total || next === index) return;
      direction.current = next > index ? 1 : -1;
      triggerHaptic('selection');
      onIndexChange(next);
    },
    [index, onIndexChange, total]
  );

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      returnFocus.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go((index ?? 0) + 1);
      else if (e.key === 'ArrowLeft') go((index ?? 0) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, go, onClose]);

  const card = index !== null ? STORY_CARDS[index] : null;

  return (
    <AnimatePresence>
      {open && card ? (
        <motion.div
          key="story-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={copy.title}
          className="fixed inset-0 z-[60] flex flex-col items-center bg-[#12101a] md:bg-[#12101a]/85 md:backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {/* Top bar: progress + counter + close */}
          <div className="pointer-events-none relative z-10 w-full max-w-[540px] px-4 pt-[max(16px,env(safe-area-inset-top))] md:px-0 md:pt-6">
            <div className="flex gap-1 md:gap-1.5" aria-hidden>
              {STORY_CARDS.map((c, i) => (
                <span
                  key={c.id}
                  className="h-1 flex-1 rounded-full transition-colors duration-300"
                  style={{ background: i <= index! ? '#fff' : 'rgba(255,255,255,0.28)' }}
                />
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between">
              <span className="tabular-nums text-[13px] font-medium text-white/75" aria-live="polite">
                {copy.viewer.counter.replace('{n}', String(index! + 1)).replace('{total}', String(total))}
              </span>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={copy.viewer.close}
            className="absolute right-3 top-[max(28px,calc(env(safe-area-inset-top)+12px))] z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 md:right-10 md:top-8 md:h-12 md:w-12"
          >
            <Close size={22} />
          </button>

          {/* Card stage */}
          <div className="relative flex min-h-0 w-full flex-1 items-center justify-center px-4 py-4 md:py-5">
            <button
              type="button"
              onClick={() => go(index! - 1)}
              disabled={index === 0}
              aria-label={copy.viewer.prev}
              className="mr-10 hidden h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 disabled:cursor-default disabled:opacity-30 md:flex"
            >
              <ChevronLeft size={26} />
            </button>

            <div
              className="relative aspect-[3/4]"
              style={{ width: 'min(100%, 540px, calc((100dvh - 230px) * 0.75))' }}
            >
              <AnimatePresence initial={false} custom={direction.current} mode="popLayout">
                <motion.div
                  key={card.id}
                  custom={direction.current}
                  variants={{
                    enter: (d: number) => ({ x: d * 60, opacity: 0, scale: 0.96 }),
                    center: { x: 0, opacity: 1, scale: 1 },
                    exit: (d: number) => ({ x: d * -60, opacity: 0, scale: 0.96 }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  // Quick swap so rapid story-style taps feel instant.
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.35}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -SWIPE_PX) go(index! + 1);
                    else if (info.offset.x > SWIPE_PX) go(index! - 1);
                  }}
                  className="absolute inset-0 overflow-hidden rounded-[22px] shadow-[0_20px_48px_rgba(0,0,0,0.35)] md:rounded-[28px]"
                >
                  <Image
                    src={card.src}
                    alt={copy.alts[card.id]}
                    fill
                    sizes="(min-width: 768px) 540px, 100vw"
                    className="pointer-events-none select-none object-cover"
                    draggable={false}
                    priority
                  />
                  {/* Touch tap zones (desktop uses the arrow buttons) */}
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    onClick={() => go(index! - 1)}
                    className="absolute inset-y-0 left-0 w-[35%] md:hidden"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden
                    // Like a story: tapping past the last card closes the viewer.
                    onClick={() => (index === total - 1 ? onClose() : go(index! + 1))}
                    className="absolute inset-y-0 right-0 w-[65%] md:hidden"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => go(index! + 1)}
              disabled={index === total - 1}
              aria-label={copy.viewer.next}
              className="ml-10 hidden h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 disabled:cursor-default disabled:opacity-30 md:flex"
            >
              <ChevronRight size={26} />
            </button>
          </div>

          {/* Footer */}
          <div className="flex w-full max-w-[540px] flex-col items-center gap-3 px-4 pb-[max(24px,env(safe-area-inset-bottom))] md:flex-row md:justify-center md:gap-5 md:pb-8">
            <div className="text-center">
              <p className="text-[13px] text-white/65 md:text-[14px]">{copy.viewer.caption}</p>
              <p className="mt-1 text-[12px] text-white/40 md:hidden">{copy.viewer.tapHint}</p>
            </div>
            <Link
              href={ctaHref}
              onClick={() => triggerHaptic('medium')}
              className="inline-flex h-12 w-full shrink-0 items-center justify-center rounded-full px-5 text-[15px] font-semibold md:h-10 md:w-auto md:text-[14px]"
              style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
            >
              {copy.viewer.cta}
            </Link>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
