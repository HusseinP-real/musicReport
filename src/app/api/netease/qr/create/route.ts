import { NextResponse } from 'next/server';
import { ensureAnonymousSession } from '@/lib/netease/anonymous';
import { createHandshakeContext, NETEASE_LOGIN_CTX_COOKIE } from '@/lib/netease/device';
import { eapiPost } from '@/lib/netease/eapi';
import { encodeQrCodeSvgDataUrl } from '@/lib/netease/qrSvg';
import { getNeteaseProxyBase, proxyNeteaseGet } from '@/lib/netease/serverProxy';
import { weapiPost } from '@/lib/netease/weapi';
import {
  buildCookieOptions,
  sealSessionPayload,
  SessionSecretMissingError,
} from '@/lib/server/sessionCookie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Run next to NetEase: Vercel's default US region is a frequent risk-control trigger.
export const preferredRegion = 'hkg1';

export async function POST() {
  const baseUrl = getNeteaseProxyBase();

  try {
    sealSessionPayload({ probe: true });

    if (baseUrl) {
      const keyRes = await proxyNeteaseGet<{ data?: { unikey?: string } }>(
        baseUrl,
        '/login/qr/key',
        { timestamp: Date.now() }
      );
      const key = keyRes.data?.unikey;
      if (!key) {
        throw new Error('Missing QR key from NeteaseCloudMusicApi');
      }

      const createRes = await proxyNeteaseGet<{ data?: { qrimg?: string; qrurl?: string } }>(
        baseUrl,
        '/login/qr/create',
        { key, qrimg: 'true', timestamp: Date.now() }
      );
      const qrimg = createRes.data?.qrimg;
      if (!qrimg) {
        throw new Error('Missing QR image from NeteaseCloudMusicApi');
      }

      return NextResponse.json(
        { key, qrimg, qrUrl: createRes.data?.qrurl },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const ctx = await ensureAnonymousSession(createHandshakeContext());

    let unikey: string | undefined;
    let lastCode: number | undefined;
    let lastMsg: string | undefined;

    try {
      const { data } = await eapiPost<{ code?: number; unikey?: string; message?: string }>(
        '/api/login/qrcode/unikey',
        { type: 3 },
        { ctx }
      );
      unikey = data.unikey;
      lastCode = data.code;
      lastMsg = data.message;
      if (unikey) {
        ctx.qrProtocol = 'eapi';
        ctx.qrType = 3;
      }
    } catch (err) {
      lastMsg = err instanceof Error ? err.message : undefined;
    }

    if (!unikey) {
      const { data } = await weapiPost<{ code?: number; unikey?: string; message?: string }>(
        'https://music.163.com/weapi/login/qrcode/unikey',
        { type: 1 },
        { ctx }
      );
      unikey = data.unikey;
      lastCode = data.code ?? lastCode;
      lastMsg = data.message ?? lastMsg;
      if (unikey) {
        ctx.qrProtocol = 'weapi';
        ctx.qrType = 1;
      }
    }

    if (!unikey) {
      throw new Error(
        lastMsg || `Failed to obtain NetEase QR unikey (code ${lastCode ?? 'unknown'})`
      );
    }

    ctx.qrKey = unikey;
    const qrUrl = `https://music.163.com/login?codekey=${unikey}`;
    const qrimg = encodeQrCodeSvgDataUrl(qrUrl);
    const sealedCtx = sealSessionPayload(ctx);

    const response = NextResponse.json(
      { key: unikey, qrimg, qrUrl },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
    response.cookies.set(NETEASE_LOGIN_CTX_COOKIE, sealedCtx, buildCookieOptions(600));
    return response;
  } catch (err) {
    if (err instanceof SessionSecretMissingError) {
      return NextResponse.json(
        { error: err.message, code: 'session_secret_missing' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create NetEase QR' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
