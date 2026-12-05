import { NextResponse } from 'next/server';
import { NETEASE_QR_CTX_COOKIE, NETEASE_SMS_CTX_COOKIE } from '@/lib/netease/device';
import { NETEASE_SESSION_COOKIE } from '@/lib/netease/serverProxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const preferredRegion = 'hkg1';

export async function POST() {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.delete(NETEASE_SESSION_COOKIE);
  response.cookies.delete(NETEASE_QR_CTX_COOKIE);
  response.cookies.delete(NETEASE_SMS_CTX_COOKIE);
  return response;
}
