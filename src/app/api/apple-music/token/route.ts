import { NextResponse } from 'next/server';
import {
  inspectDeveloperTokenExpiry,
  signAppleMusicDeveloperToken,
} from '@/lib/apple-music/jwt';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const teamId = process.env.APPLE_MUSIC_TEAM_ID?.trim();
  const keyId = process.env.APPLE_MUSIC_KEY_ID?.trim();
  const privateKey = process.env.APPLE_MUSIC_PRIVATE_KEY?.trim();

  // Priority 1: Sign a fresh ES256 JWT from Team ID + Key ID + .p8 Private Key
  if (teamId || keyId || privateKey) {
    const missing: string[] = [];
    if (!teamId) missing.push('APPLE_MUSIC_TEAM_ID');
    if (!keyId) missing.push('APPLE_MUSIC_KEY_ID');
    if (!privateKey) missing.push('APPLE_MUSIC_PRIVATE_KEY');

    if (missing.length > 0) {
      return NextResponse.json(
        {
          configured: false,
          missing,
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    try {
      const { token, expiresAt } = signAppleMusicDeveloperToken({
        teamId: teamId!,
        keyId: keyId!,
        privateKey: privateKey!,
      });
      return NextResponse.json(
        {
          configured: true,
          developerToken: token,
          expiresAt,
          source: 'server_signing',
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    } catch {
      return NextResponse.json(
        {
          configured: true,
          error: 'Failed to sign Apple Music Developer Token. Check Team ID, Key ID, and PKCS#8 .p8 key format.',
        },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  // Priority 2: Pre-signed static Developer Token
  const staticToken = process.env.APPLE_MUSIC_DEVELOPER_TOKEN?.trim();
  if (staticToken) {
    const expiresAt = inspectDeveloperTokenExpiry(staticToken);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!expiresAt || expiresAt <= nowSec + 60) {
      return NextResponse.json(
        {
          configured: true,
          error: 'Configured APPLE_MUSIC_DEVELOPER_TOKEN is invalid or expired.',
        },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      {
        configured: true,
        developerToken: staticToken,
        expiresAt,
        source: 'static_env',
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // Priority 3: External HTTPS Token Endpoint (e.g. Cloudflare Worker / YoinTokenService)
  const endpoint = process.env.APPLE_MUSIC_TOKEN_ENDPOINT?.trim();
  if (endpoint) {
    try {
      const url = new URL(endpoint);
      if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
        throw new Error('Token endpoint must use HTTPS');
      }
      const res = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        return NextResponse.json(
          {
            configured: true,
            error: `Upstream Apple Music token endpoint returned HTTP ${res.status}.`,
          },
          { status: 502, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      const data = (await res.json()) as { developerToken?: string };
      const expiresAt = data.developerToken ? inspectDeveloperTokenExpiry(data.developerToken) : null;
      if (!data.developerToken || !expiresAt) {
        return NextResponse.json(
          {
            configured: true,
            error: 'Upstream token endpoint did not return a valid ES256 developerToken.',
          },
          { status: 502, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      return NextResponse.json(
        {
          configured: true,
          developerToken: data.developerToken,
          expiresAt,
          source: 'remote_endpoint',
        },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    } catch {
      return NextResponse.json(
        {
          configured: true,
          error: 'Failed to reach APPLE_MUSIC_TOKEN_ENDPOINT.',
        },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  return NextResponse.json(
    {
      configured: false,
      missing: ['APPLE_MUSIC_TEAM_ID', 'APPLE_MUSIC_KEY_ID', 'APPLE_MUSIC_PRIVATE_KEY'],
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
