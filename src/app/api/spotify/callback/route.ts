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
  getRequestOrigin,
} from '@/lib/spotify/serverConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getRequestOrigin(request);
  const error = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  if (error) {
    // Spotify sends "access_denied" when the user clicks Cancel; anything else is unexpected.
    const code = error === 'access_denied' ? 'access_denied' : 'token_exchange_failed';
    return NextResponse.redirect(new URL(`/app/import?spotify_error=${code}#spotify`, origin));
  }

  const cookieStore = await cookies();
  const pkce = unsealSessionPayload<SpotifyPkceCookiePayload>(
    cookieStore.get(SPOTIFY_PKCE_COOKIE)?.value
  );

  if (!code || !state || !pkce || pkce.state !== state) {
    return NextResponse.redirect(new URL('/app/import?spotify_error=invalid_state#spotify', origin));
  }

  const { clientId, clientSecret } = getSpotifyServerCredentials();
  if (!clientId) {
    return NextResponse.redirect(new URL('/app/import?spotify_error=not_configured#spotify', origin));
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
    const detail = await tokenRes.text().catch(() => '');
    console.error(`[spotify] token exchange failed (${tokenRes.status}): ${detail.slice(0, 300)}`);
    const response = NextResponse.redirect(
      new URL('/app/import?spotify_error=token_exchange_failed#spotify', origin)
    );
    response.cookies.delete(SPOTIFY_PKCE_COOKIE);
    return response;
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };

  if (!tokenJson.access_token) {
    return NextResponse.redirect(
      new URL('/app/import?spotify_error=token_exchange_failed#spotify', origin)
    );
  }

  const sessionPayload: SpotifySessionCookiePayload = {
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token,
    expiresAt: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
  };

  const successUrl = new URL(
    `/app/import?spotify_sync=1&range=${encodeURIComponent(pkce.timeRange)}#spotify`,
    origin
  );
  let sealedSession: string;
  try {
    sealedSession = sealSessionPayload(sessionPayload);
  } catch {
    return NextResponse.redirect(
      new URL('/app/import?spotify_error=session_secret_missing#spotify', origin)
    );
  }

  const response = NextResponse.redirect(successUrl);
  response.cookies.delete(SPOTIFY_PKCE_COOKIE);
  response.cookies.set(SPOTIFY_SESSION_COOKIE, sealedSession, buildCookieOptions(30 * 86_400));
  return response;
}
