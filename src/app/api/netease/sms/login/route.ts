import { NextResponse } from 'next/server';
import {
  extractCookieField,
  extractMusicU,
  getNeteaseProxyBase,
  NETEASE_SESSION_COOKIE,
  proxyNeteaseGet,
  type NeteaseSessionCookiePayload,
} from '@/lib/netease/serverProxy';
import { weapiPost } from '@/lib/netease/weapi';
import { buildCookieOptions, sealSessionPayload } from '@/lib/server/sessionCookie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Run next to NetEase: Vercel's default US region is a frequent risk-control trigger.
export const preferredRegion = 'hkg1';

export async function POST(request: Request) {
  let body: { phone?: string; captcha?: string; countrycode?: string } = {};
  try {
    body = (await request.json()) as { phone?: string; captcha?: string; countrycode?: string };
  } catch {
    body = {};
  }

  const phone = body.phone?.replace(/\D/g, '') ?? '';
  const captcha = body.captcha?.trim() ?? '';
  const countrycode = body.countrycode?.replace(/\D/g, '') || '86';

  if (phone.length < 6 || !captcha) {
    return NextResponse.json(
      { error: 'Phone number and verification code are required.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const baseUrl = getNeteaseProxyBase();

  try {
    if (baseUrl) {
      const loginRes = await proxyNeteaseGet<{
        code?: number;
        message?: string;
        cookie?: string;
        account?: { id?: number | string };
      }>(baseUrl, '/login/cellphone', {
        phone,
        captcha,
        countrycode,
        timestamp: Date.now(),
      });

      if (loginRes.code !== 200) {
        return NextResponse.json(
          { error: loginRes.message || `SMS login failed (code ${loginRes.code})` },
          { status: 401, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const uid = loginRes.account?.id ? String(loginRes.account.id) : undefined;
      const musicU = extractMusicU(loginRes.cookie);
      const csrf = extractCookieField(loginRes.cookie, '__csrf');
      const payload: NeteaseSessionCookiePayload = { uid, musicU, csrf };
      const sessionToken = sealSessionPayload(payload);

      const response = NextResponse.json(
        { ok: true, uid },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
      response.cookies.set(
        NETEASE_SESSION_COOKIE,
        sessionToken,
        buildCookieOptions(30 * 86_400)
      );
      return response;
    }

    const { data, musicU, csrf } = await weapiPost<{
      code?: number;
      message?: string;
      account?: { id?: number | string };
    }>('https://music.163.com/weapi/w/login/cellphone', {
      type: '1',
      https: 'true',
      phone,
      countrycode,
      captcha,
      remember: 'true',
      secureCaptcha: '',
    });

    if (data.code !== 200) {
      return NextResponse.json(
        { error: data.message || `SMS login failed (code ${data.code})` },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const uid = data.account?.id ? String(data.account.id) : undefined;
    const payload: NeteaseSessionCookiePayload = { uid, musicU, csrf };
    const sessionToken = sealSessionPayload(payload);

    const response = NextResponse.json(
      { ok: true, uid },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
    response.cookies.set(
      NETEASE_SESSION_COOKIE,
      sessionToken,
      buildCookieOptions(30 * 86_400)
    );
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'NetEase SMS login failed' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
