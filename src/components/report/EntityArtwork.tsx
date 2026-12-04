'use client';

import React, { useState } from 'react';
import type { ArtworkKind } from '@/lib/music/artwork';

/**
 * Album cover / artist photo with a graceful fallback (the existing Yoin shape
 * avatar). Artists render as circles, albums & tracks as rounded squares.
 */
export function EntityArtwork({
  url,
  kind,
  alt,
  size,
  fallback,
  badge,
}: {
  url: string | null;
  kind: ArtworkKind;
  alt: string;
  size: number;
  fallback: React.ReactNode;
  /** Optional small overlay (e.g. rank number) in the bottom-left corner. */
  badge?: React.ReactNode;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (!url || failedUrl === url) return <>{fallback}</>;

  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- remote CDN artwork, sized by CSS */}
      <img
        src={url}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(url)}
        className="h-full w-full object-cover"
        style={{
          borderRadius: kind === 'artist' ? '9999px' : Math.max(6, Math.round(size * 0.22)),
          background: 'var(--surfaceContainerHigh)',
        }}
      />
      {badge ? (
        <span
          className="groove-score absolute -bottom-1 -left-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold"
          style={{ background: 'var(--surface)', color: 'var(--onSurface)' }}
        >
          {badge}
        </span>
      ) : null}
    </span>
  );
}
