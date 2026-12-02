import { SERVICE_HUE_SPECS } from '@/design/palette';
import type {
  HourlyBucket,
  ListeningPersona,
  MonthlyBucket,
  MusicReport,
  MusicSource,
  PlayRecord,
  RankedEntity,
  ReportFilter,
  SourceBreakdownItem,
  WeekdayBucket,
} from './types';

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

  if (filter.range === '2026') {
    const start2026 = new Date(2026, 0, 1, 0, 0, 0, 0).getTime();
    const end2026 = new Date(2026, 11, 31, 23, 59, 59, 999).getTime();
    return records.filter((r) => {
      if (filter.source !== 'all' && r.source !== filter.source) return false;
      return r.playedAt >= start2026 && r.playedAt <= end2026;
    });
  }

  const rangeMs: Record<Exclude<ReportFilter['range'], '2026'>, number> = {
    all: Infinity,
    '1y': 365 * 86_400_000,
    '90d': 90 * 86_400_000,
    '30d': 30 * 86_400_000,
  };
  const cutoff = rangeMs[filter.range] === Infinity ? -Infinity : now - rangeMs[filter.range];

  return records.filter((r) => {
    if (filter.source !== 'all' && r.source !== filter.source) return false;
    if (r.playedAt < cutoff) return false;
    return true;
  });
}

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
  totalMs: number;
  skippedCount: number;
  firstPlayedAt: number;
  lastPlayedAt: number;
  sources: Set<MusicSource>;
}

function finalizeRanked(map: Map<string, EntityAccumulator>, totalMs: number): RankedEntity[] {
  return Array.from(map.values())
    .map((item) => {
      const playCount = item.playCount;
      const completionRate = playCount > 0 ? Math.round(((playCount - item.skippedCount) / playCount) * 100) : 100;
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

/**
 * Pure analytics engine turning raw PlayRecord[] into a full MusicReport.
 */
export function buildMusicReport(
  allRecords: PlayRecord[],
  filter?: ReportFilter,
  now = Date.now()
): MusicReport {
  const records = filterRecords(allRecords, filter, now);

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
  let skippedCount = 0;
  let lateNightPlays = 0;
  let minTs = Infinity;
  let maxTs = -Infinity;

  const upsert = (
    map: Map<string, EntityAccumulator>,
    key: string,
    name: string,
    subtitle: string,
    r: PlayRecord
  ) => {
    const existing = map.get(key);
    if (existing) {
      existing.playCount++;
      existing.totalMs += r.msPlayed;
      if (r.skipped) existing.skippedCount++;
      if (r.playedAt < existing.firstPlayedAt) existing.firstPlayedAt = r.playedAt;
      if (r.playedAt > existing.lastPlayedAt) existing.lastPlayedAt = r.playedAt;
      existing.sources.add(r.source);
    } else {
      map.set(key, {
        key,
        name,
        subtitle,
        playCount: 1,
        totalMs: r.msPlayed,
        skippedCount: r.skipped ? 1 : 0,
        firstPlayedAt: r.playedAt,
        lastPlayedAt: r.playedAt,
        sources: new Set([r.source]),
      });
    }
  };

  for (const r of records) {
    totalMs += r.msPlayed;
    if (r.skipped) skippedCount++;
    if (r.playedAt < minTs) minTs = r.playedAt;
    if (r.playedAt > maxTs) maxTs = r.playedAt;

    const d = new Date(r.playedAt);
    const hour = d.getHours();
    const weekday = d.getDay();
    const mins = r.msPlayed / 60_000;

    hourlyDistribution[hour].playCount++;
    hourlyDistribution[hour].totalMinutes += mins;

    weekdayDistribution[weekday].playCount++;
    weekdayDistribution[weekday].totalMinutes += mins;

    if (hour >= 23 || hour < 4) lateNightPlays++;

    const dayKey = toDayKey(r.playedAt);
    const dayEntry = dayMap.get(dayKey) ?? { minutes: 0, plays: 0 };
    dayEntry.minutes += mins;
    dayEntry.plays += 1;
    dayMap.set(dayKey, dayEntry);

    const monthKey = toMonthKey(r.playedAt);
    const monthEntry = monthMap.get(monthKey) ?? { playCount: 0, totalMs: 0, artists: new Set<string>() };
    monthEntry.playCount++;
    monthEntry.totalMs += r.msPlayed;
    monthEntry.artists.add(r.artistName);
    monthMap.set(monthKey, monthEntry);

    const srcEntry = sourceMap.get(r.source) ?? { playCount: 0, totalMs: 0 };
    srcEntry.playCount++;
    srcEntry.totalMs += r.msPlayed;
    sourceMap.set(r.source, srcEntry);

    upsert(trackMap, `${r.trackName}::${r.artistName}`, r.trackName, r.artistName, r);
    upsert(artistMap, r.artistName, r.artistName, '艺人', r);
    upsert(albumMap, `${r.albumName}::${r.artistName}`, r.albumName, r.artistName, r);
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
      playCount: val.playCount,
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

  const totalPlays = records.length;
  const totalMinutes = Math.round(totalMs / 60_000);
  const totalHours = Number((totalMs / 3_600_000).toFixed(1));
  const activeDays = dayMap.size;
  const longestStreakDays = computeLongestStreak(new Set(dayMap.keys()));
  const avgDailyMinutes = activeDays > 0 ? Math.round(totalMinutes / activeDays) : 0;
  const skipRatePercent = totalPlays > 0 ? Math.round((skippedCount / totalPlays) * 100) : 0;
  const lateNightRatioPercent = totalPlays > 0 ? Math.round((lateNightPlays / totalPlays) * 100) : 0;
  const discoveryRatePercent = totalPlays > 0 ? Math.round((trackMap.size / totalPlays) * 100) : 0;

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
    uniqueTracks: trackMap.size,
    uniqueArtists: artistMap.size,
    uniqueAlbums: albumMap.size,
    activeDays,
    longestStreakDays,
    avgDailyMinutes,
    skipRatePercent,
    lateNightRatioPercent,
    discoveryRatePercent,
    dateSpan: records.length > 0 ? { start: minTs, end: maxTs } : null,
    topTracks,
    topArtists,
    topAlbums,
    hourlyDistribution,
    weekdayDistribution,
    monthlyTrend,
    sourceBreakdown,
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

export function getEntityDetail(
  records: PlayRecord[],
  kind: 'artist' | 'track' | 'album',
  entity: RankedEntity
): EntityDetail {
  const matching = records.filter((r) => {
    if (kind === 'artist') return r.artistName === entity.name;
    if (kind === 'track') return `${r.trackName}::${r.artistName}` === entity.key;
    return `${r.albumName}::${r.artistName}` === entity.key;
  });

  const subReport = buildMusicReport(matching);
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
