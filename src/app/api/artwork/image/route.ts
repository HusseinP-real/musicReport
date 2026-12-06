import { isAllowedArtworkUrl } from '@/lib/music/artwork';

/**
 * Same-origin pass-through for album covers / artist photos, used only by the
 * share-poster renderer: drawing a cross-origin image without CORS headers taints
 * the canvas and blocks PNG export. Only https URLs on the music-CDN allowlist
 * are fetched; nothing about the user is sent upstream.
 */
export const runtime = 'nodejs';

const MAX_BYTES = 6 * 1024 * 1024;
const TIMEOUT_MS = 8000;

export async function GET(request: Request) {
  const target = new URL(request.url).searchParams.get('url');
  if (!isAllowedArtworkUrl(target)) {
    return new Response('Unsupported artwork URL', { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: { Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'force-cache',
    });
  } catch {
    return new Response('Artwork fetch failed', { status: 502 });
  }

  if (!isAllowedArtworkUrl(upstream.url || target)) {
    return new Response('Unsupported redirect', { status: 400 });
  }
  const type = upstream.headers.get('content-type') ?? '';
  if (!upstream.ok || !type.startsWith('image/')) {
    return new Response('Artwork unavailable', { status: 502 });
  }
  const declared = Number(upstream.headers.get('content-length') ?? 0);
  if (declared > MAX_BYTES) return new Response('Artwork too large', { status: 413 });

  const body = await upstream.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return new Response('Artwork too large', { status: 413 });

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
