'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { getServiceLabel } from '@/lib/i18n/dictionaries';
import { isAllowedArtworkUrl } from '@/lib/music/artwork';
import { triggerHaptic } from '@/lib/haptics';

type ProfilePlatform = 'netease' | 'spotify';

interface PlatformProfile {
  platform: ProfilePlatform;
  name: string;
  avatarUrl: string | null;
  syncedAt: number;
}

const PREF_KEY = 'musicreport_profile_platform';

/**
 * The signed-in user's avatar + nickname from the connected platform.
 * With several platforms connected, the most recently synced one is shown by
 * default and a tap cycles through them (choice remembered locally).
 * Apple Music has no profile API, and file imports carry no profile, so nothing
 * is shown for those.
 */
export function UserAvatar() {
  const { isDemo, neteaseSnapshot, spotifySnapshot } = useMusicReport();
  const { locale, t } = useI18n();
  const [preferred, setPreferred] = useState<ProfilePlatform | null>(null);
  const [broken, setBroken] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(PREF_KEY);
    if (saved === 'netease' || saved === 'spotify') setPreferred(saved);
  }, []);

  const profiles = useMemo<PlatformProfile[]>(() => {
    const list: PlatformProfile[] = [];
    if (neteaseSnapshot && !neteaseSnapshot.isPreview) {
      list.push({
        platform: 'netease',
        name: neteaseSnapshot.nickname,
        avatarUrl: isAllowedArtworkUrl(neteaseSnapshot.avatarUrl) ? neteaseSnapshot.avatarUrl : null,
        syncedAt: neteaseSnapshot.syncedAt,
      });
    }
    if (spotifySnapshot && !spotifySnapshot.isPreview) {
      list.push({
        platform: 'spotify',
        name: spotifySnapshot.displayName,
        avatarUrl: isAllowedArtworkUrl(spotifySnapshot.avatarUrl) ? spotifySnapshot.avatarUrl : null,
        syncedAt: spotifySnapshot.syncedAt,
      });
    }
    return list.sort((a, b) => b.syncedAt - a.syncedAt);
  }, [neteaseSnapshot, spotifySnapshot]);

  if (isDemo || profiles.length === 0) return null;

  const active = profiles.find((p) => p.platform === preferred) ?? profiles[0];
  const canSwitch = profiles.length > 1;
  const platformLabel = getServiceLabel(active.platform, locale);
  const label = `${active.name} · ${platformLabel}${canSwitch ? ` · ${t.shell.switchProfileHint}` : ''}`;
  const showImage = active.avatarUrl && broken !== active.avatarUrl;

  const handleClick = () => {
    if (!canSwitch) return;
    const idx = profiles.findIndex((p) => p.platform === active.platform);
    const next = profiles[(idx + 1) % profiles.length].platform;
    triggerHaptic('selection');
    setPreferred(next);
    window.localStorage.setItem(PREF_KEY, next);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={label}
      aria-label={label}
      className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full ${
        canSwitch ? 'cursor-pointer active:scale-95' : 'cursor-default'
      }`}
      style={{ background: 'var(--secondaryContainer)', color: 'var(--onSecondaryContainer)' }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote platform avatar
        <img
          src={active.avatarUrl!}
          alt=""
          width={36}
          height={36}
          referrerPolicy="no-referrer"
          onError={() => setBroken(active.avatarUrl)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="font-rond text-[14px] font-semibold">{Array.from(active.name)[0] ?? '?'}</span>
      )}
    </button>
  );
}
