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

/**
 * The origin the browser actually used. `request.url` can't be trusted for this:
 * the Next dev server reports its own configured host (e.g. "localhost") whatever
 * Host the browser sent, and proxies may rewrite it.
 */
export function getRequestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = (request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host)
    .split(',')[0]
    .trim();
  const proto = (request.headers.get('x-forwarded-proto') || url.protocol.replace(':', ''))
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

/**
 * The redirect URI must be registered in the Spotify dashboard *and* live on the
 * same origin the login started from (the PKCE cookie is host-scoped). A configured
 * URI is used only when it matches the request origin, so a localhost value left
 * in production env vars can't break sign-in.
 */
export function resolveSpotifyRedirectUri(requestOrigin: string): string {
  const configured = (
    process.env.SPOTIFY_REDIRECT_URI ||
    process.env.NEXT_PUBLIC_SPOTIFY_REDIRECT_URI ||
    ''
  ).trim();
  if (configured) {
    try {
      if (new URL(configured).origin === requestOrigin) return configured;
    } catch {
      // Malformed value: fall through to the derived URI.
    }
  }
  return `${requestOrigin}/api/spotify/callback`;
}

/** Error codes shared by the OAuth routes, the sync route and the UI. */
export type SpotifyErrorCode =
  | 'access_denied'
  | 'invalid_state'
  | 'token_exchange_failed'
  | 'not_configured'
  | 'session_secret_missing'
  | 'session_expired'
  | 'not_allowlisted'
  | 'rate_limited'
  | 'spotify_unavailable';

export function normalizeSpotifyTimeRange(raw: string | null | undefined): SpotifyTimeRange {
  if (raw === 'medium_term' || raw === 'long_term') return raw;
  return 'short_term';
}
