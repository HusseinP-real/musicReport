import { seedFromString } from '@/design/palette';
import { artworkKey, type ArtworkEntry, type ArtworkPatch } from '@/lib/music/artwork';
import type { PlayRecord } from '@/lib/music/types';
import type { SpotifyLiveSnapshot, SpotifyRotationItem, SpotifyTimeRange } from './types';

function hslToHex(h: number, sPercent: number, lPercent: number): string {
  const s = sPercent / 100;
  const l = lPercent / 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function colorHexFromLabel(label: string): string {
  const seed = seedFromString(label || 'MusicReport');
  return hslToHex(seed.h, 42, 28);
}

export interface SpotifyImageRaw {
  url?: string;
  width?: number;
  height?: number;
}

export interface SpotifyArtistMinimalRaw {
  id?: string;
  name?: string;
}

export interface SpotifyTrackRaw {
  id?: string;
  name?: string;
  duration_ms?: number;
  artists?: SpotifyArtistMinimalRaw[];
  album?: {
    id?: string;
    name?: string;
    images?: SpotifyImageRaw[];
  };
}

export interface SpotifyRecentPlayItemRaw {
  track?: SpotifyTrackRaw;
  played_at?: string;
}

export interface SpotifyArtistRaw {
  id?: string;
  name?: string;
  genres?: string[];
  images?: SpotifyImageRaw[];
}

/** Pick a ~300px image (Spotify lists images largest first). */
export function pickSpotifyImage(images?: SpotifyImageRaw[]): string | null {
  if (!Array.isArray(images) || images.length === 0) return null;
  const sized = images.filter((img) => typeof img.url === 'string' && img.url);
  const mid = sized.find((img) => (img.width ?? 0) >= 200 && (img.width ?? 0) <= 400);
  return (mid ?? sized[0])?.url ?? null;
}

export interface SpotifyUserProfileRaw {
  id?: string;
  display_name?: string;
  country?: string;
  product?: string;
  images?: SpotifyImageRaw[];
}

export interface RawSpotifySyncPayload {
  profile: SpotifyUserProfileRaw;
  recentlyPlayed: SpotifyRecentPlayItemRaw[];
  topTracks: SpotifyTrackRaw[];
  topArtists: SpotifyArtistRaw[];
  savedTracksTotal: number;
  /** Full artist objects (with images) for artists in recentlyPlayed, if fetched. */
  artistDetails?: SpotifyArtistRaw[];
}

export function transformSpotifyPayload(
  payload: RawSpotifySyncPayload,
  timeRange: SpotifyTimeRange,
  now = Date.now()
): { snapshot: SpotifyLiveSnapshot; records: PlayRecord[]; artwork: ArtworkPatch } {
  const records: PlayRecord[] = [];
  const artwork: Required<ArtworkPatch> = { artists: {}, albums: {}, tracks: {} };
  const entry = (url: string | null): ArtworkEntry | null =>
    url ? { url, origin: 'spotify', checkedAt: now } : null;

  const artistImageById = new Map<string, string>();
  for (const artist of [...(payload.artistDetails ?? []), ...payload.topArtists]) {
    const url = pickSpotifyImage(artist.images);
    if (!url) continue;
    if (artist.id) artistImageById.set(artist.id, url);
    const name = artist.name?.trim();
    if (name) artwork.artists[artworkKey('artist', name)] = entry(url)!;
  }
  const fallbackRotation: SpotifyRotationItem[] = [];
  const seenFallbackIds = new Set<string>();

  payload.recentlyPlayed.forEach((item, idx) => {
    const track = item.track;
    const name = track?.name?.trim();
    if (!name) return;

    const artistName =
      track?.artists
        ?.map((a) => a.name?.trim())
        .filter((x): x is string => Boolean(x))
        .join(', ') || 'Unknown Artist';
    const albumName = track?.album?.name?.trim() || name;
    const msPlayed =
      typeof track?.duration_ms === 'number' && track.duration_ms > 0
        ? track.duration_ms
        : 210_000;
    const parsedTime = item.played_at ? Date.parse(item.played_at) : NaN;
    const playedAt = Number.isNaN(parsedTime) ? now - idx * 240_000 : parsedTime;
    const trackId = track?.id || `recent_${idx}_${name}`;

    const cover = entry(pickSpotifyImage(track?.album?.images));
    if (cover) {
      artwork.tracks[artworkKey('track', name, artistName)] = cover;
      artwork.albums[artworkKey('album', albumName, artistName)] = cover;
    }
    // Multi-artist credits ("A, B") show the primary artist's photo.
    const primaryId = track?.artists?.[0]?.id;
    const primaryPhoto = entry(primaryId ? artistImageById.get(primaryId) ?? null : null);
    if (primaryPhoto && !artwork.artists[artistName]) {
      artwork.artists[artworkKey('artist', artistName)] = primaryPhoto;
    }

    records.push({
      id: `sp_live_${trackId}_${playedAt}`,
      trackName: name,
      artistName,
      albumName,
      playedAt,
      msPlayed,
      source: 'spotify',
      skipped: false,
      datasetId: 'live_spotify',
    });

    if (!seenFallbackIds.has(trackId)) {
      seenFallbackIds.add(trackId);
      fallbackRotation.push({
        id: trackId,
        name,
        artistName,
        albumName,
        artworkUrl: track?.album?.images?.[0]?.url ?? null,
        bgColor: colorHexFromLabel(`${name}:${artistName}`),
      });
    }
  });

  const topTracksSource = payload.topTracks.length > 0 ? payload.topTracks : [];
  const topTracks: SpotifyRotationItem[] =
    topTracksSource.length > 0
      ? topTracksSource.slice(0, 12).map((track, idx) => {
          const name = track.name?.trim() || `Track ${idx + 1}`;
          const artistName =
            track.artists
              ?.map((a) => a.name?.trim())
              .filter((x): x is string => Boolean(x))
              .join(', ') || 'Spotify';
          return {
            id: track.id || `sp_top_${idx}`,
            name,
            artistName,
            albumName: track.album?.name?.trim() || name,
            artworkUrl: track.album?.images?.[0]?.url ?? null,
            bgColor: colorHexFromLabel(`${name}:${artistName}`),
          };
        })
      : fallbackRotation.slice(0, 12);

  const genreCounts = new Map<string, number>();
  for (const artist of payload.topArtists) {
    if (!Array.isArray(artist.genres)) continue;
    for (const genre of artist.genres) {
      const clean = genre.trim();
      if (!clean) continue;
      genreCounts.set(clean, (genreCounts.get(clean) ?? 0) + 1);
    }
  }

  const topGenres = Array.from(genreCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    snapshot: {
      syncedAt: now,
      displayName: payload.profile.display_name?.trim() || payload.profile.id || 'Spotify Listener',
      avatarUrl: pickSpotifyImage(payload.profile.images),
      product: payload.profile.product === 'premium' ? 'premium' : 'free',
      country: payload.profile.country?.trim() || 'US',
      timeRange,
      savedTracksCount: Math.max(0, payload.savedTracksTotal || 0),
      topTracks,
      topGenres,
      isPreview: false,
    },
    records,
    artwork,
  };
}

const SPOTIFY_DEDUPE_WINDOW_MS = 60_000;

export function mergeSpotifyLiveRecords(
  existing: PlayRecord[],
  incoming: PlayRecord[]
): { merged: PlayRecord[]; addedCount: number } {
  const newOnes: PlayRecord[] = [];

  for (const inc of incoming) {
    const isDuplicate = existing.some(
      (ex) =>
        ex.source === 'spotify' &&
        ex.trackName === inc.trackName &&
        ex.artistName === inc.artistName &&
        Math.abs(ex.playedAt - inc.playedAt) <= SPOTIFY_DEDUPE_WINDOW_MS
    );
    if (!isDuplicate) {
      newOnes.push(inc);
    }
  }

  const merged = [...newOnes, ...existing].sort((a, b) => b.playedAt - a.playedAt);
  return { merged, addedCount: newOnes.length };
}
