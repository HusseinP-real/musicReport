import { encodeAnonymousUsername, type NeteaseHandshakeContext } from './device';
import { eapiPost } from './eapi';
import { weapiPost } from './weapi';

/**
 * Ensures the handshake context carries a valid visitor `MUSIC_A` token from
 * NetEase's `/api/register/anonimous` endpoint before issuing QR or SMS logins.
 */
export async function ensureAnonymousSession(
  ctx: NeteaseHandshakeContext
): Promise<NeteaseHandshakeContext> {
  if (ctx.musicA) return ctx;

  const username = encodeAnonymousUsername(ctx.deviceId);
  try {
    await eapiPost<{ code?: number; userId?: number }>(
      '/api/register/anonimous',
      { username },
      { ctx }
    );
  } catch {
    // Fallback to weapi below if eapi fails
  }

  if (!ctx.musicA) {
    try {
      await weapiPost<{ code?: number; userId?: number }>(
        'https://music.163.com/weapi/register/anonimous',
        { username },
        { ctx }
      );
    } catch {
      // Swallow errors so login flows still attempt even if anonymous registration is unreachable
    }
  }

  return ctx;
}
