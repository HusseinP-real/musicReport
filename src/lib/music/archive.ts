/**
 * In-browser extraction of the archives streaming services hand out:
 *  - Spotify privacy export: `my_spotify_data.zip` → `Streaming_History_Audio_*.json`
 *  - Apple privacy export: a zip that itself contains zips (`Apple_Media_Services.zip`)
 *  - Google Takeout (YouTube Music): `.zip` or `.tgz` → `watch-history.json|html`
 *
 * Nothing leaves the browser. Only listening-history files are decompressed: when an
 * archive holds a recognised history file, everything else in it is ignored; only
 * when nothing is recognised do we fall back to every .json / .csv inside.
 */
import { gunzipSync, unzipSync } from 'fflate';
import { APPLE_DAILY_TRACKS_PATH, APPLE_LIBRARY_TRACKS_PATH, APPLE_PLAY_ACTIVITY_PATH } from './appleExport';

export type ArchiveKind = 'zip' | 'gzip' | 'tar' | 'unsupported';

export interface ExtractedFile {
  /** Path inside the archive, prefixed with the archive name(s). */
  path: string;
  text: string;
}

export type ArchiveIssueKind = 'unsupported' | 'corrupt' | 'too_large' | 'empty';

export interface ArchiveIssue {
  kind: ArchiveIssueKind;
  name: string;
}

export interface ExtractArchiveResult {
  files: ExtractedFile[];
  issues: ArchiveIssue[];
}

/** Larger text files would not fit in a JS string reliably. */
const MAX_ENTRY_BYTES = 400 * 1024 * 1024;
const MAX_NESTING = 4;
const MAX_FALLBACK_FILES = 60;

const ARCHIVE_EXT = /\.(zip|tgz|tar\.gz|tar|gz)$/i;
const UNSUPPORTED_EXT = /\.(rar|7z|xz|bz2|tbz2?|zst)$/i;

/** Recognised listening-history files, by path. */
const KNOWN_HISTORY_PATTERNS: RegExp[] = [
  // Spotify (account data + extended history), excluding video history.
  /streaming_?history(?!_video)[^/]*\.json$/i,
  // Apple Music privacy export: Daily Tracks (has artists) is preferred over the
  // much larger Play Activity log; Library Tracks supplies album names.
  APPLE_DAILY_TRACKS_PATH,
  APPLE_PLAY_ACTIVITY_PATH,
  APPLE_LIBRARY_TRACKS_PATH,
  // Google Takeout watch history (YouTube Music), including localized names.
  /watch-history\.(json|html)$/i,
  /(观看记录|觀看記錄|再生履歴|시청 기록)\.(json|html)$/i,
];

function baseName(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] ?? path;
}

function isJunkEntry(path: string): boolean {
  if (path.endsWith('/')) return true;
  if (/(^|\/)__MACOSX\//.test(path)) return true;
  return baseName(path).startsWith('.');
}

export function isKnownHistoryPath(path: string): boolean {
  return KNOWN_HISTORY_PATTERNS.some((re) => re.test(path));
}

function isDataPath(path: string): boolean {
  return /\.(json|csv)$/i.test(path);
}

/** True for any file the import page should route through `extractArchive`. */
export function isArchiveFileName(name: string): boolean {
  return ARCHIVE_EXT.test(name) || UNSUPPORTED_EXT.test(name);
}

export function detectArchiveKind(name: string, data: Uint8Array): ArchiveKind | null {
  if (data.length >= 4 && data[0] === 0x50 && data[1] === 0x4b && (data[2] === 0x03 || data[2] === 0x05)) {
    return 'zip';
  }
  if (data.length >= 2 && data[0] === 0x1f && data[1] === 0x8b) return 'gzip';
  if (isTar(data)) return 'tar';
  if (UNSUPPORTED_EXT.test(name)) return 'unsupported';
  if (ARCHIVE_EXT.test(name)) return 'unsupported';
  return null;
}

function isTar(data: Uint8Array): boolean {
  if (data.length < 512) return false;
  const magic = String.fromCharCode(...data.subarray(257, 262));
  return magic === 'ustar';
}

const decoder = new TextDecoder('utf-8');

function readCString(data: Uint8Array, start: number, length: number): string {
  let end = start;
  const limit = start + length;
  while (end < limit && data[end] !== 0) end++;
  return decoder.decode(data.subarray(start, end));
}

/** Minimal ustar / GNU tar reader (regular files only). */
function untar(data: Uint8Array): { path: string; bytes: Uint8Array }[] {
  const out: { path: string; bytes: Uint8Array }[] = [];
  let offset = 0;
  let longName: string | null = null;
  while (offset + 512 <= data.length) {
    const header = data.subarray(offset, offset + 512);
    if (header.every((b) => b === 0)) break;
    const name = readCString(header, 0, 100);
    const sizeOctal = readCString(header, 124, 12).trim();
    const size = parseInt(sizeOctal || '0', 8) || 0;
    const type = String.fromCharCode(header[156] || 48);
    const prefix = readCString(header, 345, 155);
    const bodyStart = offset + 512;
    const body = data.subarray(bodyStart, bodyStart + size);
    offset = bodyStart + Math.ceil(size / 512) * 512;

    if (type === 'L') {
      longName = readCString(body, 0, body.length);
      continue;
    }
    if (type === 'x' || type === 'g') {
      const match = /\d+ path=([^\n]*)\n/.exec(decoder.decode(body));
      if (match && type === 'x') longName = match[1];
      continue;
    }
    const path = longName ?? (prefix ? `${prefix}/${name}` : name);
    longName = null;
    if (type === '0' || type === '\0' || type === '7') out.push({ path, bytes: body });
  }
  return out;
}

interface Level {
  files: ExtractedFile[];
  known: boolean;
}

interface Entry {
  path: string;
  size: number;
}

/** An archive whose entries can be listed cheaply and read selectively. */
interface OpenedArchive {
  entries: Entry[];
  read: (paths: string[]) => Map<string, Uint8Array>;
}

function openArchive(kind: 'zip' | 'gzip' | 'tar', label: string, data: Uint8Array): OpenedArchive {
  if (kind === 'zip') {
    const entries: Entry[] = [];
    // A filter that rejects everything lists the central directory without inflating.
    unzipSync(data, {
      filter: (f) => {
        entries.push({ path: f.name, size: f.originalSize });
        return false;
      },
    });
    return {
      entries,
      read: (paths) => {
        const wanted = new Set(paths);
        if (wanted.size === 0) return new Map();
        return new Map(Object.entries(unzipSync(data, { filter: (f) => wanted.has(f.name) })));
      },
    };
  }

  const files =
    kind === 'tar'
      ? untar(data)
      : [{ path: baseName(label).replace(/\.gz$/i, '') || 'file', bytes: gunzipSync(data) }];
  const byPath = new Map(files.map((f) => [f.path, f.bytes]));
  return {
    entries: files.map((f) => ({ path: f.path, size: f.bytes.length })),
    read: (paths) => new Map(paths.map((p) => [p, byPath.get(p) ?? new Uint8Array()])),
  };
}

function extractLevel(label: string, data: Uint8Array, depth: number, issues: ArchiveIssue[]): Level {
  let kind = detectArchiveKind(label, data);
  if (kind === 'unsupported' || kind === null) {
    issues.push({ kind: 'unsupported', name: baseName(label) });
    return { files: [], known: false };
  }

  let archive: OpenedArchive;
  try {
    if (kind === 'gzip') {
      const inflated = gunzipSync(data);
      if (isTar(inflated)) {
        data = inflated;
        kind = 'tar';
      }
    }
    archive = openArchive(kind, label, data);
  } catch {
    issues.push({ kind: 'corrupt', name: baseName(label) });
    return { files: [], known: false };
  }

  const fits = (e: Entry) => {
    if (e.size <= MAX_ENTRY_BYTES) return true;
    issues.push({ kind: 'too_large', name: baseName(e.path) });
    return false;
  };
  const entries = archive.entries.filter((e) => !isJunkEntry(e.path));
  const nested = depth < MAX_NESTING ? entries.filter((e) => ARCHIVE_EXT.test(e.path)).filter(fits) : [];
  const knownAll = entries.filter((e) => isKnownHistoryPath(e.path));
  // With Daily Tracks present, the ~250 MB Play Activity log is redundant: never inflate it.
  const hasAppleDaily = knownAll.some((e) => APPLE_DAILY_TRACKS_PATH.test(e.path));
  const known = knownAll.filter((e) => !(hasAppleDaily && APPLE_PLAY_ACTIVITY_PATH.test(e.path))).filter(fits);

  const readSafe = (paths: string[]) => {
    try {
      return archive.read(paths);
    } catch {
      issues.push({ kind: 'corrupt', name: baseName(label) });
      return new Map<string, Uint8Array>();
    }
  };
  const toFiles = (bytes: Map<string, Uint8Array>, paths: string[]): ExtractedFile[] =>
    paths
      .filter((p) => bytes.has(p))
      .map((p) => ({ path: `${label}/${p}`, text: decoder.decode(bytes.get(p)) }));

  const firstPass = readSafe([...nested, ...known].map((e) => e.path));
  const childLevels = nested
    .filter((e) => firstPass.has(e.path))
    .map((e) => extractLevel(`${label}/${e.path}`, firstPass.get(e.path)!, depth + 1, issues));

  const knownFiles = toFiles(firstPass, known.map((e) => e.path));
  const childKnown = childLevels.filter((l) => l.known).flatMap((l) => l.files);
  if (knownFiles.length > 0 || childKnown.length > 0) {
    return { files: [...knownFiles, ...childKnown], known: true };
  }

  // Nothing recognised: fall back to every data file (e.g. a zipped custom CSV).
  const generic = entries
    .filter((e) => isDataPath(e.path))
    .slice(0, MAX_FALLBACK_FILES)
    .filter(fits)
    .map((e) => e.path);
  const genericFiles = toFiles(readSafe(generic), generic);
  return { files: [...genericFiles, ...childLevels.flatMap((l) => l.files)], known: false };
}

/**
 * Extracts listening-history files from a zip / tar / tar.gz / gz archive,
 * recursing into nested archives.
 */
export function extractArchive(name: string, data: Uint8Array): ExtractArchiveResult {
  const issues: ArchiveIssue[] = [];
  const { files } = extractLevel(name, data, 0, issues);
  if (files.length === 0 && issues.length === 0) issues.push({ kind: 'empty', name });
  return { files, issues };
}
