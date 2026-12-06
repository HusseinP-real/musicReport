/**
 * Apple Music privacy export ("Apple Media Services information").
 *
 * Current exports split listening history across files:
 *  - `Apple Music - Play History Daily Tracks.csv`: one row per track per UTC day,
 *    with the UTC hour(s) it played, total play time, play / skip counts and
 *    "Artist - Title". This is the only history file that still names the artist.
 *  - `Apple Music Play Activity.csv`: raw playback events (start / end / lyrics),
 *    ~250 MB, and no artist column any more.
 *  - `Apple Music Library Tracks.json`: the library, with album names per track.
 *
 * Daily Tracks is the preferred source; Library Tracks fills in album names.
 */
import { parseCsv } from './parsers';
import { primaryArtist } from './artwork';
import type { ParseMusicResult, PlayRecord } from './types';

export const APPLE_DAILY_TRACKS_PATH = /play history daily tracks[^/]*\.csv$/i;
export const APPLE_PLAY_ACTIVITY_PATH = /play activity[^/]*\.csv$/i;
export const APPLE_LIBRARY_TRACKS_PATH = /apple music library tracks[^/]*\.json$/i;

const HOUR = 3_600_000;

export function looksLikeAppleDailyTracks(headers: string[]): boolean {
  const h = headers.map((x) => x.toLowerCase().trim());
  return h.includes('date played') && h.includes('hours') && h.includes('track description');
}

/** Album lookup built from `Apple Music Library Tracks.json`. */
export interface AppleAlbumIndex {
  byId: Map<string, string>;
  byName: Map<string, string>;
}

function nameKey(title: string, artist: string): string {
  return `${title.trim().toLowerCase()}::${primaryArtist(artist).toLowerCase()}`;
}

export function emptyAppleAlbumIndex(): AppleAlbumIndex {
  return { byId: new Map(), byName: new Map() };
}

export function buildAppleAlbumIndex(json: string): AppleAlbumIndex {
  const index = emptyAppleAlbumIndex();
  let items: unknown;
  try {
    items = JSON.parse(json.replace(/^﻿/, ''));
  } catch {
    return index;
  }
  if (!Array.isArray(items)) return index;
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const album = typeof item.Album === 'string' ? item.Album.trim() : '';
    if (!album) continue;
    for (const key of ['Apple Music Track Identifier', 'Track Identifier', 'Purchased Track Identifier']) {
      const id = item[key];
      if (typeof id === 'number' || (typeof id === 'string' && id)) index.byId.set(String(id), album);
    }
    const title = typeof item.Title === 'string' ? item.Title : '';
    const artist = typeof item.Artist === 'string' ? item.Artist : '';
    if (title && artist) index.byName.set(nameKey(title, artist), album);
  }
  return index;
}

/** "Artist - Title" → parts. Titles may themselves contain " - ", artists rarely do. */
export function splitTrackDescription(description: string): { artist: string; title: string } {
  const idx = description.indexOf(' - ');
  if (idx <= 0) return { artist: '', title: description.trim() };
  return { artist: description.slice(0, idx).trim(), title: description.slice(idx + 3).trim() };
}

function parseUtcDay(value: string): number | null {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(t) ? t : null;
}

/**
 * Parse Daily Tracks into timestamped plays. Each row's plays are spread over the
 * UTC hours it lists (evenly inside each hour) and share the row's play time.
 * Skips become `skipped` records with no play time: they feed skip and
 * completion rates but are not counted as plays.
 */
export function parseAppleDailyTracks(content: string, albums: AppleAlbumIndex = emptyAppleAlbumIndex()): ParseMusicResult {
  const rows = parseCsv(content);
  const headers = (rows[0] ?? []).map((h) => h.toLowerCase().trim());
  const col = (name: string) => headers.indexOf(name);
  const cDate = col('date played');
  const cHours = col('hours');
  const cMs = col('play duration milliseconds');
  const cPlays = col('play count');
  const cSkips = col('skip count');
  const cDesc = col('track description');
  const cId = col('track identifier');
  const cMedia = col('media type');

  const records: PlayRecord[] = [];
  let skippedRows = 0;
  let albumHits = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (cMedia >= 0 && (row[cMedia] ?? '').toUpperCase() === 'VIDEO') {
      skippedRows++;
      continue;
    }
    const day = parseUtcDay(row[cDate] ?? '');
    const totalMs = Number(row[cMs] ?? 0);
    const countOf = (c: number) => {
      const n = c >= 0 ? Math.round(Number(row[c] ?? 0)) : 0;
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    // Apple puts all of a row's play time on its completed plays; skips carry none.
    const plays = totalMs > 0 ? countOf(cPlays) : 0;
    const skips = countOf(cSkips);
    const description = (row[cDesc] ?? '').trim();
    if (day === null || !description || plays + skips === 0) {
      skippedRows++;
      continue;
    }
    const hours = (row[cHours] ?? '')
      .split(',')
      .map((h) => Number(h.trim()))
      .filter((h) => Number.isInteger(h) && h >= 0 && h < 24);
    if (hours.length === 0) hours.push(12);

    const { artist, title } = splitTrackDescription(description);
    const artistName = artist || '未知艺人';
    const id = cId >= 0 ? (row[cId] ?? '').trim() : '';
    const album = (id && albums.byId.get(id)) || albums.byName.get(nameKey(title, artistName)) || '';
    if (album && plays > 0) albumHits++;

    // Spread plays then skips evenly over the listed UTC hours.
    const events = plays + skips;
    const perHour = Math.ceil(events / hours.length);
    const msEach = plays > 0 ? Math.round(totalMs / plays) : 0;
    for (let e = 0; e < events; e++) {
      const hour = hours[e % hours.length];
      const inHour = Math.floor(e / hours.length);
      const playedAt = day + hour * HOUR + Math.floor(((inHour + 0.5) / perHour) * HOUR);
      const skipped = e >= plays;
      records.push({
        id: `apple_daily_${i}_${e}_${playedAt}`,
        trackName: title,
        artistName,
        albumName: album,
        playedAt,
        msPlayed: skipped ? 0 : msEach,
        source: 'apple_music',
        skipped,
      });
    }
  }

  const warnings: string[] = [];
  if (records.some((r) => !r.skipped) && albums.byId.size === 0) {
    warnings.push('apple_no_library');
  }
  return {
    source: 'apple_music',
    detectedFormatLabel: albumHits > 0 ? 'Apple Music 每日播放记录 + 资料库专辑' : 'Apple Music 每日播放记录',
    records,
    skippedRows,
    warnings,
  };
}

export interface NamedText {
  path: string;
  text: string;
}

/**
 * Parse the files pulled out of one archive together: Apple library files become
 * the album index for Daily Tracks (and yield no plays themselves); everything
 * else goes through `parseOne`.
 */
export function parseArchiveFiles(
  files: NamedText[],
  parseOne: (path: string, text: string) => ParseMusicResult
): { path: string; result: ParseMusicResult }[] {
  const albums = emptyAppleAlbumIndex();
  for (const f of files) {
    if (!APPLE_LIBRARY_TRACKS_PATH.test(f.path)) continue;
    const idx = buildAppleAlbumIndex(f.text);
    idx.byId.forEach((v, k) => albums.byId.set(k, v));
    idx.byName.forEach((v, k) => albums.byName.set(k, v));
  }
  return files
    .filter((f) => !APPLE_LIBRARY_TRACKS_PATH.test(f.path))
    .map((f) => ({
      path: f.path,
      result: APPLE_DAILY_TRACKS_PATH.test(f.path) ? parseAppleDailyTracks(f.text, albums) : parseOne(f.path, f.text),
    }));
}
