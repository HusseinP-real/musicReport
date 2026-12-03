export type NeteaseLoginMethod = 'qr' | 'phone' | 'cookie';

export type NeteaseRankType = 'week' | 'all';

export interface NeteaseRotationItem {
  id: string;
  name: string;
  artistName: string;
  albumName: string;
  playCount: number;
  artworkUrl: string | null;
  bgColor: string | null;
}

export interface NeteaseLiveSnapshot {
  syncedAt: number;
  nickname: string;
  uid: string;
  vipLabel: string;
  level: number;
  listenSongsCount: number;
  rankType: NeteaseRankType;
  loginMethod: NeteaseLoginMethod;
  topTracks: NeteaseRotationItem[];
  topGenres: { name: string; count: number }[];
  isPreview?: boolean;
}
