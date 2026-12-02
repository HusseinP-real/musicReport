import type { MusicSource, PlayRecord } from './types';

interface CatalogSeed {
  trackName: string;
  artistName: string;
  albumName: string;
  durationMs: number;
  weight: number;
  source: MusicSource;
}

const CATALOG: CatalogSeed[] = [
  { trackName: '大风吹', artistName: '草东没有派对', albumName: '丑奴儿', durationMs: 248000, weight: 9, source: 'netease' },
  { trackName: '山海', artistName: '草东没有派对', albumName: '丑奴儿', durationMs: 251000, weight: 8, source: 'netease' },
  { trackName: '烂泥', artistName: '草东没有派对', albumName: '丑奴儿', durationMs: 194000, weight: 6, source: 'netease' },
  { trackName: 'My Jinji', artistName: '落日飞车', albumName: 'JINJI KIKKO', durationMs: 295000, weight: 10, source: 'spotify' },
  { trackName: 'Burgundy Red', artistName: '落日飞车', albumName: 'JINJI KIKKO', durationMs: 221000, weight: 7, source: 'spotify' },
  { trackName: 'Vanilla', artistName: '落日飞车', albumName: 'Cassa Nova', durationMs: 238000, weight: 5, source: 'spotify' },
  { trackName: 'Merry Christmas Mr. Lawrence', artistName: '坂本龙一', albumName: '1996', durationMs: 288000, weight: 9, source: 'apple_music' },
  { trackName: 'aqua', artistName: '坂本龙一', albumName: 'BTTB', durationMs: 267000, weight: 6, source: 'apple_music' },
  { trackName: 'First Love', artistName: '宇多田光', albumName: 'First Love', durationMs: 258000, weight: 8, source: 'apple_music' },
  { trackName: 'Automatic', artistName: '宇多田光', albumName: 'First Love', durationMs: 311000, weight: 5, source: 'apple_music' },
  { trackName: '杀死那个石家庄人', artistName: '万能青年旅店', albumName: '万能青年旅店', durationMs: 344000, weight: 8, source: 'netease' },
  { trackName: '冀西南林路行', artistName: '万能青年旅店', albumName: '冀西南林路行', durationMs: 274000, weight: 6, source: 'netease' },
  { trackName: 'Nights', artistName: 'Frank Ocean', albumName: 'Blonde', durationMs: 307000, weight: 9, source: 'spotify' },
  { trackName: 'Ivy', artistName: 'Frank Ocean', albumName: 'Blonde', durationMs: 249000, weight: 6, source: 'spotify' },
  { trackName: 'Weird Fishes / Arpeggi', artistName: 'Radiohead', albumName: 'In Rainbows', durationMs: 318000, weight: 8, source: 'spotify' },
  { trackName: 'Nude', artistName: 'Radiohead', albumName: 'In Rainbows', durationMs: 255000, weight: 5, source: 'spotify' },
  { trackName: 'Instant Crush', artistName: 'Daft Punk', albumName: 'Random Access Memories', durationMs: 337000, weight: 7, source: 'apple_music' },
  { trackName: 'Touch', artistName: 'Daft Punk', albumName: 'Random Access Memories', durationMs: 498000, weight: 4, source: 'apple_music' },
  { trackName: 'Luv(sic.) pt3', artistName: 'Nujabes', albumName: 'Modal Soul', durationMs: 336000, weight: 8, source: 'spotify' },
  { trackName: 'Feather', artistName: 'Nujabes', albumName: 'Modal Soul', durationMs: 175000, weight: 6, source: 'spotify' },
  { trackName: '普通朋友', artistName: '陶喆', albumName: "I'm ok", durationMs: 254000, weight: 7, source: 'netease' },
  { trackName: '流沙', artistName: '陶喆', albumName: 'David Tao', durationMs: 241000, weight: 6, source: 'netease' },
  { trackName: '至少还有你', artistName: '林忆莲', albumName: "林忆莲's", durationMs: 273000, weight: 5, source: 'netease' },
  { trackName: 'From The Start', artistName: 'Laufey', albumName: 'Bewitched', durationMs: 169000, weight: 7, source: 'apple_music' },
  { trackName: '夜に駆ける', artistName: 'YOASOBI', albumName: 'THE BOOK', durationMs: 261000, weight: 6, source: 'spotify' },
  { trackName: '群青', artistName: 'YOASOBI', albumName: 'THE BOOK', durationMs: 248000, weight: 5, source: 'spotify' },
];

function createSeededRng(seed = 20261202) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/**
 * Generates deterministic demo records across 12 months spanning Spotify, Apple Music, and NetEase.
 */
export function buildDemoRecords(referenceNow = Date.UTC(2026, 11, 1, 22, 30)): PlayRecord[] {
  const rng = createSeededRng(20261202);
  const weightedPool: CatalogSeed[] = [];
  for (const item of CATALOG) {
    for (let i = 0; i < item.weight; i++) weightedPool.push(item);
  }

  // Hour profile favoring late evening & night listening (Yoin "余韻" mood) plus morning commute
  const hourBuckets = [
    23, 23, 23, 0, 0, 1, 22, 22, 21, 21, 20, 19, 18, 15, 14, 13, 9, 8, 8,
  ];

  const records: PlayRecord[] = [];
  const totalCount = 860;

  for (let i = 0; i < totalCount; i++) {
    const track = weightedPool[Math.floor(rng() * weightedPool.length)];
    // Spread over 360 days with recent months slightly denser
    const dayBias = Math.pow(rng(), 0.85);
    const daysAgo = Math.floor(dayBias * 360);
    const hour = hourBuckets[Math.floor(rng() * hourBuckets.length)];
    const minute = Math.floor(rng() * 60);

    const dayDate = new Date(referenceNow - daysAgo * 86_400_000);
    dayDate.setHours(hour, minute, Math.floor(rng() * 60), 0);
    const playedAt = dayDate.getTime();

    const skipped = rng() < 0.08;
    const msPlayed = skipped
      ? Math.floor(12_000 + rng() * 35_000)
      : Math.floor(track.durationMs * (0.82 + rng() * 0.18));

    records.push({
      id: `demo_${i}`,
      trackName: track.trackName,
      artistName: track.artistName,
      albumName: track.albumName,
      playedAt,
      msPlayed,
      source: track.source,
      skipped,
      datasetId: `demo_${track.source}`,
    });
  }

  return records.sort((a, b) => b.playedAt - a.playedAt);
}
