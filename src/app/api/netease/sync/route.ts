import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  extractMusicU,
  getNeteaseProxyBase,
  NETEASE_SESSION_COOKIE,
  proxyNeteaseGet,
  type NeteaseSessionCookiePayload,
} from '@/lib/netease/serverProxy';
import {
  transformNeteasePayload,
  type NeteaseRecordEntryRaw,
  type NeteaseUserDetailRaw,
} from '@/lib/netease/transform';
import type { NeteaseLoginMethod, NeteaseRankType } from '@/lib/netease/types';
import { weapiPost } from '@/lib/netease/weapi';
import {
  buildCookieOptions,
  sealSessionPayload,
  unsealSessionPayload,
} from '@/lib/server/sessionCookie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: {
    rankType?: string;
    loginMethod?: string;
    uid?: string;
    cookie?: string;
  } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  const rankType: NeteaseRankType = body.rankType === 'all' ? 'all' : 'week';
  const loginMethod: NeteaseLoginMethod =
    body.loginMethod === 'qr' || body.loginMethod === 'phone' ? body.loginMethod : 'cookie';
  const recordTypeNum = rankType === 'week' ? 1 : 0;

  const cookieStore = await cookies();
  const prevSession = unsealSessionPayload<NeteaseSessionCookiePayload>(
    cookieStore.get(NETEASE_SESSION_COOKIE)?.value
  );

  const inputMusicU = extractMusicU(body.cookie);
  const musicU = inputMusicU || prevSession?.musicU;
  const rawCookie = body.cookie?.includes('=')
    ? body.cookie.trim()
    : prevSession?.rawCookie || (musicU ? `MUSIC_U=${musicU}` : undefined);

  let uid = body.uid?.trim() || prevSession?.uid || '';
  let nickname = '';
  let detail: NeteaseUserDetailRaw | null = null;
  let entries: NeteaseRecordEntryRaw[] = [];

  const proxyBase = getNeteaseProxyBase();

  try {
    if (proxyBase) {
      if (!uid && rawCookie) {
        const accountRes = await proxyNeteaseGet<{
          account?: { id?: number | string };
          profile?: { nickname?: string };
        }>(proxyBase, '/user/account', {}, rawCookie);
        if (accountRes.account?.id) {
          uid = String(accountRes.account.id);
        }
        nickname = accountRes.profile?.nickname ?? '';
      }

      if (!uid) {
        return NextResponse.json(
          { error: 'Please provide a NetEase UID or a valid MUSIC_U Cookie.' },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const [detailRes, recordRes] = await Promise.all([
        proxyNeteaseGet<NeteaseUserDetailRaw>(
          proxyBase,
          '/user/detail',
          { uid },
          rawCookie
        ).catch(() => null),
        proxyNeteaseGet<{
          code?: number;
          message?: string;
          weekData?: NeteaseRecordEntryRaw[];
          allData?: NeteaseRecordEntryRaw[];
        }>(proxyBase, '/user/record', { uid, type: recordTypeNum }, rawCookie),
      ]);

      if (recordRes.code && recordRes.code !== 200) {
        const msg =
          recordRes.code === -2
            ? 'This account has set listening rankings to private. Please provide a MUSIC_U Cookie or make rankings public.'
            : recordRes.message || `NetEase record error (code ${recordRes.code})`;
        return NextResponse.json(
          { error: msg },
          { status: 403, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      detail = detailRes;
      entries = (rankType === 'week' ? recordRes.weekData : recordRes.allData) ?? [];
    } else {
      // Built-in weapi client (works out-of-the-box without NeteaseCloudMusicApi)
      if (!uid && (musicU || rawCookie)) {
        const accRes = await weapiPost<{
          account?: { id?: number | string };
          profile?: { userId?: number | string; nickname?: string };
        }>('https://music.163.com/weapi/nuser/account/get', {}, { musicU, rawCookie });
        const resolvedId = accRes.data.account?.id ?? accRes.data.profile?.userId;
        if (resolvedId) uid = String(resolvedId);
        nickname = accRes.data.profile?.nickname ?? '';
      }

      if (!uid) {
        return NextResponse.json(
          { error: 'Please sign in via QR / SMS or provide a NetEase UID / MUSIC_U Cookie.' },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const [detailRes, recordRes] = await Promise.all([
        weapiPost<NeteaseUserDetailRaw>(
          `https://music.163.com/weapi/v1/user/detail/${encodeURIComponent(uid)}`,
          {},
          { musicU, rawCookie }
        )
          .then((r) => r.data)
          .catch(() => null),
        weapiPost<{
          code?: number;
          message?: string;
          weekData?: NeteaseRecordEntryRaw[];
          allData?: NeteaseRecordEntryRaw[];
        }>(
          'https://music.163.com/weapi/v1/play/record',
          { uid: String(uid), type: recordTypeNum, limit: 1000, offset: 0, total: true },
          { musicU, rawCookie }
        ).then((r) => r.data),
      ]);

      if (recordRes.code && recordRes.code !== 200) {
        let msg = recordRes.message || `NetEase returned code ${recordRes.code}`;
        if (recordRes.code === -2 || recordRes.code === 403) {
          msg =
            'This account has set listening rankings to private. Please sign in via QR/SMS/MUSIC_U or enable public rankings.';
        } else if (recordRes.code === -460) {
          msg =
            'NetEase upstream requested risk verification (-460). Try QR login or configure NETEASE_API_BASE_URL.';
        }
        return NextResponse.json(
          { error: msg },
          { status: 403, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      detail = detailRes;
      entries = (rankType === 'week' ? recordRes.weekData : recordRes.allData) ?? [];
    }

    const { snapshot, records } = transformNeteasePayload(
      { uid, detail, nickname, entries },
      { rankType, loginMethod }
    );

    const response = NextResponse.json(
      { snapshot, records },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );

    response.cookies.set(
      NETEASE_SESSION_COOKIE,
      sealSessionPayload<NeteaseSessionCookiePayload>({
        uid,
        musicU,
        rawCookie,
      }),
      buildCookieOptions(30 * 86_400)
    );

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to sync NetEase listening rankings' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
