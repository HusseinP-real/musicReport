/** Copy for the share sheet and the story posters (zh / en). */
import type { Locale } from '@/lib/i18n/types';
import type { ShareFormatId, SharePlatformId } from './formats';
import type { StoryCardKind, StoryTitle } from './storyCards';

export interface ShareCopy {
  shareButton: string;
  sheetTitle: string;
  pickPlatform: string;
  platforms: Record<SharePlatformId, string>;
  formatHint: Record<ShareFormatId, string>;
  back: string;
  close: string;
  light: string;
  dark: string;
  rendering: string;
  shareThis: string;
  saveThis: string;
  saveAll: string;
  saved: string;
  failed: string;
  shareHelp: string;
  downloadHelp: string;
  cardNames: Record<StoryCardKind, string>;
  poster: {
    eyebrow: string;
    title: (t: StoryTitle) => string;
    mergedFrom: string;
    timeListened: string;
    hrs: string;
    plays: string;
    uniqueTracks: string;
    nonstop: (hours: number) => string;
    secondLine: (avgDailyMinutes: number | null, uniqueArtists: number) => string;
    topArtist: string;
    minutes: string;
    topTracks: string;
    topAlbums: string;
    persona: string;
    rhythm: string;
    peakHour: string;
    longestStreak: string;
    days: string;
    hourLabel: (h: number) => string;
    loyalName: string;
    loyalDesc: (avg: number) => string;
    mostPlayedArtists: string;
    fidelityNote: string;
    platformMix: string;
    mixCaption: (count: number, onlyLabel: string) => string;
    outro: (year: number) => string;
  };
}

const EN_NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
const ZH_NUM = ['零', '一', '两', '三', '四', '五', '六'];

const zh: ShareCopy = {
  shareButton: '分享',
  sheetTitle: '分享你的音乐报告',
  pickPlatform: '分享到哪里？我们会按平台生成最合适的尺寸。',
  platforms: {
    instagram_story: 'Instagram 快拍',
    instagram_post: 'Instagram 帖子',
    xiaohongshu: '小红书',
    wechat_moments: '微信朋友圈',
    douyin: '抖音 / TikTok',
    x: 'X / 微博',
  },
  formatHint: { '9:16': '9:16 竖屏', '4:5': '4:5 竖版', '3:4': '3:4 竖版', '1:1': '1:1 方形' },
  back: '返回',
  close: '关闭',
  light: '浅色',
  dark: '深色',
  rendering: '正在生成图片…',
  shareThis: '分享 / 存到相册',
  saveThis: '下载这张',
  saveAll: '全部下载',
  saved: '已保存',
  failed: '生成失败，请重试',
  shareHelp: '在系统分享面板里选「存储图像」即可存入相册，或直接选择目标 App。',
  downloadHelp: '图片会以 PNG 下载到本地。',
  cardNames: {
    cover: '封面',
    total: '收听时长',
    artist: '年度艺人',
    tracks: '前 5 首歌',
    albums: '前 5 张专辑',
    persona: '听歌人格',
    personaFallback: '听歌人格',
    mix: '平台分布',
  },
  poster: {
    eyebrow: '年度音乐报告',
    title: (t) =>
      t.kind === 'year'
        ? `我的 ${t.year}\n音乐年`
        : t.kind === 'years'
          ? `我的音乐\n${t.from}–${t.to}`
          : t.days === 365
            ? '我的近一年\n音乐'
            : `我的近 ${t.days} 天\n音乐`,
    mergedFrom: '数据合并自',
    timeListened: '收听时长',
    hrs: '小时',
    plays: '次播放',
    uniqueTracks: '首不同的歌',
    nonstop: (hours) =>
      hours >= 24 ? `≈ 连续不停听 ${Math.round(hours / 24)} 天。` : `≈ 整整 ${Math.max(1, Math.round(hours))} 小时的音乐。`,
    secondLine: (avg, artists) => (avg !== null ? `平均每天 ${avg} 分钟。` : `一路听过 ${artists.toLocaleString()} 位艺人。`),
    topArtist: '年度艺人',
    minutes: '分钟',
    topTracks: '前 5 首歌',
    topAlbums: '前 5 张专辑',
    persona: '听歌人格',
    rhythm: '你的 24 小时节奏',
    peakHour: '高峰时段',
    longestStreak: '最长连续',
    days: '天',
    hourLabel: (h) => `${h}:00`,
    loyalName: '忠实循环者',
    loyalDesc: (avg) => `遇到喜欢的歌，你就会一直听下去。你的前 5 首歌平均每首播放 ${avg} 次。`,
    mostPlayedArtists: '最常听的艺人',
    fidelityNote: '你的数据源只提供播放次数，所以这里只展示已知信息，不猜测具体时间。',
    platformMix: '平台分布',
    mixCaption: (count, only) => (count >= 2 ? `${ZH_NUM[count] ?? count} 个平台，\n同一种品味。` : `全部来自\n${only}。`),
    outro: (year) => `${year} 年见`,
  },
};

const en: ShareCopy = {
  shareButton: 'Share',
  sheetTitle: 'Share your music report',
  pickPlatform: 'Where are you sharing? Each platform gets its best-fitting size.',
  platforms: {
    instagram_story: 'Instagram Story',
    instagram_post: 'Instagram Post',
    xiaohongshu: 'Xiaohongshu',
    wechat_moments: 'WeChat Moments',
    douyin: 'TikTok / Douyin',
    x: 'X / Weibo',
  },
  formatHint: { '9:16': '9:16 full screen', '4:5': '4:5 portrait', '3:4': '3:4 portrait', '1:1': '1:1 square' },
  back: 'Back',
  close: 'Close',
  light: 'Light',
  dark: 'Dark',
  rendering: 'Rendering images…',
  shareThis: 'Share / Save to Photos',
  saveThis: 'Download this',
  saveAll: 'Download all',
  saved: 'Saved',
  failed: 'Could not render, try again',
  shareHelp: 'In the share sheet, pick “Save Image” to put it in Photos, or pick the app directly.',
  downloadHelp: 'Images download as PNG files.',
  cardNames: {
    cover: 'Cover',
    total: 'Time listened',
    artist: 'Top artist',
    tracks: 'Top 5 tracks',
    albums: 'Top 5 albums',
    persona: 'Persona',
    personaFallback: 'Persona',
    mix: 'Platform mix',
  },
  poster: {
    eyebrow: 'Year in Music',
    title: (t) =>
      t.kind === 'year'
        ? `My ${t.year}\nin Music`
        : t.kind === 'years'
          ? `My Music\n${t.from}–${t.to}`
          : t.days === 365
            ? 'My Year\nin Music'
            : `My ${t.days} Days\nin Music`,
    mergedFrom: 'Merged from',
    timeListened: 'Time listened',
    hrs: 'hrs',
    plays: 'plays',
    uniqueTracks: 'unique tracks',
    nonstop: (hours) =>
      hours >= 24 ? `≈ ${Math.round(hours / 24)} days nonstop.` : `≈ ${Math.max(1, Math.round(hours))} hours of pure sound.`,
    secondLine: (avg, artists) =>
      avg !== null ? `About ${avg} minutes every day.` : `${artists.toLocaleString()} artists along the way.`,
    topArtist: 'Top artist',
    minutes: 'minutes',
    topTracks: 'Top 5 tracks',
    topAlbums: 'Top 5 albums',
    persona: 'Listening persona',
    rhythm: 'Your 24-hour rhythm',
    peakHour: 'Peak hour',
    longestStreak: 'Longest streak',
    days: 'days',
    hourLabel: (h) => (h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`),
    loyalName: 'Loyal Repeater',
    loyalDesc: (avg) => `When you find a song you love, you stay. Your top 5 tracks average ${avg} plays each.`,
    mostPlayedArtists: 'Most-played artists',
    fidelityNote: 'Your sources only report play counts, so we show what we know — no guessed clock times.',
    platformMix: 'Platform mix',
    mixCaption: (count, only) => {
      if (count < 2) return `All on\n${only}.`;
      const word = EN_NUM[count] ?? String(count);
      return `${word[0].toUpperCase()}${word.slice(1)} apps,\none taste.`;
    },
    outro: (year) => `See you in ${year}`,
  },
};

export const SHARE_COPY: Record<Locale, ShareCopy> = { zh, en };
