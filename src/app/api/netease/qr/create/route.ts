import { NextResponse } from 'next/server';
import { encodeQrCodeSvgDataUrl } from '@/lib/netease/qrSvg';
import { getNeteaseProxyBase, proxyNeteaseGet } from '@/lib/netease/serverProxy';
import { weapiPost } from '@/lib/netease/weapi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  const baseUrl = getNeteaseProxyBase();

  try {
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

    // Built-in weapi QR key generation (no external NeteaseCloudMusicApi required)
    const { data } = await weapiPost<{ code?: number; unikey?: string }>(
      'https://music.163.com/weapi/login/qrcode/unikey',
      { type: 1 }
    );

    if (!data.unikey) {
      throw new Error(`Failed to obtain NetEase QR unikey (code ${data.code ?? 'unknown'})`);
    }

    const qrUrl = `https://music.163.com/login?codekey=${data.unikey}`;
    const qrimg = encodeQrCodeSvgDataUrl(qrUrl);

    return NextResponse.json(
      { key: data.unikey, qrimg, qrUrl },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create NetEase QR' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
