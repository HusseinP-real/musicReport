import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { unsealSessionPayload } from '@/lib/server/sessionCookie';
import {
  getSpotifyServerCredentials,
  resolveSpotifyRedirectUri,
  SPOTIFY_SESSION_COOKIE,
  type SpotifySessionCookiePayload,
  getRequestOrigin,
} from '@/lib/spotify/serverConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { clientId } = getSpotifyServerCredentials();
  const origin = getRequestOrigin(request);
  const redirectUri = resolveSpotifyRedirectUri(origin);

  const cookieStore = await cookies();
  const sealedSession = cookieStore.get(SPOTIFY_SESSION_COOKIE)?.value;
  const session = unsealSessionPayload<SpotifySessionCookiePayload>(sealedSession);

  return NextResponse.json(
    {
      configured: Boolean(clientId),
      hasSession: Boolean(session?.accessToken || session?.refreshToken),
      redirectUri,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
