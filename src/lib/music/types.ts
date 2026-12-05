export type MusicSource = 'spotify' | 'apple_music' | 'netease' | 'youtube_music' | 'custom';

export interface PlayRecord {
  id: string;
  trackName: string;
  artistName: string;
  albumName: string;
  /** Epoch milliseconds when playback occurred */
  playedAt: number;
  /** Playback duration in milliseconds */
  msPlayed: number;
  source: MusicSource;
  skipped?: boolean;
  /** Optional platform source metadata id */
  datasetId?: string;
}

/**
 * A count of plays known to have happened somewhere inside a time window, without
 * per-play timestamps. Produced by platforms that only expose cumulative counts
 * (NetEase `user/record`) or untimed "recently played" lists (Apple Music).
 *
 * Aggregates feed totals, rankings and (when the window is bounded) the monthly
 * trend, but never time-of-day / streak / per-day metrics.
 */
export interface PlayAggregate {
  id: string;
  trackName: string;
  artistName: string;
  albumName: string;
  plays: number;
  msPlayed: number;
  /** Window start (exclusive). `null` = unknown: any time before `to`. */
  from: number | null;
  /** Window end (inclusive). */
  to: number;
  source: MusicSource;
  datasetId: string;
}

/** How much of the current report is backed by real per-play timestamps. */
export interface ReportFidelity {
  /** Plays with an exact timestamp (file imports, Spotify recently-played). */
  exactPlays: number;
  /** Plays only known as counts inside a window (NetEase, Apple Music recents). */
  approxPlays: number;
  /** Percentage of plays that are exact (0–100). */
  exactSharePercent: number;
  /** Enough exact plays for hour-of-day, persona, streak and peak-day metrics. */
  hasTimeOfDay: boolean;
  /**
   * Plays left out of a time-range view only because they have no known start
   * (`from: null`, e.g. NetEase history or a first Apple Music sync). Always 0 for "all".
   */
  undatedExcludedPlays: number;
}

export interface ImportedSourceMeta {
  id: string;
  fileName: string;
  source: MusicSource;
  detectedFormatLabel: string;
  recordCount: number;
  skippedRows: number;
  importedAt: number;
  minDate?: number;
  maxDate?: number;
}

export type TimeRangeFilter = 'all' | '2026' | '1y' | '90d' | '30d';

export interface ReportFilter {
  range: TimeRangeFilter;
  source: 'all' | MusicSource;
}

export interface RankedEntity {
  key: string;
  name: string;
  subtitle: string;
  playCount: number;
  totalMs: number;
  totalMinutes: number;
  sharePercent: number;
  skippedCount: number;
  completionRate: number;
  firstPlayedAt: number;
  lastPlayedAt: number;
  sources: MusicSource[];
}

export interface HourlyBucket {
  hour: number;
  label: string;
  playCount: number;
  totalMinutes: number;
}

export interface WeekdayBucket {
  weekday: number;
  label: string;
  playCount: number;
  totalMinutes: number;
}

export interface MonthlyBucket {
  monthKey: string;
  label: string;
  playCount: number;
  totalMinutes: number;
  uniqueArtists: number;
}

export interface SourceBreakdownItem {
  source: MusicSource;
  label: string;
  playCount: number;
  totalMinutes: number;
  sharePercent: number;
}

export interface ListeningPersona {
  id: 'night_owl' | 'morning_commuter' | 'afternoon_wanderer' | 'all_day_explorer';
  title: string;
  subtitle: string;
  peakWindowLabel: string;
  badgeShape: 'Arch' | 'Sunny' | 'Clover8Leaf' | 'Cookie12Sided';
}

export interface MusicReport {
  totalPlays: number;
  totalMs: number;
  totalMinutes: number;
  totalHours: number;
  uniqueTracks: number;
  uniqueArtists: number;
  uniqueAlbums: number;
  activeDays: number;
  longestStreakDays: number;
  avgDailyMinutes: number;
  skipRatePercent: number;
  lateNightRatioPercent: number;
  discoveryRatePercent: number;
  dateSpan: { start: number; end: number } | null;
  topTracks: RankedEntity[];
  topArtists: RankedEntity[];
  topAlbums: RankedEntity[];
  hourlyDistribution: HourlyBucket[];
  weekdayDistribution: WeekdayBucket[];
  monthlyTrend: MonthlyBucket[];
  sourceBreakdown: SourceBreakdownItem[];
  fidelity: ReportFidelity;
  persona: ListeningPersona;
  highlights: {
    peakHour: number;
    peakHourLabel: string;
    mostIntenseDay: { date: string; minutes: number; plays: number } | null;
    repeatChampion: { trackName: string; artistName: string; playCount: number } | null;
  };
}

export interface ParseMusicResult {
  source: MusicSource;
  detectedFormatLabel: string;
  records: PlayRecord[];
  skippedRows: number;
  warnings: string[];
}
