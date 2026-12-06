import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { buildCookieOptions, sealSessionPayload } from '@/lib/server/sessionCookie';
import {
  getSpotifyServerCredentials,
  normalizeSpotifyTimeRange,
  resolveSpotifyRedirectUri,
  SPOTIFY_PKCE_COOKIE,
  type SpotifyPkceCookiePayload,
  getRequestOrigin,
} from '@/lib/spotify/serverConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SPOTIFY_SCOPES = [
  'user-read-private',
  'user-read-recently-played',
  'user-top-read',
  'user-library-read',
].join(' ');

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getRequestOrigin(request);

  // Spotify no longer accepts "localhost" redirect URIs (only the 127.0.0.1 loopback).
  // Restart the flow on 127.0.0.1 so the PKCE cookie and callback share a host.
  const originUrl = new URL(origin);
  if (originUrl.hostname === 'localhost') {
    originUrl.hostname = '127.0.0.1';
    return NextResponse.redirect(new URL(`${url.pathname}${url.search}`, originUrl));
  }

  const { clientId } = getSpotifyServerCredentials();
  const redirectUri = resolveSpotifyRedirectUri(origin);
  const timeRange = normalizeSpotifyTimeRange(url.searchParams.get('timeRange'));

  if (!clientId) {
    return NextResponse.redirect(new URL('/app/import?spotify_error=not_configured#spotify', origin));
  }

  const codeVerifier = randomBytes(48).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  const state = randomBytes(16).toString('hex');

  const pkcePayload: SpotifyPkceCookiePayload = {
    state,
    codeVerifier,
    redirectUri,
    timeRange,
  };

  const authorizeUrl = new URL('https://accounts.spotify.com/authorize');
  authorizeUrl.searchParams.set('client_id', clientId);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('scope', SPOTIFY_SCOPES);
  authorizeUrl.searchParams.set('state', state);
  authorizeUrl.searchParams.set('code_challenge_method', 'S256');
  authorizeUrl.searchParams.set('code_challenge', codeChallenge);

  let sealedPkce: string;
  try {
    sealedPkce = sealSessionPayload(pkcePayload);
  } catch {
    return NextResponse.redirect(
      new URL('/app/import?spotify_error=session_secret_missing#spotify', origin)
    );
  }

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(SPOTIFY_PKCE_COOKIE, sealedPkce, buildCookieOptions(600));
  return response;
}
