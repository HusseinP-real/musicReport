import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ensureAnonymousSession } from '@/lib/netease/anonymous';
import {
  createHandshakeContext,
  NETEASE_LOGIN_CTX_COOKIE,
  type NeteaseHandshakeContext,
} from '@/lib/netease/device';
import { eapiPost } from '@/lib/netease/eapi';
import { getNeteaseProxyBase, proxyNeteaseGet } from '@/lib/netease/serverProxy';
import { weapiPost } from '@/lib/netease/weapi';
import {
  buildCookieOptions,
  sealSessionPayload,
  SessionSecretMissingError,
  unsealSessionPayload,
} from '@/lib/server/sessionCookie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Run next to NetEase: Vercel's default US region is a frequent risk-control trigger.
export const preferredRegion = 'hkg1';

export async function POST(request: Request) {
  let body: { phone?: string; ctcode?: string } = {};
  try {
    body = (await request.json()) as { phone?: string; ctcode?: string };
  } catch {
    body = {};
  }

  const phone = body.phone?.replace(/\D/g, '') ?? '';
  const ctcode = body.ctcode?.replace(/\D/g, '') || '86';
  if (phone.length < 6) {
    return NextResponse.json(
      { error: 'Invalid phone number' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const baseUrl = getNeteaseProxyBase();

  try {
    sealSessionPayload({ probe: true });

    if (baseUrl) {
      const res = await proxyNeteaseGet<{ code?: number; message?: string }>(
        baseUrl,
        '/captcha/sent',
        { phone, ctcode, timestamp: Date.now() }
      );
      if (res.code !== 200) {
        return NextResponse.json(
          { error: res.message || `SMS failed (code ${res.code})` },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      return NextResponse.json({ ok: true }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    }

    const cookieStore = await cookies();
    const existingCtx = unsealSessionPayload<NeteaseHandshakeContext>(
      cookieStore.get(NETEASE_LOGIN_CTX_COOKIE)?.value
    );
    const ctx = await ensureAnonymousSession(existingCtx ?? createHandshakeContext());

    let data: { code?: number; message?: string } = {};
    try {
      const res = await eapiPost<{ code?: number; message?: string }>(
        '/api/sms/captcha/sent',
        { cellphone: phone, ctcode },
        { ctx }
      );
      data = res.data;
    } catch {
      data = {};
    }

    if (data.code !== 200) {
      const weRes = await weapiPost<{ code?: number; message?: string }>(
        'https://music.163.com/weapi/sms/captcha/sent',
        { cellphone: phone, ctcode },
        { ctx }
      );
      data = weRes.data;
    }

    if (data.code !== 200) {
      return NextResponse.json(
        { error: data.message || `SMS failed (code ${data.code})` },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const response = NextResponse.json(
      { ok: true },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
    response.cookies.set(
      NETEASE_LOGIN_CTX_COOKIE,
      sealSessionPayload(ctx),
      buildCookieOptions(600)
    );
    return response;
  } catch (err) {
    if (err instanceof SessionSecretMissingError) {
      return NextResponse.json(
        { error: err.message, code: 'session_secret_missing' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to send SMS' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
