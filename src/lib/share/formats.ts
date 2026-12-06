/**
 * Share targets and the poster format each one gets.
 *
 * Sizes follow the Figma "Story · 9:16 Set" and "Story · Reflows" pages: every
 * poster is 1080 px wide; 9:16 keeps text out of the Stories UI overlays
 * (top 250 / bottom 480 / right 140), the feed formats use a 72 px margin.
 */

export type ShareFormatId = '9:16' | '4:5' | '3:4' | '1:1';

export interface ShareFormat {
  id: ShareFormatId;
  width: number;
  height: number;
  /** Content safe area: text and data stay inside it. */
  safe: { top: number; right: number; bottom: number; left: number };
  /** Story-style progress dots above the content (9:16 only). */
  pageIndicator: boolean;
}

export const SHARE_FORMATS: Record<ShareFormatId, ShareFormat> = {
  '9:16': {
    id: '9:16',
    width: 1080,
    height: 1920,
    safe: { top: 250, right: 140, bottom: 480, left: 72 },
    pageIndicator: true,
  },
  '4:5': { id: '4:5', width: 1080, height: 1350, safe: { top: 72, right: 72, bottom: 72, left: 72 }, pageIndicator: false },
  '3:4': { id: '3:4', width: 1080, height: 1440, safe: { top: 72, right: 72, bottom: 72, left: 72 }, pageIndicator: false },
  '1:1': { id: '1:1', width: 1080, height: 1080, safe: { top: 72, right: 72, bottom: 72, left: 72 }, pageIndicator: false },
};

export type SharePlatformId =
  | 'instagram_story'
  | 'instagram_post'
  | 'xiaohongshu'
  | 'wechat_moments'
  | 'douyin'
  | 'x';

export interface SharePlatform {
  id: SharePlatformId;
  format: ShareFormatId;
  /** Brand-ish hue for the picker tile (OKLCH hue degrees). */
  hue: number;
}

/** Order shown in the picker. */
export const SHARE_PLATFORMS: SharePlatform[] = [
  { id: 'instagram_story', format: '9:16', hue: 350 },
  { id: 'instagram_post', format: '4:5', hue: 320 },
  { id: 'xiaohongshu', format: '3:4', hue: 20 },
  { id: 'wechat_moments', format: '1:1', hue: 145 },
  { id: 'douyin', format: '9:16', hue: 200 },
  { id: 'x', format: '1:1', hue: 260 },
];

export function formatForPlatform(id: SharePlatformId): ShareFormat {
  const platform = SHARE_PLATFORMS.find((p) => p.id === id);
  return SHARE_FORMATS[platform?.format ?? '9:16'];
}

/** Content box (inside the safe area) for a format. */
export function contentBox(format: ShareFormat): { x: number; y: number; w: number; h: number } {
  const { safe, width, height } = format;
  return {
    x: safe.left,
    y: safe.top,
    w: width - safe.left - safe.right,
    h: height - safe.top - safe.bottom,
  };
}
