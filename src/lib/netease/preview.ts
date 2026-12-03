import type {
  NeteaseLiveSnapshot,
  NeteaseLoginMethod,
  NeteaseRankType,
  NeteaseRotationItem,
} from './types';

function makeNeteaseCoverDataUrl(bgHex: string, ringHex: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
  <rect width="240" height="240" rx="24" fill="${bgHex}"/>
  <circle cx="120" cy="120" r="84" fill="#111114" fill-opacity="0.55"/>
  <circle cx="120" cy="120" r="66" fill="none" stroke="${ringHex}" stroke-opacity="0.45" stroke-width="2"/>
  <circle cx="120" cy="120" r="44" fill="${ringHex}" fill-opacity="0.88"/>
  <text x="120" y="135" text-anchor="middle" fill="#141418" font-family="system-ui, -apple-system, sans-serif" font-size="38" font-weight="700">${glyph}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

interface BaseNeteaseTrack {
  id: string;
  name: string;
  artistName: string;
  albumName: string;
  weekPlays: number;
  allPlays: number;
  bgColor: string;
  ringColor: string;
}

const NETEASE_BASE_TRACKS: BaseNeteaseTrack[] = [
  {
    id: 'ne_prev_1',
    name: '山海',
    artistName: '草东没有派对',
    albumName: '丑奴儿',
    weekPlays: 34,
    allPlays: 312,
    bgColor: '#4E2A1E',
    ringColor: '#FDBA74',
  },
  {
    id: 'ne_prev_2',
    name: '在水一方',
    artistName: '惘闻',
    albumName: '十万个为什么',
    weekPlays: 27,
    allPlays: 248,
    bgColor: '#1E3A4C',
    ringColor: '#7DD3FC',
  },
  {
    id: 'ne_prev_3',
    name: '杀死那个石家庄人',
    artistName: '万能青年旅店',
    albumName: '万能青年旅店',
    weekPlays: 22,
    allPlays: 289,
    bgColor: '#52341A',
    ringColor: '#FCD34D',
  },
  {
    id: 'ne_prev_4',
    name: 'lemon',
    artistName: '米津玄師',
    albumName: 'STRAY SHEEP',
    weekPlays: 19,
    allPlays: 196,
    bgColor: '#2B3E2B',
    ringColor: '#BEF264',
  },
  {
    id: 'ne_prev_5',
    name: '安和桥',
    artistName: '宋冬野',
    albumName: '安和桥北',
    weekPlays: 16,
    allPlays: 215,
    bgColor: '#3E2738',
    ringColor: '#F9A8D4',
  },
  {
    id: 'ne_prev_6',
    name: '夜空中最亮的星',
    artistName: '逃跑计划',
    albumName: '世界',
    weekPlays: 14,
    allPlays: 174,
    bgColor: '#232C54',
    ringColor: '#A5B4FC',
  },
];

export interface NeteasePreviewOptions {
  rankType?: NeteaseRankType;
  loginMethod?: NeteaseLoginMethod;
  uid?: string;
  nickname?: string;
}

export function buildNeteasePreviewSnapshot(
  options: NeteasePreviewOptions = {},
  now = Date.now()
): NeteaseLiveSnapshot {
  const rankType: NeteaseRankType = options.rankType ?? 'week';
  const loginMethod: NeteaseLoginMethod = options.loginMethod ?? 'qr';
  const cleanUid = options.uid?.trim() || '32953014';
  const cleanNickname = options.nickname?.trim() || '余韻云村乐迷';

  const topTracks: NeteaseRotationItem[] = [...NETEASE_BASE_TRACKS]
    .sort((a, b) =>
      rankType === 'all' ? b.allPlays - a.allPlays : b.weekPlays - a.weekPlays
    )
    .map((item) => ({
      id: item.id,
      name: item.name,
      artistName: item.artistName,
      albumName: item.albumName,
      playCount: rankType === 'all' ? item.allPlays : item.weekPlays,
      bgColor: item.bgColor,
      artworkUrl: makeNeteaseCoverDataUrl(
        item.bgColor,
        item.ringColor,
        item.name.slice(0, 1)
      ),
    }));

  return {
    syncedAt: now,
    nickname: cleanNickname,
    uid: cleanUid,
    vipLabel: '黑胶 VIP',
    level: 9,
    listenSongsCount: 14280,
    rankType,
    loginMethod,
    topTracks,
    topGenres: [
      { name: '华语独立', count: 42 },
      { name: '器乐摇滚', count: 29 },
      { name: '日系流行', count: 24 },
      { name: '民谣', count: 18 },
      { name: '电子', count: 12 },
    ],
    isPreview: true,
  };
}
