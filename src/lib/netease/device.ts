import { randomBytes } from 'node:crypto';

/**
 * Shared "device fingerprint" for requests to NetEase. Mirrors what the desktop
 * client (and NeteaseCloudMusicApi) sends; a bare cookie set from a datacenter
 * IP is a common trigger for NetEase's risk control (-462 / 8821 / "网络环境存在风险").
 */

export const NETEASE_PC_APPVER = '3.1.17.204416';
export const NETEASE_PC_OSVER = 'Microsoft-Windows-10-Professional-build-19045-64bit';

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

/** One device identity per server instance, like a single installed client. */
const DEVICE_ID = randomBytes(16).toString('hex').toUpperCase();
const NTES_NUID = randomBytes(16).toString('hex');
const WNMCID = `${Array.from(randomBytes(6), (x) => String.fromCharCode(97 + (x % 26))).join('')}.${Date.now()}.01.0`;

export function baseDeviceCookies(): Map<string, string> {
  return new Map<string, string>([
    ['os', 'pc'],
    ['appver', NETEASE_PC_APPVER],
    ['osver', NETEASE_PC_OSVER],
    ['channel', 'netease'],
    ['deviceId', DEVICE_ID],
    ['__remember_me', 'true'],
    ['ntes_kaola_ad', '1'],
    ['_ntes_nuid', NTES_NUID],
    ['_ntes_nnid', `${NTES_NUID},${Date.now()}`],
    ['WNMCID', WNMCID],
    ['WEVNSM', '1.0.0'],
    ['NMTID', `00O${randomBytes(19).toString('hex')}`],
  ]);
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
