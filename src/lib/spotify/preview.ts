import type { SpotifyLiveSnapshot, SpotifyRotationItem, SpotifyTimeRange } from './types';

function makeSpotifyCoverDataUrl(bgHex: string, accentHex: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <defs>
    <radialGradient id="g" cx="30%" cy="25%" r="85%">
      <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.48"/>
      <stop offset="100%" stop-color="${bgHex}" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="240" height="240" rx="24" fill="${bgHex}"/>
  <rect width="240" height="240" rx="24" fill="url(#g)"/>
  <circle cx="178" cy="64" r="38" fill="${accentHex}" fill-opacity="0.22"/>
  <circle cx="64" cy="182" r="52" fill="${accentHex}" fill-opacity="0.16"/>
  <text x="24" y="198" fill="#ffffff" fill-opacity="0.92" font-family="system-ui, -apple-system, sans-serif" font-size="44" font-weight="700">${glyph}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const SPOTIFY_BASE_TRACKS: Omit<SpotifyRotationItem, 'artworkUrl'>[] = [
  {
    id: 'sp_prev_1',
    name: 'Midnight Pretenders',
    artistName: 'Tomoko Aran',
    albumName: 'Fuyu-Kukan',
    bgColor: '#2E234E',
  },
  {
    id: 'sp_prev_2',
    name: 'Koi no Yukue',
    artistName: 'Akase Akari',
    albumName: 'Koi no Yukue',
    bgColor: '#1F4D3D',
  },
  {
    id: 'sp_prev_3',
    name: 'After Hours',
    artistName: 'The Weeknd',
    albumName: 'After Hours',
    bgColor: '#5B1A22',
  },
  {
    id: 'sp_prev_4',
    name: 'Plastic Love',
    artistName: 'Mariya Takeuchi',
    albumName: 'Variety',
    bgColor: '#1E3A5F',
  },
  {
    id: 'sp_prev_5',
    name: 'Odoriko',
    artistName: 'Vaundy',
    albumName: 'strobo',
    bgColor: '#4A3619',
  },
  {
    id: 'sp_prev_6',
    name: 'telepatía',
    artistName: 'Kali Uchis',
    albumName: 'Sin Miedo',
    bgColor: '#3E1E4A',
  },
];

const ACCENTS = ['#6EE7B7', '#A78BFA', '#F87171', '#60A5FA', '#FBBF24', '#F472B6'];

export function buildSpotifyPreviewSnapshot(
  timeRange: SpotifyTimeRange = 'short_term',
  now = Date.now()
): SpotifyLiveSnapshot {
  const shift = timeRange === 'short_term' ? 0 : timeRange === 'medium_term' ? 2 : 4;
  const rotated = [
    ...SPOTIFY_BASE_TRACKS.slice(shift),
    ...SPOTIFY_BASE_TRACKS.slice(0, shift),
  ];

  const topTracks: SpotifyRotationItem[] = rotated.map((item, idx) => ({
    ...item,
    artworkUrl: makeSpotifyCoverDataUrl(
      item.bgColor ?? '#1F4D3D',
      ACCENTS[(idx + shift) % ACCENTS.length],
      item.name.slice(0, 1).toUpperCase()
    ),
  }));

  const genresByRange: Record<SpotifyTimeRange, { name: string; count: number }[]> = {
    short_term: [
      { name: 'City Pop', count: 24 },
      { name: 'Indie Pop', count: 19 },
      { name: 'Alt R&B', count: 14 },
      { name: 'Japanese Shoegaze', count: 11 },
      { name: 'Synthwave', count: 8 },
    ],
    medium_term: [
      { name: 'Indie Pop', count: 48 },
      { name: 'City Pop', count: 41 },
      { name: 'Japanese Shoegaze', count: 29 },
      { name: 'Alt R&B', count: 22 },
      { name: 'Synthwave', count: 15 },
    ],
    long_term: [
      { name: 'Alt R&B', count: 96 },
      { name: 'City Pop', count: 84 },
      { name: 'Indie Pop', count: 72 },
      { name: 'Synthwave', count: 51 },
      { name: 'Japanese Shoegaze', count: 38 },
    ],
  };

  return {
    syncedAt: now,
    displayName: 'Yoin Listener',
    product: 'premium',
    country: 'AU',
    timeRange,
    savedTracksCount: 648,
    topTracks,
    topGenres: genresByRange[timeRange],
    isPreview: true,
  };
}
