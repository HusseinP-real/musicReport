/**
 * Turns a MusicReport into the ordered list of shareable story cards
 * (Figma "Story · 9:16 Set": cover → total time → top artist → top 5 tracks →
 * top 5 albums → persona → platform mix + outro). Pure: no DOM, no fetches.
 */
import type { ArtworkKind } from '@/lib/music/artwork';
import type { MusicReport, MusicSource, ReportFilter } from '@/lib/music/types';

/** Artwork reference: a remote URL when known, else a deterministic shape avatar keyed by `label`. */
export interface ArtRef {
  url: string | null;
  label: string;
}

export interface RankedArt {
  name: string;
  subtitle: string;
  plays: number;
  art: ArtRef;
}

export type StoryTitle =
  | { kind: 'year'; year: number }
  | { kind: 'years'; from: number; to: number }
  | { kind: 'recent'; days: 30 | 90 | 365 };

export type StoryCard =
  | {
      kind: 'cover';
      title: StoryTitle;
      handle: string | null;
      heroArt: ArtRef;
      sources: MusicSource[];
    }
  | {
      kind: 'total';
      hours: number;
      plays: number;
      uniqueTracks: number;
      uniqueArtists: number;
      avgDailyMinutes: number | null;
    }
  | { kind: 'artist'; name: string; minutes: number; plays: number; art: ArtRef }
  | { kind: 'tracks'; items: RankedArt[] }
  | { kind: 'albums'; items: RankedArt[] }
  | {
      kind: 'persona';
      personaId: MusicReport['persona']['id'];
      hourly: number[];
      peakHour: number;
      streakDays: number;
    }
  | { kind: 'personaFallback'; avgTopPlays: number; artists: RankedArt[] }
  | {
      kind: 'mix';
      sources: { source: MusicSource; percent: number }[];
      outroYear: number;
    };

export type StoryCardKind = StoryCard['kind'];

export interface BuildStoryCardsOptions {
  filter: ReportFilter;
  /** Resolves artwork URLs (returns null in demo mode / when unknown). */
  artworkFor: (kind: ArtworkKind, key: string) => string | null;
  /** Display name of the signed-in user, if any. */
  handle: string | null;
  /** "Now" for titles of relative ranges. */
  now: number;
}

function yearOf(ts: number): number {
  return new Date(ts).getFullYear();
}

export function storyTitleFor(report: MusicReport, filter: ReportFilter, now: number): StoryTitle {
  switch (filter.range) {
    case '2026':
      return { kind: 'year', year: 2026 };
    case '30d':
      return { kind: 'recent', days: 30 };
    case '90d':
      return { kind: 'recent', days: 90 };
    case '1y':
      return { kind: 'recent', days: 365 };
    default: {
      if (!report.dateSpan) return { kind: 'year', year: yearOf(now) };
      const from = yearOf(report.dateSpan.start);
      const to = yearOf(report.dateSpan.end);
      return from === to ? { kind: 'year', year: to } : { kind: 'years', from, to };
    }
  }
}

function outroYearFor(title: StoryTitle, now: number): number {
  if (title.kind === 'year') return title.year + 1;
  if (title.kind === 'years') return title.to + 1;
  return yearOf(now) + 1;
}

/** Rounded percentages of the source mix that add up to exactly 100. */
export function sourcePercents(items: { source: MusicSource; playCount: number }[]): { source: MusicSource; percent: number }[] {
  const total = items.reduce((sum, i) => sum + i.playCount, 0);
  if (total <= 0) return [];
  const raw = items.map((i) => ({ source: i.source, exact: (i.playCount / total) * 100 }));
  const floored = raw.map((r) => ({ source: r.source, percent: Math.floor(r.exact), rest: r.exact - Math.floor(r.exact) }));
  let missing = 100 - floored.reduce((sum, r) => sum + r.percent, 0);
  [...floored]
    .sort((a, b) => b.rest - a.rest)
    .forEach((r) => {
      if (missing > 0) {
        r.percent += 1;
        missing -= 1;
      }
    });
  return floored.filter((r) => r.percent > 0).sort((a, b) => b.percent - a.percent).map(({ source, percent }) => ({ source, percent }));
}

export function buildStoryCards(report: MusicReport, options: BuildStoryCardsOptions): StoryCard[] {
  if (report.totalPlays <= 0) return [];
  const { artworkFor, filter, handle, now } = options;
  const title = storyTitleFor(report, filter, now);

  const art = (kind: ArtworkKind, key: string, label: string): ArtRef => ({ url: artworkFor(kind, key), label });
  const ranked = (kind: ArtworkKind, list: MusicReport['topTracks']): RankedArt[] =>
    list.slice(0, 5).map((e) => ({
      name: e.name,
      subtitle: e.subtitle,
      plays: e.playCount,
      art: art(kind, e.key, e.name),
    }));

  const topAlbum = report.topAlbums[0] ?? null;
  const topTrack = report.topTracks[0] ?? null;
  const heroArt: ArtRef = topAlbum
    ? art('album', topAlbum.key, topAlbum.name)
    : topTrack
      ? art('track', topTrack.key, topTrack.name)
      : { url: null, label: 'music' };

  const sources = report.sourceBreakdown.filter((s) => s.playCount > 0).map((s) => s.source);
  const cards: StoryCard[] = [{ kind: 'cover', title, handle, heroArt, sources }];

  cards.push({
    kind: 'total',
    hours: report.totalHours,
    plays: report.totalPlays,
    uniqueTracks: report.uniqueTracks,
    uniqueArtists: report.uniqueArtists,
    avgDailyMinutes: report.fidelity.hasTimeOfDay ? report.avgDailyMinutes : null,
  });

  const topArtist = report.topArtists[0];
  if (topArtist) {
    cards.push({
      kind: 'artist',
      name: topArtist.name,
      minutes: topArtist.totalMinutes,
      plays: topArtist.playCount,
      art: art('artist', topArtist.key, topArtist.name),
    });
  }

  if (report.topTracks.length > 0) cards.push({ kind: 'tracks', items: ranked('track', report.topTracks) });
  if (report.topAlbums.length > 0) cards.push({ kind: 'albums', items: ranked('album', report.topAlbums) });

  if (report.fidelity.hasTimeOfDay) {
    cards.push({
      kind: 'persona',
      personaId: report.persona.id,
      hourly: Array.from({ length: 24 }, (_, h) => report.hourlyDistribution[h]?.totalMinutes ?? 0),
      peakHour: report.highlights.peakHour,
      streakDays: report.longestStreakDays,
    });
  } else if (report.topArtists.length > 0) {
    const top5 = report.topTracks.slice(0, 5);
    const avg = top5.length ? Math.round(top5.reduce((s, t) => s + t.playCount, 0) / top5.length) : 0;
    const artists = report.topArtists.slice(0, 6).map((e) => ({
      name: e.name,
      subtitle: e.subtitle,
      plays: e.playCount,
      art: art('artist', e.key, e.name),
    }));
    cards.push({ kind: 'personaFallback', avgTopPlays: avg, artists });
  }

  cards.push({
    kind: 'mix',
    sources: sourcePercents(report.sourceBreakdown),
    outroYear: outroYearFor(title, now),
  });

  return cards;
}
