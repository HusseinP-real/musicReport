import crypto from 'node:crypto';

const MAX_TTL_SECONDS = 15_552_000; // 180 days (Apple Music maximum)
const DEFAULT_TTL_SECONDS = 43_200; // 12 hours

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

/**
 * Normalizes `.env` Apple Music `.p8` private key formats:
 * - raw multi-line PEM
 * - single-line `\n`-escaped PEM
 * - base64-encoded PEM string
 */
export function normalizePrivateKey(raw: string): string {
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  const withNewlines = trimmed.replace(/\\n/g, '\n');
  if (withNewlines.includes('-----BEGIN')) {
    return withNewlines;
  }

  // Fallback: base64-encoded PEM
  const decoded = Buffer.from(trimmed, 'base64').toString('utf8').trim();
  if (decoded.includes('-----BEGIN')) {
    return decoded;
  }

  throw new Error('Invalid Apple Music private key format (expected PKCS#8 PEM)');
}

export interface SignDeveloperTokenInput {
  teamId: string;
  keyId: string;
  privateKey: string;
  ttlSeconds?: number;
  nowEpochSeconds?: number;
}

/**
 * Signs an Apple Music Developer Token (ES256 / IEEE P1363 JWT) using Node.js `crypto`.
 */
export function signAppleMusicDeveloperToken({
  teamId,
  keyId,
  privateKey,
  ttlSeconds = DEFAULT_TTL_SECONDS,
  nowEpochSeconds = Math.floor(Date.now() / 1000),
}: SignDeveloperTokenInput): { token: string; expiresAt: number } {
  const cleanTeamId = teamId.trim();
  const cleanKeyId = keyId.trim();
  if (!cleanTeamId || !cleanKeyId) {
    throw new Error('APPLE_MUSIC_TEAM_ID and APPLE_MUSIC_KEY_ID must be non-empty');
  }

  const clampedTtl = Math.max(300, Math.min(MAX_TTL_SECONDS, Math.floor(ttlSeconds)));
  const expiresAt = nowEpochSeconds + clampedTtl;

  const header = toBase64Url(JSON.stringify({ alg: 'ES256', kid: cleanKeyId }));
  const payload = toBase64Url(
    JSON.stringify({
      iss: cleanTeamId,
      iat: nowEpochSeconds,
      exp: expiresAt,
    })
  );

  const signingInput = `${header}.${payload}`;
  const pem = normalizePrivateKey(privateKey);
  const keyObj = crypto.createPrivateKey(pem);
  const signature = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: keyObj,
    dsaEncoding: 'ieee-p1363',
  });

  return {
    token: `${signingInput}.${toBase64Url(signature)}`,
    expiresAt,
  };
}

/**
 * Checks 3-part JWT shape & ES256 header and extracts `exp` (epoch seconds), or null.
 */
export function inspectDeveloperTokenExpiry(token: string): number | null {
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3 || parts.some((p) => p.length === 0)) return null;
    const header = JSON.parse(fromBase64Url(parts[0])) as { alg?: unknown };
    if (header.alg !== 'ES256') return null;
    const payload = JSON.parse(fromBase64Url(parts[1])) as { exp?: unknown };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return null;
    return payload.exp;
  } catch {
    return null;
  }
}
