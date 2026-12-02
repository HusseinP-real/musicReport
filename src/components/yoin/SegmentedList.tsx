'use client';

import React from 'react';
import { triggerHaptic } from '@/lib/haptics';

interface SegmentedListProps {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Yoin / Pixel Settings segmented group (`20px` outer corners, `4px` inner corners, `2px` gap).
 */
export function SegmentedList({ title, action, children, className = '' }: SegmentedListProps) {
  return (
    <section className={className}>
      {title || action ? (
        <div className="mb-2 flex items-center justify-between px-2">
          {title ? (
            <h3 className="text-[14px] font-medium" style={{ color: 'var(--primary)' }}>
              {title}
            </h3>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      <div className="yoin-seg">{children}</div>
    </section>
  );
}

interface SegmentedRowProps {
  selected?: boolean;
  onClick?: () => void;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
}

export function SegmentedRow({
  selected = false,
  onClick,
  leading,
  trailing,
  title,
  subtitle,
  className = '',
}: SegmentedRowProps) {
  const Tag = onClick ? 'button' : 'div';
  const handleClick = onClick
    ? () => {
        onClick();
        triggerHaptic('selection');
      }
    : undefined;
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={handleClick}
      data-selected={selected ? 'true' : 'false'}
      className={`yoin-seg-row flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left ${
        onClick ? 'cursor-pointer hover:brightness-105 active:scale-[0.985]' : ''
      } ${className}`}
    >
      {leading ? (
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center"
          style={{ color: 'var(--onSurfaceVariant)' }}
        >
          {leading}
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="truncate text-[15px] font-medium" style={{ color: 'var(--onSurface)' }}>
          {title}
        </div>
        {subtitle ? (
          <div className="truncate text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
            {subtitle}
          </div>
        ) : null}
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </Tag>
  );
}
