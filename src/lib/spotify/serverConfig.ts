import type { SpotifyTimeRange } from './types';

export const SPOTIFY_PKCE_COOKIE = 'mr_spotify_pkce';
export const SPOTIFY_SESSION_COOKIE = 'mr_spotify_session';

export interface SpotifyPkceCookiePayload {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  timeRange: SpotifyTimeRange;
}

export interface SpotifySessionCookiePayload {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

export function getSpotifyServerCredentials() {
  const clientId = (
    process.env.SPOTIFY_CLIENT_ID ||
    process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID ||
    ''
  ).trim();
  const clientSecret = (process.env.SPOTIFY_CLIENT_SECRET || '').trim();
  return { clientId, clientSecret };
}

export function resolveSpotifyRedirectUri(requestOrigin: string): string {
  const configured = (
    process.env.SPOTIFY_REDIRECT_URI ||
    process.env.NEXT_PUBLIC_SPOTIFY_REDIRECT_URI ||
    ''
  ).trim();
  return configured || `${requestOrigin}/api/spotify/callback`;
}

export function normalizeSpotifyTimeRange(raw: string | null | undefined): SpotifyTimeRange {
  if (raw === 'medium_term' || raw === 'long_term') return raw;
  return 'short_term';
}
