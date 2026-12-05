import { createHash, randomBytes } from 'node:crypto';

/**
 * Shared "device fingerprint" for requests to NetEase. Mirrors what the desktop
 * client (and NeteaseCloudMusicApi) sends; a bare cookie set from a datacenter
 * IP is a common trigger for NetEase's risk control (-462 / 8821 / "网络环境存在风险").
 */

export const NETEASE_PC_APPVER = '3.1.17.204416';
export const NETEASE_PC_OSVER = 'Microsoft-Windows-10-Professional-build-19045-64bit';
export const NETEASE_QR_CTX_COOKIE = 'mr_netease_qr_ctx';
export const NETEASE_SMS_CTX_COOKIE = 'mr_netease_sms_ctx';
export const NETEASE_LOGIN_CTX_COOKIE = NETEASE_QR_CTX_COOKIE;

const ID_XOR_KEY_1 = '3go8&$8*3*3h0k(2)2';

export interface NeteaseHandshakeContext {
  deviceId: string;
  sDeviceId: string;
  ntesNuid: string;
  wnmcid: string;
  nmtid: string;
  clientIp: string;
  musicA?: string;
  csrf?: string;
  qrKey?: string;
  qrProtocol?: 'eapi' | 'weapi';
  qrType?: 1 | 3;
}

/** Mainland China residential/ISP prefixes (first two octets). */
const CN_IP_PREFIXES: [number, number][] = [
  [116, 25],
  [116, 76],
  [119, 123],
  [183, 14],
  [58, 248],
  [113, 108],
  [121, 32],
  [125, 88],
  [222, 128],
  [61, 140],
];

export function randomChineseIp(): string {
  const [a, b] = CN_IP_PREFIXES[randomBytes(1)[0] % CN_IP_PREFIXES.length];
  const [c, d] = randomBytes(2);
  return `${a}.${b}.${c}.${Math.max(1, d % 255)}`;
}

function generateWnmcid(): string {
  const prefix = Array.from(randomBytes(6), (x) => String.fromCharCode(97 + (x % 26))).join('');
  return `${prefix}.${Date.now()}.01.0`;
}

function generateSDeviceId(): string {
  const num = 100_000 + (randomBytes(4).readUInt32BE(0) % 9_000_000);
  return `unknown-${num}`;
}

/** Fallback per-instance identity when no sealed handshake context is supplied. */
const DEVICE_ID = randomBytes(26).toString('hex').toUpperCase();
const S_DEVICE_ID = generateSDeviceId();
const NTES_NUID = randomBytes(16).toString('hex');
const WNMCID = generateWnmcid();

export function createHandshakeContext(): NeteaseHandshakeContext {
  return {
    deviceId: randomBytes(26).toString('hex').toUpperCase(),
    sDeviceId: generateSDeviceId(),
    ntesNuid: randomBytes(16).toString('hex'),
    wnmcid: generateWnmcid(),
    nmtid: `00O${randomBytes(19).toString('hex')}`,
    clientIp: randomChineseIp(),
  };
}

/**
 * Reconstruct the NetEase device cookie jar from a pinned handshake context
 * so every step in a QR or SMS login flow presents the exact same device.
 */
export function cookiesFromContext(
  ctx?: Partial<NeteaseHandshakeContext>,
  opts?: { includeMusicA?: boolean }
): Map<string, string> {
  const ntesNuid = ctx?.ntesNuid || NTES_NUID;
  const wnmcid = ctx?.wnmcid || WNMCID;
  const nmtid = ctx?.nmtid || `00O${randomBytes(19).toString('hex')}`;
  const map = new Map<string, string>([
    ['os', 'pc'],
    ['appver', NETEASE_PC_APPVER],
    ['osver', NETEASE_PC_OSVER],
    ['channel', 'netease'],
    ['deviceId', ctx?.deviceId || DEVICE_ID],
    ['sDeviceId', ctx?.sDeviceId || S_DEVICE_ID],
    ['__remember_me', 'true'],
    ['ntes_kaola_ad', '1'],
    ['_ntes_nuid', ntesNuid],
    ['_ntes_nnid', `${ntesNuid},${Date.now()}`],
    ['WNMCID', wnmcid],
    ['WEVNSM', '1.0.0'],
    ['NMTID', nmtid],
  ]);

  if (ctx?.csrf) {
    map.set('__csrf', cleanCookieValue(ctx.csrf));
  }
  if (ctx?.musicA && opts?.includeMusicA !== false) {
    map.set('MUSIC_A', cleanCookieValue(ctx.musicA));
  }

  return map;
}

export function baseDeviceCookies(): Map<string, string> {
  return cookiesFromContext();
}

/**
 * NetEase's `cloudmusic.dll` anonymous device ID encoder used by
 * `/api/register/anonimous` to obtain a valid visitor `MUSIC_A` cookie.
 */
export function encodeAnonymousUsername(deviceId: string): string {
  const xored = Buffer.alloc(deviceId.length);
  for (let i = 0; i < deviceId.length; i++) {
    xored[i] = deviceId.charCodeAt(i) ^ ID_XOR_KEY_1.charCodeAt(i % ID_XOR_KEY_1.length);
  }
  const md5Base64 = createHash('md5').update(xored).digest('base64');
  return Buffer.from(`${deviceId} ${md5Base64}`, 'utf8').toString('base64');
}

export function extractSetCookies(headers: Headers): string[] {
  const maybeGetSetCookie = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof maybeGetSetCookie === 'function') {
    return maybeGetSetCookie.call(headers);
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

export function cleanCookieValue(raw: string): string {
  return raw.replace(/^"+|"+$/g, '').trim();
}

/** Apply Set-Cookie lines onto a cookie map, ignoring deletion headers. */
export function absorbSetCookies(map: Map<string, string>, headers: Headers): void {
  for (const line of extractSetCookies(headers)) {
    if (/max-age\s*=\s*(?:0|-)/i.test(line) || /expires=[^;]*1970/i.test(line)) continue;
    const pair = line.split(';')[0]?.trim();
    if (!pair) continue;
    const eq = pair.indexOf('=');
    if (eq <= 0) continue;
    const name = pair.slice(0, eq).trim();
    const val = cleanCookieValue(pair.slice(eq + 1));
    if (name && val) map.set(name, val);
  }
}

export function cookieHeader(map: Map<string, string>): string {
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}
