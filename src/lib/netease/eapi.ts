import { createCipheriv, createHash } from 'node:crypto';
import {
  absorbSetCookies,
  baseDeviceCookies,
  cleanCookieValue,
  cookieHeader,
  randomChineseIp,
} from './device';

/**
 * eapi = the desktop / mobile client protocol (interface.music.163.com).
 * Used for QR login: the type-3 QR flow authorises a "PC client" session, which
 * NetEase's risk control treats far more leniently than the web (type-1) flow.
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
 * Returns the parsed body and the MUSIC_U / __csrf the server set, if any.
 */
export async function eapiPost<T>(
  uri: string,
  payload: Record<string, unknown>,
  opts?: { musicU?: string; csrf?: string }
): Promise<{ data: T; musicU?: string; csrf?: string }> {
  const cookies = baseDeviceCookies();
  if (opts?.musicU) cookies.set('MUSIC_U', cleanCookieValue(opts.musicU));
  if (opts?.csrf) cookies.set('__csrf', cleanCookieValue(opts.csrf));

  const header: Record<string, string> = {
    osver: cookies.get('osver')!,
    deviceId: cookies.get('deviceId')!,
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
  if (opts?.musicU) header.MUSIC_U = cleanCookieValue(opts.musicU);

  const params = encryptEapi(uri, { ...payload, header, e_r: false });
  const ip = randomChineseIp();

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
  return { data, musicU: cookies.get('MUSIC_U'), csrf: cookies.get('__csrf') };
}
