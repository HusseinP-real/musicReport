'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Translate } from 'yoin-symbols/react';
import { YoinMotion } from '@/design/motion';
import { useI18n } from '@/components/providers/I18nProvider';
import { triggerHaptic } from '@/lib/haptics';

export function LanguageToggle() {
  const { locale, toggleLocale, t } = useI18n();

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      transition={YoinMotion.expressiveFastSpatial}
      onClick={() => {
        triggerHaptic('light');
        toggleLocale();
      }}
      aria-label={locale === 'zh' ? t.language.switchToEnAria : t.language.switchToZhAria}
      className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] font-bold transition-colors sm:px-3"
      style={{
        background: 'var(--surfaceContainerHigh)',
        color: 'var(--onSurface)',
      }}
    >
      <Translate size={17} />
      <span className="tabular-nums">{locale === 'zh' ? '中' : 'EN'}</span>
    </motion.button>
  );
}
