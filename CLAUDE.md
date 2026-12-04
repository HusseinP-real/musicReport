# CLAUDE.md — MusicReport (`Yoin`) Onboarding Guide

This document summarizes the current architecture, progress, resources, and key engineering constraints for **MusicReport**, so Claude Code can ramp up quickly without rediscovering context.

---

## 1. Project Overview

**MusicReport** is a local-first, privacy-focused personal music analytics web app built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**, styled with a custom Material 3 Expressive design system (**Yoin**).

- **Core Value**: Users can explore a rich built-in demo (Apple Music Replay 2026) immediately, or import local history files (Spotify / Apple Music / NetEase / CSV / JSON) or sign in live (NetEase Cloud Music / Spotify / Apple Music) to replace the demo data with their own analytics, rankings, listening personas, and cover art.
- **Privacy / Storage Model ("Plan A")**: **No backend database.**
  - All listening records & platform snapshots are stored locally in the user's browser via **IndexedDB** (`musicreport_local_db`, key `app_state_v2`, with `localStorage` fallback).
  - OAuth tokens and NetEase session cookies are encrypted server-side with **AES-256-GCM** into stateless `HttpOnly` browser cookies (`src/lib/server/sessionCookie.ts`).
- **Bilingual UI**: Full Chinese (`zh`) and English (`en`) support via `src/lib/i18n/dictionaries.ts` and `I18nProvider`.

---

## 2. Resources & Infrastructure

| Resource | Details |
| --- | --- |
| **Local Workspace** | `/Users/husseinpeng/musicReport` |
| **Git Remote** | `https://github.com/HusseinP-real/musicReport.git` (branch: `main`) |
| **Deployment** | Vercel auto-deploys on push to `main` |
| **Vercel Project** | `music-report` (`projectId`: `prj_AAC7jbVYQOQVaGDPz46zJ0Oj3lbp`, `orgId`: `team_c2ZR3F5sowTqAgnkSMOjcDqu`) |
| **Vendored Package** | `vendor/yoin-symbols` (referenced as `"file:./vendor/yoin-symbols"` in `package.json` and transpiled via `next.config.ts`) |
| **Env Template** | `.env.example` (copy to `.env.local` for local dev; configure in Vercel Project Settings for prod) |

### Environment Variables (`.env.example`)

- `SESSION_COOKIE_SECRET` — 32+ char secret for AES-256-GCM cookie encryption (required in production for persistent sessions).
- **Spotify OAuth 2.0 PKCE**: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI` (e.g. `http://localhost:3000/api/spotify/callback`).
- **Apple Music MusicKit JS** (pick one option):
  - Option A (recommended): `APPLE_MUSIC_TEAM_ID`, `APPLE_MUSIC_KEY_ID`, `APPLE_MUSIC_PRIVATE_KEY`
  - Option B: `APPLE_MUSIC_DEVELOPER_TOKEN`
  - Option C: `APPLE_MUSIC_TOKEN_ENDPOINT`
- **NetEase Cloud Music**: `NETEASE_API_BASE_URL` is **optional**. Built-in `weapi` (`src/lib/netease/weapi.ts`) handles QR login, UID lookup, and `MUSIC_U` cookie sync directly without an external proxy.

---

## 3. Commands & Verification

```bash
npm run dev        # Start local Next.js dev server (http://localhost:3000)
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # Run Vitest unit test suite (currently 12 files / 48 tests)
npm run build      # Production Next.js build
npm run lint       # Next.js ESLint
```

Always run `npm run typecheck && npm test && npm run build` before committing and pushing to `main`.

---

## 4. Codebase Architecture Map

### Pages (`src/app/`)
- `/` (`src/app/page.tsx`) — Overview dashboard: hero summary, listening stats, time-range filters (`all`, `2026`, `1y`, `90d`, `30d`), persona card, hourly/monthly charts, top tracks/artists/albums previews, NetEase cumulative notice banner.
- `/rankings` (`src/app/rankings/page.tsx`) — Full ranked lists for tracks, artists, and albums with artwork/metadata.
- `/import` (`src/app/import/page.tsx`) — File upload parsers + Live Connect cards (`NeteaseConnectCard`, `SpotifyConnectCard`, `AppleMusicConnectCard`) + Local Vault JSON export/import & reset.
- `/design` (`src/app/design/page.tsx`) — Yoin design system showcase (tokens, expressive shapes, motion, typography).

### API Routes (`src/app/api/`)
- **NetEase**: `netease/qr`, `netease/sms`, `netease/status`, `netease/sync`, `netease/logout`
- **Spotify**: `spotify/login`, `spotify/callback`, `spotify/status`, `spotify/sync`, `spotify/logout`
- **Apple Music**: `apple-music/token` (ES256 JWT minting for MusicKit JS)

### Core Libraries (`src/lib/`)
- `music/` — Core domain types (`types.ts`), analytics engine (`analytics.ts`), multi-platform file parsers (`parsers.ts`), and Apple Music Replay 2026 demo dataset (`demoData.ts`).
- `netease/` — Built-in `weapi.ts` (AES-CBC + RSA encryption for `music.163.com`), `qrSvg.ts` (local QR SVG renderer), `serverProxy.ts`, `transform.ts` (NetEase payload -> `PlayRecord[]`), `preview.ts`, `client.ts`.
- `spotify/` — `serverConfig.ts`, `transform.ts`, `preview.ts`, `client.ts`.
- `apple-music/` — `jwt.ts`, `transform.ts`, `client.ts`.
- `storage/` — `browserDb.ts` (IndexedDB + legacy localStorage migration), `backup.ts` (JSON backup/restore).
- `server/sessionCookie.ts` — AES-256-GCM stateless HttpOnly cookie helpers.
- `i18n/` — `dictionaries.ts` (`zh` & `en`), `types.ts`.
- `haptics.ts` — Linear motor / vibration haptic feedback utilities.

### State & Design System (`src/components/`, `src/design/`)
- `src/components/providers/MusicReportProvider.tsx` — Central client state: IndexedDB hydration, demo vs. live dataset switching, filter state, `reportReferenceNow`, and memoized `MusicReport` computation.
- `src/components/providers/I18nProvider.tsx` & `YoinThemeProvider.tsx` — Language & theme providers.
- `src/design/` — `tokens.ts`, `palette.ts`, `shapes.ts`, `motion.ts`.
- `src/components/yoin/` — Expressive UI primitives (`MaterialShape`, `FloatingBottomBar`, `ExpressiveChipRow`, `SegmentedList`, `ThemePopover`, `LanguageToggle`).

---

## 5. Current Progress (Completed Milestones)

Latest commit on `main`: **`40b766b`** (clean working tree, synced with `origin/main` and deployed to Vercel).

1. **`b0e7d58` / `7a9d6ff`**: Initialized Next.js 15 app, Yoin design system, analytics engine, file import parsers, and English `README.md`.
2. **`592a38e`**: Built Apple Music Replay 2026 demo dataset as default first-visit experience.
3. **`b715d64`**: Aligned UI layout with Figma design, added linear motor haptics, cleaned up Apple Music CTA.
4. **`205477e`**: Added live login & sync for Spotify (OAuth PKCE) and NetEase Cloud Music (built-in `weapi` QR code + UID/Cookie fallback, zero external proxy needed), plus IndexedDB local vault & JSON backup/restore.
5. **`03855ac`**:
   - Ensured signing into NetEase / syncing live data immediately replaces demo data across Overview, Rankings, cards, and artist/album metadata.
   - Hardened `weapi` cookie forwarding.
   - Updated Chinese hero title (replaced「你的声音余韻」).
6. **`40b766b`** *(most recent fix)*:
   - Fixed inflated 30-day listening hours for NetEase users who had not used NetEase recently.
   - `/api/netease/sync` now fetches both `allData` (`type: 0`) and `weekData` (`type: 1`) in parallel.
   - `transformNeteasePayload` places verified recent plays (`weekData`) in `[now - 7d, now]` and distributes remaining historical plays (`allData - weekData`) into `[now - 395d, now - 31d]`, plus emits extra `weekData`-only tracks.
   - `MusicReportProvider` anchors `reportReferenceNow` to `Math.max(Date.now(), ...)` for live data so `30d` / `90d` filters are always relative to real current time.
   - Added bilingual `overview.neteaseCumulativeNotice` on Overview when viewing live NetEase data.

---

## 6. Key Gotchas & Engineering Constraints

1. **NetEase API Has No Per-Play Timestamps**:
   - `music.163.com` `user/record` only returns cumulative play counts (`allData`, `type: 0`) and recent 7-day counts (`weekData`, `type: 1`), or falls back to liked playlists if the user's listening ranking is private.
   - **Never** map `allData` synthetic plays into the last 30 days — only `weekData` counts belong in `[now - 7d, now]`. Historical remainder belongs strictly before `now - 31d`.
2. **IndexedDB Cache Persistence Across Deployments**:
   - Because user records live in browser IndexedDB (`musicreport_local_db`), logic changes in `transform.ts` do **not** retroactively rewrite already-cached records until the user clicks **"Sync Now" / 「立即同步」** (or clears local storage).
3. **Demo vs. Live Reference Clock**:
   - Demo data uses fixed 2026 Replay dates; live data must anchor time-range filters (`30d`, `90d`, `1y`) to `Date.now()` (handled via `reportReferenceNow` in `MusicReportProvider.tsx`).
4. **Vercel Build Warnings**:
   - `npm warn Unknown env config "cache-dir"` and `esbuild` `allowScripts` warnings in Vercel build logs are benign npm/Vercel CLI notices and can be safely ignored.
5. **Test Coverage**:
   - All 12 test suites (`src/**/__tests__/*.test.ts`) run fast under Vitest (`npm test`). Keep unit tests updated whenever touching `transform.ts`, `analytics.ts`, `parsers.ts`, `sessionCookie.ts`, or `i18n`.

---

## 7. Open Items / Suggested Next Steps

- **Mainland China (CN) Accessibility**: Default `*.vercel.app` domains are frequently blocked or unreachable in mainland China. Binding a custom domain (with CN-friendly DNS/CDN routing) or mirroring to a CN-accessible host is still pending.
- **Auto-Prompt Re-sync on Schema/Transform Updates**: Consider adding a `transformVersion` field in `PersistedBrowserState` (`src/lib/storage/backup.ts`) so returning users with stale cached NetEase timestamps are automatically prompted to re-sync.
- **Production Credentials Verification**: Verify Spotify OAuth (`SPOTIFY_*`) and Apple Music MusicKit (`APPLE_MUSIC_*`) env vars in Vercel if full live login for those two platforms is needed in production.
