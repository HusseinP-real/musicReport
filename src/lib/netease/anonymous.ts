import { encodeAnonymousUsername, type NeteaseHandshakeContext } from './device';
import { weapiPost } from './weapi';

/**
 * Ensures the handshake context carries a valid visitor `MUSIC_A` token from
 * NetEase's `/weapi/register/anonimous` endpoint before issuing QR, SMS, or public UID calls.
 */
export async function ensureAnonymousSession(
  ctx: NeteaseHandshakeContext
): Promise<NeteaseHandshakeContext> {
  if (ctx.musicA) return ctx;

  const username = encodeAnonymousUsername(ctx.deviceId);
  try {
    await weapiPost<{ code?: number; userId?: number }>(
      'https://music.163.com/weapi/register/anonimous',
      { username },
      { ctx }
    );
  } catch {
    // Swallow errors so login flows still attempt even if anonymous registration is unreachable
  }

  return ctx;
}
