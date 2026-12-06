/**
 * Draws one story poster onto a <canvas>, following the Figma "Story · 9:16 Set"
 * (positions / type scale are the 1080×1920 spec). Feed formats reuse the same
 * flow inside their own safe area; a vertical factor `s` shrinks it for 1:1.
 *
 * Browser-only (Canvas 2D, Path2D, Image). Remote artwork goes through the
 * same-origin `/api/artwork/image` proxy so the canvas stays exportable.
 */
import { cardPaletteForKey, getServiceTone, type ExpressiveScheme } from '@/design/palette';
import { MATERIAL_SHAPES, pickShapeForKey, type MaterialShapeName } from '@/design/shapes';
import { getPersonaCopy, getServiceLabel } from '@/lib/i18n/dictionaries';
import type { Locale } from '@/lib/i18n/types';
import type { MusicSource } from '@/lib/music/types';
import type { ShareCopy } from './copy';
import { contentBox, type ShareFormat } from './formats';
import { SHARE_ICONS, type ShareIconName } from './icons';
import type { ArtRef, RankedArt, StoryCard } from './storyCards';

const FONT_STACK =
  '"Google Sans Flex", "Google Sans", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';

export interface RenderContext {
  format: ShareFormat;
  scheme: ExpressiveScheme;
  dark: boolean;
  copy: ShareCopy;
  locale: Locale;
  /** 0-based position in the set and set size (page indicator). */
  index: number;
  total: number;
  images: Map<string, HTMLImageElement>;
}

type Ctx = CanvasRenderingContext2D;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// ───────────────────────────── images ─────────────────────────────

export function proxiedArtworkUrl(url: string): string {
  return `/api/artwork/image?url=${encodeURIComponent(url)}`;
}

function loadImage(src: string, timeoutMs = 8000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    img.decoding = 'async';
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function artRefsOf(card: StoryCard): ArtRef[] {
  switch (card.kind) {
    case 'cover':
      return [card.heroArt];
    case 'artist':
      return [card.art];
    case 'tracks':
    case 'albums':
      return card.items.map((i) => i.art);
    case 'personaFallback':
      return card.artists.map((i) => i.art);
    default:
      return [];
  }
}

/** Loads every artwork the cards reference. Missing / failed images fall back to shape avatars. */
export async function preloadStoryImages(cards: StoryCard[]): Promise<Map<string, HTMLImageElement>> {
  const urls = [...new Set(cards.flatMap(artRefsOf).map((a) => a.url).filter((u): u is string => !!u))];
  const out = new Map<string, HTMLImageElement>();
  await Promise.all(
    urls.map(async (url) => {
      const img = await loadImage(proxiedArtworkUrl(url));
      if (img) out.set(url, img);
    })
  );
  return out;
}

/** Waits for the poster font weights (self-hosted Google Sans Flex). */
export async function ensureStoryFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all(
    ['400', '500', '600', '700', 'italic 500'].map((w) =>
      document.fonts.load(`${w} 40px "Google Sans Flex"`, 'Aa0').catch(() => [])
    )
  );
}

// ───────────────────────────── primitives ─────────────────────────────

function font(weight: number, size: number, italic = false): string {
  return `${italic ? 'italic ' : ''}${weight} ${Math.round(size)}px ${FONT_STACK}`;
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fillRoundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: string) {
  ctx.fillStyle = color;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
}

const shapePathCache = new Map<MaterialShapeName, Path2D>();
function shapePath(name: MaterialShapeName): Path2D {
  let p = shapePathCache.get(name);
  if (!p) {
    p = new Path2D(MATERIAL_SHAPES[name]);
    shapePathCache.set(name, p);
  }
  return p;
}

/** Fills a 1×1 Material shape into an x/y/size square. */
function drawShape(ctx: Ctx, name: MaterialShapeName, x: number, y: number, size: number, color: string, rotateDeg = 0) {
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  if (rotateDeg) ctx.rotate((rotateDeg * Math.PI) / 180);
  ctx.translate(-size / 2, -size / 2);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.fill(shapePath(name));
  ctx.restore();
}

function drawIcon(ctx: Ctx, name: ShareIconName, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of SHARE_ICONS[name]) {
    const path = new Path2D(p.d);
    if ('fill' in p && p.fill) ctx.fill(path);
    ctx.stroke(path);
  }
  ctx.restore();
}

function drawImageCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/**
 * Artwork tile: the real cover when loaded, else the app's deterministic
 * shape avatar (card palette backdrop + expressive shape).
 */
function drawArt(
  ctx: Ctx,
  rc: RenderContext,
  art: ArtRef,
  x: number,
  y: number,
  size: number,
  opts: { radius?: number; circle?: boolean; clipShape?: MaterialShapeName } = {}
) {
  ctx.save();
  if (opts.clipShape) {
    const base = ctx.getTransform();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.clip(shapePath(opts.clipShape));
    // The clip is kept in device space; restore the caller's transform for drawing.
    ctx.setTransform(base);
  } else if (opts.circle) {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
  } else {
    roundRectPath(ctx, x, y, size, size, opts.radius ?? Math.round(size * 0.04));
    ctx.clip();
  }
  const img = art.url ? rc.images.get(art.url) : undefined;
  if (img) {
    drawImageCover(ctx, img, x, y, size, size);
  } else {
    const pal = cardPaletteForKey(art.label, rc.dark);
    ctx.fillStyle = pal.pal;
    ctx.fillRect(x, y, size, size);
    drawShape(ctx, pickShapeForKey(art.label), x + size * 0.18, y + size * 0.18, size * 0.64, pal.acc);
  }
  ctx.restore();
}

// ───────────────────────────── text ─────────────────────────────

const CJK = /[⺀-鿿가-힯豈-﫿＀-￯　-〿]/;

function tokenize(text: string): string[] {
  const tokens: string[] = [];
  let buf = '';
  for (const ch of text) {
    if (CJK.test(ch)) {
      if (buf) tokens.push(buf);
      buf = '';
      tokens.push(ch);
    } else if (ch === ' ') {
      buf += ch;
      tokens.push(buf);
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);
  return tokens;
}

function ellipsize(ctx: Ctx, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0;
  let hi = text.length;
  const chars = [...text];
  hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(chars.slice(0, mid).join('').trimEnd() + '…').width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return chars.slice(0, lo).join('').trimEnd() + '…';
}

/** Greedy wrap (CJK per character, latin per word); the last allowed line is ellipsized. */
function wrapLines(ctx: Ctx, text: string, maxW: number, maxLines: number): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');
  for (let p = 0; p < paragraphs.length; p++) {
    let line = '';
    for (const token of tokenize(paragraphs[p])) {
      const candidate = line + token;
      if (line && ctx.measureText(candidate.trimEnd()).width > maxW) {
        lines.push(line.trimEnd());
        line = token.trimStart();
      } else {
        line = candidate;
      }
      // A single over-long word: hard-break it by characters.
      while (ctx.measureText(line).width > maxW && [...line].length > 1) {
        const chars = [...line];
        let cut = chars.length - 1;
        while (cut > 1 && ctx.measureText(chars.slice(0, cut).join('')).width > maxW) cut--;
        lines.push(chars.slice(0, cut).join(''));
        line = chars.slice(cut).join('');
      }
    }
    lines.push(line.trimEnd());
  }
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = ellipsize(ctx, `${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, maxW);
  return kept;
}

interface TextStyle {
  weight: number;
  size: number;
  /** Line height in px. */
  lh: number;
  color: string;
  italic?: boolean;
  align?: CanvasTextAlign;
}

/** Draws wrapped text with its first line box starting at `top`. Returns the bottom y. */
function drawText(ctx: Ctx, text: string, x: number, top: number, maxW: number, style: TextStyle, maxLines = 1): number {
  ctx.font = font(style.weight, style.size, style.italic);
  ctx.fillStyle = style.color;
  ctx.textAlign = style.align ?? 'left';
  ctx.textBaseline = 'middle';
  const lines = wrapLines(ctx, text, maxW, maxLines);
  lines.forEach((line, i) => ctx.fillText(line, x, top + style.lh * i + style.lh / 2));
  return top + style.lh * lines.length;
}

/** Largest font size ≤ `size` at which `text` fits `maxW` on `maxLines` lines (min 45% of size). */
function fitSize(ctx: Ctx, text: string, weight: number, size: number, maxW: number, maxLines = 1): number {
  let s = size;
  const min = size * 0.45;
  while (s > min) {
    ctx.font = font(weight, s);
    const lines = wrapLines(ctx, text, maxW, 99);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return s;
    s -= Math.max(1, size * 0.04);
  }
  return min;
}

function textWidth(ctx: Ctx, text: string, weight: number, size: number): number {
  ctx.font = font(weight, size);
  return ctx.measureText(text).width;
}

// ───────────────────────────── layout helpers ─────────────────────────────

interface Frame {
  ctx: Ctx;
  rc: RenderContext;
  W: number;
  H: number;
  C: Box;
  /** Vertical scale of the 9:16 flow for this format (1 unless the safe area is short). */
  s: number;
  sc: ExpressiveScheme;
}

/** Decorative mass positioned in 9:16 design coordinates, mapped onto this canvas. */
function mass(f: Frame, name: MaterialShapeName, x: number, y: number, size: number, color: string, rotate = 0) {
  const sx = f.W / 1080;
  const sy = f.H / 1920;
  const k = Math.max(0.62, sy);
  const cx = (x + size / 2) * sx;
  const cy = (y + size / 2) * sy;
  const sz = size * k;
  drawShape(f.ctx, name, cx - sz / 2, cy - sz / 2, sz, color, rotate);
}

function pageIndicator(f: Frame) {
  const { ctx, rc, sc } = f;
  if (!rc.format.pageIndicator) return;
  let x = f.C.x;
  const y = f.C.y + 32;
  for (let i = 0; i < rc.total; i++) {
    if (i === rc.index) {
      fillRoundRect(ctx, x, y, 64, 16, 8, sc.primary);
      x += 74;
    } else {
      fillRoundRect(ctx, x, y, 16, 16, 8, i < rc.index ? sc.onSurfaceVariant : sc.outlineVariant);
      x += 26;
    }
  }
}

/** Top of the content flow (below the page indicator on 9:16). */
function flowTop(f: Frame): number {
  return f.C.y + (f.rc.format.pageIndicator ? 96 : 0);
}

/** Eyebrow row: icon + label in primary. Returns bottom y. */
function eyebrow(f: Frame, icon: ShareIconName | null, label: string, top: number): number {
  const size = 44 * f.s;
  let x = f.C.x;
  if (icon) {
    drawIcon(f.ctx, icon, x, top, size, f.sc.primary);
    x += size + 14 * f.s;
  }
  drawText(f.ctx, label, x, top + (size - 39 * f.s) / 2, f.C.x + f.C.w - x, {
    weight: 500,
    size: 30 * f.s,
    lh: 39 * f.s,
    color: f.sc.primary,
  });
  return top + size;
}

function sourceLabel(f: Frame, source: MusicSource): string {
  return getServiceLabel(source, f.rc.locale);
}

// ───────────────────────────── cards ─────────────────────────────

function drawCover(f: Frame, card: Extract<StoryCard, { kind: 'cover' }>) {
  const { ctx, sc, C, s, W } = f;
  mass(f, 'Sunny', 700, 120, 460, sc.tertiaryContainer);
  pageIndicator(f);

  let y = flowTop(f);
  y = drawText(ctx, f.rc.copy.poster.eyebrow, C.x, y, C.w, { weight: 500, size: 30 * s, lh: 39 * s, color: sc.primary });
  y += 13 * s;
  const title = f.rc.copy.poster.title(card.title);
  const titleSize = Math.min(...title.split('\n').map((l) => fitSize(ctx, l, 600, 128 * s, C.w)));
  y = drawText(ctx, title, C.x, y, C.w, { weight: 600, size: titleSize, lh: titleSize, color: sc.onSurface }, 2);
  if (card.handle) {
    y += 32 * s;
    y = drawText(ctx, card.handle, C.x, y, C.w, { weight: 600, size: 34 * s, lh: 43 * s, color: sc.onSurfaceVariant });
  }

  // Bottom block: "Merged from" + source chips sit at the bottom of the safe area.
  const chipH = 67 * s;
  const chipsTop = C.y + C.h - chipH;
  const mergedTop = chipsTop - 50 * s;

  // Hero seal (primary mass) with the #1 album cover.
  const sealTop = Math.max(y + 56 * s, f.H * 0.41);
  const sealSize = 1560 * (W / 1080);
  drawShape(ctx, 'Cookie12Sided', W / 2 - sealSize / 2, sealTop, sealSize, sc.primary);
  const tileTop = sealTop + 90 * s;
  const tile = Math.max(160, Math.min(400 * s * 1.0, mergedTop - 40 * s - tileTop));
  ctx.save();
  ctx.translate(W / 2, tileTop + tile / 2);
  ctx.rotate((-4 * Math.PI) / 180);
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  fillRoundRect(ctx, -tile / 2, -tile / 2, tile, tile, 8, sc.primary);
  ctx.restore();
  ctx.save();
  ctx.translate(W / 2, tileTop + tile / 2);
  ctx.rotate((-4 * Math.PI) / 180);
  drawArt(ctx, f.rc, card.heroArt, -tile / 2, -tile / 2, tile, { radius: 8 });
  ctx.restore();

  if (card.sources.length > 0) {
    drawText(ctx, f.rc.copy.poster.mergedFrom, C.x, mergedTop, C.w, { weight: 500, size: 30 * s, lh: 39 * s, color: sc.onPrimary });
    let x = C.x;
    for (const src of card.sources) {
      const tone = getServiceTone(src, null, f.rc.dark);
      const label = sourceLabel(f, src);
      const w = textWidth(ctx, label, 500, 30 * s) + 84 * s;
      if (x + w > C.x + C.w + 1) break;
      fillRoundRect(ctx, x, chipsTop, w, chipH, chipH / 2, tone.container);
      ctx.fillStyle = tone.accent;
      ctx.beginPath();
      ctx.arc(x + 29 * s, chipsTop + chipH / 2, 9 * s, 0, Math.PI * 2);
      ctx.fill();
      drawText(ctx, label, x + 52 * s, chipsTop + (chipH - 39 * s) / 2, w, { weight: 500, size: 30 * s, lh: 39 * s, color: tone.onContainer });
      x += w + 12 * s;
    }
  }
}

function drawTotal(f: Frame, card: Extract<StoryCard, { kind: 'total' }>) {
  const { ctx, sc, C, s } = f;
  const p = f.rc.copy.poster;
  mass(f, 'SoftBurst', -360, 260, 1180, sc.wash);
  mass(f, 'Cookie6Sided', 380, 1500, 1000, sc.primary);
  pageIndicator(f);

  let y = eyebrow(f, 'headphones', p.timeListened, flowTop(f));
  y += 20 * s;
  // One decimal like the design ("695.6"); drop it once the number gets long.
  const hours = card.hours.toLocaleString('en-US', { maximumFractionDigits: card.hours >= 10_000 ? 0 : 1 });
  const bigSize = fitSize(ctx, hours, 700, 320 * s, C.w + 16);
  y = drawText(ctx, hours, C.x - 16 * s * (bigSize / (320 * s)), y, C.w + 16, { weight: 700, size: bigSize, lh: bigSize * 0.9, color: sc.onSurface });
  y = drawText(ctx, p.hrs, C.x, y - 6 * s, C.w, { weight: 600, size: 88 * s, lh: 92 * s, color: sc.onSurfaceVariant });

  // Comparison card anchored to the bottom; stat tiles fill the gap above it.
  const compH = 236 * s;
  const compTop = C.y + C.h - compH - (f.rc.format.pageIndicator ? 54 : 0);
  const tilesH = 229 * s;
  const tilesTop = Math.min(compTop - 41 * s - tilesH, y + 96 * s);
  const gap = 24;
  const tw = (C.w - gap) / 2;
  const tiles: [number, string][] = [
    [card.plays, p.plays],
    [card.uniqueTracks, p.uniqueTracks],
  ];
  tiles.forEach(([value, label], i) => {
    const tx = C.x + i * (tw + gap);
    fillRoundRect(ctx, tx, tilesTop, tw, tilesH, 28, sc.surfaceContainerHigh);
    const v = value.toLocaleString();
    const vs = fitSize(ctx, v, 700, 120 * s, tw - 72);
    drawText(ctx, v, tx + 36, tilesTop + 36 * s, tw - 72, { weight: 700, size: vs, lh: 114 * s, color: sc.onSurface });
    drawText(ctx, label, tx + 36, tilesTop + 154 * s, tw - 72, { weight: 500, size: 30 * s, lh: 39 * s, color: sc.onSurfaceVariant });
  });

  fillRoundRect(ctx, C.x, compTop, C.w, compH, 28, sc.tertiaryContainer);
  drawIcon(ctx, 'calendar', C.x + 40, compTop + 40 * s, 56 * s, sc.onTertiaryContainer);
  const text = `${p.nonstop(card.hours)}\n${p.secondLine(card.avgDailyMinutes, card.uniqueArtists)}`;
  drawText(ctx, text, C.x + 124, compTop + 40 * s, C.w - 164, { weight: 600, size: 44 * s, lh: 52 * s, color: sc.onTertiaryContainer }, 3);
}

function drawArtist(f: Frame, card: Extract<StoryCard, { kind: 'artist' }>) {
  const { ctx, sc, C, s } = f;
  const p = f.rc.copy.poster;
  mass(f, 'Clover8Leaf', 620, 1360, 620, sc.tertiaryContainer);
  pageIndicator(f);

  const top = eyebrow(f, 'artist', p.topArtist, flowTop(f));
  // Name + stats sit at the bottom; the arch photo takes what is left.
  const nameSize = fitSize(ctx, card.name, 600, 88 * s, C.w, 2);
  ctx.font = font(600, nameSize);
  const nameLines = wrapLines(ctx, card.name, C.w, 2).length;
  const statsH = 64 * s;
  const bottom = C.y + C.h - (f.rc.format.pageIndicator ? 30 : 0);
  const statsTop = bottom - statsH;
  const nameTop = statsTop - 20 * s - nameSize * 1.05 * nameLines;
  const photoTop = top + 30 * s;
  const photo = Math.max(240, Math.min(760, C.w - 108, nameTop - 26 * s - photoTop));

  const img = card.art.url ? f.rc.images.get(card.art.url) : undefined;
  if (img) {
    drawArt(ctx, f.rc, card.art, C.x, photoTop, photo, { clipShape: 'Arch' });
  } else {
    drawShape(ctx, 'Arch', C.x, photoTop, photo, sc.tertiaryContainer);
    ctx.save();
    ctx.globalAlpha = 0.45;
    drawIcon(ctx, 'artist', C.x + photo * 0.18, photoTop + photo * 0.3, photo * 0.7, sc.onTertiaryContainer);
    ctx.restore();
  }

  const seal = 220 * Math.min(1, photo / 760);
  const sealX = Math.min(C.x + photo - seal * 0.55, C.x + C.w - seal);
  drawShape(ctx, 'Cookie12Sided', sealX, photoTop - seal * 0.22, seal, sc.primary);
  drawText(ctx, '#1', sealX + seal / 2, photoTop - seal * 0.22 + seal / 2 - 32 * (seal / 220), seal, {
    weight: 700,
    size: 64 * (seal / 220),
    lh: 64 * (seal / 220),
    color: sc.onPrimary,
    align: 'center',
  });

  drawText(ctx, card.name, C.x, nameTop, C.w, { weight: 600, size: nameSize, lh: nameSize * 1.05, color: sc.onSurface }, 2);
  let x = C.x;
  const stat = (value: number, unit: string) => {
    const v = value.toLocaleString();
    drawText(ctx, v, x, statsTop, C.w, { weight: 700, size: 64 * s, lh: 64 * s, color: sc.primary });
    x += textWidth(ctx, v, 700, 64 * s) + 10 * s;
    drawText(ctx, unit, x, statsTop + 24 * s, C.w, { weight: 500, size: 30 * s, lh: 39 * s, color: sc.onSurfaceVariant });
    x += textWidth(ctx, unit, 500, 30 * s) + 48 * s;
  };
  stat(card.minutes, p.minutes);
  stat(card.plays, p.plays);
}

function drawTracks(f: Frame, card: Extract<StoryCard, { kind: 'tracks' }>) {
  const { ctx, sc, C, s } = f;
  const p = f.rc.copy.poster;
  mass(f, 'Clover4Leaf', 420, 1300, 900, sc.tertiaryContainer);
  mass(f, 'Gem', 760, 140, 380, sc.wash);
  pageIndicator(f);

  let y = eyebrow(f, 'music_note', p.topTracks, flowTop(f)) + 50 * s;
  const right = C.x + C.w;
  card.items.forEach((item, i) => {
    if (i === 0) {
      const h = 216 * s;
      // Dark wash (T30) is too close to onPrimaryContainer (T12); use the bright container there.
      fillRoundRect(ctx, C.x, y, C.w, h, 28, f.rc.dark ? sc.primaryContainer : sc.wash);
      const ink = sc.onPrimaryContainer;
      drawText(ctx, '1', C.x + 28, y + (h - 64 * s) / 2, 60, { weight: 700, size: 64 * s, lh: 64 * s, color: ink });
      const cover = 160 * s;
      drawArt(ctx, f.rc, item.art, C.x + 112, y + (h - cover) / 2, cover, { radius: 8 });
      const count = item.plays.toLocaleString();
      const cw = Math.max(textWidth(ctx, count, 700, 64 * s), textWidth(ctx, p.plays, 500, 24 * s));
      drawText(ctx, count, right - 28, y + h / 2 - 47 * s, cw, { weight: 700, size: 64 * s, lh: 64 * s, color: ink, align: 'right' });
      drawText(ctx, p.plays, right - 28, y + h / 2 + 17 * s, cw, { weight: 500, size: 24 * s, lh: 31 * s, color: ink, align: 'right' });
      const mx = C.x + 112 + cover + 28;
      const mw = right - 28 - cw - 24 - mx;
      drawText(ctx, item.name, mx, y + h / 2 - 57 * s, mw, { weight: 600, size: 44 * s, lh: 52 * s, color: ink });
      drawText(ctx, item.subtitle, mx, y + h / 2 + 3 * s, mw, { weight: 400, size: 34 * s, lh: 54 * s, color: ink });
      y += h + 30 * s;
      return;
    }
    const h = 112 * s;
    drawText(ctx, String(i + 1), C.x + 8, y + (h - 44 * s) / 2, 48, { weight: 700, size: 40 * s, lh: 44 * s, color: sc.onSurfaceVariant });
    const cover = 96 * s;
    drawArt(ctx, f.rc, item.art, C.x + 80, y + (h - cover) / 2, cover, { radius: 6 });
    const count = item.plays.toLocaleString();
    const cw = Math.max(textWidth(ctx, count, 700, 40 * s), textWidth(ctx, p.plays, 500, 24 * s));
    drawText(ctx, count, right - 8, y + h / 2 - 37 * s, cw, { weight: 700, size: 40 * s, lh: 44 * s, color: sc.onSurface, align: 'right' });
    drawText(ctx, p.plays, right - 8, y + h / 2 + 7 * s, cw, { weight: 500, size: 24 * s, lh: 31 * s, color: sc.onSurfaceVariant, align: 'right' });
    const mx = C.x + 80 + cover + 24;
    const mw = right - 8 - cw - 24 - mx;
    drawText(ctx, item.name, mx, y + h / 2 - 46 * s, mw, { weight: 600, size: 34 * s, lh: 43 * s, color: sc.onSurface });
    drawText(ctx, item.subtitle, mx, y + h / 2 + 1 * s, mw, { weight: 400, size: 28 * s, lh: 45 * s, color: sc.onSurfaceVariant });
    y += h + 30 * s;
  });
}

function rankBadge(f: Frame, rank: number, x: number, y: number, size: number) {
  drawShape(f.ctx, 'Cookie9Sided', x, y, size, f.sc.primary);
  const fs = size * 0.36;
  drawText(f.ctx, String(rank), x + size / 2, y + size / 2 - fs * 0.55, size, {
    weight: 700,
    size: fs,
    lh: fs * 1.1,
    color: f.sc.onPrimary,
    align: 'center',
  });
}

function drawAlbums(f: Frame, card: Extract<StoryCard, { kind: 'albums' }>) {
  const { ctx, sc, C, s } = f;
  const p = f.rc.copy.poster;
  mass(f, 'Cookie9Sided', -420, 700, 1100, sc.wash);
  pageIndicator(f);

  const top = eyebrow(f, 'album', p.topAlbums, flowTop(f)) + 50 * s;
  const items = card.items;
  // Names list at the bottom, the cover collage scales into the space above it.
  const lineH = 37 * s;
  const listH = lineH * items.length;
  const listTop = C.y + C.h - listH - (f.rc.format.pageIndicator ? 10 : 0);
  const collageH = listTop - 28 * s - top;
  const k = Math.min(C.w / 868, collageH / 782);
  const ox = C.x + (C.w - 868 * k) / 2;
  const place = (i: number, x: number, y: number, size: number, badge: number) => {
    const item = items[i];
    if (!item) return;
    drawArt(ctx, f.rc, item.art, ox + x * k, top + y * k, size * k, { radius: 8 });
    rankBadge(f, i + 1, ox + (x - badge * 0.28) * k, top + (y - badge * 0.28) * k, badge * k);
  };
  place(0, 20, 0, 480, 112);
  place(1, 508, 120, 360, 72);
  place(2, 0, 510, 272, 72);
  place(3, 298, 510, 272, 72);
  place(4, 596, 510, 272, 72);

  items.forEach((item, i) => {
    const y = listTop + i * lineH;
    drawText(ctx, String(i + 1), C.x, y, 40, { weight: 700, size: 24 * s, lh: 31 * s, color: sc.primary });
    drawText(ctx, `${item.name}  ·  ${item.subtitle}`, C.x + 30 * s, y, C.w - 30 * s, { weight: 500, size: 24 * s, lh: 31 * s, color: sc.onSurface });
  });
}

function hourLabelFor(f: Frame, h: number): string {
  return f.rc.copy.poster.hourLabel(h);
}

function drawPersona(f: Frame, card: Extract<StoryCard, { kind: 'persona' }>) {
  const { ctx, sc, C, s } = f;
  const p = f.rc.copy.poster;
  const persona = getPersonaCopy(card.personaId, f.rc.locale);
  mass(f, 'Oval', 640, 60, 560, sc.tertiaryContainer);
  mass(f, 'Cookie4Sided', -300, 1420, 900, sc.wash);
  pageIndicator(f);

  let y = eyebrow(f, card.personaId === 'night_owl' ? 'dark_mode' : 'sparkle_filled', p.persona, flowTop(f)) + 8 * s;
  const nameSize = fitSize(ctx, persona.title, 600, 128 * s, C.w, 1);
  y = drawText(ctx, persona.title, C.x, y, C.w, { weight: 600, size: nameSize, lh: nameSize * 1.05, color: sc.onSurface });
  y += 12 * s;
  y = drawText(ctx, `“${persona.subtitle}”`, C.x, y, C.w, { weight: 500, size: 42 * s, lh: 52 * s, color: sc.primary, italic: f.rc.locale !== 'zh' }, 3);

  // Tiles anchored to the bottom; the hour chart fills the middle.
  const tileH = 150 * s;
  const tilesTop = C.y + C.h - tileH - (f.rc.format.pageIndicator ? 12 : 0);
  y += 36 * s;
  y = drawText(ctx, p.rhythm, C.x, y, C.w, { weight: 600, size: 34 * s, lh: 43 * s, color: sc.onSurface });
  const labelsH = 33 * s;
  const barsTop = y + 20 * s;
  const barsBottom = tilesTop - 28 * s - labelsH - 8 * s;
  const barsH = Math.max(80, barsBottom - barsTop);
  const chartW = Math.min(C.w, 868);
  const step = chartW / 24;
  const barW = step * 0.73;
  const max = Math.max(1, ...card.hourly);
  card.hourly.forEach((v, h) => {
    const bh = Math.max(barW, (v / max) * barsH);
    const color = h === card.peakHour ? sc.tertiary : v >= max * 0.6 ? sc.primary : sc.wash;
    fillRoundRect(ctx, C.x + h * step, barsBottom - bh, barW, bh, barW / 2, color);
  });
  [0, 6, 12, 18, 23].forEach((h) => {
    drawText(ctx, String(h), C.x + h * step + barW / 2, barsBottom + 8 * s, 60, {
      weight: 500,
      size: 25 * s,
      lh: labelsH,
      color: sc.onSurfaceVariant,
      align: 'center',
    });
  });

  const gap = 20;
  const tw = (C.w - gap) / 2;
  const tile = (i: number, icon: ShareIconName, label: string, value: string, unit: string | null) => {
    const tx = C.x + i * (tw + gap);
    fillRoundRect(ctx, tx, tilesTop, tw, tileH, 28, sc.surfaceContainerHigh);
    drawIcon(ctx, icon, tx + 32, tilesTop + 28 * s, 32 * s, sc.onSurfaceVariant);
    drawText(ctx, label, tx + 32 + 42 * s, tilesTop + 29 * s, tw - 90, { weight: 500, size: 24 * s, lh: 31 * s, color: sc.onSurfaceVariant });
    drawText(ctx, value, tx + 32, tilesTop + 72 * s, tw - 64, { weight: 700, size: 56 * s, lh: 60 * s, color: sc.onSurface });
    if (unit) {
      const vw = textWidth(ctx, value, 700, 56 * s);
      drawText(ctx, unit, tx + 32 + vw + 10, tilesTop + 90 * s, tw, { weight: 500, size: 30 * s, lh: 39 * s, color: sc.onSurfaceVariant });
    }
  };
  tile(0, 'watch_later', p.peakHour, hourLabelFor(f, card.peakHour), null);
  tile(1, 'fire', p.longestStreak, String(card.streakDays), p.days);
}

function drawPersonaFallback(f: Frame, card: Extract<StoryCard, { kind: 'personaFallback' }>) {
  const { ctx, sc, C, s } = f;
  const p = f.rc.copy.poster;
  mass(f, 'Bun', 700, 40, 520, sc.tertiaryContainer);
  mass(f, 'Cookie9Sided', -260, 1440, 900, sc.wash);
  pageIndicator(f);

  let y = eyebrow(f, 'sparkle_filled', p.persona, flowTop(f)) + 8 * s;
  const nameSize = fitSize(ctx, p.loyalName, 600, 88 * s, C.w, 1);
  y = drawText(ctx, p.loyalName, C.x, y, C.w, { weight: 600, size: nameSize, lh: nameSize * 1.05, color: sc.onSurface });
  y += 16 * s;
  y = drawText(ctx, p.loyalDesc(card.avgTopPlays), C.x, y, C.w, { weight: 400, size: 34 * s, lh: 54 * s, color: sc.onSurfaceVariant }, 3);

  const noteH = 106 * s;
  const noteTop = C.y + C.h - noteH - (f.rc.format.pageIndicator ? 12 : 0);
  y += 40 * s;
  y = drawText(ctx, p.mostPlayedArtists, C.x, y, C.w, { weight: 600, size: 34 * s, lh: 43 * s, color: sc.onSurface });
  y += 20 * s;

  const cols = 3;
  const rows = Math.ceil(card.artists.length / cols);
  const gap = 28;
  const nameH = 31 * s + 10 * s;
  const avail = noteTop - 32 * s - y;
  const size = Math.max(80, Math.min((C.w - gap * (cols - 1)) / cols, (avail - rows * nameH - (rows - 1) * 20 * s) / rows));
  const gridW = cols * size + (cols - 1) * gap;
  card.artists.forEach((a, i) => {
    const cx = C.x + (i % cols) * (size + gap) + (C.w - gridW) / 2;
    const cy = y + Math.floor(i / cols) * (size + nameH + 20 * s);
    drawArt(ctx, f.rc, a.art, cx, cy, size, { circle: true });
    drawText(ctx, a.name, cx + size / 2, cy + size + 10 * s, size, { weight: 500, size: 24 * s, lh: 31 * s, color: sc.onSurfaceVariant, align: 'center' });
  });

  fillRoundRect(ctx, C.x, noteTop, C.w, noteH, 28, sc.surfaceContainerHigh);
  drawIcon(ctx, 'watch_later', C.x + 28, noteTop + 22 * s, 32 * s, sc.onSurfaceVariant);
  drawText(ctx, p.fidelityNote, C.x + 74, noteTop + 22 * s, C.w - 102, { weight: 500, size: 24 * s, lh: 31 * s, color: sc.onSurfaceVariant }, 2);
}

function drawMix(f: Frame, card: Extract<StoryCard, { kind: 'mix' }>) {
  const { ctx, sc, C, s, W } = f;
  const p = f.rc.copy.poster;
  mass(f, 'Clover4Leaf', 700, 170, 420, sc.tertiaryContainer);
  pageIndicator(f);

  let y = eyebrow(f, 'equalizer', p.platformMix, flowTop(f)) + 10 * s;
  const sources = card.sources.slice(0, 4);
  const only = sources[0] ? sourceLabel(f, sources[0].source) : '';
  y = drawText(ctx, p.mixCaption(sources.length, only), C.x, y, C.w, { weight: 600, size: 64 * s, lh: 70 * s, color: sc.onSurface }, 3);
  y += 56 * s;

  for (const item of sources) {
    const tone = getServiceTone(item.source, null, f.rc.dark);
    ctx.fillStyle = tone.accent;
    ctx.beginPath();
    ctx.arc(C.x + 9 * s, y + 22 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    const pct = `${item.percent}%`;
    const pw = textWidth(ctx, pct, 700, 40 * s);
    drawText(ctx, sourceLabel(f, item.source), C.x + 32 * s, y, C.w - pw - 50 * s, { weight: 600, size: 34 * s, lh: 44 * s, color: sc.onSurface });
    drawText(ctx, pct, C.x + C.w, y, pw, { weight: 700, size: 40 * s, lh: 44 * s, color: sc.onSurface, align: 'right' });
    const trackTop = y + 60 * s;
    const th = 56 * s;
    fillRoundRect(ctx, C.x, trackTop, C.w, th, th / 2, sc.surfaceContainerHigh);
    fillRoundRect(ctx, C.x, trackTop, Math.max(th, (C.w * item.percent) / 100), th, th / 2, tone.accent);
    y += 156 * s;
  }

  // Outro seal rises from the bottom; "See you in …" sits on it, inside the safe area.
  const textH = 92 * s;
  const textTop = Math.min(C.y + C.h - textH - (f.rc.format.pageIndicator ? 152 : 0), Math.max(y + 140 * s, f.H * 0.62));
  // Enough seal above the text that its scalloped edge never cuts the first glyphs.
  const sealTop = textTop - 230 * s;
  const sealSize = 1500 * (W / 1080);
  drawShape(ctx, 'Cookie12Sided', W / 2 - sealSize / 2 + 30, sealTop, sealSize, sc.primary);
  const outro = p.outro(card.outroYear);
  const os = fitSize(ctx, outro, 600, 88 * s, C.w);
  drawText(ctx, outro, C.x, textTop, C.w, { weight: 600, size: os, lh: textH, color: sc.onPrimary });
}

// ───────────────────────────── entry ─────────────────────────────

export function renderStoryCard(card: StoryCard, rc: RenderContext, canvas?: HTMLCanvasElement): HTMLCanvasElement {
  const { width: W, height: H } = rc.format;
  const el = canvas ?? document.createElement('canvas');
  el.width = W;
  el.height = H;
  const ctx = el.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  const C = contentBox(rc.format);
  // The 9:16 design flow is 1190 px tall; shorter safe areas (1:1) scale it down.
  const s = Math.min(1, C.h / 1190);
  const f: Frame = { ctx, rc, W, H, C, s, sc: rc.scheme };

  ctx.fillStyle = rc.scheme.surface;
  ctx.fillRect(0, 0, W, H);

  switch (card.kind) {
    case 'cover':
      drawCover(f, card);
      break;
    case 'total':
      drawTotal(f, card);
      break;
    case 'artist':
      drawArtist(f, card);
      break;
    case 'tracks':
      drawTracks(f, card);
      break;
    case 'albums':
      drawAlbums(f, card);
      break;
    case 'persona':
      drawPersona(f, card);
      break;
    case 'personaFallback':
      drawPersonaFallback(f, card);
      break;
    case 'mix':
      drawMix(f, card);
      break;
  }
  return el;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode PNG'))), 'image/png');
  });
}

export type { RankedArt };
