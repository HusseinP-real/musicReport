'use client';

import type { PlayRecord } from '@/lib/music/types';
import type { NeteaseLiveSnapshot, NeteaseLoginMethod, NeteaseRankType } from './types';

export interface NeteaseStatusResponse {
  qrEnabled: boolean;
  proxyConfigured: boolean;
  hasSession: boolean;
}

export async function fetchNeteaseStatus(): Promise<NeteaseStatusResponse> {
  const res = await fetch('/api/netease/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    return { qrEnabled: true, proxyConfigured: false, hasSession: false };
  }
  return (await res.json()) as NeteaseStatusResponse;
}

export async function createNeteaseQr(): Promise<{ key: string; qrimg: string; qrUrl?: string }> {
  const res = await fetch('/api/netease/qr/create', {
    method: 'POST',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  const data = (await res.json()) as {
    key?: string;
    qrimg?: string;
    qrUrl?: string;
    error?: string;
    code?: string;
  };
  if (!res.ok || !data.key || !data.qrimg) {
    throw new Error(data.error || `Failed to create NetEase QR (${res.status})`);
  }
  return { key: data.key, qrimg: data.qrimg, qrUrl: data.qrUrl };
}

export async function checkNeteaseQr(key: string): Promise<{
  code: number;
  authorized: boolean;
  scanned: boolean;
  nickname?: string;
  message?: string;
  sessionToken?: string;
}> {
  const res = await fetch(`/api/netease/qr/check?key=${encodeURIComponent(key)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  const data = (await res.json()) as {
    code?: number;
    authorized?: boolean;
    scanned?: boolean;
    nickname?: string;
    message?: string;
    sessionToken?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Failed to check NetEase QR (${res.status})`);
  }
  return {
    code: data.code ?? 800,
    authorized: Boolean(data.authorized),
    scanned: Boolean(data.scanned),
    nickname: data.nickname,
    message: data.message,
    sessionToken: data.sessionToken,
  };
}

export async function sendNeteaseSmsCode(phone: string, ctcode: string): Promise<void> {
  const res = await fetch('/api/netease/sms/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ phone, ctcode }),
    cache: 'no-store',
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Failed to send SMS (${res.status})`);
  }
}

export async function loginNeteaseSms(
  phone: string,
  captcha: string,
  countrycode: string
): Promise<{ uid?: string; sessionToken?: string }> {
  const res = await fetch('/api/netease/sms/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ phone, captcha, countrycode }),
    cache: 'no-store',
  });
  const data = (await res.json()) as {
    ok?: boolean;
    uid?: string;
    sessionToken?: string;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `NetEase SMS login failed (${res.status})`);
  }
  return { uid: data.uid, sessionToken: data.sessionToken };
}

export async function syncNeteaseLive(options: {
  rankType: NeteaseRankType;
  loginMethod: NeteaseLoginMethod;
  uid?: string;
  cookie?: string;
  sessionToken?: string;
}): Promise<{ snapshot: NeteaseLiveSnapshot; records: PlayRecord[]; sessionToken?: string }> {
  const res = await fetch('/api/netease/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(options),
    cache: 'no-store',
  });
  const data = (await res.json()) as {
    snapshot?: NeteaseLiveSnapshot;
    records?: PlayRecord[];
    sessionToken?: string;
    error?: string;
  };
  if (!res.ok || !data.snapshot || !Array.isArray(data.records)) {
    throw new Error(data.error || `NetEase sync failed (HTTP ${res.status})`);
  }
  return {
    snapshot: data.snapshot,
    records: data.records,
    sessionToken: data.sessionToken,
  };
}

export async function logoutNeteaseSession(): Promise<void> {
  await fetch('/api/netease/logout', {
    method: 'POST',
    cache: 'no-store',
  }).catch(() => undefined);
}
