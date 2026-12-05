/**
 * YouTube Music listening history from Google Takeout
 * (`YouTube and YouTube Music/history/watch-history.json` or `.html`).
 *
 * Takeout mixes regular YouTube videos into the same file; only entries whose
 * header is "YouTube Music" (or that link to music.youtube.com) are kept.
 * Takeout carries no play duration or album, so duration is a typical song length
 * and the album is unknown.
 */
import type { ParseMusicResult, PlayRecord } from './types';

/** Takeout has no per-play duration; assume a typical song length. */
export const YOUTUBE_MUSIC_ASSUMED_MS = 210_000;
const UNKNOWN_ALBUM = '未知专辑';
const UNKNOWN_ARTIST = '未知艺人';

interface TakeoutEntry {
  header?: unknown;
  title?: unknown;
  titleUrl?: unknown;
  subtitles?: unknown;
  time?: unknown;
}

/** Locale-specific "Watched …" wrappers Takeout puts around the title. */
const TITLE_PREFIXES = [
  'Watched ',
  '已观看 ',
  '观看了 ',
  '已觀看 ',
  '觀看了 ',
  'Vous avez regardé ',
  'Has visto ',
  'Hai guardato ',
  'Assistiu a ',
  'Je hebt ',
];
const TITLE_SUFFIXES = [' を視聴しました', '을(를) 시청했습니다.', ' 시청함', ' angesehen', ' bekeken'];

export function looksLikeYoutubeTakeoutJson(parsed: unknown): boolean {
  if (!Array.isArray(parsed)) return false;
  return parsed.slice(0, 25).some((item) => {
    if (typeof item !== 'object' || item === null) return false;
    const e = item as TakeoutEntry;
    return 'time' in e && 'title' in e && ('titleUrl' in e || 'header' in e);
  });
}

export function looksLikeYoutubeTakeoutHtml(content: string): boolean {
  return content.includes('outer-cell') && /YouTube/i.test(content);
}

function isMusicEntry(header: string, url: string): boolean {
  return header.trim() === 'YouTube Music' || url.includes('music.youtube.com');
}

export function cleanYoutubeTitle(raw: string): string {
  let title = raw.replace(/ /g, ' ').trim();
  for (const prefix of TITLE_PREFIXES) {
    if (title.startsWith(prefix)) {
      title = title.slice(prefix.length);
      break;
    }
  }
  for (const suffix of TITLE_SUFFIXES) {
    if (title.endsWith(suffix)) {
      title = title.slice(0, -suffix.length);
      break;
    }
  }
  return title.trim();
}

/** Auto-generated artist channels are named "Artist - Topic". */
export function cleanYoutubeArtist(raw: string): string {
  return raw
    .replace(/ /g, ' ')
    .replace(/\s+-\s+Topic$/i, '')
    .trim();
}

function makeId(idx: number, title: string, playedAt: number): string {
  return `ytm_${idx}_${playedAt}_${title.slice(0, 12).replace(/\s+/g, '_')}`;
}

function buildResult(records: PlayRecord[], skippedRows: number, label: string): ParseMusicResult {
  const warnings: string[] = [];
  if (records.length === 0) {
    warnings.push('文件中没有 YouTube Music 播放记录（只有普通 YouTube 视频）。');
  } else {
    warnings.push('YouTube Music 导出不含播放时长与专辑信息，时长按每首约 3.5 分钟估算。');
    if (skippedRows > 0) warnings.push(`已过滤 ${skippedRows} 条普通 YouTube 视频或已删除的内容。`);
  }
  return { source: 'youtube_music', detectedFormatLabel: label, records, skippedRows, warnings };
}

interface RawPlay {
  title: string;
  artist: string;
  playedAt: number;
}

function toRecords(plays: RawPlay[]): PlayRecord[] {
  return plays.map((p, idx) => ({
    id: makeId(idx, p.title, p.playedAt),
    trackName: p.title,
    artistName: p.artist || UNKNOWN_ARTIST,
    albumName: UNKNOWN_ALBUM,
    playedAt: p.playedAt,
    msPlayed: YOUTUBE_MUSIC_ASSUMED_MS,
    source: 'youtube_music',
  }));
}

/** A title that is still a URL means the video was deleted or made private. */
function isUsableTitle(title: string): boolean {
  return title.length > 0 && !/^https?:\/\//i.test(title);
}

export function parseYoutubeTakeoutJson(parsed: unknown[]): ParseMusicResult {
  const plays: RawPlay[] = [];
  let skipped = 0;
  for (const item of parsed) {
    if (typeof item !== 'object' || item === null) {
      skipped++;
      continue;
    }
    const e = item as TakeoutEntry;
    const header = typeof e.header === 'string' ? e.header : '';
    const url = typeof e.titleUrl === 'string' ? e.titleUrl : '';
    const title = cleanYoutubeTitle(typeof e.title === 'string' ? e.title : '');
    const playedAt = typeof e.time === 'string' ? Date.parse(e.time) : NaN;
    if (!isMusicEntry(header, url) || !isUsableTitle(title) || Number.isNaN(playedAt)) {
      skipped++;
      continue;
    }
    const subtitles = Array.isArray(e.subtitles) ? e.subtitles : [];
    const first = subtitles[0] as { name?: unknown } | undefined;
    const artist = cleanYoutubeArtist(typeof first?.name === 'string' ? first.name : '');
    plays.push({ title, artist, playedAt });
  }
  return buildResult(toRecords(plays), skipped, 'Google Takeout watch-history (JSON)');
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
      if (code[0] === '#') {
        const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return ENTITIES[code.toLowerCase()] ?? m;
    })
    .replace(/[‎‏‪-‮]/g, '')
    .trim();
}

/**
 * Takeout HTML dates are localized, e.g. "Jan 5, 2024, 9:41:07 PM PST" or
 * "2024年1月5日 21:41:07 JST". Unknown timezone abbreviations fall back to local time.
 */
export function parseTakeoutDate(raw: string): number {
  const text = raw.replace(/ | /g, ' ').trim();
  const direct = Date.parse(text);
  if (!Number.isNaN(direct)) return direct;
  const withoutTz = text.replace(/\s+(?:[A-Z]{2,5}|GMT[+-]\d{1,2}(?::?\d{2})?|UTC[+-]?\d*)$/, '');
  const local = Date.parse(withoutTz);
  if (!Number.isNaN(local)) return local;
  const cjk = /(\d{4})\s*[年.\-/]\s*(\d{1,2})\s*[月.\-/]\s*(\d{1,2})\s*日?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(text);
  if (cjk) {
    const [, y, mo, d, h, mi, s] = cjk;
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? 0)).getTime();
  }
  return NaN;
}

export function parseYoutubeTakeoutHtml(content: string): ParseMusicResult {
  const plays: RawPlay[] = [];
  let skipped = 0;
  const cells = content.split(/<div class="outer-cell/).slice(1);
  for (const cell of cells) {
    const header = decodeHtml(/<p class="mdl-typography--title">([\s\S]*?)<\/p>/.exec(cell)?.[1] ?? '');
    const body = /<div class="content-cell[^"]*mdl-typography--body-1">([\s\S]*?)<\/div>/.exec(cell)?.[1] ?? '';
    const anchors = [...body.matchAll(/<a href="([^"]*)">([\s\S]*?)<\/a>/g)];
    const url = anchors[0]?.[1] ?? '';
    const title = cleanYoutubeTitle(decodeHtml(anchors[0]?.[2] ?? ''));
    const artist = cleanYoutubeArtist(decodeHtml(anchors[1]?.[2] ?? ''));
    const segments = body.split(/<br\s*\/?>/).map(decodeHtml).filter(Boolean);
    const playedAt = parseTakeoutDate(segments[segments.length - 1] ?? '');
    if (!isMusicEntry(header, url) || !isUsableTitle(title) || Number.isNaN(playedAt)) {
      skipped++;
      continue;
    }
    plays.push({ title, artist, playedAt });
  }
  return buildResult(toRecords(plays), skipped, 'Google Takeout watch-history (HTML)');
}
