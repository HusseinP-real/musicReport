'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Close, DarkMode, Download, LightMode, Share } from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { generateExpressiveScheme, tone } from '@/design/palette';
import { triggerHaptic } from '@/lib/haptics';
import { SHARE_COPY } from '@/lib/share/copy';
import { SHARE_FORMATS, SHARE_PLATFORMS, type SharePlatformId } from '@/lib/share/formats';
import { canvasToBlob, ensureStoryFonts, preloadStoryImages, renderStoryCard } from '@/lib/share/renderCard';
import { buildStoryCards, type StoryCard } from '@/lib/share/storyCards';

interface RenderedPoster {
  card: StoryCard;
  blob: Blob;
  url: string;
  fileName: string;
}

function canShareFiles(files: File[]): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Share button + sheet: pick a platform → preview its posters → share / save. */
export function ShareButton({ className = '' }: { className?: string }) {
  const { report } = useMusicReport();
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  if (report.totalPlays <= 0) return null;
  const copy = SHARE_COPY[locale];
  return (
    <>
      <button
        type="button"
        onClick={() => {
          triggerHaptic('medium');
          setOpen(true);
        }}
        aria-label={copy.shareButton}
        className={`inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-transform active:scale-[0.97] ${className}`}
        style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
      >
        <Share size={18} />
        <span>{copy.shareButton}</span>
      </button>
      {open ? <ShareSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ShareSheet({ onClose }: { onClose: () => void }) {
  const { locale } = useI18n();
  const copy = SHARE_COPY[locale];
  const { report, filter, isDemo, artworkFor, neteaseSnapshot, spotifySnapshot } = useMusicReport();
  const { activeSeed } = useYoinTheme();

  const [platform, setPlatform] = useState<SharePlatformId | null>(null);
  const [posterDark, setPosterDark] = useState(false);
  const [posters, setPosters] = useState<RenderedPoster[]>([]);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState(false);
  const [active, setActive] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef<Promise<Map<string, HTMLImageElement>> | null>(null);

  const handle = useMemo(() => {
    if (isDemo) return null;
    const name =
      (spotifySnapshot && !spotifySnapshot.isPreview ? spotifySnapshot.displayName : null) ??
      (neteaseSnapshot && !neteaseSnapshot.isPreview ? neteaseSnapshot.nickname : null);
    return name ? `@${name}` : null;
  }, [isDemo, neteaseSnapshot, spotifySnapshot]);

  const cards = useMemo(
    () => buildStoryCards(report, { filter, artworkFor, handle, now: Date.now() }),
    [artworkFor, filter, handle, report]
  );

  const format = platform ? SHARE_FORMATS[SHARE_PLATFORMS.find((p) => p.id === platform)!.format] : null;

  // Close on Escape, lock page scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Render every poster for the chosen format / colour mode.
  useEffect(() => {
    if (!format) return;
    let cancelled = false;
    const created: string[] = [];
    setRendering(true);
    setPosters([]);
    setError(false);
    setActive(0);
    (async () => {
      try {
        await ensureStoryFonts();
        imagesRef.current ??= preloadStoryImages(cards);
        const images = await imagesRef.current;
        const scheme = generateExpressiveScheme(activeSeed, posterDark);
        const out: RenderedPoster[] = [];
        for (let i = 0; i < cards.length; i++) {
          if (cancelled) return;
          const canvas = renderStoryCard(cards[i], {
            format,
            scheme,
            dark: posterDark,
            copy,
            locale,
            index: i,
            total: cards.length,
            images,
          });
          const blob = await canvasToBlob(canvas);
          const url = URL.createObjectURL(blob);
          created.push(url);
          const ratio = format.id.replace(':', 'x');
          out.push({ card: cards[i], blob, url, fileName: `musicreport-${ratio}-${String(i + 1).padStart(2, '0')}-${cards[i].kind}.png` });
          // Show posters as they finish instead of waiting for the whole set.
          if (!cancelled) {
            setPosters([...out]);
            setRendering(false);
          }
          await new Promise((r) => window.setTimeout(r, 0));
        }
      } catch (err) {
        console.error('[share] render failed', err);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();
    return () => {
      cancelled = true;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [activeSeed, cards, copy, format, locale, posterDark]);

  const onScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || !el.firstElementChild) return;
    const itemW = (el.firstElementChild as HTMLElement).offsetWidth + 16;
    setActive(Math.max(0, Math.min(posters.length - 1, Math.round(el.scrollLeft / itemW))));
  }, [posters.length]);

  const files = useMemo(() => posters.map((p) => new File([p.blob], p.fileName, { type: 'image/png' })), [posters]);
  const shareable = files.length > 0 && canShareFiles(files.slice(0, 1));

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2200);
  };

  const shareFiles = async (list: File[]) => {
    triggerHaptic('medium');
    try {
      await navigator.share({ files: list, title: copy.sheetTitle });
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') {
        // Share sheet refused (e.g. too many files): fall back to downloads.
        list.forEach((f, i) => window.setTimeout(() => downloadBlob(f, f.name), i * 250));
        flash(copy.saved);
      }
    }
  };

  const download = (list: RenderedPoster[]) => {
    triggerHaptic('success');
    list.forEach((p, i) => window.setTimeout(() => downloadBlob(p.blob, p.fileName), i * 250));
    flash(copy.saved);
  };

  const current = posters[active];
  const aspect = format ? format.width / format.height : 9 / 16;

  const body = (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={copy.sheetTitle}>
      <button type="button" aria-label={copy.close} onClick={onClose} className="absolute inset-0 cursor-default" style={{ background: 'color-mix(in oklab, black 45%, transparent)' }} />
      <div
        className="relative flex max-h-[92dvh] w-full max-w-[720px] flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
        style={{ background: 'var(--surfaceContainerLow)', color: 'var(--onSurface)' }}
      >
        <header className="flex items-center gap-2 px-4 pb-2 pt-4 sm:px-6">
          {platform ? (
            <button
              type="button"
              onClick={() => {
                setPlatform(null);
                setPosters([]);
              }}
              aria-label={copy.back}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
              style={{ background: 'var(--surfaceContainerHigh)' }}
            >
              <ChevronLeft size={20} />
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 className="font-rond truncate text-[20px] font-semibold">
              {platform ? copy.platforms[platform] : copy.sheetTitle}
            </h2>
            <p className="truncate text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {platform && format ? `${copy.formatHint[format.id]} · ${format.width}×${format.height}` : copy.pickPlatform}
            </p>
          </div>
          {platform ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setPosterDark((d) => !d);
              }}
              aria-label={posterDark ? copy.light : copy.dark}
              className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium"
              style={{ background: 'var(--surfaceContainerHigh)' }}
            >
              {posterDark ? <LightMode size={18} /> : <DarkMode size={18} />}
              <span>{posterDark ? copy.light : copy.dark}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
            style={{ background: 'var(--surfaceContainerHigh)' }}
          >
            <Close size={20} />
          </button>
        </header>

        {!platform ? (
          <div className="grid grid-cols-2 gap-3 overflow-y-auto px-4 pb-6 pt-2 sm:grid-cols-3 sm:px-6">
            {SHARE_PLATFORMS.map((p) => {
              const f = SHARE_FORMATS[p.format];
              const h = 64;
              const w = Math.round((h * f.width) / f.height);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setPlatform(p.id);
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-[20px] p-3 text-left transition-transform active:scale-[0.98]"
                  style={{ background: 'var(--surfaceContainerHigh)' }}
                >
                  <span className="flex h-[72px] w-[60px] shrink-0 items-center justify-center">
                    <span
                      className="block rounded-[8px]"
                      style={{ width: w, height: h, background: tone(p.hue, 0.13, 62), boxShadow: 'inset 0 0 0 2px color-mix(in oklab, white 30%, transparent)' }}
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">{copy.platforms[p.id]}</span>
                    <span className="block text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                      {copy.formatHint[p.format]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="relative min-h-0 flex-1">
              {rendering || error ? (
                <div className="flex h-[52dvh] items-center justify-center text-[14px]" style={{ color: 'var(--onSurfaceVariant)' }} role="status">
                  {error ? copy.failed : copy.rendering}
                </div>
              ) : (
                <div
                  ref={scrollerRef}
                  onScroll={onScroll}
                  className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 py-2"
                >
                  {posters.map((p, i) => (
                    <figure key={p.url} className="shrink-0 snap-center" style={{ height: '52dvh', aspectRatio: String(aspect) }}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL of the rendered poster */}
                      <img
                        src={p.url}
                        alt={copy.cardNames[p.card.kind]}
                        className="h-full w-full rounded-[16px] object-contain"
                        style={{ boxShadow: '0 8px 28px color-mix(in oklab, black 22%, transparent)' }}
                      />
                      <figcaption className="sr-only">
                        {i + 1}/{posters.length} {copy.cardNames[p.card.kind]}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 px-4 pb-5 pt-3 sm:px-6">
              <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                {posters.map((p, i) => (
                  <span
                    key={p.url}
                    className="h-1.5 rounded-full transition-all"
                    style={{ width: i === active ? 20 : 6, background: i === active ? 'var(--primary)' : 'var(--outlineVariant)' }}
                  />
                ))}
              </div>
              <div className="text-center text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                {current ? `${active + 1}/${posters.length} · ${copy.cardNames[current.card.kind]}` : ' '}
              </div>
              <div className="flex flex-wrap gap-2">
                {shareable ? (
                  <button
                    type="button"
                    disabled={!current}
                    onClick={() => current && void shareFiles([files[active]])}
                    className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:opacity-50"
                    style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
                  >
                    <Share size={18} />
                    {copy.shareThis}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!current}
                    onClick={() => current && download([current])}
                    className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:opacity-50"
                    style={{ background: 'var(--primary)', color: 'var(--onPrimary)' }}
                  >
                    <Download size={18} />
                    {copy.saveThis}
                  </button>
                )}
                <button
                  type="button"
                  disabled={posters.length === 0 || posters.length < cards.length}
                  onClick={() => (shareable && canShareFiles(files) ? void shareFiles(files) : download(posters))}
                  className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:opacity-50"
                  style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
                >
                  <Download size={18} />
                  {copy.saveAll}
                </button>
              </div>
              <p className="text-center text-[11px] leading-relaxed" style={{ color: 'var(--onSurfaceVariant)' }}>
                {notice ?? (shareable ? copy.shareHelp : copy.downloadHelp)}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return createPortal(body, document.body);
}
