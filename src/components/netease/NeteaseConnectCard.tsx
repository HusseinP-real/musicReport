'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Cloud,
  Code,
  ErrorIcon,
  Info,
  Lock,
  Logout,
  MusicNote,
  Palette,
  Qr,
  Refresh,
  Smartphone,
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
  checkNeteaseQr,
  createNeteaseQr,
  fetchNeteaseStatus,
  loginNeteaseSms,
  logoutNeteaseSession,
  sendNeteaseSmsCode,
  syncNeteaseLive,
  type NeteaseStatusResponse,
} from '@/lib/netease/client';
import { buildNeteasePreviewSnapshot } from '@/lib/netease/preview';
import type { NeteaseLoginMethod, NeteaseRankType } from '@/lib/netease/types';

const COUNTRY_CODES = ['+86', '+61', '+852', '+886', '+81', '+1'] as const;

export function NeteaseConnectCard() {
  const { locale, t } = useI18n();
  const { dark, activeSeed, customFocusLabel, focusDynamicEntity } = useYoinTheme();
  const {
    neteaseSnapshot,
    saveNeteaseSnapshot,
    applyNeteaseSync,
    disconnectNetease,
  } = useMusicReport();

  const [status, setStatus] = useState<NeteaseStatusResponse | null>(null);
  const [loginMethod, setLoginMethod] = useState<NeteaseLoginMethod>(
    neteaseSnapshot?.loginMethod ?? 'qr'
  );
  const [rankType, setRankType] = useState<NeteaseRankType>(neteaseSnapshot?.rankType ?? 'week');

  // QR state
  const [qrGenerated, setQrGenerated] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrKey, setQrKey] = useState<string | null>(null);
  const [qrImgUrl, setQrImgUrl] = useState<string | null>(null);
  const [qrSecondsLeft, setQrSecondsLeft] = useState(0);
  const [qrScanned, setQrScanned] = useState(false);
  const [qrScannedNickname, setQrScannedNickname] = useState<string | null>(null);

  // Phone SMS state
  const [countryCode, setCountryCode] = useState<string>('+86');
  const [phone, setPhone] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [smsCooldown, setSmsCooldown] = useState(0);

  // UID / Cookie state
  const [uidInput, setUidInput] = useState(neteaseSnapshot?.uid ?? '');
  const [cookieInput, setCookieInput] = useState('');
  const [showCookie, setShowCookie] = useState(false);

  const [syncing, setSyncing] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'info' | 'err'; text: string } | null>(
    null
  );

  const tone = getServiceTone('netease', activeSeed.h, dark);
  const activeRankType = neteaseSnapshot?.rankType ?? rankType;

  const requestNewQr = useCallback(async () => {
    setQrLoading(true);
    setQrScanned(false);
    setQrScannedNickname(null);
    try {
      const res = await createNeteaseQr();
      setQrKey(res.key);
      setQrImgUrl(res.qrimg);
      setQrGenerated(true);
      setQrSecondsLeft(120);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to generate QR code',
      });
    } finally {
      setQrLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchNeteaseStatus().then((res) => {
      if (!cancelled) {
        setStatus(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-generate a real scannable NetEase QR code when opening the QR tab unconnected
  useEffect(() => {
    if (neteaseSnapshot || loginMethod !== 'qr' || qrGenerated || qrLoading) return;
    void requestNewQr();
  }, [neteaseSnapshot, loginMethod, qrGenerated, qrLoading, requestNewQr]);

  const runLiveSync = useCallback(
    async (options: {
      rank: NeteaseRankType;
      method: NeteaseLoginMethod;
      uid?: string;
      cookie?: string;
    }) => {
      setSyncing(true);
      setFeedback(null);
      try {
        const { snapshot, records } = await syncNeteaseLive({
          rankType: options.rank,
          loginMethod: options.method,
          uid: options.uid,
          cookie: options.cookie,
        });
        const { addedCount } = applyNeteaseSync(snapshot, records);
        setStatus((prev) => (prev ? { ...prev, hasSession: true } : prev));
        triggerHaptic('success', { force: true });
        setFeedback({
          kind: 'ok',
          text: `${t.netease.syncedOkPrefix} ${addedCount} ${t.netease.syncedOkSuffix}`,
        });
      } catch (err) {
        triggerHaptic('error', { force: true });
        setFeedback({
          kind: 'err',
          text: err instanceof Error ? err.message : 'NetEase sync failed.',
        });
      } finally {
        setSyncing(false);
      }
    },
    [applyNeteaseSync, t.netease.syncedOkPrefix, t.netease.syncedOkSuffix]
  );

  useEffect(() => {
    if (!qrGenerated || qrSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setQrSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [qrGenerated, qrSecondsLeft]);

  useEffect(() => {
    if (neteaseSnapshot || !qrGenerated || !qrKey || qrSecondsLeft <= 0) return;
    const pollTimer = window.setInterval(() => {
      void checkNeteaseQr(qrKey)
        .then((res) => {
          if (res.authorized) {
            setQrGenerated(false);
            setQrKey(null);
            setQrImgUrl(null);
            setQrSecondsLeft(0);
            setQrScanned(false);
            setQrScannedNickname(null);
            void runLiveSync({ rank: rankType, method: 'qr' });
          } else if (res.scanned) {
            setQrScanned(true);
            if (res.nickname) setQrScannedNickname(res.nickname);
          } else if (res.code === 800) {
            setQrSecondsLeft(0);
            setQrScanned(false);
          }
        })
        .catch(() => undefined);
    }, 2000);
    return () => window.clearInterval(pollTimer);
  }, [neteaseSnapshot, qrGenerated, qrKey, qrSecondsLeft, rankType, runLiveSync]);

  useEffect(() => {
    if (smsCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setSmsCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [smsCooldown]);

  const handleGenerateQr = async () => {
    triggerHaptic('medium');
    setFeedback(null);
    await requestNewQr();
  };

  const handleSimulateQrScan = () => {
    triggerHaptic('success', { force: true });
    saveNeteaseSnapshot(
      buildNeteasePreviewSnapshot({
        rankType,
        loginMethod: 'qr',
      })
    );
    setQrGenerated(false);
    setQrSecondsLeft(0);
    setQrScanned(false);
    setFeedback({ kind: 'ok', text: t.netease.previewSyncedToast });
  };

  const handleSendSmsCode = async () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 6) {
      triggerHaptic('error', { force: true });
      setFeedback({ kind: 'err', text: t.netease.phoneInvalidErr });
      return;
    }
    triggerHaptic('medium');
    setFeedback(null);

    try {
      await sendNeteaseSmsCode(digits, countryCode.replace('+', ''));
      setSmsCooldown(60);
      setFeedback({ kind: 'ok', text: t.netease.codeSentNotice });
    } catch (err) {
      triggerHaptic('error', { force: true });
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to send SMS',
      });
    }
  };

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 6) {
      triggerHaptic('error', { force: true });
      setFeedback({ kind: 'err', text: t.netease.phoneInvalidErr });
      return;
    }

    setSyncing(true);
    setFeedback(null);
    try {
      const res = await loginNeteaseSms(
        digits,
        smsCode.trim(),
        countryCode.replace('+', '')
      );
      await runLiveSync({
        rank: rankType,
        method: 'phone',
        uid: res.uid,
      });
    } catch (err) {
      triggerHaptic('error', { force: true });
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'SMS login failed',
      });
      setSyncing(false);
    }
  };

  const handleCookieLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uidInput.trim() && !cookieInput.trim() && !status?.hasSession) {
      triggerHaptic('error', { force: true });
      setFeedback({ kind: 'err', text: t.netease.uidOrCookieRequiredErr });
      return;
    }
    triggerHaptic('medium');
    await runLiveSync({
      rank: rankType,
      method: 'cookie',
      uid: uidInput.trim() || undefined,
      cookie: cookieInput.trim() || undefined,
    });
  };

  const handlePreview = () => {
    triggerHaptic('success', { force: true });
    saveNeteaseSnapshot(
      buildNeteasePreviewSnapshot({
        rankType,
        loginMethod,
        uid: uidInput.trim() || undefined,
      })
    );
    setFeedback({ kind: 'ok', text: t.netease.previewSyncedToast });
  };

  const handleSyncNow = async () => {
    if (!neteaseSnapshot) return;
    if (neteaseSnapshot.isPreview) {
      triggerHaptic('success', { force: true });
      saveNeteaseSnapshot(
        buildNeteasePreviewSnapshot({
          rankType: neteaseSnapshot.rankType,
          loginMethod: neteaseSnapshot.loginMethod,
          uid: neteaseSnapshot.uid,
          nickname: neteaseSnapshot.nickname,
        })
      );
      setFeedback({ kind: 'ok', text: t.netease.previewSyncedToast });
      return;
    }

    triggerHaptic('medium');
    await runLiveSync({
      rank: neteaseSnapshot.rankType,
      method: neteaseSnapshot.loginMethod,
      uid: neteaseSnapshot.uid,
      cookie: cookieInput.trim() || undefined,
    });
  };

  const handleDisconnect = async () => {
    triggerHaptic('heavy');
    await logoutNeteaseSession();
    setStatus((prev) => (prev ? { ...prev, hasSession: false } : prev));
    setQrGenerated(false);
    setQrKey(null);
    setQrImgUrl(null);
    setQrSecondsLeft(0);
    setQrScanned(false);
    setQrScannedNickname(null);
    disconnectNetease();
    setFeedback(null);
  };

  const handleRankTypeChange = (nextRank: NeteaseRankType) => {
    triggerHaptic('selection');
    setRankType(nextRank);
    if (neteaseSnapshot?.isPreview) {
      saveNeteaseSnapshot(
        buildNeteasePreviewSnapshot({
          rankType: nextRank,
          loginMethod: neteaseSnapshot.loginMethod,
          uid: neteaseSnapshot.uid,
          nickname: neteaseSnapshot.nickname,
        })
      );
      return;
    }
    if (neteaseSnapshot) {
      void runLiveSync({
        rank: nextRank,
        method: neteaseSnapshot.loginMethod,
        uid: neteaseSnapshot.uid,
        cookie: cookieInput.trim() || undefined,
      });
    }
  };

  const syncedDateLabel = neteaseSnapshot
    ? new Date(neteaseSnapshot.syncedAt).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const badgeLabel = neteaseSnapshot?.isPreview
    ? t.netease.previewBadge
    : neteaseSnapshot
      ? t.netease.connectedBadge
      : qrScanned
        ? t.netease.qrScannedBadge
        : qrGenerated && qrSecondsLeft > 0
          ? t.netease.qrWaitingBadge
          : status?.hasSession
            ? t.netease.sessionReadyBadge
            : t.netease.directUidReadyBadge;

  const badgeHighlighted = Boolean(
    neteaseSnapshot || qrScanned || (qrGenerated && qrSecondsLeft > 0) || status?.hasSession
  );

  return (
    <section
      id="netease"
      className="rounded-[28px] p-5 sm:p-6"
      style={{
        background: neteaseSnapshot
          ? `color-mix(in oklab, ${tone.container} 55%, var(--surfaceContainerLow))`
          : 'var(--surfaceContainerLow)',
        border: `1px solid color-mix(in oklab, ${tone.accent} 28%, var(--outlineVariant))`,
      }}
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <MaterialShape shape="Gem" size={50} fill={tone.accent}>
            <span style={{ color: tone.onAccent }}>
              <Cloud size={22} />
            </span>
          </MaterialShape>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-rond text-[20px] font-semibold">{t.netease.cardTitle}</h2>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  background: neteaseSnapshot
                    ? tone.accent
                    : badgeHighlighted
                      ? tone.container
                      : 'var(--surfaceContainerHigh)',
                  color: neteaseSnapshot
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
              {t.netease.cardSubtitle}
            </p>
            {neteaseSnapshot ? (
              <div
                className="tabular-nums mt-1.5 flex flex-wrap items-center gap-2.5 text-[12px]"
                style={{ color: 'var(--onSurfaceVariant)' }}
              >
                <span>
                  {t.netease.accountPrefix}: <b>{neteaseSnapshot.nickname}</b>
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ background: tone.container, color: tone.onContainer }}
                >
                  {neteaseSnapshot.vipLabel} · Lv.{neteaseSnapshot.level}
                </span>
                <span>·</span>
                <span>
                  {t.netease.uidPrefix}: {neteaseSnapshot.uid}
                </span>
                <span>·</span>
                <span>
                  {t.netease.listenCountPrefix}: {neteaseSnapshot.listenSongsCount.toLocaleString()}{' '}
                  {t.netease.songsUnit}
                </span>
                <span>·</span>
                <span>
                  {t.netease.lastSyncedPrefix}: {syncedDateLabel}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Top Header Actions */}
        <div className="flex w-full flex-wrap items-center gap-2 self-start sm:w-auto sm:self-center">
          {neteaseSnapshot ? (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={YoinMotion.expressiveFastSpatial}
                disabled={syncing}
                onClick={handleSyncNow}
                className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold disabled:opacity-60 sm:flex-initial"
                style={{
                  background: tone.accent,
                  color: tone.onAccent,
                }}
              >
                <Refresh size={18} className={syncing ? 'animate-spin' : ''} />
                <span>{t.netease.syncNowBtn}</span>
              </motion.button>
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
                <span>{t.netease.disconnectBtn}</span>
              </button>
            </>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={YoinMotion.expressiveFastSpatial}
              onClick={handlePreview}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold sm:w-auto"
              style={{
                background: tone.container,
                color: tone.onContainer,
              }}
            >
              <Sparkle size={16} />
              <span>{t.netease.previewBtn}</span>
            </motion.button>
          )}
        </div>
      </div>

      {/* Unconnected 3-Tab Sign-In Panel */}
      {!neteaseSnapshot ? (
        <div
          className="mt-4 rounded-[20px] p-4"
          style={{ background: 'var(--surfaceContainer)' }}
        >
          {/* Login Method Tabs */}
          <div
            role="tablist"
            aria-label={t.netease.tabsAria}
            className="mb-4 inline-flex w-full flex-wrap gap-1.5 rounded-[16px] p-1 sm:w-auto"
            style={{ background: 'var(--surfaceContainerHigh)' }}
          >
            {(
              [
                { id: 'qr' as const, label: t.netease.tabs.qr, icon: <Qr size={15} /> },
                { id: 'phone' as const, label: t.netease.tabs.phone, icon: <Smartphone size={15} /> },
                { id: 'cookie' as const, label: t.netease.tabs.cookie, icon: <Code size={15} /> },
              ]
            ).map((tab) => {
              const selected = loginMethod === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    triggerHaptic('selection');
                    setLoginMethod(tab.id);
                    setFeedback(null);
                  }}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] px-3.5 py-2 text-[13px] font-semibold transition-colors sm:flex-initial"
                  style={{
                    background: selected ? tone.accent : 'transparent',
                    color: selected ? tone.onAccent : 'var(--onSurfaceVariant)',
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: App QR Scan */}
          {loginMethod === 'qr' ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div
                className="relative flex h-[160px] w-[160px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-[18px] p-2"
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--outlineVariant)',
                }}
              >
                {qrLoading ? (
                  <div className="flex flex-col items-center gap-2 text-center" style={{ color: '#141418' }}>
                    <Refresh size={26} className="animate-spin" style={{ color: tone.accent }} />
                    <span className="text-[11px] font-medium">{t.netease.qrLoadingLabel}</span>
                  </div>
                ) : qrGenerated && qrSecondsLeft > 0 && qrImgUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrImgUrl}
                      alt={t.netease.qrInstructionTitle}
                      className="h-full w-full rounded-[10px] object-contain"
                    />
                    {qrScanned ? (
                      <div
                        className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-2 text-center backdrop-blur-[2px]"
                        style={{ background: 'rgba(255, 255, 255, 0.9)', color: '#111114' }}
                      >
                        <CheckCircle size={26} style={{ color: tone.accent }} />
                        <span className="text-[12px] font-semibold">{t.netease.qrScannedBadge}</span>
                        {qrScannedNickname ? (
                          <span className="truncate text-[11px] opacity-80">{qrScannedNickname}</span>
                        ) : null}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center">
                    <Qr size={38} style={{ color: tone.accent }} />
                    <button
                      type="button"
                      disabled={qrLoading}
                      onClick={handleGenerateQr}
                      className="cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold"
                      style={{ background: tone.accent, color: tone.onAccent }}
                    >
                      {t.netease.qrGenerateBtn}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between gap-3 text-center sm:text-left">
                <div>
                  <div className="text-[15px] font-semibold">{t.netease.qrInstructionTitle}</div>
                  <p className="mt-1 text-[12px] leading-relaxed" style={{ color: 'var(--onSurfaceVariant)' }}>
                    {qrScanned ? t.netease.qrScannedHint : t.netease.qrInstructionBody}
                  </p>
                  {qrGenerated && qrSecondsLeft > 0 ? (
                    <div
                      className="tabular-nums mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{ background: tone.container, color: tone.onContainer }}
                    >
                      <span>{t.netease.qrExpiresPrefix}</span>
                      <span>{qrSecondsLeft}s</span>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    disabled={qrLoading}
                    onClick={handleGenerateQr}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold disabled:opacity-60"
                    style={{ background: tone.accent, color: tone.onAccent }}
                  >
                    <Refresh size={15} className={qrLoading ? 'animate-spin' : ''} />
                    <span>{qrGenerated ? t.netease.qrRefreshBtn : t.netease.qrGenerateBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSimulateQrScan}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold"
                    style={{ background: tone.container, color: tone.onContainer }}
                  >
                    <CheckCircle size={15} />
                    <span>{t.netease.qrSimScanBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Tab 2: Phone SMS */}
          {loginMethod === 'phone' ? (
            <form onSubmit={handlePhoneLogin} className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="flex gap-2 sm:col-span-7">
                  <select
                    aria-label={t.netease.countryCodeAria}
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="h-10 rounded-[12px] px-2.5 text-[13px] font-medium outline-none"
                    style={{
                      background: 'var(--surfaceContainerHigh)',
                      color: 'var(--onSurface)',
                      border: '1px solid var(--outlineVariant)',
                    }}
                  >
                    {COUNTRY_CODES.map((cc) => (
                      <option key={cc} value={cc}>
                        {cc}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.netease.phonePlaceholder}
                    className="h-10 min-w-0 flex-1 rounded-[12px] px-3 text-[13px] outline-none"
                    style={{
                      background: 'var(--surfaceContainerHigh)',
                      color: 'var(--onSurface)',
                      border: '1px solid var(--outlineVariant)',
                    }}
                  />
                </div>

                <div className="flex gap-2 sm:col-span-5">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={smsCode}
                    onChange={(e) => setSmsCode(e.target.value)}
                    placeholder={t.netease.codePlaceholder}
                    className="h-10 min-w-0 flex-1 rounded-[12px] px-3 text-[13px] outline-none"
                    style={{
                      background: 'var(--surfaceContainerHigh)',
                      color: 'var(--onSurface)',
                      border: '1px solid var(--outlineVariant)',
                    }}
                  />
                  <button
                    type="button"
                    disabled={smsCooldown > 0}
                    onClick={handleSendSmsCode}
                    className="h-10 shrink-0 cursor-pointer rounded-[12px] px-3.5 text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ background: tone.container, color: tone.onContainer }}
                  >
                    {smsCooldown > 0
                      ? `${smsCooldown}${t.netease.resendCodeSuffix}`
                      : t.netease.sendCodeBtn}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={syncing}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 text-[13px] font-semibold disabled:opacity-60"
                style={{ background: tone.accent, color: tone.onAccent }}
              >
                <Smartphone size={15} />
                <span>{t.netease.phoneLoginBtn}</span>
              </button>
            </form>
          ) : null}

          {/* Tab 3: UID / MUSIC_U Cookie */}
          {loginMethod === 'cookie' ? (
            <form onSubmit={handleCookieLogin} className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium" style={{ color: 'var(--onSurface)' }}>
                  {t.netease.uidLabel}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={uidInput}
                  onChange={(e) => setUidInput(e.target.value)}
                  placeholder={t.netease.uidPlaceholder}
                  className="h-10 w-full rounded-[12px] px-3 text-[13px] outline-none"
                  style={{
                    background: 'var(--surfaceContainerHigh)',
                    color: 'var(--onSurface)',
                    border: '1px solid var(--outlineVariant)',
                  }}
                />
                <p className="mt-1 text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
                  {t.netease.uidHint}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium" style={{ color: 'var(--onSurface)' }}>
                  {t.netease.cookieLabel}
                </label>
                <div className="relative">
                  <input
                    type={showCookie ? 'text' : 'password'}
                    value={cookieInput}
                    onChange={(e) => setCookieInput(e.target.value)}
                    placeholder={t.netease.cookiePlaceholder}
                    className="h-10 w-full rounded-[12px] pl-3 pr-10 text-[13px] outline-none"
                    style={{
                      background: 'var(--surfaceContainerHigh)',
                      color: 'var(--onSurface)',
                      border: '1px solid var(--outlineVariant)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCookie((v) => !v)}
                    aria-label={showCookie ? 'Hide cookie' : 'Show cookie'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1"
                    style={{ color: 'var(--onSurfaceVariant)' }}
                  >
                    {showCookie ? <VisibilityOff size={16} /> : <Visibility size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={syncing}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 text-[13px] font-semibold disabled:opacity-60"
                style={{ background: tone.accent, color: tone.onAccent }}
              >
                <Code size={15} />
                <span>{t.netease.cookieLoginBtn}</span>
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {/* Connected Rank Window Toggle */}
      {neteaseSnapshot ? (
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[16px] px-3.5 py-2.5"
          style={{ background: 'var(--surfaceContainer)' }}
        >
          <span className="text-[12px] font-medium" style={{ color: 'var(--onSurfaceVariant)' }}>
            {t.netease.rankTypeLabel}
          </span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.netease.rankTypeLabel}>
            {(
              [
                { id: 'week' as const, label: t.netease.rankWeek },
                { id: 'all' as const, label: t.netease.rankAll },
              ]
            ).map((opt) => {
              const active = activeRankType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={syncing}
                  onClick={() => handleRankTypeChange(opt.id)}
                  className="cursor-pointer rounded-full px-3 py-1 text-[12px] font-semibold transition-colors disabled:opacity-60"
                  style={{
                    background: active ? tone.accent : 'var(--surfaceContainerHigh)',
                    color: active ? tone.onAccent : 'var(--onSurfaceVariant)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* API Scope Note */}
      <div
        className="mt-3 flex items-start gap-2 rounded-[16px] px-3.5 py-2.5 text-[12px] leading-relaxed"
        style={{ background: 'var(--surfaceContainer)', color: 'var(--onSurfaceVariant)' }}
      >
        <Info size={16} className="mt-0.5 shrink-0" style={{ color: tone.accent }} />
        <span>{t.netease.apiScopeNote}</span>
      </div>

      {/* Feedback Banner */}
      {feedback ? (
        <div
          className="mt-3 flex items-center gap-2.5 rounded-[16px] px-3.5 py-2.5 text-[13px] font-medium"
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
          {feedback.kind === 'ok' ? (
            <CheckCircle size={17} style={{ color: tone.accent }} />
          ) : feedback.kind === 'err' ? (
            <ErrorIcon size={17} />
          ) : (
            <Info size={17} style={{ color: tone.accent }} />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Connected Showcase: Top Tracks + Top Genres */}
      {neteaseSnapshot && neteaseSnapshot.topTracks.length > 0 ? (
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold">
              <Sparkle size={16} style={{ color: tone.accent }} />
              <span>{t.netease.topShelfTitle}</span>
            </div>
            <span className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--onSurfaceVariant)' }}>
              <Palette size={13} />
              <span>{t.netease.topShelfHint}</span>
            </span>
          </div>

          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {neteaseSnapshot.topTracks.map((item) => {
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
                    <span
                      className="tabular-nums absolute bottom-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm"
                      style={{
                        background: 'rgba(15, 15, 20, 0.72)',
                        color: '#ffffff',
                      }}
                    >
                      {item.playCount} {t.netease.playsSuffix}
                    </span>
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

          {neteaseSnapshot.topGenres.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {neteaseSnapshot.topGenres.map((g) => (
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

      {/* Server API Setup Drawer */}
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
          <span>{t.netease.setupTitle}</span>
          {showSetup ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {showSetup ? (
        <div
          className="mt-3 space-y-1.5 rounded-[16px] p-3.5 text-[12px] leading-relaxed"
          style={{ background: 'var(--surfaceContainer)', color: 'var(--onSurfaceVariant)' }}
        >
          {t.netease.setupSteps.map((step) => (
            <div key={step}>{step}</div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
