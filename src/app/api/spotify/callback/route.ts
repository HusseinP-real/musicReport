import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  buildCookieOptions,
  sealSessionPayload,
  unsealSessionPayload,
} from '@/lib/server/sessionCookie';
import {
  getSpotifyServerCredentials,
  SPOTIFY_PKCE_COOKIE,
  SPOTIFY_SESSION_COOKIE,
  type SpotifyPkceCookiePayload,
  type SpotifySessionCookiePayload,
} from '@/lib/spotify/serverConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const error = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  if (error) {
    return NextResponse.redirect(
      new URL(`/import?spotify_error=${encodeURIComponent(error)}#spotify`, url.origin)
    );
  }

  const cookieStore = await cookies();
  const pkce = unsealSessionPayload<SpotifyPkceCookiePayload>(
    cookieStore.get(SPOTIFY_PKCE_COOKIE)?.value
  );

  if (!code || !state || !pkce || pkce.state !== state) {
    return NextResponse.redirect(new URL('/import?spotify_error=invalid_state#spotify', url.origin));
  }

  const { clientId, clientSecret } = getSpotifyServerCredentials();
  if (!clientId) {
    return NextResponse.redirect(new URL('/import?spotify_error=not_configured#spotify', url.origin));
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: pkce.redirectUri,
    client_id: clientId,
    code_verifier: pkce.codeVerifier,
  });
  if (clientSecret) {
    body.set('client_secret', clientSecret);
  }

  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(
      new URL('/import?spotify_error=token_exchange_failed#spotify', url.origin)
    );
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  if (!tokenJson.access_token) {
    return NextResponse.redirect(
      new URL('/import?spotify_error=token_exchange_failed#spotify', url.origin)
    );
  }

  const sessionPayload: SpotifySessionCookiePayload = {
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token,
    expiresAt: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
  };

  const successUrl = new URL(
    `/import?spotify_sync=1&range=${encodeURIComponent(pkce.timeRange)}#spotify`,
    url.origin
  );
  let sealedSession: string;
  try {
    sealedSession = sealSessionPayload(sessionPayload);
  } catch {
    return NextResponse.redirect(
      new URL('/import?spotify_error=session_secret_missing#spotify', url.origin)
    );
  }

  const response = NextResponse.redirect(successUrl);
  response.cookies.delete(SPOTIFY_PKCE_COOKIE);
  response.cookies.set(SPOTIFY_SESSION_COOKIE, sealedSession, buildCookieOptions(30 * 86_400));
  return response;
}
