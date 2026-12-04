import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  buildCookieOptions,
  sealSessionPayload,
  unsealSessionPayload,
} from '@/lib/server/sessionCookie';
import {
  getSpotifyServerCredentials,
  normalizeSpotifyTimeRange,
  SPOTIFY_SESSION_COOKIE,
  type SpotifyErrorCode,
  type SpotifySessionCookiePayload,
} from '@/lib/spotify/serverConfig';
import {
  transformSpotifyPayload,
  type SpotifyArtistRaw,
  type SpotifyRecentPlayItemRaw,
  type SpotifyTrackRaw,
  type SpotifyUserProfileRaw,
} from '@/lib/spotify/transform';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function fetchSpotifyJson<T>(url: string, accessToken: string): Promise<{ status: number; data: T | null }> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    return { status: res.status, data: null };
  }
  const data = (await res.json()) as T;
  return { status: res.status, data };
}

function errorResponse(code: SpotifyErrorCode, message: string, status: number, clearSession = false) {
  const response = NextResponse.json(
    { error: message, code },
    { status, headers: { 'Cache-Control': 'no-store' } }
  );
  if (clearSession) response.cookies.delete(SPOTIFY_SESSION_COOKIE);
  return response;
}

export async function POST(request: Request) {
  let body: { timeRange?: string; accessToken?: string } = {};
  try {
    body = (await request.json()) as { timeRange?: string; accessToken?: string };
  } catch {
    body = {};
  }

  const timeRange = normalizeSpotifyTimeRange(body.timeRange);
  const manualToken = body.accessToken?.trim();

  const cookieStore = await cookies();
  let session = unsealSessionPayload<SpotifySessionCookiePayload>(
    cookieStore.get(SPOTIFY_SESSION_COOKIE)?.value
  );
  let refreshedSession: SpotifySessionCookiePayload | null = null;

  let token = manualToken || session?.accessToken || '';

  if (!manualToken && session && Date.now() >= session.expiresAt - 60_000 && session.refreshToken) {
    const { clientId, clientSecret } = getSpotifyServerCredentials();
    if (clientId) {
      const refreshBody = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: session.refreshToken,
        client_id: clientId,
      });
      if (clientSecret) refreshBody.set('client_secret', clientSecret);

      const refreshRes = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: refreshBody.toString(),
        cache: 'no-store',
      });
      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
        };
        if (refreshed.access_token) {
          refreshedSession = {
            accessToken: refreshed.access_token,
            refreshToken: refreshed.refresh_token || session.refreshToken,
            expiresAt: Date.now() + (refreshed.expires_in ?? 3600) * 1000,
          };
          session = refreshedSession;
          token = refreshed.access_token;
        }
      }
    }
  }

  if (!token) {
    return errorResponse('session_expired', 'Spotify session is missing. Please sign in again.', 401, true);
  }

  let meRes: { status: number; data: SpotifyUserProfileRaw | null };
  try {
    meRes = await fetchSpotifyJson<SpotifyUserProfileRaw>('https://api.spotify.com/v1/me', token);
  } catch {
    return errorResponse('spotify_unavailable', 'Could not reach Spotify. Please try again.', 502);
  }
  if (meRes.status === 401) {
    return errorResponse('session_expired', 'Spotify session expired. Please sign in again.', 401, !manualToken);
  }
  if (meRes.status === 403) {
    // Development-mode apps reject accounts that aren't on the app's user allowlist.
    return errorResponse(
      'not_allowlisted',
      'This Spotify account is not on the app allowlist yet.',
      403,
      !manualToken
    );
  }
  if (meRes.status === 429) {
    return errorResponse('rate_limited', 'Spotify rate limit reached. Please try again in a minute.', 429);
  }
  if (!meRes.data) {
    return errorResponse('spotify_unavailable', `Spotify API error (HTTP ${meRes.status}).`, 502);
  }

  const [recentRes, topTracksRes, topArtistsRes, savedRes] = await Promise.allSettled([
    fetchSpotifyJson<{ items?: SpotifyRecentPlayItemRaw[] }>(
      'https://api.spotify.com/v1/me/player/recently-played?limit=50',
      token
    ),
    fetchSpotifyJson<{ items?: SpotifyTrackRaw[] }>(
      `https://api.spotify.com/v1/me/top/tracks?time_range=${timeRange}&limit=20`,
      token
    ),
    fetchSpotifyJson<{ items?: SpotifyArtistRaw[] }>(
      `https://api.spotify.com/v1/me/top/artists?time_range=${timeRange}&limit=20`,
      token
    ),
    fetchSpotifyJson<{ total?: number }>('https://api.spotify.com/v1/me/tracks?limit=1', token),
  ]);

  const recentlyPlayed =
    recentRes.status === 'fulfilled' ? recentRes.value.data?.items ?? [] : [];
  const topTracks =
    topTracksRes.status === 'fulfilled' ? topTracksRes.value.data?.items ?? [] : [];
  const topArtists =
    topArtistsRes.status === 'fulfilled' ? topArtistsRes.value.data?.items ?? [] : [];
  const savedTracksTotal =
    savedRes.status === 'fulfilled' ? savedRes.value.data?.total ?? 0 : 0;

  // Artist photos for the artists the user actually played (one batch call, best effort).
  const artistIds = Array.from(
    new Set(
      recentlyPlayed
        .map((item) => item.track?.artists?.[0]?.id)
        .filter((id): id is string => typeof id === 'string' && /^[A-Za-z0-9]{10,40}$/.test(id))
    )
  ).slice(0, 50);
  const artistDetails =
    artistIds.length > 0
      ? await fetchSpotifyJson<{ artists?: SpotifyArtistRaw[] }>(
          `https://api.spotify.com/v1/artists?ids=${artistIds.join(',')}`,
          token
        )
          .then((r) => r.data?.artists?.filter(Boolean) ?? [])
          .catch(() => [])
      : [];

  const { snapshot, records, artwork } = transformSpotifyPayload(
    {
      profile: meRes.data,
      recentlyPlayed,
      topTracks,
      topArtists,
      savedTracksTotal,
      artistDetails,
    },
    timeRange
  );

  const response = NextResponse.json(
    { snapshot, records, artwork },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );

  if (refreshedSession) {
    try {
      response.cookies.set(
        SPOTIFY_SESSION_COOKIE,
        sealSessionPayload(refreshedSession),
        buildCookieOptions(30 * 86_400)
      );
    } catch {
      // Session secret misconfigured: still return the synced data, just don't persist the refresh.
    }
  }

  return response;
}
