import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ensureAnonymousSession } from '@/lib/netease/anonymous';
import {
  createHandshakeContext,
  NETEASE_LOGIN_CTX_COOKIE,
  type NeteaseHandshakeContext,
} from '@/lib/netease/device';
import { eapiPost } from '@/lib/netease/eapi';
import {
  extractCookieField,
  extractMusicU,
  getNeteaseProxyBase,
  NETEASE_SESSION_COOKIE,
  proxyNeteaseGet,
  type NeteaseSessionCookiePayload,
} from '@/lib/netease/serverProxy';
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

interface CellphoneLoginResponse {
  code?: number;
  message?: string;
  account?: { id?: number | string };
  token?: string;
  cookie?: string;
}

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

    const cookieStore = await cookies();
    const existingCtx = unsealSessionPayload<NeteaseHandshakeContext>(
      cookieStore.get(NETEASE_LOGIN_CTX_COOKIE)?.value
    );
    const ctx = await ensureAnonymousSession(existingCtx ?? createHandshakeContext());

    let data: CellphoneLoginResponse = {};
    let musicU: string | undefined;
    let csrf: string | undefined;

    try {
      const res = await eapiPost<CellphoneLoginResponse>(
        '/api/w/login/cellphone',
        {
          phone,
          countrycode,
          captcha,
          rememberLogin: 'true',
          type: '1',
          https: 'true',
        },
        { ctx }
      );
      data = res.data;
      musicU = res.musicU;
      csrf = res.csrf;
    } catch {
      data = {};
    }

    // Do not double-submit an invalid verification code (503).
    if (data.code !== 200 && data.code !== 503) {
      const weRes = await weapiPost<CellphoneLoginResponse>(
        'https://music.163.com/weapi/w/login/cellphone',
        {
          type: '1',
          https: 'true',
          phone,
          countrycode,
          captcha,
          remember: 'true',
          secureCaptcha: '',
        },
        { ctx }
      );
      data = weRes.data;
      musicU = weRes.musicU;
      csrf = weRes.csrf;
    }

    if (data.code !== 200) {
      return NextResponse.json(
        { error: data.message || `SMS login failed (code ${data.code})` },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const uid = data.account?.id ? String(data.account.id) : undefined;
    if (!musicU && !uid) {
      return NextResponse.json(
        { error: 'NetEase SMS login succeeded without a session cookie. Please try again.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const payload: NeteaseSessionCookiePayload = {
      uid,
      musicU,
      csrf,
      deviceId: ctx.deviceId,
      clientIp: ctx.clientIp,
    };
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
    response.cookies.set(NETEASE_LOGIN_CTX_COOKIE, '', buildCookieOptions(0));
    return response;
  } catch (err) {
    if (err instanceof SessionSecretMissingError) {
      return NextResponse.json(
        { error: err.message, code: 'session_secret_missing' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'NetEase SMS login failed' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
