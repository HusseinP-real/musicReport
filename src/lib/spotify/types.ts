export type SpotifyTimeRange = 'short_term' | 'medium_term' | 'long_term';

export interface SpotifyRotationItem {
  id: string;
  name: string;
  artistName: string;
  albumName: string;
  artworkUrl: string | null;
  bgColor: string | null;
}

export interface SpotifyLiveSnapshot {
  syncedAt: number;
  displayName: string;
  /** Profile picture from the Spotify account (https CDN URL). */
  avatarUrl?: string | null;
  product: 'premium' | 'free';
  country: string;
  timeRange: SpotifyTimeRange;
  savedTracksCount: number;
  topTracks: SpotifyRotationItem[];
  topGenres: { name: string; count: number }[];
  isPreview?: boolean;
}
