export const NETEASE_SESSION_COOKIE = 'mr_netease_session';

export interface NeteaseSessionCookiePayload {
  uid?: string;
  musicU?: string;
  csrf?: string;
  deviceId?: string;
  clientIp?: string;
}

export function getNeteaseProxyBase(): string | null {
  const raw = process.env.NETEASE_API_BASE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return raw.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function extractNeteaseUid(rawInput: string | undefined | null): string | undefined {
  if (!rawInput) return undefined;
  const trimmed = rawInput.trim();
  if (!trimmed) return undefined;

  if (/^\d{4,15}$/.test(trimmed)) {
    return trimmed;
  }

  const urlMatch = trimmed.match(
    /(?:[?&](?:id|userid|userId)=|\/user\/home\?id=|\/user\?id=)(\d{4,15})/i
  );
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  const standaloneMatch = trimmed.match(/\b(\d{5,15})\b/);
  if (standaloneMatch?.[1]) {
    return standaloneMatch[1];
  }

  return undefined;
}

export function extractCookieField(
  rawCookieInput: string | undefined | null,
  fieldName: string
): string | undefined {
  if (!rawCookieInput) return undefined;
  const trimmed = rawCookieInput.trim();
  if (!trimmed) return undefined;

  const escaped = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = trimmed.match(new RegExp(`(?:^|[;\\s])${escaped}=([^;\\s]+)`, 'i'));
  if (match?.[1]) {
    const clean = match[1].replace(/^"+|"+$/g, '').trim();
    return clean || undefined;
  }
  return undefined;
}

export function extractMusicU(rawCookieInput: string | undefined | null): string | undefined {
  if (!rawCookieInput) return undefined;
  const trimmed = rawCookieInput.trim();
  if (!trimmed) return undefined;

  const fromField = extractCookieField(trimmed, 'MUSIC_U');
  if (fromField) return fromField;

  if (!trimmed.includes('=') && !trimmed.includes(';')) {
    const clean = trimmed.replace(/^"+|"+$/g, '').trim();
    return clean || undefined;
  }
  return undefined;
}

export async function proxyNeteaseGet<T>(
  baseUrl: string,
  path: string,
  params: Record<string, string | number | undefined>,
  cookieHeader?: string
): Promise<T> {
  const url = new URL(`${baseUrl}${path.startsWith('/') ? path : `/${path}`}`);
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '') {
      url.searchParams.set(key, String(val));
    }
  }
  if (cookieHeader) {
    url.searchParams.set('cookie', cookieHeader);
  }

  const res = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`NetEase proxy returned HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}
