'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import { YoinMotion } from '@/design/motion';
import { triggerHaptic } from '@/lib/haptics';
import { STORY_CARDS, type LandingCopy } from '@/lib/i18n/landingCopy';

/** Base card size; the spread state scales cards down to SPREAD_SCALE. */
const CARD_W = 300;
const CARD_H = 400;
const SPREAD_SCALE = 0.7;
/** Wide enough to fan out the deck; below this the deck opens the viewer directly. */
const SPREAD_MIN_WIDTH = 720;

// Stacked offsets per card (index 0 = cover, on top).
const STACK_ROT = [0, 5, -6, 9, -10, 12, -13];
const STACK_DX = [0, 14, -16, 26, -30, 40, -44];
const STACK_DY = [0, -4, 6, -6, 10, -8, 12];

interface StoryDeckProps {
  copy: LandingCopy['story'];
  onOpen: (index: number) => void;
}

/**
 * The landing page demo: the author's real report cards stacked into a deck.
 * Wide screens: click → the deck fans out → click a card to open it.
 * Narrow / touch: tap → opens the story viewer at the first card.
 */
export function StoryDeck({ copy, onOpen }: StoryDeckProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [spread, setSpread] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const canSpread = width >= SPREAD_MIN_WIDTH;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!canSpread) setSpread(false);
  }, [canSpread]);

  const isSpread = spread && canSpread;
  // Fit the deck into narrow containers.
  const stackScale = width > 0 ? Math.min(1, (width - 16) / (CARD_W + 140)) : 1;
  const step = Math.min(168, (width - CARD_W * SPREAD_SCALE - 16) / (STORY_CARDS.length - 1));
  const height = Math.round((CARD_H + 60) * stackScale);
  const mid = (STORY_CARDS.length - 1) / 2;

  const handleDeckClick = () => {
    triggerHaptic('medium');
    if (canSpread) setSpread(true);
    else onOpen(0);
  };

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div ref={ref} className="relative w-full" style={{ height: isSpread ? 420 : height }}>
        {width > 0
          ? STORY_CARDS.map((card, i) => {
              const k = i - mid;
              const lifted = hovered === i;
              const target = isSpread
                ? {
                    x: width / 2 - CARD_W / 2 + k * step,
                    y: 210 - CARD_H / 2 + k * k * 7 + (lifted ? -18 : 0),
                    rotate: -k * 4,
                    scale: SPREAD_SCALE * (lifted ? 1.06 : 1),
                  }
                : {
                    x: width / 2 - CARD_W / 2 + STACK_DX[i] * stackScale,
                    y: height / 2 - CARD_H / 2 + STACK_DY[i] * stackScale + (i === 0 && lifted ? -8 : 0),
                    rotate: STACK_ROT[i] + (i === 0 && lifted ? -1.5 : 0),
                    scale: stackScale,
                  };
              // Stacked: cover on top. Spread: cards to the right overlap, so each card's title (top-left) shows.
              const zIndex = isSpread ? (lifted ? 20 : i) : STORY_CARDS.length - i;
              const interactive = isSpread || i === 0;
              return (
                <motion.button
                  key={card.id}
                  type="button"
                  tabIndex={interactive ? 0 : -1}
                  aria-hidden={interactive ? undefined : true}
                  aria-label={isSpread ? copy.alts[card.id] : copy.hintStacked}
                  initial={false}
                  animate={target}
                  transition={{ ...YoinMotion.expressiveDefaultSpatial, delay: isSpread ? i * 0.025 : (STORY_CARDS.length - i) * 0.015 }}
                  onHoverStart={() => setHovered(i)}
                  onHoverEnd={() => setHovered((h) => (h === i ? null : h))}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered((h) => (h === i ? null : h))}
                  onClick={() => {
                    if (isSpread) {
                      triggerHaptic('medium');
                      onOpen(i);
                    } else {
                      handleDeckClick();
                    }
                  }}
                  className="absolute left-0 top-0 cursor-pointer overflow-hidden rounded-[24px] shadow-[0_16px_40px_rgba(28,25,51,0.18),0_2px_6px_rgba(28,25,51,0.10)] outline-offset-4"
                  style={{ width: CARD_W, height: CARD_H, zIndex, transformOrigin: 'center center' }}
                >
                  <Image
                    src={card.src}
                    alt=""
                    fill
                    sizes="300px"
                    className="pointer-events-none select-none object-cover"
                    draggable={false}
                    priority={i === 0}
                  />
                </motion.button>
              );
            })
          : null}
      </div>

      <div className="flex items-center gap-2">
        <span
          className="rounded-full px-4 py-2 text-[13px] font-medium"
          style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurfaceVariant)' }}
        >
          {isSpread ? copy.hintSpread : canSpread ? copy.hintStacked : copy.hintTouch}
        </span>
        {isSpread ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSpread(false);
            }}
            className="cursor-pointer rounded-full px-4 py-2 text-[13px] font-semibold"
            style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
          >
            {copy.collapse}
          </button>
        ) : null}
      </div>
    </div>
  );
}
