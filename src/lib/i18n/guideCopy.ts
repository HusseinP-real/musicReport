/**
 * Copy for the export guide page (`/app/import/guide`). Kept apart from the main
 * dictionary because it is long-form and used by one page only.
 */
import type { Locale } from './types';

export type GuidePlatformId = 'spotify' | 'apple_music' | 'youtube_music' | 'netease';

export interface GuideStep {
  title: string;
  body: string;
  link?: { href: string; label: string };
}

export interface PlatformGuide {
  id: GuidePlatformId;
  name: string;
  tagline: string;
  /** How long the platform takes to prepare the export. */
  wait: string;
  /** What to drop into the import page. */
  drop: string;
  steps: GuideStep[];
  pitfalls: string[];
}

export interface GuideCopy {
  heading: string;
  subtitle: string;
  backToImport: string;
  jumpLabel: string;
  privacyTitle: string;
  privacyBody: string;
  waitLabel: string;
  dropLabel: string;
  stepsLabel: string;
  pitfallsLabel: string;
  templateTitle: string;
  templateBody: string;
  templateDownload: string;
  templateColumns: { name: string; desc: string }[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  ctaTitle: string;
  ctaBody: string;
  ctaBtn: string;
  platforms: PlatformGuide[];
}

/** Header row + example rows for the generic CSV template (parsed by `parseMusicFile`). */
export const GUIDE_CSV_TEMPLATE = [
  'Track Name,Artist Name,Album Name,Played At,Duration Ms,Play Count',
  '晴天,周杰伦,叶惠美,2026-03-01T21:30:00+08:00,269000,1',
  'Attention,Charlie Puth,Voicenotes,2026-03-01T21:35:00+08:00,211000,1',
  'Complicated,Avril Lavigne,Let Go,2026-03-02T08:10:00+08:00,244000,2',
].join('\n');

export const GUIDE_COPY: Record<Locale, GuideCopy> = {
  zh: {
    heading: '听歌数据导出教程',
    subtitle: '一步步从各平台拿到你的听歌记录，然后把压缩包原样拖进导入页即可，无需解压。',
    backToImport: '返回导入页',
    jumpLabel: '跳转到',
    privacyTitle: '你的听歌记录不会离开这个浏览器',
    privacyBody:
      '文件在浏览器本地解压和解析，记录保存在本机的 IndexedDB 中。唯一会发到服务器的是歌名、专辑名和艺人名（用于查找封面和头像），不包含播放时间和次数。',
    waitLabel: '准备时间',
    dropLabel: '拖入导入页',
    stepsLabel: '步骤',
    pitfallsLabel: '常见坑',
    templateTitle: '通用 CSV 模板',
    templateBody: '没有官方导出的平台（例如网易云音乐），可以按这个模板整理成表格再导入。表头用英文列名即可被自动识别。',
    templateDownload: '下载 CSV 模板',
    templateColumns: [
      { name: 'Track Name', desc: '歌名（必填）' },
      { name: 'Artist Name', desc: '艺人（必填，多人可用 “ & ” 连接）' },
      { name: 'Album Name', desc: '专辑（选填，用于专辑排行和封面）' },
      { name: 'Played At', desc: '播放时间，如 2026-03-01T21:30:00+08:00（强烈建议填写）' },
      { name: 'Duration Ms', desc: '播放时长，毫秒（选填，缺省按 200 秒计）' },
      { name: 'Play Count', desc: '这一行代表的播放次数（选填，默认 1）' },
    ],
    faqTitle: '常见问题',
    faq: [
      {
        q: '导入后艺人全是「未知艺人」？',
        a: '多半是单独上传了 Apple 的「Apple Music Play Activity.csv」。新版导出里这个文件没有艺人列。请在导入页删掉这个来源，然后把整个 Apple 导出压缩包拖进来。',
      },
      {
        q: '可以同时导入多个平台吗？',
        a: '可以。选择「合并到当前报告」即可，同一首歌在不同平台的播放会合并到一起排行。',
      },
      {
        q: '同一份文件导入两次会怎样？',
        a: '会被重复计算。合并导入不会去重，重新导入前请先在导入页删掉旧的来源，或者直接选择「替换当前报告」。',
      },
      {
        q: '换了电脑或浏览器，数据还在吗？',
        a: '不在，数据只存在当前浏览器里。可以在导入页「导出本地备份」，到新设备上再「恢复备份文件」。',
      },
      {
        q: '压缩包很大，导入卡住了？',
        a: '解压在浏览器内存中进行，几百 MB 的压缩包建议用电脑浏览器导入，手机上可能会失败。',
      },
    ],
    ctaTitle: '拿到文件了？',
    ctaBody: '回到导入页，把压缩包或文件拖进虚线框里。',
    ctaBtn: '去导入',
    platforms: [
      {
        id: 'spotify',
        name: 'Spotify',
        tagline: '扩展播放历史包含注册以来的每一次播放，精确到秒。',
        wait: '账户数据约 5 天；扩展播放历史最长 30 天',
        drop: 'my_spotify_data.zip（整包，不用解压）',
        steps: [
          {
            title: '打开隐私设置页',
            body: '用电脑浏览器登录 Spotify 账户的「隐私设置」页，手机 App 里无法申请。',
            link: { href: 'https://www.spotify.com/account/privacy/', label: 'spotify.com/account/privacy' },
          },
          {
            title: '勾选「扩展播放历史记录」',
            body: '「Extended streaming history」包含全部历史和专辑名。「账户数据」只有最近一年、没有专辑名，也能导入但信息更少。',
          },
          {
            title: '提交申请，并在邮箱里确认',
            body: 'Spotify 会发一封确认邮件，必须点里面的链接，申请才会开始处理。',
          },
          {
            title: '收到「数据已准备好」邮件后下载',
            body: '下载链接有效期有限（约 14 天），收到后尽快下载。',
          },
          {
            title: '把 zip 拖进导入页',
            body: '会自动找到其中的 Streaming_History_Audio_*.json，视频和其他文件会被忽略。',
          },
        ],
        pitfalls: [
          '账户数据和扩展播放历史不要同时导入，最近一年的播放会被算两次。有扩展历史就只用它。',
          '只用账户数据时，没有专辑名，专辑排行和部分封面会缺失。',
        ],
      },
      {
        id: 'apple_music',
        name: 'Apple Music',
        tagline: '通过 Apple 数据与隐私门户导出，含每日播放记录和资料库。',
        wait: '通常几天，最长约 7 天',
        drop: '整个导出 zip（可能分成 Part 1 / Part 2，都拖进来即可）',
        steps: [
          {
            title: '登录 Apple 数据与隐私',
            body: '选择「请求获取你的数据副本」。',
            link: { href: 'https://privacy.apple.com/', label: 'privacy.apple.com' },
          },
          {
            title: '只勾选「Apple 媒体服务信息」',
            body: '其他类别与听歌无关，勾了只会让文件更大、等得更久。',
          },
          {
            title: '选择分卷大小并提交',
            body: '默认大小即可。Apple 会发邮件确认已收到请求，准备好后再发一封通知邮件。',
          },
          {
            title: '回到 privacy.apple.com 下载',
            body: '文件会按大小拆成多个 Part，全部下载。下载链接有有效期。',
          },
          {
            title: '把 zip 原样拖进导入页，不要解压',
            body: '会自动进入里面的 Apple_Media_Services.zip，读取「Play History Daily Tracks」（含艺人）和「Library Tracks」（补专辑名）。',
          },
        ],
        pitfalls: [
          '不要单独上传「Apple Music Play Activity.csv」：新版导出里它没有艺人列，导入后全部会显示为「未知艺人」。',
          '已经单独导入过 Play Activity 的话，先在导入页删掉这个来源，再导入整个压缩包，否则同一批播放会被算两次。',
          'Daily Tracks 按「日期 + 小时」记录，播放时间精确到小时。',
        ],
      },
      {
        id: 'youtube_music',
        name: 'YouTube Music',
        tagline: '通过 Google Takeout 导出观看记录，只保留 YouTube Music 的播放。',
        wait: '几分钟到几小时',
        drop: 'takeout-*.zip（或其中的 watch-history.json / 观看记录.html）',
        steps: [
          {
            title: '打开 Google Takeout，点「取消全选」',
            body: '默认会勾选所有 Google 服务，先全部取消。',
            link: { href: 'https://takeout.google.com/', label: 'takeout.google.com' },
          },
          {
            title: '只勾选「YouTube 和 YouTube Music」',
            body: '在列表里找到它并勾选。',
          },
          {
            title: '只保留「历史记录」',
            body: '点「已包含所有 YouTube 数据」，取消全选后只勾「历史记录」。',
          },
          {
            title: '把历史记录格式改成 JSON',
            body: '点「多种格式」，把「历史记录」从 HTML 改成 JSON。HTML 也能导入，JSON 更稳定。',
          },
          {
            title: '导出一次，下载后拖进导入页',
            body: '选择「导出一次」和 .zip 格式，创建导出。完成后下载 zip 直接拖进来。',
          },
        ],
        pitfalls: [
          'Takeout 不含播放时长和专辑：时长按每首约 3.5 分钟估算，这些歌不会进入专辑排行。',
          '普通 YouTube 视频会被自动过滤，只保留来自 YouTube Music 的记录。',
          '如果在账号里暂停过观看记录，那段时间就没有数据。',
        ],
      },
      {
        id: 'netease',
        name: '网易云音乐',
        tagline: '网易云目前没有官方的听歌记录导出功能，可以按通用模板自己整理。',
        wait: '—',
        drop: '按模板整理好的 CSV 或 JSON',
        steps: [
          {
            title: '下载通用 CSV 模板',
            body: '在本页下方下载模板，用 Excel、Numbers 或任意表格软件打开。',
          },
          {
            title: '每一行填一次播放',
            body: '至少填歌名和艺人；同一首歌听了多次，可以在 Play Count 里填次数。',
          },
          {
            title: '尽量填写播放时间',
            body: '有了 Played At，才能准确计算时段分布、听歌人格和连续听歌天数。',
          },
          {
            title: '保存为 UTF-8 编码的 CSV，拖进导入页',
            body: '用其他工具导出的 JSON / CSV 也可以，只要列名能被识别（见下方模板说明）。',
          },
        ],
        pitfalls: [
          '没有填播放时间的行，会被排在导入时刻附近，时段类统计会不准确。',
          '导入页的网易云登录同步是实验功能，只能拿到累计播放次数，没有具体播放时间。',
        ],
      },
    ],
  },
  en: {
    heading: 'Export Guide',
    subtitle:
      'Step-by-step instructions for getting your listening history out of each platform. Drop the archive into the import page as is; no need to unzip.',
    backToImport: 'Back to import',
    jumpLabel: 'Jump to',
    privacyTitle: 'Your listening history never leaves this browser',
    privacyBody:
      'Files are unzipped and parsed in your browser, and records are stored locally in IndexedDB. The only thing sent to our server is track, album and artist names (to find cover art and artist photos), never play times or counts.',
    waitLabel: 'Ready in',
    dropLabel: 'Drop in',
    stepsLabel: 'Steps',
    pitfallsLabel: 'Watch out',
    templateTitle: 'Generic CSV template',
    templateBody:
      'For platforms without an official export (such as NetEase Cloud Music), fill in this template and import it. The English column names below are detected automatically.',
    templateDownload: 'Download CSV template',
    templateColumns: [
      { name: 'Track Name', desc: 'Track title (required)' },
      { name: 'Artist Name', desc: 'Artist (required; join several with " & ")' },
      { name: 'Album Name', desc: 'Album (optional; used for album rankings and covers)' },
      { name: 'Played At', desc: 'When it played, e.g. 2026-03-01T21:30:00+08:00 (strongly recommended)' },
      { name: 'Duration Ms', desc: 'Time played in milliseconds (optional; defaults to 200 s)' },
      { name: 'Play Count', desc: 'Plays this row stands for (optional; defaults to 1)' },
    ],
    faqTitle: 'FAQ',
    faq: [
      {
        q: 'Every artist shows up as "未知艺人" (unknown artist)?',
        a: 'You most likely uploaded Apple\'s "Apple Music Play Activity.csv" on its own. Current exports have no artist column in that file. Remove that source on the import page, then drop in the whole Apple export archive.',
      },
      {
        q: 'Can I combine several platforms?',
        a: 'Yes. Choose "Merge into current report"; plays of the same song across platforms are ranked together.',
      },
      {
        q: 'What happens if I import the same file twice?',
        a: 'Its plays are counted twice. Merging does not deduplicate, so remove the old source first, or choose "Replace current report".',
      },
      {
        q: 'Is my data still there on another computer or browser?',
        a: 'No, it lives only in this browser. Use "Export local backup" on the import page, then "Restore backup file" on the new device.',
      },
      {
        q: 'A large archive gets stuck while importing?',
        a: 'Unzipping happens in browser memory. Import archives of several hundred MB from a desktop browser; phones may run out of memory.',
      },
    ],
    ctaTitle: 'Got your files?',
    ctaBody: 'Head back to the import page and drop the archive or files into the dashed box.',
    ctaBtn: 'Go to import',
    platforms: [
      {
        id: 'spotify',
        name: 'Spotify',
        tagline: 'Extended streaming history holds every play since you signed up, to the second.',
        wait: 'Account data ~5 days; extended history up to 30 days',
        drop: 'my_spotify_data.zip (whole archive, no need to unzip)',
        steps: [
          {
            title: 'Open your privacy settings',
            body: 'Sign in to your Spotify account privacy page in a desktop browser; the mobile app cannot request exports.',
            link: { href: 'https://www.spotify.com/account/privacy/', label: 'spotify.com/account/privacy' },
          },
          {
            title: 'Select "Extended streaming history"',
            body: 'It includes your full history with album names. "Account data" covers only the last year without albums; it imports too, with less detail.',
          },
          {
            title: 'Request it and confirm by email',
            body: 'Spotify sends a confirmation email. The request only starts once you click the link in it.',
          },
          {
            title: 'Download when the "ready" email arrives',
            body: 'The download link expires (about 14 days), so grab it soon.',
          },
          {
            title: 'Drop the zip into the import page',
            body: 'Streaming_History_Audio_*.json files are picked up automatically; video history and other files are ignored.',
          },
        ],
        pitfalls: [
          'Do not import account data and extended history together: last year\'s plays would count twice. Use extended history alone when you have it.',
          'Account data alone has no album names, so album rankings and some covers will be missing.',
        ],
      },
      {
        id: 'apple_music',
        name: 'Apple Music',
        tagline: 'Exported through Apple\'s Data & Privacy portal, with daily play history and your library.',
        wait: 'Usually a few days, up to about 7',
        drop: 'The whole export zip (it may be split into Part 1 / Part 2; drop them all)',
        steps: [
          {
            title: 'Sign in to Apple Data & Privacy',
            body: 'Choose "Request a copy of your data".',
            link: { href: 'https://privacy.apple.com/', label: 'privacy.apple.com' },
          },
          {
            title: 'Select only "Apple Media Services information"',
            body: 'Other categories have nothing to do with listening; they only make the export larger and slower.',
          },
          {
            title: 'Pick a file size and submit',
            body: 'The default size is fine. Apple emails you to confirm the request, and again when it is ready.',
          },
          {
            title: 'Download it from privacy.apple.com',
            body: 'Large exports are split into several parts; download all of them before the link expires.',
          },
          {
            title: 'Drop the zip in as is, without unzipping',
            body: 'We open the nested Apple_Media_Services.zip and read "Play History Daily Tracks" (with artists) plus "Library Tracks" (for album names).',
          },
        ],
        pitfalls: [
          'Do not upload "Apple Music Play Activity.csv" on its own: current exports have no artist column in it, so every play shows up under an unknown artist.',
          'If you already imported Play Activity, remove that source first and then import the whole archive, or the same plays count twice.',
          'Daily Tracks records plays by date and hour, so play times are accurate to the hour.',
        ],
      },
      {
        id: 'youtube_music',
        name: 'YouTube Music',
        tagline: 'Exported as watch history through Google Takeout; only YouTube Music plays are kept.',
        wait: 'Minutes to a few hours',
        drop: 'takeout-*.zip (or the watch-history.json / .html inside)',
        steps: [
          {
            title: 'Open Google Takeout and click "Deselect all"',
            body: 'Every Google product is selected by default; clear them first.',
            link: { href: 'https://takeout.google.com/', label: 'takeout.google.com' },
          },
          {
            title: 'Select only "YouTube and YouTube Music"',
            body: 'Find it in the list and tick it.',
          },
          {
            title: 'Keep only "history"',
            body: 'Click "All YouTube data included", deselect all, then tick "history".',
          },
          {
            title: 'Switch history to JSON',
            body: 'Click "Multiple formats" and change history from HTML to JSON. HTML imports too, but JSON is more reliable.',
          },
          {
            title: 'Export once, then drop the zip in',
            body: 'Choose "Export once" and .zip, create the export, then download the zip and drop it into the import page.',
          },
        ],
        pitfalls: [
          'Takeout has no play time or album: each play is estimated at about 3.5 minutes, and these songs stay out of album rankings.',
          'Regular YouTube videos are filtered out; only YouTube Music plays are kept.',
          'Periods when watch history was paused have no data.',
        ],
      },
      {
        id: 'netease',
        name: 'NetEase Cloud Music',
        tagline: 'NetEase has no official listening-history export, so fill in the generic template instead.',
        wait: '—',
        drop: 'A CSV or JSON file following the template',
        steps: [
          {
            title: 'Download the generic CSV template',
            body: 'Get it further down this page and open it in Excel, Numbers or any spreadsheet app.',
          },
          {
            title: 'One play per row',
            body: 'Fill in at least the track and artist. For repeated plays of one song, put the count in Play Count.',
          },
          {
            title: 'Add play times when you can',
            body: 'Played At is what makes hour-of-day charts, your listening persona and streaks accurate.',
          },
          {
            title: 'Save as UTF-8 CSV and drop it in',
            body: 'JSON or CSV from other tools works too, as long as the columns are recognised (see the template below).',
          },
        ],
        pitfalls: [
          'Rows without a play time are placed around the import time, which skews time-of-day statistics.',
          'The NetEase sign-in sync on the import page is experimental and only provides cumulative play counts, without play times.',
        ],
      },
    ],
  },
};
