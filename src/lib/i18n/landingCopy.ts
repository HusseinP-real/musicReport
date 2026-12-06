/**
 * Copy for the landing page (`/`). Kept apart from the main dictionary, like
 * `guideCopy.ts`, because it is long-form marketing text only `/` uses.
 */
import type { Locale } from './types';

export type StoryCardId = 'cover' | 'time' | 'artist' | 'tracks' | 'albums' | 'persona' | 'platforms';

export interface StoryCard {
  id: StoryCardId;
  /** Served from `public/landing/`. The author's own 2026 report, username removed. */
  src: string;
}

export const STORY_CARDS: StoryCard[] = [
  { id: 'cover', src: '/landing/story-01-cover.png' },
  { id: 'time', src: '/landing/story-02-time.png' },
  { id: 'artist', src: '/landing/story-03-artist.png' },
  { id: 'tracks', src: '/landing/story-04-tracks.png' },
  { id: 'albums', src: '/landing/story-05-albums.png' },
  { id: 'persona', src: '/landing/story-06-persona.png' },
  { id: 'platforms', src: '/landing/story-07-platforms.png' },
];

export interface LandingFeature {
  title: string;
  body: string;
}

export interface LandingCopy {
  nav: { features: string; how: string; privacy: string; guide: string; openReport: string; openReportShort: string };
  hero: {
    eyebrow: string;
    /** The headline; `highlight` must occur in it and is drawn in the primary color. */
    title: string;
    highlight: string;
    lead: string;
    start: string;
    demo: string;
    /** Secondary button when the visitor already has their own data. */
    importMore: string;
    note: string;
    preview: {
      timeLabel: string;
      hours: string;
      hoursUnit: string;
      timeMeta: string;
      artistLabel: string;
      artist: string;
      artistMeta: string;
      personaLabel: string;
      persona: string;
      trendLabel: string;
    };
  };
  platforms: { lead: string; names: { spotify: string; apple_music: string; youtube_music: string; netease: string } };
  story: {
    eyebrow: string;
    title: string;
    body: string;
    bodyTouch: string;
    hintStacked: string;
    hintSpread: string;
    hintTouch: string;
    hintSpreadTouch: string;
    collapse: string;
    viewer: {
      caption: string;
      cta: string;
      close: string;
      prev: string;
      next: string;
      tapHint: string;
      /** `{n}` = 1-based index, `{total}` = card count. */
      counter: string;
    };
    alts: Record<StoryCardId, string>;
  };
  features: { eyebrow: string; title: string; body: string; items: [LandingFeature, LandingFeature, LandingFeature, LandingFeature] };
  how: { eyebrow: string; title: string; steps: [LandingFeature, LandingFeature, LandingFeature]; guideLink: string };
  privacy: { eyebrow: string; title: string; body: string; items: [LandingFeature, LandingFeature, LandingFeature] };
  cta: { title: string; body: string };
  footer: { tagline: string; guide: string; privacy: string };
}

export const LANDING_COPY: Record<Locale, LandingCopy> = {
  zh: {
    nav: {
      features: '功能',
      how: '怎么用',
      privacy: '隐私',
      guide: '导出教程',
      openReport: '打开我的报告',
      openReportShort: '打开报告',
    },
    hero: {
      eyebrow: '本地优先 · 无需注册 · 中英双语',
      title: '把多年的听歌记录，\n变成一份只属于你的报告',
      highlight: '只属于你',
      lead: '导入 Spotify、Apple Music、YouTube Music 的官方导出文件，几秒内看到你的累计时长、年度艺人、听歌人格和 24 小时节奏。数据全程留在你的浏览器里。',
      start: '立即开始',
      demo: '先看演示报告',
      importMore: '导入更多数据',
      note: '打开即用，不需要邮箱或密码',
      preview: {
        timeLabel: '累计聆听时长',
        hours: '839.7',
        hoursUnit: '小时',
        timeMeta: '14,868 次播放 · 837 首歌',
        artistLabel: '年度最爱艺人',
        artist: 'Carly Rae Jepsen',
        artistMeta: '4,076 分钟 · 1,236 次播放',
        personaLabel: '听歌人格',
        persona: '午后漫游',
        trendLabel: '月度听歌趋势',
      },
    },
    platforms: {
      lead: '支持以下平台的官方数据导出，也支持任意 CSV / JSON',
      names: { spotify: 'Spotify', apple_music: 'Apple Music', youtube_music: 'YouTube Music', netease: '网易云音乐' },
    },
    story: {
      eyebrow: '真实报告示例',
      title: '翻一翻作者自己的 2026 年度报告',
      body: '下面 7 张卡片由 MusicReport 根据作者本人的 Apple Music 导出数据生成，用户名已隐藏。点开卡组，一张一张看。',
      bodyTouch: '下面 7 张卡片由 MusicReport 根据作者本人的 Apple Music 导出数据生成，用户名已隐藏。轻点卡组摊开，再点任意一张，像看快拍一样往下翻。',
      hintStacked: '点击卡组展开 · 共 7 张',
      hintSpread: '点任意一张放大查看',
      hintTouch: '轻点卡组展开 · 共 7 张',
      hintSpreadTouch: '点任意一张，像快拍一样往下翻',
      collapse: '收起',
      viewer: {
        caption: '作者本人的 2026 年度报告 · 用户名已隐藏',
        cta: '生成我的报告',
        close: '关闭',
        prev: '上一张',
        next: '下一张',
        tapHint: '轻点左右两侧翻页',
        counter: '{n} / {total}',
      },
      alts: {
        cover: '封面：My 2026 in Music，数据来自 Apple Music',
        time: '累计聆听 839.7 小时，14,868 次播放，837 首歌',
        artist: '年度最爱艺人 Carly Rae Jepsen，4,076 分钟，1,236 次播放',
        tracks: 'Top 5 歌曲，第一名 Billy Joel 的 Piano Man，138 次播放',
        albums: 'Top 5 专辑，第一名 Charlie Puth 的 Whatever’s Clever!',
        persona: '听歌人格 Afternoon Drift，高峰在下午 2 点，最长连续 118 天',
        platforms: '平台分布：100% Apple Music',
      },
    },
    features: {
      eyebrow: '能做什么',
      title: '一份报告，看懂你是怎么听歌的',
      body: '把散落在各个平台的播放记录汇总起来，用数字和图表讲出你的听歌故事。',
      items: [
        {
          title: '多平台合并',
          body: '把 Spotify、Apple Music、YouTube Music 的记录放在一起，同一首歌跨平台自动合并，排行按真实播放次数计算。',
        },
        { title: '时段与听歌人格', body: '24 小时节奏、深夜占比、连续听歌天数，再给你一个专属的听歌人格。' },
        { title: '完整排行与封面', body: '歌曲、艺人、专辑全排行，自动补齐专辑封面和艺人头像。' },
        { title: '一键分享海报', body: '生成 9:16、4:5、1:1 等尺寸的故事海报，直接发到小红书或 Instagram。' },
      ],
    },
    how: {
      eyebrow: '怎么用',
      title: '三步拿到你的报告',
      steps: [
        { title: '从平台申请导出', body: '在 Spotify、Apple、Google 的隐私页面申请数据副本，通常几分钟到几天就能收到。' },
        { title: '把压缩包拖进来', body: '不用解压，直接拖进导入页。文件在浏览器里本地解析，几秒就好。' },
        { title: '看报告，随时分享', body: '浏览总览和排行，生成分享海报；之后还能继续追加其他平台的数据。' },
      ],
      guideLink: '查看各平台导出教程',
    },
    privacy: {
      eyebrow: '隐私',
      title: '你的听歌记录，\n只留在你的浏览器里',
      body: '没有后台数据库。听歌记录保存在你这台设备上，换设备时可以导出一份本地备份带走。',
      items: [
        { title: '本地解析与存储', body: '文件在浏览器内解压和分析，记录存在本机的 IndexedDB，不上传服务器。' },
        { title: '无需注册账号', body: '打开就能用，不需要邮箱或密码。' },
        { title: '只为封面发送名字', body: '查封面和头像时只发送歌名、专辑名和艺人名，不含播放时间与次数。' },
      ],
    },
    cta: { title: '现在就看看你的声音回响', body: '先用内置的演示数据逛一圈，准备好了再导入自己的记录。' },
    footer: { tagline: '个人听歌报告 · 本地优先', guide: '导出教程', privacy: '隐私说明' },
  },
  en: {
    nav: {
      features: 'Features',
      how: 'How it works',
      privacy: 'Privacy',
      guide: 'Export guide',
      openReport: 'Open my report',
      openReportShort: 'Open report',
    },
    hero: {
      eyebrow: 'Local-first · No sign-up · English & 中文',
      title: "Years of listening,\nin a report that's yours",
      highlight: 'yours',
      lead: 'Drop in your official Spotify, Apple Music or YouTube Music export and see your total hours, top artists, listening persona and 24-hour rhythm in seconds. Your data never leaves your browser.',
      start: 'Get started',
      demo: 'See the demo report',
      importMore: 'Import more data',
      note: 'Works right away. No email, no password.',
      preview: {
        timeLabel: 'Time listened',
        hours: '839.7',
        hoursUnit: 'hrs',
        timeMeta: '14,868 plays · 837 tracks',
        artistLabel: 'Top artist',
        artist: 'Carly Rae Jepsen',
        artistMeta: '4,076 min · 1,236 plays',
        personaLabel: 'Listening persona',
        persona: 'Afternoon Drift',
        trendLabel: 'Monthly trend',
      },
    },
    platforms: {
      lead: 'Works with official exports from these platforms, plus any CSV / JSON',
      names: { spotify: 'Spotify', apple_music: 'Apple Music', youtube_music: 'YouTube Music', netease: 'NetEase Cloud Music' },
    },
    story: {
      eyebrow: 'A real report',
      title: "Flip through the author's own 2026 report",
      body: "These 7 cards come from the author's own Apple Music export, with the username removed. Click the deck to fan it out, then open any card.",
      bodyTouch: "These 7 cards come from the author's own Apple Music export, with the username removed. Tap the deck to spread it out, then open any card and flip through like a story.",
      hintStacked: 'Click the deck to fan out · 7 cards',
      hintSpread: 'Click any card to open it',
      hintTouch: 'Tap the deck to spread it out · 7 cards',
      hintSpreadTouch: 'Tap any card and flip through like a story',
      collapse: 'Stack',
      viewer: {
        caption: "The author's own 2026 report · username removed",
        cta: 'Make my report',
        close: 'Close',
        prev: 'Previous',
        next: 'Next',
        tapHint: 'Tap the left or right side to flip',
        counter: '{n} / {total}',
      },
      alts: {
        cover: 'Cover: My 2026 in Music, from Apple Music',
        time: '839.7 hours listened, 14,868 plays, 837 unique tracks',
        artist: 'Top artist Carly Rae Jepsen, 4,076 minutes, 1,236 plays',
        tracks: 'Top 5 tracks, led by Piano Man by Billy Joel with 138 plays',
        albums: "Top 5 albums, led by Whatever's Clever! by Charlie Puth",
        persona: 'Listening persona Afternoon Drift, peak hour 2 pm, longest streak 118 days',
        platforms: 'Platform mix: 100% Apple Music',
      },
    },
    features: {
      eyebrow: 'What it does',
      title: 'One report that shows how you really listen',
      body: 'Bring together plays scattered across platforms and tell your listening story in numbers and charts.',
      items: [
        {
          title: 'Merge every platform',
          body: 'Combine Spotify, Apple Music and YouTube Music. The same song is merged across platforms and rankings use real play counts.',
        },
        { title: 'Rhythm & persona', body: 'Your 24-hour rhythm, late-night share and longest streak, plus a listening persona of your own.' },
        { title: 'Full rankings with artwork', body: 'Complete rankings for tracks, artists and albums, with covers and artist photos filled in for you.' },
        { title: 'Share-ready posters', body: 'Create story posters in 9:16, 4:5, 1:1 and more, ready for Instagram or Xiaohongshu.' },
      ],
    },
    how: {
      eyebrow: 'How it works',
      title: 'Your report in three steps',
      steps: [
        {
          title: 'Request your export',
          body: 'Ask Spotify, Apple or Google for a copy of your data on their privacy page. It usually arrives within minutes to a few days.',
        },
        { title: 'Drop in the zip', body: "No need to unzip. Drag it onto the import page and it's parsed locally in seconds." },
        { title: 'Explore and share', body: 'Browse the overview and rankings, make a poster, and add other platforms any time.' },
      ],
      guideLink: 'Read the export guide for each platform',
    },
    privacy: {
      eyebrow: 'Privacy',
      title: 'Your listening history\nstays in your browser',
      body: "There's no backend database. Your history lives on this device, and you can export a local backup to take it elsewhere.",
      items: [
        {
          title: 'Parsed and stored locally',
          body: 'Files are unzipped and analysed in your browser and saved to IndexedDB on this device. Nothing is uploaded.',
        },
        { title: 'No account needed', body: 'Open it and go. No email, no password.' },
        {
          title: 'Only names leave, for artwork',
          body: 'Artwork lookups send only track, album and artist names, never when or how often you played them.',
        },
      ],
    },
    cta: {
      title: 'See what your year sounded like',
      body: "Look around with the built-in demo first, then import your own history when you're ready.",
    },
    footer: { tagline: 'Personal listening report · Local-first', guide: 'Export guide', privacy: 'Privacy' },
  },
};
