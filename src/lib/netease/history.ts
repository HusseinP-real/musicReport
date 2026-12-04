import type { PlayAggregate } from '@/lib/music/types';
import { normalizeTrackKey } from '@/lib/music/trackKey';

/**
 * NetEase `user/record` never says *when* a song was played — only cumulative
 * counts (`allData`) and a rolling 7-day count (`weekData`). Instead of inventing
 * timestamps, every sync stores a raw count snapshot. Plays are then derived as
 * windowed aggregates:
 *
 *   first snapshot   → weekData in (t-7d, t], the rest in "unknown time before t-7d"
 *   later snapshot k → allData_k − lastKnown in (t_last, t_k]   (real new plays)
 *
 * The longer someone keeps syncing, the finer and more accurate the windows get.
 */

export interface NeteaseCountItem {
  /** NetEase song id */
  id: string;
  name: string;
  artist: string;
  album: string;
  durationMs: number;
  count: number;
}

export interface NeteaseCountSnapshot {
  takenAt: number;
  /** Top-100 cumulative counts (`allData`). Empty when only the weekly list was available. */
  all: NeteaseCountItem[];
  /** Rolling last-7-days counts (`weekData`). */
  week: NeteaseCountItem[];
  hasAll: boolean;
  /** Liked-playlist fallback: no play counts at all. */
  isPlaylistFallback?: boolean;
}

export const NETEASE_DATASET_ID = 'live_netease';
const WEEK_MS = 7 * 86_400_000;
/** Re-syncing within this window replaces the latest snapshot instead of appending. */
const COALESCE_MS = 10 * 60_000;
export const MAX_NETEASE_SNAPSHOTS = 120;

function identity(item: NeteaseCountItem): string {
  return item.id || normalizeTrackKey(item.name, item.artist);
}

/**
 * Append a snapshot. Close-together syncs coalesce; when over the cap, the snapshot
 * whose removal loses the least time resolution is dropped (never the first, which
 * anchors the baseline, nor the latest). Dropping a middle snapshot only widens a
 * window — counts stay correct.
 */
export function appendNeteaseSnapshot(
  history: NeteaseCountSnapshot[],
  next: NeteaseCountSnapshot,
  max = MAX_NETEASE_SNAPSHOTS
): NeteaseCountSnapshot[] {
  const sorted = [...history].sort((a, b) => a.takenAt - b.takenAt);
  const last = sorted[sorted.length - 1];
  if (last && sorted.length > 1 && next.takenAt - last.takenAt < COALESCE_MS && last.hasAll === next.hasAll) {
    sorted[sorted.length - 1] = next;
  } else {
    sorted.push(next);
  }

  while (sorted.length > Math.max(2, max)) {
    let dropIdx = 1;
    let smallestGap = Infinity;
    for (let i = 1; i < sorted.length - 1; i++) {
      const gap = sorted[i + 1].takenAt - sorted[i - 1].takenAt;
      if (gap < smallestGap) {
        smallestGap = gap;
        dropIdx = i;
      }
    }
    sorted.splice(dropIdx, 1);
  }
  return sorted;
}

interface Emitter {
  out: PlayAggregate[];
  emit(item: NeteaseCountItem, plays: number, from: number | null, to: number, tag: string): void;
}

function createEmitter(): Emitter {
  const out: PlayAggregate[] = [];
  return {
    out,
    emit(item, plays, from, to, tag) {
      if (plays <= 0) return;
      if (from !== null && from >= to) return;
      out.push({
        id: `ne_${item.id}_${tag}_${to}`,
        trackName: item.name,
        artistName: item.artist,
        albumName: item.album,
        plays,
        msPlayed: plays * item.durationMs,
        from,
        to,
        source: 'netease',
        datasetId: NETEASE_DATASET_ID,
      });
    },
  };
}

export function deriveNeteaseAggregates(history: NeteaseCountSnapshot[]): PlayAggregate[] {
  const usable = history.filter((s) => !s.isPlaylistFallback).sort((a, b) => a.takenAt - b.takenAt);
  const withAll = usable.filter((s) => s.hasAll);
  const { out, emit } = createEmitter();

  if (withAll.length === 0) {
    // Only weekly rankings were ever available: the latest one is the best we know.
    const latest = usable[usable.length - 1];
    if (latest) {
      for (const item of latest.week) emit(item, item.count, latest.takenAt - WEEK_MS, latest.takenAt, 'w');
    }
    return out;
  }

  /** Last cumulative count we saw for a song, and when. */
  const lastAll = new Map<string, { count: number; at: number }>();
  /** Last weekly count for songs that were only ever in the weekly list. */
  const lastWeekOnly = new Map<string, { count: number; at: number; emitted: number }>();
  let prevAt: number | null = null;

  for (const snap of withAll) {
    const t = snap.takenAt;
    const weekCount = new Map<string, number>();
    for (const w of snap.week) weekCount.set(identity(w), w.count);
    const inAll = new Set<string>();

    for (const item of snap.all) {
      const key = identity(item);
      inAll.add(key);
      const week = weekCount.get(key) ?? 0;
      const known = lastAll.get(key);

      if (!known) {
        // First time we see this song's cumulative count. It may already have
        // contributed weekly plays while it was outside the Top 100.
        const weekOnly = lastWeekOnly.get(key);
        const remaining = Math.max(0, item.count - (weekOnly?.emitted ?? 0));
        const weekOverlap = weekOnly && t - weekOnly.at < WEEK_MS ? weekOnly.count : 0;
        const recent = Math.min(remaining, Math.max(0, week - weekOverlap));
        const recentFloor = Math.max(t - WEEK_MS, prevAt ?? -Infinity, weekOnly?.at ?? -Infinity);
        emit(item, recent, recentFloor, t, 'r');
        emit(item, remaining - recent, null, prevAt === null ? t - WEEK_MS : prevAt, 'h');
      } else {
        const delta = Math.max(0, item.count - known.count);
        if (t - known.at > WEEK_MS) {
          const recent = Math.min(delta, week);
          emit(item, recent, t - WEEK_MS, t, 'r');
          emit(item, delta - recent, known.at, t - WEEK_MS, 'd');
        } else {
          emit(item, delta, known.at, t, 'd');
        }
      }
      lastAll.set(key, { count: item.count, at: t });
      lastWeekOnly.delete(key);
    }

    // Songs played this week that aren't (yet) in the all-time Top 100.
    for (const item of snap.week) {
      const key = identity(item);
      if (inAll.has(key) || lastAll.has(key)) continue;
      const prev = lastWeekOnly.get(key);
      const overlaps = Boolean(prev && t - prev.at < WEEK_MS);
      const windowStart = Math.max(t - WEEK_MS, prev?.at ?? -Infinity);
      // Overlapping weekly windows: only count growth over the previous weekly count.
      const plays = overlaps ? Math.max(0, item.count - prev!.count) : item.count;
      emit(item, plays, windowStart, t, 'w');
      lastWeekOnly.set(key, { count: item.count, at: t, emitted: (prev?.emitted ?? 0) + plays });
    }

    prevAt = t;
  }

  return out;
}

export function sumAggregatePlays(aggregates: PlayAggregate[]): number {
  return aggregates.reduce((acc, a) => acc + a.plays, 0);
}

export function sanitizeNeteaseHistory(value: unknown): NeteaseCountSnapshot[] {
  if (!Array.isArray(value)) return [];
  const isItem = (x: unknown): x is NeteaseCountItem =>
    typeof x === 'object' &&
    x !== null &&
    typeof (x as NeteaseCountItem).name === 'string' &&
    typeof (x as NeteaseCountItem).count === 'number';
  return value
    .filter(
      (s): s is NeteaseCountSnapshot =>
        typeof s === 'object' &&
        s !== null &&
        typeof (s as NeteaseCountSnapshot).takenAt === 'number' &&
        Array.isArray((s as NeteaseCountSnapshot).all) &&
        Array.isArray((s as NeteaseCountSnapshot).week)
    )
    .map((s) => ({ ...s, all: s.all.filter(isItem), week: s.week.filter(isItem), hasAll: Boolean(s.hasAll) }))
    .sort((a, b) => a.takenAt - b.takenAt);
}
