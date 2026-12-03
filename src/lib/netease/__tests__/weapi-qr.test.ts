import { createDecipheriv } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  computeReedSolomonEc,
  encodeQrCodeMatrix,
  encodeQrCodeSvgDataUrl,
} from '@/lib/netease/qrSvg';
import { encryptWeapi } from '@/lib/netease/weapi';

const WEAPI_IV = Buffer.from('0102030405060708', 'utf8');
const WEAPI_PRESET_KEY = Buffer.from('0CoJUm6Qyw8W8jud', 'utf8');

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
