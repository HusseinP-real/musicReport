'use client';

import React from 'react';
import { motion } from 'motion/react';
import { YoinMotion } from '@/design/motion';
import { triggerHaptic } from '@/lib/haptics';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  accentColor?: string;
}

interface ExpressiveChipRowProps<T extends string> {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Yoin `ExpressiveSegmentChip` row (`height: 44px`, `border-radius: 18px`, `gap: 8px`).
 */
export function ExpressiveChipRow<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: ExpressiveChipRowProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <motion.button
            key={opt.value}
            type="button"
            whileTap={{ scale: 0.95 }}
            transition={YoinMotion.expressiveFastSpatial}
            onClick={() => {
              triggerHaptic('selection');
              onChange(opt.value);
            }}
            aria-pressed={active}
            className="inline-flex h-[44px] shrink-0 cursor-pointer items-center gap-2 px-4 text-[14px] font-medium transition-colors"
            style={{
              borderRadius: active ? 22 : 18,
              background: active ? 'var(--primaryContainer)' : 'var(--surfaceContainerHigh)',
              color: active ? 'var(--onPrimaryContainer)' : 'var(--onSurfaceVariant)',
            }}
          >
            {opt.accentColor ? (
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: opt.accentColor }}
                aria-hidden="true"
              />
            ) : null}
            <span>{opt.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
