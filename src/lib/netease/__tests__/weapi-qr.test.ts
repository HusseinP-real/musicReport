import { createDecipheriv, createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cookiesFromContext,
  createHandshakeContext,
  encodeAnonymousUsername,
} from '@/lib/netease/device';
import { eapiPost, encryptEapi } from '@/lib/netease/eapi';
import {
  computeReedSolomonEc,
  encodeQrCodeMatrix,
  encodeQrCodeSvgDataUrl,
} from '@/lib/netease/qrSvg';
import { encryptWeapi } from '@/lib/netease/weapi';
import { extractNeteaseUid } from '@/lib/netease/serverProxy';

const WEAPI_IV = Buffer.from('0102030405060708', 'utf8');
const WEAPI_PRESET_KEY = Buffer.from('0CoJUm6Qyw8W8jud', 'utf8');
const EAPI_KEY = Buffer.from('e82ckenh8dichen8', 'utf8');

function decryptEapiParams(hexCipher: string): { uri: string; payload: Record<string, unknown>; md5: string } {
  const decipher = createDecipheriv('aes-128-ecb', EAPI_KEY, null);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(hexCipher, 'hex')),
    decipher.final(),
  ]).toString('utf8');
  const [uri, jsonText, md5] = decrypted.split('-36cd479b6b5-');
  return { uri, payload: JSON.parse(jsonText) as Record<string, unknown>, md5 };
}

function decryptAesCbcBase64(cipherBase64: string, keyBuf: Buffer): string {
  const decipher = createDecipheriv('aes-128-cbc', keyBuf, WEAPI_IV);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherBase64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

describe('NetEase weapi encryption', () => {
  it('produces 256-char RSA encSecKey and two-layer AES-128-CBC params', () => {
    const fixedKey = '1234567890abcdef';
    const payload = { type: 1, uid: '32953014', limit: 100 };
    const { params, encSecKey } = encryptWeapi(payload, fixedKey);

    expect(encSecKey).toMatch(/^[0-9a-f]{256}$/);

    const firstPass = decryptAesCbcBase64(params, Buffer.from(fixedKey, 'utf8'));
    const plainJson = decryptAesCbcBase64(firstPass, WEAPI_PRESET_KEY);
    expect(JSON.parse(plainJson)).toEqual(payload);
  });
});

describe('ISO/IEC 18004 QR Code encoder', () => {
  it('matches ISO/IEC 18004 Annex I Reed-Solomon error correction vector', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    const ec = computeReedSolomonEc(data, 10);
    expect(ec).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  it('encodes NetEase QR login URL into a 33x33 Version 4 matrix with valid finder patterns', () => {
    const loginUrl = 'https://music.163.com/login?codekey=a1b2c3d4-e5f6-7890-abcd-ef1234567890';
    const matrix = encodeQrCodeMatrix(loginUrl);

    expect(matrix).toHaveLength(33);
    expect(matrix[0]).toHaveLength(33);

    const checkFinder = (top: number, left: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const expected =
            r === 0 ||
            r === 6 ||
            c === 0 ||
            c === 6 ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4);
          expect(matrix[top + r][left + c]).toBe(expected);
        }
      }
    };

    checkFinder(0, 0);
    checkFinder(0, 33 - 7);
    checkFinder(33 - 7, 0);

    const svgDataUrl = encodeQrCodeSvgDataUrl(loginUrl);
    expect(svgDataUrl).toMatch(/^data:image\/svg\+xml;utf8,/);
    expect(decodeURIComponent(svgDataUrl)).toContain('viewBox="0 0 41 41"');
  });
});

describe('NetEase eapi & device handshake context', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('encryptEapi encodes uri, JSON payload, and md5 signature cleanly', () => {
    const uri = '/api/login/qrcode/unikey';
    const data = { type: 3, header: JSON.stringify({ os: 'pc', deviceId: 'ABC' }), e_r: false };
    const hex = encryptEapi(uri, data);
    const decoded = decryptEapiParams(hex);

    expect(decoded.uri).toBe(uri);
    expect(decoded.payload).toEqual(data);
    const expectedMd5 = createHash('md5')
      .update(`nobody${uri}use${JSON.stringify(data)}md5forencrypt`)
      .digest('hex');
    expect(decoded.md5).toBe(expectedMd5);
  });

  it('eapiPost serializes header as a JSON string inside the encrypted payload', async () => {
    const ctx = createHandshakeContext();
    ctx.musicA = 'anon_token_123';

    let capturedParams = '';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const bodyStr = String(init?.body ?? '');
      capturedParams = new URLSearchParams(bodyStr).get('params') ?? '';
      return new Response(JSON.stringify({ code: 200, unikey: 'u-1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await eapiPost('/api/login/qrcode/unikey', { type: 3 }, { ctx });

    expect(capturedParams).not.toBe('');
    const decoded = decryptEapiParams(capturedParams);
    expect(typeof decoded.payload.header).toBe('string');
    const parsedHeader = JSON.parse(decoded.payload.header as string) as Record<string, string>;
    expect(parsedHeader.deviceId).toBe(ctx.deviceId);
    expect(parsedHeader.sDeviceId).toBe(ctx.sDeviceId);
    expect(parsedHeader.MUSIC_A).toBe('anon_token_123');
  });

  it('encodeAnonymousUsername produces Base64("<deviceId> <md5Base64>")', () => {
    const deviceId = '0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123';
    const encoded = encodeAnonymousUsername(deviceId);
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const [idPart, md5Part] = decoded.split(' ');
    expect(idPart).toBe(deviceId);
    expect(md5Part).toMatch(/^[A-Za-z0-9+/]{22}==$/);
  });

  it('cookiesFromContext preserves deviceId, NMTID, and MUSIC_A across calls', () => {
    const ctx = createHandshakeContext();
    ctx.musicA = 'visitor_music_a';
    ctx.csrf = 'csrf_abc';

    const first = cookiesFromContext(ctx);
    const second = cookiesFromContext(ctx);
    expect(first.get('deviceId')).toBe(second.get('deviceId'));
    expect(first.get('sDeviceId')).toBe(second.get('sDeviceId'));
    expect(first.get('NMTID')).toBe(second.get('NMTID'));
    expect(first.get('MUSIC_A')).toBe('visitor_music_a');
    expect(second.get('MUSIC_A')).toBe('visitor_music_a');
    expect(second.get('__csrf')).toBe('csrf_abc');

    const withoutAnon = cookiesFromContext(ctx, { includeMusicA: false });
    expect(withoutAnon.has('MUSIC_A')).toBe(false);
  });
});

describe('extractNeteaseUid', () => {
  it('extracts numeric UIDs from plain input, share text, and web URLs', () => {
    expect(extractNeteaseUid('32953014')).toBe('32953014');
    expect(
      extractNeteaseUid('分享云村用户的个人主页《》https://y.music.163.com/m/user?id=32953014 (@网易云音乐)')
    ).toBe('32953014');
    expect(extractNeteaseUid('https://music.163.com/#/user/home?id=123456789')).toBe('123456789');
    expect(extractNeteaseUid('')).toBeUndefined();
    expect(extractNeteaseUid('no id here')).toBeUndefined();
  });
});
