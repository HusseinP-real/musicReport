import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  sealSessionPayload,
  SessionSecretMissingError,
  unsealSessionPayload,
} from '@/lib/server/sessionCookie';

describe('AES-256-GCM stateless session cookie helper', () => {
  it('seals and unseals structured payloads symmetrically', () => {
    const payload = {
      accessToken: 'BQD_test_access_token_12345',
      refreshToken: 'AQA_test_refresh_token_67890',
      expiresAt: 1_800_000_000_000,
    };

    const sealed = sealSessionPayload(payload);
    expect(sealed.split('.')).toHaveLength(3);
    expect(sealed).not.toContain('BQD_test_access_token');

    const unsealed = unsealSessionPayload<typeof payload>(sealed);
    expect(unsealed).toEqual(payload);
  });

  it('returns null for tampered, empty, or invalid cookie values', () => {
    const sealed = sealSessionPayload({ uid: '32953014' });
    const parts = sealed.split('.');
    const tampered = `${parts[0]}.${parts[1]}.AAAA${parts[2].slice(4)}`;

    expect(unsealSessionPayload(tampered)).toBeNull();
    expect(unsealSessionPayload('')).toBeNull();
    expect(unsealSessionPayload('invalid.cookie')).toBeNull();
    expect(unsealSessionPayload(undefined)).toBeNull();
  });
});

describe('session secret enforcement', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('refuses to seal in production when SESSION_COOKIE_SECRET is missing or too short', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_COOKIE_SECRET', '');
    expect(() => sealSessionPayload({ uid: '1' })).toThrow(SessionSecretMissingError);

    vi.stubEnv('SESSION_COOKIE_SECRET', 'too-short');
    expect(() => sealSessionPayload({ uid: '1' })).toThrow(SessionSecretMissingError);
  });

  it('does not borrow other platform secrets as the cookie key', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_COOKIE_SECRET', '');
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'x'.repeat(40));
    expect(() => sealSessionPayload({ uid: '1' })).toThrow(SessionSecretMissingError);
  });

  it('round-trips with a proper production secret and rejects cookies sealed with another key', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SESSION_COOKIE_SECRET', 'a'.repeat(40));
    const sealed = sealSessionPayload({ uid: '42' });
    expect(unsealSessionPayload(sealed)).toEqual({ uid: '42' });

    vi.stubEnv('SESSION_COOKIE_SECRET', 'b'.repeat(40));
    expect(unsealSessionPayload(sealed)).toBeNull();
  });
});
