import { NextResponse } from 'next/server';
import { NETEASE_SESSION_COOKIE } from '@/lib/netease/serverProxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.delete(NETEASE_SESSION_COOKIE);
  return response;
}
