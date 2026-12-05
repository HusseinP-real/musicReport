import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ensureAnonymousSession } from '@/lib/netease/anonymous';
import {
  createHandshakeContext,
  NETEASE_QR_CTX_COOKIE,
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

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get('key')?.trim();
  if (!key) {
    return NextResponse.json(
      { error: 'Missing QR key' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const baseUrl = getNeteaseProxyBase();

  try {
    if (baseUrl) {
      const checkRes = await proxyNeteaseGet<{
        code?: number;
        message?: string;
        nickname?: string;
        cookie?: string;
      }>(baseUrl, '/login/qr/check', { key, timestamp: Date.now() });

      const code = checkRes.code ?? 800;
      const authorized = code === 803;

      let sessionToken: string | undefined;
      if (authorized && checkRes.cookie) {
        const musicU = extractMusicU(checkRes.cookie);
        const csrf = extractCookieField(checkRes.cookie, '__csrf');
        const payload: NeteaseSessionCookiePayload = { musicU, csrf };
        sessionToken = sealSessionPayload(payload);
      }

      const response = NextResponse.json(
        {
          code,
          authorized,
          scanned: code === 802,
          nickname: checkRes.nickname,
          message: checkRes.message ?? '',
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );

      if (sessionToken) {
        response.cookies.set(
          NETEASE_SESSION_COOKIE,
          sessionToken,
          buildCookieOptions(30 * 86_400)
        );
      }

      return response;
    }

    const cookieStore = await cookies();
    const sealedCtx = unsealSessionPayload<NeteaseHandshakeContext>(
      cookieStore.get(NETEASE_QR_CTX_COOKIE)?.value
    );
    const ctx: NeteaseHandshakeContext =
      sealedCtx && sealedCtx.qrKey === key
        ? sealedCtx
        : await ensureAnonymousSession({
            ...createHandshakeContext(),
            qrKey: key,
            qrProtocol: 'eapi',
            qrType: 3,
          });

    const pollRes =
      ctx.qrProtocol === 'weapi'
        ? await weapiPost<{ code?: number; message?: string; nickname?: string; cookie?: string }>(
            'https://music.163.com/weapi/login/qrcode/client/login',
            { key, type: 1 },
            { ctx }
          )
        : await eapiPost<{ code?: number; message?: string; nickname?: string; cookie?: string }>(
            '/api/login/qrcode/client/login',
            { key, type: ctx.qrType ?? 3 },
            { ctx }
          );

    const { data, musicU, csrf } = pollRes;
    const code = data.code ?? 800;
    const authorized = code === 803;

    if (authorized && !musicU) {
      return NextResponse.json(
        {
          error: 'NetEase confirmed the scan but returned no login cookie. Please try again.',
          code: 'netease_no_cookie',
        },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    let uid: string | undefined;
    if (authorized && musicU) {
      try {
        const acc = await eapiPost<{
          account?: { id?: number | string };
          profile?: { userId?: number | string };
        }>('/api/nuser/account/get', {}, { musicU, csrf, ctx });
        const resolvedId = acc.data.account?.id ?? acc.data.profile?.userId;
        if (resolvedId) uid = String(resolvedId);
      } catch {
        // Fallback to weapi below
      }
      if (!uid) {
        try {
          const acc = await weapiPost<{
            account?: { id?: number | string };
            profile?: { userId?: number | string };
          }>('https://music.163.com/weapi/nuser/account/get', {}, { musicU, csrf, ctx });
          const resolvedId = acc.data.account?.id ?? acc.data.profile?.userId;
          if (resolvedId) uid = String(resolvedId);
        } catch {
          // Fallback: /api/netease/sync will resolve uid from musicU
        }
      }
    }

    let sessionToken: string | undefined;
    if (authorized && (musicU || csrf || uid)) {
      const payload: NeteaseSessionCookiePayload = {
        uid,
        musicU,
        csrf,
        deviceId: ctx.deviceId,
        clientIp: ctx.clientIp,
      };
      sessionToken = sealSessionPayload(payload);
    }

    const response = NextResponse.json(
      {
        code,
        authorized,
        scanned: code === 802,
        nickname: data.nickname,
        message: data.message ?? '',
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );

    if (sessionToken) {
      response.cookies.set(
        NETEASE_SESSION_COOKIE,
        sessionToken,
        buildCookieOptions(30 * 86_400)
      );
      response.cookies.set(NETEASE_QR_CTX_COOKIE, '', buildCookieOptions(0));
    } else if (code === 801 || code === 802) {
      response.cookies.set(
        NETEASE_QR_CTX_COOKIE,
        sealSessionPayload(ctx),
        buildCookieOptions(600)
      );
    }

    return response;
  } catch (err) {
    if (err instanceof SessionSecretMissingError) {
      // The scan succeeded but the server cannot store the session. Report it
      // explicitly so the client stops polling instead of failing silently.
      return NextResponse.json(
        { error: err.message, code: 'session_secret_missing' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'QR status check failed' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
