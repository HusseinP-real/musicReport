export type MusicSource = 'spotify' | 'apple_music' | 'netease' | 'custom';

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
