export interface AppleMusicArtwork {
  url?: string;
  width?: number;
  height?: number;
  bgColor?: string;
  textColor1?: string;
}

export interface AppleMusicRawResource {
  id?: string;
  type?: string;
  attributes?: {
    name?: string;
    artistName?: string;
    albumName?: string;
    durationInMillis?: number;
    genreNames?: string[];
    artwork?: AppleMusicArtwork;
    lastPlayedDate?: string;
    playParams?: {
      id?: string;
      kind?: string;
    };
  };
}

export interface AppleMusicTrackItem {
  id: string;
  name: string;
  artistName: string;
  albumName: string;
  durationMs: number;
  artworkUrl: string | null;
  bgColor: string | null;
  genres: string[];
  /** Real play time when MusicKit provides one; `null` when only the order is known. */
  playedAt: number | null;
}

export interface AppleMusicRotationItem {
  id: string;
  type: string;
  name: string;
  artistName: string;
  artworkUrl: string | null;
  bgColor: string | null;
}

export interface AppleMusicLiveSnapshot {
  syncedAt: number;
  storefront: string;
  recentTracks: AppleMusicTrackItem[];
  heavyRotation: AppleMusicRotationItem[];
  recentlyAdded: AppleMusicRotationItem[];
  libraryStats: {
    songCount: number;
    topGenres: { name: string; count: number }[];
  };
}

export interface AppleMusicTokenResponse {
  configured: boolean;
  developerToken?: string;
  expiresAt?: number;
  source?: 'server_signing' | 'static_env' | 'remote_endpoint';
  missing?: string[];
  error?: string;
}
