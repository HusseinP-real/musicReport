import { createCipheriv, createHash } from 'node:crypto';
import {
  absorbSetCookies,
  cleanCookieValue,
  cookieHeader,
  cookiesFromContext,
  randomChineseIp,
  type NeteaseHandshakeContext,
} from './device';
import { extractCookieField, extractMusicU } from './serverProxy';

/**
 * eapi = the desktop / mobile client protocol (interface.music.163.com).
 * Used for QR login and SMS login: the PC client flow passes a serialized
 * device `header` JSON string alongside the payload.
 */

const EAPI_KEY = Buffer.from('e82ckenh8dichen8', 'utf8');
const EAPI_DOMAIN = 'https://interface.music.163.com';
const DESKTOP_CLIENT_UA =
  'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/3.1.17.204416';

export function encryptEapi(uri: string, data: Record<string, unknown>): string {
  const text = JSON.stringify(data);
  const digest = createHash('md5').update(`nobody${uri}use${text}md5forencrypt`).digest('hex');
  const message = `${uri}-36cd479b6b5-${text}-36cd479b6b5-${digest}`;
  const cipher = createCipheriv('aes-128-ecb', EAPI_KEY, null);
  return Buffer.concat([cipher.update(message, 'utf8'), cipher.final()]).toString('hex').toUpperCase();
}

/**
 * POST an eapi request. `uri` is the `/api/...` path (e.g. `/api/login/qrcode/unikey`).
 * Returns the parsed body and the MUSIC_U / MUSIC_A / __csrf the server set, if any.
 */
export async function eapiPost<T>(
  uri: string,
  payload: Record<string, unknown>,
  opts?: { musicU?: string; csrf?: string; ctx?: NeteaseHandshakeContext }
): Promise<{ data: T; musicU?: string; musicA?: string; csrf?: string }> {
  const cookies = cookiesFromContext(opts?.ctx, { includeMusicA: !opts?.musicU });
  if (opts?.musicU) {
    const cleanU = cleanCookieValue(opts.musicU);
    if (cleanU) {
      cookies.set('MUSIC_U', cleanU);
      cookies.delete('MUSIC_A');
    }
  }
  if (opts?.csrf) {
    const cleanCsrf = cleanCookieValue(opts.csrf);
    if (cleanCsrf) cookies.set('__csrf', cleanCsrf);
  }

  const header: Record<string, string> = {
    osver: cookies.get('osver')!,
    deviceId: cookies.get('deviceId')!,
    sDeviceId: cookies.get('sDeviceId') ?? '',
    os: 'pc',
    appver: cookies.get('appver')!,
    versioncode: '140',
    mobilename: '',
    buildver: String(Date.now()).slice(0, 10),
    resolution: '1920x1080',
    __csrf: cookies.get('__csrf') ?? '',
    channel: 'netease',
    requestId: `${Date.now()}_${String(Math.floor(Math.random() * 1000)).padStart(4, '0')}`,
  };
  const activeMusicU = cookies.get('MUSIC_U');
  const activeMusicA = cookies.get('MUSIC_A');
  if (activeMusicU) {
    header.MUSIC_U = activeMusicU;
  } else if (activeMusicA) {
    header.MUSIC_A = activeMusicA;
  }

  const params = encryptEapi(uri, {
    ...payload,
    header: JSON.stringify(header),
    e_r: false,
  });
  const ip = opts?.ctx?.clientIp || randomChineseIp();

  const res = await fetch(`${EAPI_DOMAIN}/eapi/${uri.replace(/^\/api\//, '')}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': DESKTOP_CLIENT_UA,
      'X-Real-IP': ip,
      'X-Forwarded-For': ip,
      Cookie: cookieHeader(cookies),
    },
    body: new URLSearchParams({ params }).toString(),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`NetEase eapi upstream returned HTTP ${res.status}`);
  }

  absorbSetCookies(cookies, res.headers);
  const data = (await res.json()) as T;

  const bodyCookie = (data as { cookie?: string } | null)?.cookie;
  const musicU = cookies.get('MUSIC_U') || extractMusicU(bodyCookie);
  const musicA = cookies.get('MUSIC_A') || extractCookieField(bodyCookie, 'MUSIC_A');
  const csrf = cookies.get('__csrf') || extractCookieField(bodyCookie, '__csrf');
  const nmtid = cookies.get('NMTID');

  if (opts?.ctx) {
    if (musicA) opts.ctx.musicA = musicA;
    if (csrf) opts.ctx.csrf = csrf;
    if (nmtid) opts.ctx.nmtid = nmtid;
  }

  return { data, musicU, musicA, csrf };
}
