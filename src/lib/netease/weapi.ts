import { constants, createCipheriv, publicEncrypt, randomBytes } from 'node:crypto';
import {
  absorbSetCookies,
  cleanCookieValue,
  cookieHeader,
  cookiesFromContext,
  randomChineseIp,
  type NeteaseHandshakeContext,
} from './device';
import { extractCookieField, extractMusicU } from './serverProxy';

const WEAPI_IV = Buffer.from('0102030405060708', 'utf8');
const WEAPI_PRESET_KEY = Buffer.from('0CoJUm6Qyw8W8jud', 'utf8');
const BASE62 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

const WEAPI_PUBLIC_KEY = [
  '-----BEGIN PUBLIC KEY-----',
  'MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDgtQn2JZ34ZC28NWYpAUd98iZ3',
  '7BUrX/aKzmFbt7clFSs6sXqHauqKWqdtLkF2KexO40H1YTX8z2lSgBBOAxLsvakl',
  'V8k4cBFK9snQXE9/DDaFt6Rr7iVZMldczhC0JNgTz+SHXT6CBHuX3e9SdB1Ua44o',
  'ncaTWz7OBGLbCiK45wIDAQAB',
  '-----END PUBLIC KEY-----',
].join('\n');

const DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

const ESSENTIAL_COOKIE_KEYS = ['os', 'appver', 'MUSIC_U', '__csrf', 'MUSIC_A_T', 'MUSIC_A'] as const;

function generateSecretKey(): string {
  const bytes = randomBytes(16);
  let out = '';
  for (let i = 0; i < 16; i++) {
    out += BASE62[bytes[i] % BASE62.length];
  }
  return out;
}

function aes128CbcBase64(dataUtf8: string, keyBuf: Buffer): string {
  const cipher = createCipheriv('aes-128-cbc', keyBuf, WEAPI_IV);
  const encrypted = Buffer.concat([cipher.update(dataUtf8, 'utf8'), cipher.final()]);
  return encrypted.toString('base64');
}

export function encryptWeapi(
  payload: Record<string, unknown>,
  fixedSecretKey?: string
): { params: string; encSecKey: string } {
  const secretKey = fixedSecretKey && fixedSecretKey.length === 16 ? fixedSecretKey : generateSecretKey();
  const firstPass = aes128CbcBase64(JSON.stringify(payload), WEAPI_PRESET_KEY);
  const params = aes128CbcBase64(firstPass, Buffer.from(secretKey, 'utf8'));

  const reversed = Buffer.from(secretKey, 'utf8').reverse();
  const padded = Buffer.alloc(128, 0);
  reversed.copy(padded, 128 - reversed.length);

  const encSecKey = publicEncrypt(
    {
      key: WEAPI_PUBLIC_KEY,
      padding: constants.RSA_NO_PADDING,
    },
    padded
  ).toString('hex');

  return { params, encSecKey };
}

function parseCookiePairs(cookieString: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of cookieString.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = cleanCookieValue(part.slice(idx + 1));
    if (name && val) {
      map.set(name, val);
    }
  }
  return map;
}

export async function weapiPost<T>(
  url: string,
  payload: Record<string, unknown>,
  opts?: {
    musicU?: string;
    csrf?: string;
    rawCookie?: string;
    ctx?: Partial<NeteaseHandshakeContext>;
  }
): Promise<{ data: T; musicU?: string; musicA?: string; csrf?: string; mergedCookie: string }> {
  const cookieMap = cookiesFromContext(opts?.ctx, { includeMusicA: !opts?.musicU });

  if (opts?.rawCookie) {
    for (const [k, v] of parseCookiePairs(opts.rawCookie)) {
      cookieMap.set(k, v);
    }
  }
  if (opts?.musicU) {
    const clean = cleanCookieValue(opts.musicU);
    if (clean) {
      cookieMap.set('MUSIC_U', clean);
      cookieMap.delete('MUSIC_A');
    }
  }
  if (cookieMap.get('MUSIC_U')) {
    cookieMap.delete('MUSIC_A');
  }
  if (opts?.csrf) {
    const clean = cleanCookieValue(opts.csrf);
    if (clean) cookieMap.set('__csrf', clean);
  }

  const csrfToken = cookieMap.get('__csrf') ?? '';
  const bodyPayload: Record<string, unknown> = csrfToken
    ? { ...payload, csrf_token: csrfToken }
    : { ...payload };

  const targetUrl =
    csrfToken && !url.includes('csrf_token=')
      ? `${url}${url.includes('?') ? '&' : '?'}csrf_token=${encodeURIComponent(csrfToken)}`
      : url;

  const { params, encSecKey } = encryptWeapi(bodyPayload);
  const requestCookieHeader = cookieHeader(cookieMap);
  const ip = opts?.ctx?.clientIp || randomChineseIp();

  const res = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: 'https://music.163.com/',
      Origin: 'https://music.163.com',
      'X-Real-IP': ip,
      'X-Forwarded-For': ip,
      'User-Agent': DESKTOP_UA,
      Accept: 'application/json, text/plain, */*',
      Cookie: requestCookieHeader,
    },
    body: new URLSearchParams({ params, encSecKey }).toString(),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`NetEase weapi upstream returned HTTP ${res.status}`);
  }

  absorbSetCookies(cookieMap, res.headers);

  const data = (await res.json()) as T;
  const bodyCookie = (data as { cookie?: string } | null)?.cookie;
  const musicU = cookieMap.get('MUSIC_U') || extractMusicU(bodyCookie);
  const musicA = cookieMap.get('MUSIC_A') || extractCookieField(bodyCookie, 'MUSIC_A');
  const csrf = cookieMap.get('__csrf') || extractCookieField(bodyCookie, '__csrf');
  const nmtid = cookieMap.get('NMTID');

  if (opts?.ctx) {
    if (musicA) opts.ctx.musicA = musicA;
    if (csrf) opts.ctx.csrf = csrf;
    if (nmtid) opts.ctx.nmtid = nmtid;
  }

  const compactParts: string[] = [];
  for (const key of ESSENTIAL_COOKIE_KEYS) {
    if (key === 'MUSIC_A' && musicU) continue;
    const val = cookieMap.get(key);
    if (val) compactParts.push(`${key}=${val}`);
  }

  return {
    data,
    musicU,
    musicA,
    csrf,
    mergedCookie: compactParts.join('; '),
  };
}
