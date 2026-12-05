import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  getNeteaseProxyBase,
  NETEASE_SESSION_COOKIE,
  type NeteaseSessionCookiePayload,
} from '@/lib/netease/serverProxy';
import { sealSessionPayload, unsealSessionPayload } from '@/lib/server/sessionCookie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const preferredRegion = 'hkg1';

export async function GET() {
  const cookieStore = await cookies();
  const session = unsealSessionPayload<NeteaseSessionCookiePayload>(
    cookieStore.get(NETEASE_SESSION_COOKIE)?.value
  );

  let sessionSecretConfigured = true;
  try {
    sealSessionPayload({ probe: true });
  } catch {
    sessionSecretConfigured = false;
  }

  return NextResponse.json(
    {
      sessionSecretConfigured,
      qrEnabled: true,
      proxyConfigured: Boolean(getNeteaseProxyBase()),
      hasSession: Boolean(session?.uid || session?.musicU),
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
