'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ErrorIcon,
  Info,
  Lock,
  Logout,
  MusicNote,
  Palette,
  Refresh,
  Sparkle,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { YoinMotion } from '@/design/motion';
import { getServiceTone } from '@/design/palette';
import {
  authorizeAndSyncAppleMusic,
  fetchServerDeveloperToken,
  unauthorizeAppleMusic,
} from '@/lib/apple-music/client';
import { triggerHaptic } from '@/lib/haptics';
import type { AppleMusicTokenResponse } from '@/lib/apple-music/types';

export function AppleMusicConnectCard() {
  const { locale, t } = useI18n();
  const { dark, activeSeed, customFocusLabel, focusDynamicEntity } = useYoinTheme();
  const { appleMusicSnapshot, applyAppleMusicSync, disconnectAppleMusic } = useMusicReport();

  const [tokenStatus, setTokenStatus] = useState<AppleMusicTokenResponse | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const tone = getServiceTone('apple_music', activeSeed.h, dark);

  useEffect(() => {
    let cancelled = false;
    fetchServerDeveloperToken()
      .then((res) => {
        if (!cancelled) {
          setTokenStatus(res);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTokenStatus({ configured: false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveToken = manualToken.trim() || tokenStatus?.developerToken || '';
  const canConnect = effectiveToken.length > 20;

  const handleConnectAndSync = async () => {
    triggerHaptic('medium');
    setFeedback(null);
    setSyncing(true);
    try {
      let devToken = manualToken.trim();
      if (!devToken) {
        const latest = await fetchServerDeveloperToken();
        setTokenStatus(latest);
        if (!latest.configured || !latest.developerToken) {
          throw new Error(latest.error || 'Apple Music Developer Token is not configured on the server.');
        }
        devToken = latest.developerToken;
      }

      const { snapshot, records } = await authorizeAndSyncAppleMusic(devToken);
      const { addedCount } = applyAppleMusicSync(snapshot, records);

      triggerHaptic('success', { force: true });
      setFeedback({
        kind: 'ok',
        text: `${t.appleMusic.syncedOkPrefix} ${addedCount} ${t.appleMusic.syncedOkMiddle} ${snapshot.heavyRotation.length} ${t.appleMusic.syncedOkSuffix}`,
      });
    } catch (err) {
      triggerHaptic('error', { force: true });
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Apple Music connection failed.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    triggerHaptic('heavy');
    await unauthorizeAppleMusic();
    disconnectAppleMusic();
    setFeedback(null);
  };

  const syncedDateLabel = appleMusicSnapshot
    ? new Date(appleMusicSnapshot.syncedAt).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <section
      id="apple-music"
      className="rounded-[28px] p-5 sm:p-6"
      style={{
        background: appleMusicSnapshot
          ? `color-mix(in oklab, ${tone.container} 55%, var(--surfaceContainerLow))`
          : 'var(--surfaceContainerLow)',
        border: `1px solid color-mix(in oklab, ${tone.accent} 28%, var(--outlineVariant))`,
      }}
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <MaterialShape shape="Clover4Leaf" size={50} fill={tone.accent}>
            <span style={{ color: tone.onAccent }}>
              <MusicNote size={22} />
            </span>
          </MaterialShape>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-rond text-[20px] font-semibold">{t.appleMusic.cardTitle}</h2>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  background: appleMusicSnapshot
                    ? tone.accent
                    : tokenStatus?.configured
                      ? tone.container
                      : 'var(--surfaceContainerHighest)',
                  color: appleMusicSnapshot
                    ? tone.onAccent
                    : tokenStatus?.configured
                      ? tone.onContainer
                      : 'var(--onSurfaceVariant)',
                }}
              >
                {appleMusicSnapshot
                  ? t.appleMusic.connectedBadge
                  : canConnect
                    ? t.appleMusic.readyBadge
                    : t.appleMusic.notConfiguredBadge}
              </span>
            </div>
            <p className="mt-1 text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.appleMusic.cardSubtitle}
            </p>
            {appleMusicSnapshot ? (
              <div className="tabular-nums mt-1.5 flex flex-wrap items-center gap-3 text-[12px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                <span>
                  {t.appleMusic.storefrontPrefix}: <b>{appleMusicSnapshot.storefront.toUpperCase()}</b>
                </span>
                <span>·</span>
                <span>
                  {t.appleMusic.lastSyncedPrefix}: {syncedDateLabel}
                </span>
                <span>·</span>
                <span>
                  {t.appleMusic.librarySnapshotLabel}: {appleMusicSnapshot.libraryStats.songCount} {t.appleMusic.songsUnit}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Actions */}
        <div className="flex w-full flex-wrap items-center gap-2 self-start sm:w-auto sm:self-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={YoinMotion.expressiveFastSpatial}
            disabled={syncing || !canConnect}
            onClick={handleConnectAndSync}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            style={{
              background: tone.accent,
              color: tone.onAccent,
            }}
          >
            <Refresh size={18} className={syncing ? 'animate-spin' : ''} />
            <span>
              {syncing
                ? t.appleMusic.connectingBtn
                : appleMusicSnapshot
                  ? t.appleMusic.syncNowBtn
                  : t.appleMusic.connectBtn}
            </span>
          </motion.button>

          {appleMusicSnapshot ? (
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"
              style={{
                background: 'var(--surfaceContainerHigh)',
                color: 'var(--onSurfaceVariant)',
              }}
            >
              <Logout size={16} />
              <span>{t.appleMusic.disconnectBtn}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* API Scope Note */}
      <div
        className="mt-4 flex items-start gap-2 rounded-[16px] px-3.5 py-2.5 text-[12px] leading-relaxed"
        style={{ background: 'var(--surfaceContainer)', color: 'var(--onSurfaceVariant)' }}
      >
        <Info size={16} className="mt-0.5 shrink-0" style={{ color: tone.accent }} />
        <span>{t.appleMusic.apiScopeNote}</span>
      </div>

      {/* Feedback Banner */}
      {feedback ? (
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] px-3.5 py-2.5 text-[13px] font-medium"
          style={{
            background: feedback.kind === 'ok' ? tone.container : 'var(--surfaceContainerHigh)',
            color: feedback.kind === 'ok' ? tone.onContainer : 'var(--error)',
          }}
        >
          <div className="flex items-center gap-2.5">
            {feedback.kind === 'ok' ? <CheckCircle size={17} /> : <ErrorIcon size={17} />}
            <span>{feedback.text}</span>
          </div>
          {feedback.kind === 'ok' ? (
            <Link
              href="/app"
              onClick={() => triggerHaptic('medium')}
              className="inline-flex shrink-0 items-center rounded-full px-3.5 py-1 text-[12px] font-semibold"
              style={{ background: tone.accent, color: tone.onAccent }}
            >
              {t.importPage.viewReportCta}
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Connected Showcase: Heavy Rotation + Top Genres */}
      {appleMusicSnapshot && appleMusicSnapshot.heavyRotation.length > 0 ? (
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold">
              <Sparkle size={16} style={{ color: tone.accent }} />
              <span>{t.appleMusic.heavyRotationTitle}</span>
            </div>
            <span className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              <Palette size={13} />
              <span>{t.appleMusic.heavyRotationHint}</span>
            </span>
          </div>

          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {appleMusicSnapshot.heavyRotation.map((item) => {
              const focused = customFocusLabel === item.name;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    focusDynamicEntity(
                      focused ? null : item.name,
                      item.bgColor ?? undefined
                    );
                  }}
                  className="group flex w-[132px] shrink-0 cursor-pointer flex-col text-left transition-transform active:scale-[0.97]"
                >
                  <div
                    className="relative h-[132px] w-[132px] overflow-hidden rounded-[14px]"
                    style={{
                      background: item.bgColor ?? 'var(--surfaceContainerHighest)',
                      outline: focused ? `2px solid ${tone.accent}` : 'none',
                    }}
                  >
                    {item.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.artworkUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <MusicNote size={28} />
                      </div>
                    )}
                    {focused ? (
                      <span
                        className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full"
                        style={{ background: tone.accent, color: tone.onAccent }}
                      >
                        <Check size={14} />
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-2 truncate text-[13px] font-semibold">{item.name}</div>
                  <div className="truncate text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {item.artistName}
                  </div>
                </button>
              );
            })}
          </div>

          {appleMusicSnapshot.libraryStats.topGenres.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {appleMusicSnapshot.libraryStats.topGenres.map((g) => (
                <span
                  key={g.name}
                  className="tabular-nums rounded-full px-3 py-1 text-[11px] font-medium"
                  style={{ background: 'var(--surfaceContainerHigh)', color: 'var(--onSurface)' }}
                >
                  {g.name} · {g.count}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Manual Token & Server Setup Drawer */}
      <div className="mt-4 flex flex-wrap items-center gap-4 text-[12px]">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setShowSetup((s) => !s);
          }}
          className="inline-flex cursor-pointer items-center gap-1 font-medium"
          style={{ color: tone.accent }}
        >
          <Lock size={14} />
          <span>{t.appleMusic.setupTitle}</span>
          {showSetup ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setShowManual((s) => !s);
          }}
          className="inline-flex cursor-pointer items-center gap-1 font-medium"
          style={{ color: 'var(--onSurfaceVariant)' }}
        >
          <span>{t.appleMusic.manualTokenToggle}</span>
          {showManual ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {showManual ? (
        <div className="mt-3">
          <input
            type="password"
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder={t.appleMusic.manualTokenPlaceholder}
            className="h-10 w-full rounded-[12px] px-3 text-[13px] outline-none"
            style={{
              background: 'var(--surfaceContainerHigh)',
              color: 'var(--onSurface)',
              border: '1px solid var(--outlineVariant)',
            }}
          />
        </div>
      ) : null}

      {showSetup ? (
        <div
          className="mt-3 space-y-1.5 rounded-[16px] p-3.5 text-[12px] leading-relaxed"
          style={{ background: 'var(--surfaceContainer)', color: 'var(--onSurfaceVariant)' }}
        >
          {t.appleMusic.setupSteps.map((step) => (
            <div key={step}>{step}</div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
