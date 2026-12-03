import { constants, createCipheriv, publicEncrypt, randomBytes } from 'node:crypto';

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

const ESSENTIAL_COOKIE_KEYS = ['os', 'appver', 'MUSIC_U', '__csrf', 'MUSIC_A_T'] as const;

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

function extractSetCookies(headers: Headers): string[] {
  const maybeGetSetCookie = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof maybeGetSetCookie === 'function') {
    return maybeGetSetCookie.call(headers);
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

function cleanCookieValue(raw: string): string {
  return raw.replace(/^"+|"+$/g, '').trim();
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
  opts?: { musicU?: string; csrf?: string; rawCookie?: string }
): Promise<{ data: T; musicU?: string; csrf?: string; mergedCookie: string }> {
  const cookieMap = new Map<string, string>([
    ['os', 'pc'],
    ['appver', '2.9.7'],
    ['channel', 'netease'],
    ['__remember_me', 'true'],
    ['NMTID', randomBytes(16).toString('hex')],
  ]);

  if (opts?.rawCookie) {
    for (const [k, v] of parseCookiePairs(opts.rawCookie)) {
      cookieMap.set(k, v);
    }
  }
  if (opts?.musicU) {
    const clean = cleanCookieValue(opts.musicU);
    if (clean) cookieMap.set('MUSIC_U', clean);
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
  const requestCookieHeader = Array.from(cookieMap.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');

  const res = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: 'https://music.163.com/',
      Origin: 'https://music.163.com',
      'X-Real-IP': '116.25.146.177',
      'X-Forwarded-For': '116.25.146.177',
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

  for (const setCookieLine of extractSetCookies(res.headers)) {
    // Ignore deletion headers (Max-Age=0, negative Max-Age, or 1970 expiry)
    if (/max-age\s*=\s*(?:0|-)/i.test(setCookieLine) || /expires=[^;]*1970/i.test(setCookieLine)) {
      continue;
    }
    const pair = setCookieLine.split(';')[0]?.trim();
    if (!pair) continue;
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = pair.slice(0, eqIdx).trim();
    const val = cleanCookieValue(pair.slice(eqIdx + 1));
    if (name && val) {
      cookieMap.set(name, val);
    }
  }

  const data = (await res.json()) as T;
  const musicU = cookieMap.get('MUSIC_U');
  const csrf = cookieMap.get('__csrf');

  const compactParts: string[] = [];
  for (const key of ESSENTIAL_COOKIE_KEYS) {
    const val = cookieMap.get(key);
    if (val) compactParts.push(`${key}=${val}`);
  }

  return {
    data,
    musicU,
    csrf,
    mergedCookie: compactParts.join('; '),
  };
}
