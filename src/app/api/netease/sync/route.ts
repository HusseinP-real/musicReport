import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ensureAnonymousSession } from '@/lib/netease/anonymous';
import { createHandshakeContext } from '@/lib/netease/device';
import {
  extractCookieField,
  extractMusicU,
  extractNeteaseUid,
  getNeteaseProxyBase,
  NETEASE_SESSION_COOKIE,
  proxyNeteaseGet,
  type NeteaseSessionCookiePayload,
} from '@/lib/netease/serverProxy';
import {
  transformNeteasePayload,
  type NeteaseRecordEntryRaw,
  type NeteaseSongRaw,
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
// Run next to NetEase: Vercel's default US region is a frequent risk-control trigger.
export const preferredRegion = 'hkg1';

interface RecordApiPayload {
  code?: number;
  message?: string;
  weekData?: NeteaseRecordEntryRaw[];
  allData?: NeteaseRecordEntryRaw[];
}

function mapPlaylistTracksToEntries(tracks?: NeteaseSongRaw[]): NeteaseRecordEntryRaw[] {
  if (!Array.isArray(tracks)) return [];
  return tracks
    .filter((song) => Boolean(song?.name?.trim()))
    .slice(0, 100)
    .map((song, idx) => ({
      playCount: Math.max(1, 20 - Math.floor(idx / 5)),
      score: Math.max(20, 100 - idx),
      song,
    }));
}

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

  let effectiveRankType: NeteaseRankType = body.rankType === 'week' ? 'week' : 'all';
  const loginMethod: NeteaseLoginMethod =
    body.loginMethod === 'qr' || body.loginMethod === 'phone' ? body.loginMethod : 'cookie';

  const cookieStore = await cookies();
  // The sealed session only ever travels in the HttpOnly cookie; it is never
  // exposed to (or accepted from) client-side JavaScript.
  const prevSession = unsealSessionPayload<NeteaseSessionCookiePayload>(
    cookieStore.get(NETEASE_SESSION_COOKIE)?.value
  );

  const inputMusicU = extractMusicU(body.cookie);
  const inputCsrf = extractCookieField(body.cookie, '__csrf');
  const musicU = inputMusicU || prevSession?.musicU;
  const csrf = inputCsrf || prevSession?.csrf;
  const rawCookie = musicU
    ? `os=pc; appver=2.9.7; MUSIC_U=${musicU}${csrf ? `; __csrf=${csrf}` : ''}`
    : undefined;

  let uid = extractNeteaseUid(body.uid) || prevSession?.uid || '';
  let nickname = '';
  let detail: NeteaseUserDetailRaw | null = null;
  let entries: NeteaseRecordEntryRaw[] = [];
  let weekEntries: NeteaseRecordEntryRaw[] = [];
  let isPlaylistFallback = false;

  const proxyBase = getNeteaseProxyBase();

  try {
    if (proxyBase) {
      if (!uid && rawCookie) {
        const accountRes = await proxyNeteaseGet<{
          account?: { id?: number | string };
          profile?: { userId?: number | string; nickname?: string };
        }>(proxyBase, '/user/account', {}, rawCookie);
        const resolvedId = accountRes.account?.id ?? accountRes.profile?.userId;
        if (resolvedId) uid = String(resolvedId);
        nickname = accountRes.profile?.nickname ?? '';
      }

      if (!uid) {
        return NextResponse.json(
          { error: 'Please provide a NetEase UID or a valid MUSIC_U Cookie.' },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const fetchProxyRecord = (typeNum: 0 | 1) =>
        proxyNeteaseGet<RecordApiPayload>(
          proxyBase,
          '/user/record',
          { uid, type: typeNum },
          rawCookie
        );

      const primaryType: 0 | 1 = effectiveRankType === 'week' ? 1 : 0;
      const [detailRes, recordRes, weekRes] = await Promise.all([
        proxyNeteaseGet<NeteaseUserDetailRaw>(
          proxyBase,
          '/user/detail',
          { uid },
          rawCookie
        ).catch(() => null),
        fetchProxyRecord(primaryType),
        effectiveRankType === 'all' ? fetchProxyRecord(1).catch(() => null) : Promise.resolve(null),
      ]);

      detail = detailRes;
      if (recordRes.code && recordRes.code !== 200) {
        if (recordRes.code !== -2) {
          return NextResponse.json(
            { error: recordRes.message || `NetEase record error (code ${recordRes.code})` },
            { status: 403, headers: { 'Cache-Control': 'no-store' } }
          );
        }
      } else {
        entries = (effectiveRankType === 'week' ? recordRes.weekData : recordRes.allData) ?? [];
      }

      if (effectiveRankType === 'all' && weekRes && (!weekRes.code || weekRes.code === 200)) {
        weekEntries = weekRes.weekData ?? [];
      } else if (effectiveRankType === 'week') {
        weekEntries = entries;
      }

      // Fallback A: opposite ranking window
      if (entries.length === 0) {
        const fallbackRank: NeteaseRankType = effectiveRankType === 'week' ? 'all' : 'week';
        const fallbackType: 0 | 1 = fallbackRank === 'week' ? 1 : 0;
        const altRes = await fetchProxyRecord(fallbackType).catch(() => null);
        const altEntries =
          altRes && (!altRes.code || altRes.code === 200)
            ? (fallbackRank === 'week' ? altRes.weekData : altRes.allData) ?? []
            : [];
        if (altEntries.length > 0) {
          entries = altEntries;
          effectiveRankType = fallbackRank;
          if (fallbackRank === 'week') {
            weekEntries = altEntries;
          } else {
            weekEntries = [];
          }
        }
      }

      // Fallback B: Liked Songs playlist
      if (entries.length === 0) {
        const plRes = await proxyNeteaseGet<{ playlist?: { id?: number | string }[] }>(
          proxyBase,
          '/user/playlist',
          { uid, limit: 5, offset: 0 },
          rawCookie
        ).catch(() => null);
        const firstId = plRes?.playlist?.[0]?.id;
        if (firstId) {
          const plDetail = await proxyNeteaseGet<{ playlist?: { tracks?: NeteaseSongRaw[] } }>(
            proxyBase,
            '/playlist/detail',
            { id: firstId },
            rawCookie
          ).catch(() => null);
          entries = mapPlaylistTracksToEntries(plDetail?.playlist?.tracks);
          if (entries.length > 0) isPlaylistFallback = true;
        }
      }
    } else {
      // Built-in weapi client
      const ctx = musicU
        ? prevSession?.deviceId || prevSession?.clientIp
          ? { deviceId: prevSession.deviceId, clientIp: prevSession.clientIp }
          : undefined
        : await ensureAnonymousSession(createHandshakeContext());

      if (!uid && (musicU || rawCookie)) {
        const accRes = await weapiPost<{
          account?: { id?: number | string };
          profile?: { userId?: number | string; nickname?: string };
        }>('https://music.163.com/weapi/nuser/account/get', {}, { musicU, csrf, ctx });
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

      const fetchWeapiRecord = (typeNum: 0 | 1) =>
        weapiPost<RecordApiPayload>(
          'https://music.163.com/weapi/v1/play/record',
          { uid: String(uid), type: typeNum, limit: 1000, offset: 0, total: true },
          { musicU, csrf, ctx }
        ).then((r) => r.data);

      const primaryType: 0 | 1 = effectiveRankType === 'week' ? 1 : 0;
      const [detailRes, recordRes, weekRes] = await Promise.all([
        weapiPost<NeteaseUserDetailRaw>(
          `https://music.163.com/weapi/v1/user/detail/${encodeURIComponent(uid)}`,
          {},
          { musicU, csrf, ctx }
        )
          .then((r) => r.data)
          .catch(() => null),
        fetchWeapiRecord(primaryType),
        effectiveRankType === 'all' ? fetchWeapiRecord(1).catch(() => null) : Promise.resolve(null),
      ]);

      detail = detailRes;

      if (recordRes.code === -460 || recordRes.code === -462) {
        return NextResponse.json(
          {
            error: `NetEase upstream requested risk verification (NetEase ${recordRes.code}). If syncing by UID, make sure listening rankings are public or paste your MUSIC_U cookie.`,
            neteaseCode: recordRes.code,
          },
          { status: 403, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      if (!recordRes.code || recordRes.code === 200) {
        entries = (effectiveRankType === 'week' ? recordRes.weekData : recordRes.allData) ?? [];
      } else if (recordRes.code !== -2 && recordRes.code !== 403) {
        return NextResponse.json(
          { error: recordRes.message || `NetEase returned code ${recordRes.code}` },
          { status: 403, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      if (effectiveRankType === 'all' && weekRes && (!weekRes.code || weekRes.code === 200)) {
        weekEntries = weekRes.weekData ?? [];
      } else if (effectiveRankType === 'week') {
        weekEntries = entries;
      }

      // Fallback A: opposite ranking window (e.g. weekData empty -> try allData)
      if (entries.length === 0) {
        const fallbackRank: NeteaseRankType = effectiveRankType === 'week' ? 'all' : 'week';
        const fallbackType: 0 | 1 = fallbackRank === 'week' ? 1 : 0;
        const altRes = await fetchWeapiRecord(fallbackType).catch(() => null);
        const altEntries =
          altRes && (!altRes.code || altRes.code === 200)
            ? (fallbackRank === 'week' ? altRes.weekData : altRes.allData) ?? []
            : [];
        if (altEntries.length > 0) {
          entries = altEntries;
          effectiveRankType = fallbackRank;
          if (fallbackRank === 'week') {
            weekEntries = altEntries;
          } else {
            weekEntries = [];
          }
        }
      }

      // Fallback B: Liked Songs / first playlist if listening rankings are private or empty
      if (entries.length === 0) {
        const plListRes = await weapiPost<{ playlist?: { id?: number | string }[] }>(
          'https://music.163.com/weapi/user/playlist',
          { uid: String(uid), limit: 5, offset: 0 },
          { musicU, csrf, ctx }
        )
          .then((r) => r.data)
          .catch(() => null);

        const firstPlaylistId = plListRes?.playlist?.[0]?.id;
        if (firstPlaylistId) {
          const plDetailRes = await weapiPost<{ playlist?: { tracks?: NeteaseSongRaw[] } }>(
            'https://music.163.com/weapi/v6/playlist/detail',
            { id: String(firstPlaylistId), n: 100, s: 0 },
            { musicU, csrf, ctx }
          )
            .then((r) => r.data)
            .catch(() => null);
          entries = mapPlaylistTracksToEntries(plDetailRes?.playlist?.tracks);
          if (entries.length > 0) isPlaylistFallback = true;
        }
      }
    }

    if (entries.length === 0) {
      return NextResponse.json(
        {
          error:
            '未在该网易云账号中读取到听歌排行或公开歌单数据，请确认账号已有听歌记录（或关闭听歌排行隐私限制后重试）。',
        },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { snapshot, counts, artwork } = transformNeteasePayload(
      { uid, detail, nickname, entries, weekEntries, isPlaylistFallback },
      { rankType: effectiveRankType, loginMethod }
    );

    // Never throw away fetched data because the session can't be persisted
    // (e.g. SESSION_COOKIE_SECRET missing): return it, just without a cookie.
    let sealedSession: string | null = null;
    try {
      sealedSession = sealSessionPayload<NeteaseSessionCookiePayload>({
        uid,
        musicU,
        csrf,
        deviceId: prevSession?.deviceId,
        clientIp: prevSession?.clientIp,
      });
    } catch (sealErr) {
      console.error('[netease/sync] could not seal session cookie:', sealErr);
    }

    const response = NextResponse.json(
      { snapshot, counts, artwork, sessionPersisted: Boolean(sealedSession) },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );

    if (sealedSession) {
      response.cookies.set(NETEASE_SESSION_COOKIE, sealedSession, buildCookieOptions(30 * 86_400));
    }

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to sync NetEase listening rankings' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
