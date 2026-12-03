import { NextResponse } from 'next/server';
import {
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

      if (authorized && checkRes.cookie) {
        const musicU = extractMusicU(checkRes.cookie);
        const payload: NeteaseSessionCookiePayload = {
          musicU,
          rawCookie: checkRes.cookie,
        };
        response.cookies.set(
          NETEASE_SESSION_COOKIE,
          sealSessionPayload(payload),
          buildCookieOptions(30 * 86_400)
        );
      }

      return response;
    }

    // Built-in weapi QR polling
    const { data, musicU, mergedCookie } = await weapiPost<{
      code?: number;
      message?: string;
      nickname?: string;
    }>('https://music.163.com/weapi/login/qrcode/client/login', {
      key,
      type: 1,
    });

    const code = data.code ?? 800;
    const authorized = code === 803;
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

    if (authorized && (musicU || mergedCookie)) {
      const payload: NeteaseSessionCookiePayload = {
        musicU,
        rawCookie: mergedCookie,
      };
      response.cookies.set(
        NETEASE_SESSION_COOKIE,
        sealSessionPayload(payload),
        buildCookieOptions(30 * 86_400)
      );
    }

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'QR status check failed' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
