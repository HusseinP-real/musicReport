import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

// Only used outside production (local dev / tests). Never used to protect real sessions.
const DEFAULT_DEV_SECRET = 'musicreport-local-stateless-dev-key-v1';
const MIN_SECRET_LENGTH = 32;

export class SessionSecretMissingError extends Error {
  constructor() {
    super(
      `SESSION_COOKIE_SECRET must be set to a random string of at least ${MIN_SECRET_LENGTH} characters in production.`
    );
    this.name = 'SessionSecretMissingError';
  }
}

function getEncryptionKey(): Buffer {
  const secret = process.env.SESSION_COOKIE_SECRET?.trim();

  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    // Fail closed: a missing/weak secret in production would let anyone forge or
    // decrypt session cookies (the dev fallback is public in the repo).
    if (process.env.NODE_ENV === 'production') {
      throw new SessionSecretMissingError();
    }
    return createHash('sha256').update(secret || DEFAULT_DEV_SECRET).digest();
  }

  return createHash('sha256').update(secret).digest();
}

export function sealSessionPayload<T>(payload: T): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [
    iv.toString('base64url'),
    authTag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function unsealSessionPayload<T>(sealed: string | undefined | null): T | null {
  if (!sealed || typeof sealed !== 'string') return null;
  const parts = sealed.split('.');
  if (parts.length !== 3) return null;

  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const ciphertext = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      return null;
    }

    const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function buildCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}
