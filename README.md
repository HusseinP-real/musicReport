# MusicReport

A privacy-first local music listening analytics and annual report web application built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and the **Yoin Material 3 Expressive** design language.

MusicReport ships with a built-in multi-platform demo dataset, full English / Chinese bilingual UI support, and dark/light dynamic theming. All uploaded listening exports are parsed, aggregated, and persisted locally in your browser without sending personal listening history to any backend server.

---

## Features

### 1. Overview & Annual Report (`/`)
- **Bento KPI Dashboard**: Displays total listening time (hours and minutes), play count, daily average minutes, unique tracks, and discovery rate.
- **Top Artist Dynamic Theming**: Clicking the Top Artist card derives a deterministic SPEC_2025 color seed from the artist's name and applies it across the entire interface.
- **Listening Persona Classification**: Categorizes your circadian listening profile into `Midnight Echoes`, `Morning Transit`, `Afternoon Drift`, or `All-Day Listener` based on 24-hour distribution and late-night (23:00–04:00) ratio, alongside your longest daily streak.
- **Highlight Strips**: Surfaces your Repeat Champion track and Most Intense Listening Day.
- **Expressive Visualizations**:
  - **Monthly Trend Pill Chart**: Toggle between listening minutes and play counts, and hover or click any bar to inspect monthly totals and unique artists.
  - **24-Hour Listening Rhythm**: Highlights your peak listening hour and late-night window.
  - **Top 5 Previews & Source Breakdown**: Quick previews for top artists and tracks, plus a platform share breakdown rendered with harmonized service hues.
- **Multi-Dimensional Filters**: Filter the entire report in real time by time range (`All` / `2026` / `1Y` / `90D` / `30D`) and source (`All` / `Spotify` / `Apple Music` / `NetEase Cloud Music`).
- **Apple Music Heavy Rotation Shelf**: Once connected via MusicKit JS, displays your live Heavy Rotation items on the overview page; clicking any artwork extracts its `bgColor` hex to drive the global theme.

### 2. Deep Rankings (`/rankings`)
- **Three Ranking Modes**: Switch between **Tracks**, **Artists**, and **Albums**, sort by total duration or play count, and filter instantly with live search.
- **Adaptive Two-Column Split**: Features a `SegmentedList` on the left and a sticky detail card on the right (on desktop widths) showing completion rate, monthly listening trail, platform source pills, related tracks, and a one-click toggle to apply the entity's dynamic theme.

### 3. Data Import & Live Sync (`/import`)
- **Apple Music Live Sync (MusicKit JS v3)**: Authorizes with Apple Music and fetches `/v1/me/recent/played/tracks`, `/v1/me/history/heavy-rotation`, `/v1/me/library/recently-added`, and `/v1/me/library/songs` in parallel, then deduplicates and merges records into your local dataset.
- **Multi-File Drag & Drop Import**: Supports uploading multiple `.json` or `.csv` files at once, previews detected formats, valid record counts, and skipped rows, and lets you commit via **Merge** or **Replace**.
- **Built-in Samples & Source Management**: Try or download sample exports for Spotify, Apple Music, and NetEase Cloud Music, remove individual imported sources, or reset back to the built-in demo dataset.

### 4. Yoin Design Lab (`/design`)
- **SPEC_2025 Dynamic Color Engine**: OKLCH perceptual color palette generator with 6 preset seeds (`Yoin Violet`, `Teal Mist`, `Glass Orchard`, `Night Flight`, `Harbor Lights`, and `Northern Field`) plus dark/light mode switching.
- **Harmonized Service Hues (`harmonizeHue`)**: Shifts platform hues toward the active global seed hue (capped at 10 degrees) so service badges remain recognizable yet cohesive.
- **Spring Physics Playground**: Interactive demo of Jetpack Compose `(dampingRatio, stiffness)` springs mapped to `motion/react` physics.
- **Shapes, Radii, Typography & Icons**: Showcases all 15 Material 3 Expressive SVG decorative shapes, the 10-level corner radius scale, Google Sans Flex variable font axes, and the vendored `yoin-symbols` icon set.

---

## Tech Stack

| Category | Technology | Version |
| --- | --- | --- |
| Framework | Next.js (App Router) | `^15.3.0` |
| UI Library | React / React DOM | `^19.1.0` |
| Language | TypeScript | `^5.8.0` |
| Styling | Tailwind CSS / `@tailwindcss/postcss` | `^4.1.0` |
| Animation | Motion (`motion/react`) | `^12.12.0` |
| Icons | `yoin-symbols` (`file:./vendor/yoin-symbols`) | vendored |
| Testing | Vitest | `^3.1.0` |

> Note: `next.config.ts` sets `transpilePackages: ['yoin-symbols']` to compile the vendored icon package cleanly.

---

## Getting Started

### Prerequisites
- Node.js `>= 20`
- npm

### Installation & Local Development

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser. The app loads the built-in demo dataset automatically.

---

## Apple Music Live Sync Configuration (Optional)

No environment variables are required to run demo mode or import local `.json` / `.csv` files.

To enable live Apple Music authorization in `/import#apple-music`, copy `.env.example` to `.env.local` and configure **one** of the three options below. `GET /api/apple-music/token` checks them in priority order:

```bash
cp .env.example .env.local
```

### Option A (Recommended): Server-Side ES256 JWT Signing
Create a MusicKit key (`.p8`) in the Apple Developer Portal and configure:

```env
APPLE_MUSIC_TEAM_ID="YOUR_TEAM_ID"
APPLE_MUSIC_KEY_ID="YOUR_KEY_ID"
APPLE_MUSIC_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_P8_KEY_BODY\n-----END PRIVATE KEY-----"
```

- `APPLE_MUSIC_PRIVATE_KEY` accepts raw multi-line PEM, single-line `\n`-escaped PEM, or a Base64-encoded PEM string.
- Signed on the server using Node.js `crypto` (ES256 / IEEE P1363) with a default TTL of 12 hours.

### Option B: Static Pre-Signed Developer Token
```env
APPLE_MUSIC_DEVELOPER_TOKEN="eyJhbGciOiJFUzI1NiIs..."
```
The server validates that the token is a well-formed ES256 JWT and has not expired.

### Option C: External HTTPS Token Endpoint
```env
APPLE_MUSIC_TOKEN_ENDPOINT="https://your-token-service.example.com/apple-music-token"
```
Must use HTTPS (or `localhost` / `127.0.0.1` for local development) and return JSON containing `{ "developerToken": "..." }`.

> Tip: You can also paste a temporary pre-signed Developer Token directly in the `/import#apple-music` card UI under the manual token input toggle.

---

## Supported Import Formats

`parseMusicFile` automatically detects formats from file contents, JSON keys, and CSV headers (handling UTF-8 BOM, RFC-4180 quoted CSV fields, and filtering out invalid or sub-1-second skipped entries):

| Platform / Format | File Type | Key Recognized Fields |
| --- | --- | --- |
| **Spotify Extended Streaming History** | `.json` | `master_metadata_track_name`, `master_metadata_album_artist_name`, `master_metadata_album_album_name`, `ms_played`, `ts`, `skipped` |
| **Spotify Account Data** | `.json` | `trackName`, `artistName`, `msPlayed`, `endTime` |
| **Apple Music Play Activity** | `.csv` | `Song Name` / `Track Description`, `Artist Name`, `Album Name` / `Container Description`, `Event Start Timestamp`, `Play Duration Milliseconds`, `End Reason Type` |
| **NetEase Cloud Music Exports** | `.json` / `.csv` | `songName`, `artistName`, `albumName`, `playedAt` / `playTime`, `durationMs`, `playCount`, plus localized Chinese column aliases |
| **Generic Listening History** | `.json` / `.csv` | Flexible case-insensitive matching (`trackName` / `title` / `name`, `artist` / `singer`, `album`, `duration` in ms/seconds/`mm:ss`, `timestamp` / `date`, `plays`, etc.) |

---

## Project Structure

```text
.
├── .env.example                        # Apple Music environment variable template
├── next.config.ts                      # Next.js configuration (transpiles yoin-symbols)
├── vitest.config.ts                    # Vitest configuration
├── vendor/
│   └── yoin-symbols/                   # Vendored rounded line icon library
└── src/
    ├── app/
    │   ├── layout.tsx                  # Root layout, Google Sans Flex font, and providers
    │   ├── globals.css                 # Tailwind v4 setup and Yoin CSS utilities
    │   ├── page.tsx                    # Overview & Annual Report page (/)
    │   ├── rankings/page.tsx           # Tracks / Artists / Albums rankings (/rankings)
    │   ├── import/page.tsx             # File import & Apple Music sync (/import)
    │   ├── design/page.tsx             # Yoin Design Lab (/design)
    │   └── api/apple-music/token/
    │       └── route.ts                # Apple Music Developer Token endpoint
    ├── components/
    │   ├── apple-music/                # AppleMusicConnectCard & Heavy Rotation UI
    │   ├── layout/AppShell.tsx         # Top header and floating bottom bar layout
    │   ├── providers/                  # I18n, YoinTheme, and MusicReport context providers
    │   └── yoin/                       # FloatingBottomBar, MaterialShape, SegmentedList, etc.
    ├── design/
    │   ├── palette.ts                  # SPEC_2025 OKLCH palette & hue harmonization
    │   ├── motion.ts                   # Compose-to-Motion spring physics mappings
    │   ├── shapes.ts                   # 15 Material 3 Expressive SVG shapes
    │   ├── tokens.ts                   # Radii, breakpoints, typography, and layout tokens
    │   └── __tests__/                  # Design system unit tests
    └── lib/
        ├── music/
        │   ├── types.ts                # Core PlayRecord and MusicReport interfaces
        │   ├── parsers.ts              # Multi-platform JSON/CSV parsers & sample generator
        │   ├── analytics.ts            # Pure client-side aggregation & persona engine
        │   ├── demoData.ts             # Built-in demo dataset generator
        │   └── __tests__/              # Parser and analytics unit tests
        ├── apple-music/
        │   ├── jwt.ts                  # ES256 Developer Token signing & expiry check
        │   ├── client.ts               # MusicKit JS v3 loader & API client
        │   ├── transform.ts            # Apple Music payload normalization & merge logic
        │   └── __tests__/              # Apple Music unit tests
        └── i18n/
            ├── dictionaries.ts         # Bilingual (en / zh) dictionaries and formatters
            ├── types.ts                # Locale types
            └── __tests__/              # i18n unit tests
```

---

## Scripts & Testing

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Start the production server |
| `npm run lint` | Run Next.js ESLint checks |
| `npm test` | Run the Vitest unit test suite (5 test files, 21 tests across design, parsers, analytics, Apple Music, and i18n) |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |

---

## Privacy & Local Storage

- **Client-Side Parsing Only**: All imported JSON and CSV files are parsed and analyzed purely in browser memory and are never uploaded to a server.
- **Browser Persistence (`localStorage`)**:
  - `musicreport_dataset_v1`: Stores imported listening records and source metadata (persisted up to 12,000 records / ~4.2 MB).
  - `musicreport_apple_live_v1`: Stores the synced Apple Music live snapshot (Heavy Rotation, library stats, storefront).
  - `musicreport_theme_v1`: Stores the selected color seed and dark/light mode preference.
  - `musicreport_locale_v1`: Stores the UI language preference (`zh` / `en`).
- **Minimal Server Surface**: The only backend route, `GET /api/apple-music/token`, signs or proxies the Apple Music Developer Token with `Cache-Control: no-store` and never receives or logs user tokens or listening history.
