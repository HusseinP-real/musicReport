import { SERVICE_HUE_SPECS } from '@/design/palette';
import type {
  HourlyBucket,
  ListeningPersona,
  MonthlyBucket,
  MusicReport,
  MusicSource,
  PlayAggregate,
  PlayRecord,
  RankedEntity,
  ReportFilter,
  SourceBreakdownItem,
  WeekdayBucket,
} from './types';
import { isPlaceholderAlbum, isPlaceholderArtist } from './artwork';
import { creditedArtists, normalizeAlbumKey, normalizeArtistKey, normalizeTrackKey, soloArtistKeys } from './trackKey';

/** A skip only counts as a play once this much of the track was heard (the usual 30-second stream rule). */
export const MIN_SKIPPED_PLAY_MS = 30_000;

/** Whether a record is a play, or only a skip attempt that never got going. */
export function countsAsPlay(record: Pick<PlayRecord, 'skipped' | 'msPlayed'>): boolean {
  return !record.skipped || record.msPlayed >= MIN_SKIPPED_PLAY_MS;
}

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function toDayKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toMonthKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(monthKey: string): string {
  const [, m] = monthKey.split('-');
  return `${Number(m)}月`;
}

export function filterRecords(records: PlayRecord[], filter?: ReportFilter, now = Date.now()): PlayRecord[] {
  if (!filter) return records;
  const bounds = rangeBounds(filter.range, now);
  return records.filter((r) => {
    if (filter.source !== 'all' && r.source !== filter.source) return false;
    if (!bounds) return true;
    return r.playedAt >= bounds.start && r.playedAt <= bounds.end;
  });
}

function rangeBounds(range: ReportFilter['range'], now: number): { start: number; end: number } | null {
  if (range === 'all') return null;
  if (range === '2026') {
    return {
      start: new Date(2026, 0, 1, 0, 0, 0, 0).getTime(),
      end: new Date(2026, 11, 31, 23, 59, 59, 999).getTime(),
    };
  }
  const days = range === '1y' ? 365 : range === '90d' ? 90 : 30;
  return { start: now - days * 86_400_000, end: Infinity };
}

/**
 * Plays a time-range view drops solely because their window has no known start.
 * They still count under "all"; the UI uses this to explain the gap.
 */
export function countUndatedExcludedPlays(aggregates: PlayAggregate[], filter?: ReportFilter): number {
  if (!filter || filter.range === 'all') return 0;
  let plays = 0;
  for (const a of aggregates) {
    if (a.from !== null) continue;
    if (filter.source !== 'all' && a.source !== filter.source) continue;
    plays += a.plays;
  }
  return plays;
}

/**
 * Aggregates only count toward a time range when their whole window lies inside
 * it. A window with an unknown start (`from: null`) only counts toward "all".
 */
export function filterAggregates(
  aggregates: PlayAggregate[],
  filter?: ReportFilter,
  now = Date.now()
): PlayAggregate[] {
  if (!filter) return aggregates;
  const bounds = rangeBounds(filter.range, now);
  return aggregates.filter((a) => {
    if (filter.source !== 'all' && a.source !== filter.source) return false;
    if (!bounds) return true;
    if (a.from === null) return false;
    return a.from >= bounds.start && a.to <= bounds.end;
  });
}

/** Minimum exact plays before hour-of-day / persona / streak metrics mean anything. */
export const MIN_EXACT_PLAYS_FOR_TIME_OF_DAY = 20;

function computeLongestStreak(dayKeys: Set<string>): number {
  if (dayKeys.size === 0) return 0;
  const sortedDays = Array.from(dayKeys)
    .map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      return Date.UTC(y, m - 1, d);
    })
    .sort((a, b) => a - b);

  let longest = 1;
  let current = 1;
  for (let i = 1; i < sortedDays.length; i++) {
    const diffDays = Math.round((sortedDays[i] - sortedDays[i - 1]) / 86_400_000);
    if (diffDays === 1) {
      current++;
      if (current > longest) longest = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return longest;
}

function classifyPersona(hourly: HourlyBucket[], lateNightRatioPercent: number): ListeningPersona {
  const sumHours = (hours: number[]) =>
    hours.reduce((acc, h) => acc + (hourly[h]?.totalMinutes ?? 0), 0);

  const nightMins = sumHours([22, 23, 0, 1, 2, 3]);
  const morningMins = sumHours([6, 7, 8, 9, 10]);
  const afternoonMins = sumHours([12, 13, 14, 15, 16, 17]);
  const eveningMins = sumHours([18, 19, 20, 21]);

  if (lateNightRatioPercent >= 26 || (nightMins >= morningMins && nightMins >= afternoonMins && nightMins >= eveningMins)) {
    return {
      id: 'night_owl',
      title: '深夜余韵',
      subtitle: '夜色越深，你的耳机越清醒，偏爱在寂静时段反复咀嚼旋律。',
      peakWindowLabel: '22:00 – 03:00',
      badgeShape: 'Arch',
    };
  }

  if (morningMins >= afternoonMins && morningMins >= eveningMins) {
    return {
      id: 'morning_commuter',
      title: '晨光通勤',
      subtitle: '节奏总与早高峰同行，用清晰的节拍开启一天。',
      peakWindowLabel: '07:00 – 10:00',
      badgeShape: 'Sunny',
    };
  }

  if (afternoonMins >= eveningMins) {
    return {
      id: 'afternoon_wanderer',
      title: '午后漫游',
      subtitle: '阳光斜照与专注工作的间隙，音乐是你最稳定的背景声场。',
      peakWindowLabel: '13:00 – 17:00',
      badgeShape: 'Clover8Leaf',
    };
  }

  return {
    id: 'all_day_explorer',
    title: '全天候乐迷',
    subtitle: '从日落到入夜分布均衡，随时随地都能切入心仪的唱片。',
    peakWindowLabel: '18:00 – 22:00',
    badgeShape: 'Cookie12Sided',
  };
}

interface EntityAccumulator {
  key: string;
  name: string;
  subtitle: string;
  playCount: number;
  /** Plays plus skip attempts that were not plays. */
  attempts: number;
  totalMs: number;
  skippedCount: number;
  firstPlayedAt: number;
  lastPlayedAt: number;
  sources: Set<MusicSource>;
}

function finalizeRanked(map: Map<string, EntityAccumulator>, totalMs: number): RankedEntity[] {
  return Array.from(map.values())
    .filter((item) => item.playCount > 0)
    .map((item) => {
      const playCount = item.playCount;
      const completionRate =
        item.attempts > 0 ? Math.round(((item.attempts - item.skippedCount) / item.attempts) * 100) : 100;
      const sharePercent = totalMs > 0 ? Number(((item.totalMs / totalMs) * 100).toFixed(1)) : 0;
      return {
        key: item.key,
        name: item.name,
        subtitle: item.subtitle,
        playCount,
        totalMs: item.totalMs,
        totalMinutes: Math.round(item.totalMs / 60_000),
        sharePercent,
        skippedCount: item.skippedCount,
        completionRate,
        firstPlayedAt: item.firstPlayedAt,
        lastPlayedAt: item.lastPlayedAt,
        sources: Array.from(item.sources),
      };
    })
    .sort((a, b) => b.totalMs - a.totalMs || b.playCount - a.playCount);
}

/** Split a bounded window's plays/ms across the calendar months it overlaps. */
function spreadAcrossMonths(
  from: number,
  to: number,
  visit: (monthKey: string, fraction: number) => void
): void {
  const duration = to - from;
  if (duration <= 0) {
    visit(toMonthKey(to), 1);
    return;
  }
  let cursor = from;
  while (cursor < to) {
    const d = new Date(cursor);
    const nextMonth = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    const segmentEnd = Math.min(to, nextMonth);
    // Window start is exclusive, so attribute each segment to the month its end falls in.
    visit(toMonthKey(segmentEnd - 1), (segmentEnd - cursor) / duration);
    cursor = segmentEnd;
  }
}

/**
 * Pure analytics engine turning exact PlayRecords plus windowed PlayAggregates
 * into a full MusicReport. Time-of-day, weekday, per-day and streak metrics use
 * exact records only; totals, rankings and the monthly trend use both.
 */
export function buildMusicReport(
  allRecords: PlayRecord[],
  filter?: ReportFilter,
  now = Date.now(),
  allAggregates: PlayAggregate[] = []
): MusicReport {
  const records = filterRecords(allRecords, filter, now);
  const aggregates = filterAggregates(allAggregates, filter, now);
  const soloArtists = soloArtistKeys([...records.filter(countsAsPlay), ...aggregates]);

  const hourlyDistribution: HourlyBucket[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    playCount: 0,
    totalMinutes: 0,
  }));

  const weekdayDistribution: WeekdayBucket[] = WEEKDAY_LABELS.map((label, weekday) => ({
    weekday,
    label,
    playCount: 0,
    totalMinutes: 0,
  }));

  const trackMap = new Map<string, EntityAccumulator>();
  const artistMap = new Map<string, EntityAccumulator>();
  const albumMap = new Map<string, EntityAccumulator>();
  const monthMap = new Map<string, { playCount: number; totalMs: number; artists: Set<string> }>();
  const dayMap = new Map<string, { minutes: number; plays: number }>();
  const sourceMap = new Map<MusicSource, { playCount: number; totalMs: number }>();

  let totalMs = 0;
  let exactMs = 0;
  let skippedCount = 0;
  let exactPlays = 0;
  let lateNightPlays = 0;
  let minTs = Infinity;
  let maxTs = -Infinity;

  const upsert = (
    map: Map<string, EntityAccumulator>,
    matchKey: string,
    name: string,
    subtitle: string,
    displayKey: string,
    plays: number,
    attempts: number,
    ms: number,
    skipped: number,
    first: number,
    last: number,
    source: MusicSource
  ) => {
    const existing = map.get(matchKey);
    if (existing) {
      existing.playCount += plays;
      existing.attempts += attempts;
      existing.totalMs += ms;
      existing.skippedCount += skipped;
      if (first < existing.firstPlayedAt) existing.firstPlayedAt = first;
      if (last > existing.lastPlayedAt) existing.lastPlayedAt = last;
      existing.sources.add(source);
    } else {
      map.set(matchKey, {
        key: displayKey,
        name,
        subtitle,
        playCount: plays,
        attempts,
        totalMs: ms,
        skippedCount: skipped,
        firstPlayedAt: first,
        lastPlayedAt: last,
        sources: new Set([source]),
      });
    }
  };

  const addEntities = (
    trackName: string,
    artistName: string,
    albumName: string,
    plays: number,
    attempts: number,
    ms: number,
    skipped: number,
    first: number,
    last: number,
    source: MusicSource
  ) => {
    upsert(trackMap, normalizeTrackKey(trackName, artistName), trackName, artistName, `${trackName}::${artistName}`, plays, attempts, ms, skipped, first, last, source);
    // Joint credits count in full for each artist (so artist shares can sum past 100%).
    // Plays with no known artist (e.g. Apple Play Activity) count for tracks only, never as an "artist".
    for (const artist of isPlaceholderArtist(artistName) ? [] : creditedArtists(artistName, soloArtists)) {
      upsert(artistMap, normalizeArtistKey(artist), artist, '艺人', artist, plays, attempts, ms, skipped, first, last, source);
    }
    // Plays without a known album (e.g. YouTube Music) count for tracks/artists only.
    if (!isPlaceholderAlbum(albumName, artistName)) {
      upsert(albumMap, normalizeAlbumKey(albumName, artistName), albumName, artistName, `${albumName}::${artistName}`, plays, attempts, ms, skipped, first, last, source);
    }

    const srcEntry = sourceMap.get(source) ?? { playCount: 0, totalMs: 0 };
    srcEntry.playCount += plays;
    srcEntry.totalMs += ms;
    sourceMap.set(source, srcEntry);
  };

  const addToMonth = (monthKey: string, plays: number, ms: number, artistName: string) => {
    const monthEntry = monthMap.get(monthKey) ?? { playCount: 0, totalMs: 0, artists: new Set<string>() };
    monthEntry.playCount += plays;
    monthEntry.totalMs += ms;
    if (plays > 0 && !isPlaceholderArtist(artistName)) monthEntry.artists.add(normalizeArtistKey(artistName));
    monthMap.set(monthKey, monthEntry);
  };

  for (const r of records) {
    // Skip attempts (skipped before 30 s) feed skip / completion rates and any
    // time actually heard, but are not plays.
    const play = countsAsPlay(r) ? 1 : 0;
    totalMs += r.msPlayed;
    exactMs += r.msPlayed;
    exactPlays += play;
    if (r.skipped) skippedCount++;
    if (!play && r.msPlayed <= 0) {
      addEntities(r.trackName, r.artistName, r.albumName, 0, 1, r.msPlayed, r.skipped ? 1 : 0, r.playedAt, r.playedAt, r.source);
      continue;
    }
    if (r.playedAt < minTs) minTs = r.playedAt;
    if (r.playedAt > maxTs) maxTs = r.playedAt;

    const d = new Date(r.playedAt);
    const hour = d.getHours();
    const weekday = d.getDay();
    const mins = r.msPlayed / 60_000;

    hourlyDistribution[hour].playCount += play;
    hourlyDistribution[hour].totalMinutes += mins;

    weekdayDistribution[weekday].playCount += play;
    weekdayDistribution[weekday].totalMinutes += mins;

    if (play && (hour >= 23 || hour < 4)) lateNightPlays++;

    const dayKey = toDayKey(r.playedAt);
    const dayEntry = dayMap.get(dayKey) ?? { minutes: 0, plays: 0 };
    dayEntry.minutes += mins;
    dayEntry.plays += play;
    dayMap.set(dayKey, dayEntry);

    addToMonth(toMonthKey(r.playedAt), play, r.msPlayed, r.artistName);
    addEntities(r.trackName, r.artistName, r.albumName, play, 1, r.msPlayed, r.skipped ? 1 : 0, r.playedAt, r.playedAt, r.source);
  }

  let approxPlays = 0;
  for (const a of aggregates) {
    approxPlays += a.plays;
    totalMs += a.msPlayed;
    if (a.from !== null && a.from < minTs) minTs = a.from;
    if (a.to > maxTs) maxTs = a.to;
    if (a.from !== null) {
      spreadAcrossMonths(a.from, a.to, (monthKey, fraction) =>
        addToMonth(monthKey, a.plays * fraction, a.msPlayed * fraction, a.artistName)
      );
    }
    addEntities(a.trackName, a.artistName, a.albumName, a.plays, a.plays, a.msPlayed, 0, a.from ?? a.to, a.to, a.source);
  }

  for (const h of hourlyDistribution) h.totalMinutes = Math.round(h.totalMinutes);
  for (const w of weekdayDistribution) w.totalMinutes = Math.round(w.totalMinutes);

  const topTracks = finalizeRanked(trackMap, totalMs);
  const topArtists = finalizeRanked(artistMap, totalMs);
  const topAlbums = finalizeRanked(albumMap, totalMs);

  const monthlyTrend: MonthlyBucket[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, val]) => ({
      monthKey,
      label: formatMonthLabel(monthKey),
      playCount: Math.round(val.playCount),
      totalMinutes: Math.round(val.totalMs / 60_000),
      uniqueArtists: val.artists.size,
    }));

  const sourceBreakdown: SourceBreakdownItem[] = Array.from(sourceMap.entries())
    .map(([source, val]) => ({
      source,
      label: SERVICE_HUE_SPECS[source].label,
      playCount: val.playCount,
      totalMinutes: Math.round(val.totalMs / 60_000),
      sharePercent: totalMs > 0 ? Number(((val.totalMs / totalMs) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.totalMinutes - a.totalMinutes);

  const totalPlays = exactPlays + approxPlays;
  const totalMinutes = Math.round(totalMs / 60_000);
  const totalHours = Number((totalMs / 3_600_000).toFixed(1));
  const activeDays = dayMap.size;
  const longestStreakDays = computeLongestStreak(new Set(dayMap.keys()));
  // Per-day averages only make sense over days we actually observed.
  const avgDailyMinutes = activeDays > 0 ? Math.round(exactMs / 60_000 / activeDays) : 0;
  const skipRatePercent = records.length > 0 ? Math.round((skippedCount / records.length) * 100) : 0;
  const lateNightRatioPercent = exactPlays > 0 ? Math.round((lateNightPlays / exactPlays) * 100) : 0;
  const uniqueTracks = topTracks.length;
  const discoveryRatePercent = totalPlays > 0 ? Math.round((uniqueTracks / totalPlays) * 100) : 0;

  let peakHour = 21;
  let peakMins = -1;
  for (const h of hourlyDistribution) {
    if (h.totalMinutes > peakMins) {
      peakMins = h.totalMinutes;
      peakHour = h.hour;
    }
  }

  let mostIntenseDay: { date: string; minutes: number; plays: number } | null = null;
  for (const [date, val] of dayMap.entries()) {
    if (!mostIntenseDay || val.minutes > mostIntenseDay.minutes) {
      mostIntenseDay = { date, minutes: Math.round(val.minutes), plays: val.plays };
    }
  }

  const repeatChampion =
    topTracks.length > 0
      ? [...topTracks].sort((a, b) => b.playCount - a.playCount || b.totalMs - a.totalMs)[0]
      : null;

  return {
    totalPlays,
    totalMs,
    totalMinutes,
    totalHours,
    uniqueTracks,
    uniqueArtists: topArtists.length,
    uniqueAlbums: topAlbums.length,
    activeDays,
    longestStreakDays,
    avgDailyMinutes,
    skipRatePercent,
    lateNightRatioPercent,
    discoveryRatePercent,
    dateSpan: totalPlays > 0 && Number.isFinite(minTs) ? { start: minTs, end: maxTs } : null,
    topTracks,
    topArtists,
    topAlbums,
    hourlyDistribution,
    weekdayDistribution,
    monthlyTrend,
    sourceBreakdown,
    fidelity: {
      exactPlays,
      approxPlays,
      exactSharePercent: totalPlays > 0 ? Math.round((exactPlays / totalPlays) * 100) : 100,
      hasTimeOfDay: exactPlays >= MIN_EXACT_PLAYS_FOR_TIME_OF_DAY,
      undatedExcludedPlays: countUndatedExcludedPlays(allAggregates, filter),
    },
    persona: classifyPersona(hourlyDistribution, lateNightRatioPercent),
    highlights: {
      peakHour,
      peakHourLabel: `${String(peakHour).padStart(2, '0')}:00`,
      mostIntenseDay,
      repeatChampion: repeatChampion
        ? {
            trackName: repeatChampion.name,
            artistName: repeatChampion.subtitle,
            playCount: repeatChampion.playCount,
          }
        : null,
    },
  };
}

export interface EntityDetail {
  entity: RankedEntity;
  kind: 'artist' | 'track' | 'album';
  relatedTracks: RankedEntity[];
  monthlySeries: { monthKey: string; label: string; minutes: number; plays: number }[];
  sources: { source: MusicSource; label: string; plays: number; minutes: number }[];
}

function entityMatcher(kind: 'artist' | 'track' | 'album', entity: RankedEntity, soloArtists: Set<string>) {
  const target =
    kind === 'artist'
      ? normalizeArtistKey(entity.name)
      : kind === 'track'
        ? normalizeTrackKey(entity.name, entity.subtitle)
        : normalizeAlbumKey(entity.name, entity.subtitle);
  return (item: { trackName: string; artistName: string; albumName: string }) => {
    if (kind === 'artist') {
      return creditedArtists(item.artistName, soloArtists).some((a) => normalizeArtistKey(a) === target);
    }
    if (kind === 'track') return normalizeTrackKey(item.trackName, item.artistName) === target;
    return normalizeAlbumKey(item.albumName, item.artistName) === target;
  };
}

/** Pass already-filtered records/aggregates so the detail matches the ranked list. */
export function getEntityDetail(
  records: PlayRecord[],
  kind: 'artist' | 'track' | 'album',
  entity: RankedEntity,
  aggregates: PlayAggregate[] = []
): EntityDetail {
  const matches = entityMatcher(kind, entity, soloArtistKeys([...records.filter(countsAsPlay), ...aggregates]));
  const subReport = buildMusicReport(records.filter(matches), undefined, Date.now(), aggregates.filter(matches));
  return {
    entity,
    kind,
    relatedTracks: subReport.topTracks.slice(0, 8),
    monthlySeries: subReport.monthlyTrend.map((m) => ({
      monthKey: m.monthKey,
      label: m.label,
      minutes: m.totalMinutes,
      plays: m.playCount,
    })),
    sources: subReport.sourceBreakdown.map((s) => ({
      source: s.source,
      label: s.label,
      plays: s.playCount,
      minutes: s.totalMinutes,
    })),
  };
}
