'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ErrorIcon,
  Headphones,
  Info,
  Lock,
  Logout,
  MusicNote,
  Palette,
  Refresh,
  Sparkle,
  Visibility,
  VisibilityOff,
} from 'yoin-symbols/react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useMusicReport } from '@/components/providers/MusicReportProvider';
import { useYoinTheme } from '@/components/providers/YoinThemeProvider';
import { MaterialShape } from '@/components/yoin/MaterialShape';
import { YoinMotion } from '@/design/motion';
import { getServiceTone } from '@/design/palette';
import { triggerHaptic } from '@/lib/haptics';
import {
  fetchSpotifyStatus,
  logoutSpotifySession,
  SpotifySyncError,
  syncSpotifyLive,
  type SpotifyStatusResponse,
} from '@/lib/spotify/client';
import { buildSpotifyPreviewSnapshot } from '@/lib/spotify/preview';
import type { SpotifyTimeRange } from '@/lib/spotify/types';

const TIME_RANGES: SpotifyTimeRange[] = ['short_term', 'medium_term', 'long_term'];

/** Errors after which the fix is simply signing in again. */
const SIGN_IN_AGAIN_CODES = new Set(['session_expired', 'invalid_state', 'token_exchange_failed', 'access_denied']);

export function SpotifyConnectCard() {
  const { locale, t } = useI18n();
  const { dark, activeSeed, customFocusLabel, focusDynamicEntity } = useYoinTheme();
  const {
    spotifySnapshot,
    saveSpotifySnapshot,
    applySpotifySync,
    disconnectSpotify,
    hydrated,
  } = useMusicReport();

  // Syncs resolve after an await: always merge into the *current* dataset.
  const applySyncRef = useRef(applySpotifySync);
  useEffect(() => {
    applySyncRef.current = applySpotifySync;
  }, [applySpotifySync]);
  const consumedUrlFlags = useRef(false);

  const [status, setStatus] = useState<SpotifyStatusResponse | null>(null);
  const [selectedRange, setSelectedRange] = useState<SpotifyTimeRange>(
    spotifySnapshot?.timeRange ?? 'short_term'
  );
  const [manualToken, setManualToken] = useState('');
  const [showTokenValue, setShowTokenValue] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'info' | 'err';
    text: string;
    /** Show a "sign in again" action next to the message. */
    signIn?: boolean;
  } | null>(null);

  const errorText = useCallback(
    (code: string | null | undefined) => {
      const errors = t.spotify.errors as Record<string, string>;
      return (code && errors[code]) || errors.unknown;
    },
    [t.spotify.errors]
  );

  const tone = getServiceTone('spotify', activeSeed.h, dark);
  const hasManualToken = manualToken.trim().length > 20;
  const activeRange = spotifySnapshot?.timeRange ?? selectedRange;

  const runLiveSync = useCallback(
    async (range: SpotifyTimeRange, explicitToken?: string) => {
      setSyncing(true);
      setFeedback(null);
      try {
        const { snapshot, records, artwork } = await syncSpotifyLive({
          timeRange: range,
          accessToken: explicitToken,
        });
        const { addedCount } = applySyncRef.current(snapshot, records, artwork);
        setStatus((prev) => (prev ? { ...prev, hasSession: true } : prev));
        triggerHaptic('success', { force: true });
        setFeedback({
          kind: 'ok',
          text: `${t.spotify.syncedOkPrefix} ${addedCount} ${t.spotify.syncedOkSuffix}`,
        });
      } catch (err) {
        triggerHaptic('error', { force: true });
        const code = err instanceof SpotifySyncError ? err.code : null;
        if (code === 'session_expired' || code === 'not_allowlisted') {
          setStatus((prev) => (prev ? { ...prev, hasSession: false } : prev));
        }
        setFeedback({
          kind: 'err',
          text: errorText(code ?? (err instanceof SpotifySyncError ? null : 'spotify_unavailable')),
          signIn: code ? SIGN_IN_AGAIN_CODES.has(code) : false,
        });
      } finally {
        setSyncing(false);
      }
    },
    [errorText, t.spotify.syncedOkPrefix, t.spotify.syncedOkSuffix]
  );

  useEffect(() => {
    let cancelled = false;
    fetchSpotifyStatus().then((res) => {
      if (!cancelled) setStatus(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Handle the OAuth redirect flags once local data has loaded, so the first sync
  // merges into the user's saved data rather than the demo placeholder.
  useEffect(() => {
    if (!hydrated || consumedUrlFlags.current) return;
    consumedUrlFlags.current = true;
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      const syncFlag = url.searchParams.get('spotify_sync');
      const errFlag = url.searchParams.get('spotify_error');
      const rangeParam = url.searchParams.get('range');
      const parsedRange: SpotifyTimeRange =
        rangeParam === 'medium_term' || rangeParam === 'long_term'
          ? rangeParam
          : 'short_term';

      if (syncFlag === '1') {
        setSelectedRange(parsedRange);
        window.history.replaceState(null, '', '/import#spotify');
        void runLiveSync(parsedRange);
      } else if (errFlag) {
        window.history.replaceState(null, '', '/import#spotify');
        setFeedback({
          kind: 'err',
          text: errorText(errFlag),
          signIn: SIGN_IN_AGAIN_CODES.has(errFlag),
        });
      }
    }

  }, [errorText, hydrated, runLiveSync]);

  const handleConnectClick = async () => {
    if (syncing) return;
    triggerHaptic('medium');

    if (hasManualToken) {
      await runLiveSync(activeRange, manualToken.trim());
      return;
    }

    if (status?.hasSession) {
      await runLiveSync(activeRange);
      return;
    }

    if (spotifySnapshot?.isPreview) {
      saveSpotifySnapshot(buildSpotifyPreviewSnapshot(activeRange));
      triggerHaptic('success', { force: true });
      setFeedback({ kind: 'ok', text: t.spotify.previewSyncedToast });
      return;
    }

    if (status?.configured) {
      startSignIn();
      return;
    }

    setFeedback({ kind: 'info', text: t.spotify.uiPendingNotice });
  };

  const startSignIn = () => {
    triggerHaptic('medium');
    setSyncing(true);
    window.location.href = `/api/spotify/login?timeRange=${encodeURIComponent(activeRange)}`;
  };

  /** Preview mode, manual token and env setup are for building the app, not for testers. */
  const showDevTools = !status?.configured || process.env.NODE_ENV !== 'production';

  const handlePreview = () => {
    triggerHaptic('success', { force: true });
    saveSpotifySnapshot(buildSpotifyPreviewSnapshot(selectedRange));
    setFeedback({ kind: 'ok', text: t.spotify.previewSyncedToast });
  };

  const handleDisconnect = async () => {
    triggerHaptic('heavy');
    await logoutSpotifySession();
    setStatus((prev) => (prev ? { ...prev, hasSession: false } : prev));
    disconnectSpotify();
    setFeedback(null);
  };

  const handleRangeChange = (range: SpotifyTimeRange) => {
    triggerHaptic('selection');
    setSelectedRange(range);
    if (spotifySnapshot?.isPreview) {
      saveSpotifySnapshot(buildSpotifyPreviewSnapshot(range));
      return;
    }
    if (spotifySnapshot && (status?.hasSession || hasManualToken)) {
      void runLiveSync(range, hasManualToken ? manualToken.trim() : undefined);
    }
  };

  const syncedDateLabel = spotifySnapshot
    ? new Date(spotifySnapshot.syncedAt).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const badgeLabel = spotifySnapshot?.isPreview
    ? t.spotify.previewBadge
    : spotifySnapshot
      ? t.spotify.connectedBadge
      : hasManualToken
        ? t.spotify.readyBadge
        : status?.hasSession
          ? t.spotify.sessionReadyBadge
          : status?.configured
            ? t.spotify.readyBadge
            : t.spotify.notConfiguredBadge;

  const badgeHighlighted = Boolean(
    spotifySnapshot || hasManualToken || status?.hasSession || status?.configured
  );

  return (
    <section
      id="spotify"
      className="rounded-[28px] p-5 sm:p-6"
      style={{
        background: spotifySnapshot
          ? `color-mix(in oklab, ${tone.container} 55%, var(--surfaceContainerLow))`
          : 'var(--surfaceContainerLow)',
        border: `1px solid color-mix(in oklab, ${tone.accent} 28%, var(--outlineVariant))`,
      }}
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <MaterialShape shape="Cookie6Sided" size={50} fill={tone.accent}>
            <span style={{ color: tone.onAccent }}>
              <Headphones size={22} />
            </span>
          </MaterialShape>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-rond text-[20px] font-semibold">{t.spotify.cardTitle}</h2>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  background: spotifySnapshot
                    ? tone.accent
                    : badgeHighlighted
                      ? tone.container
                      : 'var(--surfaceContainerHighest)',
                  color: spotifySnapshot
                    ? tone.onAccent
                    : badgeHighlighted
                      ? tone.onContainer
                      : 'var(--onSurfaceVariant)',
                }}
              >
                {badgeLabel}
              </span>
            </div>
            <p className="mt-1 text-[13px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              {t.spotify.cardSubtitle}
            </p>
            {spotifySnapshot ? (
              <div
                className="tabular-nums mt-1.5 flex flex-wrap items-center gap-2.5 text-[12px]"
                style={{ color: 'var(--onSurfaceVariant)' }}
              >
                <span>
                  {t.spotify.accountPrefix}: <b>{spotifySnapshot.displayName}</b>
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ background: tone.container, color: tone.onContainer }}
                >
                  {spotifySnapshot.product === 'premium' ? t.spotify.planPremium : t.spotify.planFree}
                </span>
                <span>·</span>
                <span>
                  {t.spotify.regionPrefix}: <b>{spotifySnapshot.country}</b>
                </span>
                <span>·</span>
                <span>
                  {t.spotify.lastSyncedPrefix}: {syncedDateLabel}
                </span>
                <span>·</span>
                <span>
                  {t.spotify.savedTracksPrefix}: {spotifySnapshot.savedTracksCount.toLocaleString()}{' '}
                  {t.spotify.songsUnit}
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
            disabled={syncing}
            onClick={handleConnectClick}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial"
            style={{
              background: tone.accent,
              color: tone.onAccent,
            }}
          >
            <Refresh size={18} className={syncing ? 'animate-spin' : ''} />
            <span>
              {syncing
                ? t.spotify.connectingBtn
                : spotifySnapshot || status?.hasSession || hasManualToken
                  ? t.spotify.syncNowBtn
                  : t.spotify.connectBtn}
            </span>
          </motion.button>

          {!spotifySnapshot && showDevTools ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={YoinMotion.expressiveFastSpatial}
              onClick={handlePreview}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold"
              style={{
                background: tone.container,
                color: tone.onContainer,
              }}
            >
              <Sparkle size={16} />
              <span>{t.spotify.previewBtn}</span>
            </motion.button>
          ) : spotifySnapshot ? (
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
              <span>{t.spotify.disconnectBtn}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Time Range Selector Strip */}
      <div
        className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[16px] px-3.5 py-2.5"
        style={{ background: 'var(--surfaceContainer)' }}
      >
        <span className="text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
          {t.spotify.timeRangeLabel}
        </span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.spotify.timeRangeLabel}>
          {TIME_RANGES.map((range) => {
            const active = activeRange === range;
            return (
              <button
                key={range}
                type="button"
                disabled={syncing}
                onClick={() => handleRangeChange(range)}
                className="cursor-pointer rounded-full px-3 py-1 text-[12px] font-semibold transition-colors disabled:opacity-60"
                style={{
                  background: active ? tone.accent : 'var(--surfaceContainerHigh)',
                  color: active ? tone.onAccent : 'var(--onSurfaceVariant)',
                }}
              >
                {t.spotify.ranges[range]}
              </button>
            );
          })}
        </div>
      </div>

      {/* API Scope Note */}
      <div
        className="mt-3 flex items-start gap-2 rounded-[16px] px-3.5 py-2.5 text-[12px] leading-relaxed"
        style={{ background: 'var(--surfaceContainer)', color: 'var(--onSurfaceVariant)' }}
      >
        <Info size={16} className="mt-0.5 shrink-0" style={{ color: tone.accent }} />
        <span>{t.spotify.apiScopeNote}</span>
      </div>

      {/* Feedback Banner */}
      {feedback ? (
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] px-3.5 py-2.5 text-[13px] font-medium"
          style={{
            background:
              feedback.kind === 'ok' ? tone.container : 'var(--surfaceContainerHigh)',
            color:
              feedback.kind === 'err'
                ? 'var(--error)'
                : feedback.kind === 'ok'
                  ? tone.onContainer
                  : 'var(--onSurface)',
          }}
        >
          <div className="flex items-center gap-2.5">
            {feedback.kind === 'ok' ? (
              <CheckCircle size={17} style={{ color: tone.accent }} />
            ) : feedback.kind === 'err' ? (
              <ErrorIcon size={17} />
            ) : (
              <Info size={17} style={{ color: tone.accent }} />
            )}
            <span>{feedback.text}</span>
          </div>
          {feedback.kind === 'err' && feedback.signIn && status?.configured ? (
            <button
              type="button"
              onClick={startSignIn}
              className="inline-flex shrink-0 cursor-pointer items-center rounded-full px-3.5 py-1 text-[12px] font-semibold"
              style={{ background: tone.accent, color: tone.onAccent }}
            >
              {t.spotify.signInAgainBtn}
            </button>
          ) : null}
          {feedback.kind === 'ok' && !spotifySnapshot?.isPreview ? (
            <Link
              href="/"
              onClick={() => triggerHaptic('medium')}
              className="inline-flex shrink-0 items-center rounded-full px-3.5 py-1 text-[12px] font-semibold"
              style={{ background: tone.accent, color: tone.onAccent }}
            >
              {t.importPage.viewReportCta}
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Connected Showcase: Top Tracks + Top Genres */}
      {spotifySnapshot && spotifySnapshot.topTracks.length > 0 ? (
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold">
              <Sparkle size={16} style={{ color: tone.accent }} />
              <span>{t.spotify.topShelfTitle}</span>
            </div>
            <span className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              <Palette size={13} />
              <span>{t.spotify.topShelfHint}</span>
            </span>
          </div>

          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {spotifySnapshot.topTracks.map((item) => {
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

          {spotifySnapshot.topGenres.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {spotifySnapshot.topGenres.map((g) => (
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

      {/* Manual Token & Server Setup Drawer (developer tools) */}
      {showDevTools ? (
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
          <span>{t.spotify.setupTitle}</span>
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
          <span>{t.spotify.manualTokenToggle}</span>
          {showManual ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      ) : null}

      {showDevTools && showManual ? (
        <div className="relative mt-3">
          <input
            type={showTokenValue ? 'text' : 'password'}
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder={t.spotify.manualTokenPlaceholder}
            className="h-10 w-full rounded-[12px] pl-3 pr-10 text-[13px] outline-none"
            style={{
              background: 'var(--surfaceContainerHigh)',
              color: 'var(--onSurface)',
              border: '1px solid var(--outlineVariant)',
            }}
          />
          <button
            type="button"
            onClick={() => setShowTokenValue((v) => !v)}
            aria-label={showTokenValue ? 'Hide token' : 'Show token'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1"
            style={{ color: 'var(--onSurfaceVariant)' }}
          >
            {showTokenValue ? <VisibilityOff size={16} /> : <Visibility size={16} />}
          </button>
        </div>
      ) : null}

      {showDevTools && showSetup ? (
        <div
          className="mt-3 space-y-1.5 rounded-[16px] p-3.5 text-[12px] leading-relaxed"
          style={{ background: 'var(--surfaceContainer)', color: 'var(--onSurfaceVariant)' }}
        >
          {t.spotify.setupSteps.map((step) => (
            <div key={step}>{step}</div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
