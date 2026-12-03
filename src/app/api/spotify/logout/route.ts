import { NextResponse } from 'next/server';
import { SPOTIFY_PKCE_COOKIE, SPOTIFY_SESSION_COOKIE } from '@/lib/spotify/serverConfig';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.delete(SPOTIFY_SESSION_COOKIE);
  response.cookies.delete(SPOTIFY_PKCE_COOKIE);
  return response;
}
