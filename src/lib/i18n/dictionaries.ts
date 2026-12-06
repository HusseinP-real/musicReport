import type { ListeningPersona, MusicSource } from '@/lib/music/types';
import type { Locale } from './types';

export interface Dictionary {
  metaTitle: string;
  shell: {
    brandGlyph: string;
    demoBadge: string;
    localBadge: string;
    loadingLocal: string;
    switchProfileHint: string;
    subtitles: {
      overview: string;
      rankings: string;
      import: string;
      design: string;
    };
  };
  nav: {
    ariaLabel: string;
    overview: string;
    rankings: string;
    import: string;
    demoPillTitle: string;
    userPillTitle: string;
    playsShortSuffix: string;
  };
  theme: {
    toLightAria: string;
    toDarkAria: string;
    popoverAria: string;
    focusPrefix: string;
    heading: string;
    subtitle: string;
    resetFocus: string;
    designLabLink: string;
  };
  language: {
    switchToEnAria: string;
    switchToZhAria: string;
  };
  services: {
    labels: Record<MusicSource, string>;
    cardFormats: Record<MusicSource, string>;
    cardDescriptions: Record<MusicSource, string>;
  };
  overview: {
    activeDaysSuffix: string;
    noRecordsSpan: string;
    heroTitle: string;
    yearEnd2026HeroTitle: string;
    yearEnd2026RangeBadge: string;
    demoNotice: string;
    localNotice: string;
    neteaseCumulativeNotice: string;
    timestampsNeededTitle: string;
    timestampsNeededBody: string;
    exactPlaysBasisPrefix: string;
    exactPlaysBasisSuffix: string;
    undatedExcludedNotice: string;
    undatedExcludedCta: string;
    importCtaDemo: string;
    importCtaAdd: string;
    rangeAria: string;
    sourceAria: string;
    ranges: {
      all: string;
      '2026': string;
      '1y': string;
      '90d': string;
      '30d': string;
    };
    allSourcesLabel: string;
    totalListeningLabel: string;
    hoursUnit: string;
    minutesUnit: string;
    playsUnit: string;
    dailyAvgLabel: string;
    uniqueTracksLabel: string;
    discoveryRateLabel: string;
    topArtistLabel: string;
    noArtistFallback: string;
    topArtistFocusedHint: string;
    topArtistTapHint: string;
    personaLabel: string;
    streakPrefix: string;
    streakSuffix: string;
    lateNightPrefix: string;
    repeatChampionLabel: string;
    mostIntenseDayLabel: string;
    emptyValue: string;
    monthlyTrendTitle: string;
    noMonthlyData: string;
    metricMinutes: string;
    metricPlays: string;
    artistsUnit: string;
    filteredEmpty: string;
    rhythmTitle: string;
    peakLabel: string;
    topArtistsHeading: string;
    allRankingsLink: string;
    topTracksHeading: string;
    viewDetailsLink: string;
    sourceBreakdownHeading: string;
    sourceBreakdownNote: string;
    replay2026: {
      sectionTitle: string;
      sectionSubtitle: string;
      genresTitle: string;
      comparisonTitle: string;
      comparisonTitleShort: string;
      comparisonSwipeHint: string;
      comparisonArtistLabel: string;
      comparisonSongLabel: string;
      comparisonAlbumLabel: string;
      monthlyChampionsTitle: string;
      monthlyChampionsTitleShort: string;
      monthlyChampionsSwipeHint: string;
      monthlyArtistLabel: string;
      monthlySongLabel: string;
      monthlyAlbumLabel: string;
    };
  };
  rankings: {
    heading: string;
    subtitle: string;
    sortDuration: string;
    sortPlays: string;
    tabsAria: string;
    tabs: {
      tracks: string;
      artists: string;
      albums: string;
    };
    searchPlaceholder: string;
    clearSearchAria: string;
    emptyMatches: string;
    countPrefix: string;
    countSuffix: string;
    tapToOpenInsights: string;
    closeInsightsAria: string;
    sourceCountSuffix: string;
    detailKind: {
      artist: string;
      track: string;
      album: string;
    };
    focusThemeActive: string;
    focusThemeApply: string;
    metricDuration: string;
    metricPlays: string;
    metricCompletion: string;
    monthlyTrail: string;
    sharePrefix: string;
    relatedTracksTitle: string;
  };
  importPage: {
    heading: string;
    subtitle: string;
    serviceSelectorHint: string;
    cardTapToConnect: string;
    cardTapToCollapse: string;
    cardConnectedTag: string;
    cardExperimentalTag: string;
    cardLocalHint: string;
    collapsePanelBtn: string;
    vaultTitle: string;
    vaultSubtitle: string;
    vaultBadgeIdb: string;
    vaultBadgeFallback: string;
    exportBackupBtn: string;
    importBackupBtn: string;
    backupExportedToast: string;
    backupRestoredPrefix: string;
    backupRestoredSuffix: string;
    backupInvalidErr: string;
    viewReportCta: string;
    recordsCountSuffix: string;
    dropzoneTitle: string;
    dropzoneSubtitle: string;
    chooseFilesBtn: string;
    parsedOkPrefix: string;
    parsedOkMiddle: string;
    parsedOkSuffix: string;
    parsedEmptyErr: string;
    extractingArchive: string;
    archiveIssues: {
      unsupported: string;
      corrupt: string;
      too_large: string;
      empty: string;
    };
    committedMergePrefix: string;
    committedReplacePrefix: string;
    committedSuffix: string;
    sampleLoadedPrefix: string;
    sampleLoadedSuffix: string;
    previewTitle: string;
    previewSubtitle: string;
    mergeBtn: string;
    replaceBtn: string;
    detectedFormatPrefix: string;
    skippedRowsPrefix: string;
    skippedRowsSuffix: string;
    /** Translations for parser warning codes (other warnings are shown as-is). */
    parserWarnings: Record<string, string>;
    samplesHeading: string;
    csvSampleLabel: string;
    jsonSampleLabel: string;
    tryImportBtn: string;
    downloadSampleAriaPrefix: string;
    sourcesTitlePrefix: string;
    modeDemo: string;
    modeLocal: string;
    restoreDemoBtn: string;
    builtInBadge: string;
    removeSourceAriaPrefix: string;
    guidesTitle: string;
    guideFullLink: string;
    guideBanner: string;
    guides: {
      spotifyTitle: string;
      spotifySteps: string;
      appleTitle: string;
      appleSteps: string;
      neteaseTitle: string;
      neteaseSteps: string;
      youtubeTitle: string;
      youtubeSteps: string;
    };
  };
  designPage: {
    heading: string;
    subtitle: string;
    switchToLight: string;
    switchToDark: string;
    sec1Prefix: string;
    sec1SeedPrefix: string;
    sec2Title: string;
    sec2Desc: string;
    sec3Title: string;
    sec3Desc: string;
    triggerSpringBtn: string;
    sec4Title: string;
    sec5Title: string;
    typePreviewTitle: string;
    sec6Title: string;
  };
  appleMusic: {
    cardTitle: string;
    cardSubtitle: string;
    connectedBadge: string;
    notConfiguredBadge: string;
    readyBadge: string;
    connectBtn: string;
    connectingBtn: string;
    syncNowBtn: string;
    disconnectBtn: string;
    lastSyncedPrefix: string;
    storefrontPrefix: string;
    apiScopeNote: string;
    manualTokenToggle: string;
    manualTokenPlaceholder: string;
    setupTitle: string;
    setupSteps: string[];
    heavyRotationTitle: string;
    heavyRotationHint: string;
    librarySnapshotLabel: string;
    songsUnit: string;
    syncedOkPrefix: string;
    syncedOkMiddle: string;
    syncedOkSuffix: string;
    overviewShelfTitle: string;
    overviewShelfSubtitle: string;
    manageLink: string;
  };
  spotify: {
    cardTitle: string;
    cardSubtitle: string;
    connectedBadge: string;
    readyBadge: string;
    notConfiguredBadge: string;
    connectBtn: string;
    connectingBtn: string;
    syncNowBtn: string;
    disconnectBtn: string;
    accountPrefix: string;
    planPremium: string;
    planFree: string;
    regionPrefix: string;
    lastSyncedPrefix: string;
    savedTracksPrefix: string;
    songsUnit: string;
    timeRangeLabel: string;
    ranges: {
      short_term: string;
      medium_term: string;
      long_term: string;
    };
    apiScopeNote: string;
    topShelfTitle: string;
    topShelfHint: string;
    overviewShelfTitle: string;
    overviewShelfSubtitle: string;
    manageLink: string;
    setupTitle: string;
    setupSteps: string[];
    manualTokenToggle: string;
    manualTokenPlaceholder: string;
    syncedOkPrefix: string;
    syncedOkSuffix: string;
    sessionReadyBadge: string;
    errors: {
      access_denied: string;
      invalid_state: string;
      token_exchange_failed: string;
      not_configured: string;
      session_secret_missing: string;
      session_expired: string;
      not_allowlisted: string;
      rate_limited: string;
      spotify_unavailable: string;
      unknown: string;
    };
    signInAgainBtn: string;
  };
  netease: {
    cardTitle: string;
    cardSubtitle: string;
    connectedBadge: string;
    previewBadge: string;
    qrWaitingBadge: string;
    notConnectedBadge: string;
    syncNowBtn: string;
    previewBtn: string;
    disconnectBtn: string;
    accountPrefix: string;
    uidPrefix: string;
    listenCountPrefix: string;
    songsUnit: string;
    lastSyncedPrefix: string;
    tabsAria: string;
    tabs: {
      qr: string;
      phone: string;
      cookie: string;
    };
    qrGenerateBtn: string;
    qrRefreshBtn: string;
    qrSimScanBtn: string;
    qrInstructionTitle: string;
    qrInstructionBody: string;
    qrExpiresPrefix: string;
    countryCodeAria: string;
    phonePlaceholder: string;
    codePlaceholder: string;
    sendCodeBtn: string;
    resendCodeSuffix: string;
    phoneLoginBtn: string;
    phoneInvalidErr: string;
    qrRejectedErr: string;
    smsRiskHint: string;
    codeSentNotice: string;
    sessionSecretMissingErr: string;
    cloudVerifyBlockedErr: string;
    switchToUidCta: string;
    uidLabel: string;
    uidPlaceholder: string;
    uidHint: string;
    cookieLabel: string;
    cookiePlaceholder: string;
    cookieLoginBtn: string;
    uidOrCookieRequiredErr: string;
    rankTypeLabel: string;
    rankWeek: string;
    rankAll: string;
    playsSuffix: string;
    apiScopeNote: string;
    uiPendingNotice: string;
    topShelfTitle: string;
    topShelfHint: string;
    overviewShelfTitle: string;
    overviewShelfSubtitle: string;
    manageLink: string;
    setupTitle: string;
    setupSteps: string[];
    previewSyncedToast: string;
    syncedOkPrefix: string;
    syncedOkSuffix: string;
    sessionReadyBadge: string;
    proxyNeededHint: string;
    directUidReadyBadge: string;
    qrScannedBadge: string;
    qrScannedHint: string;
    qrLoadingLabel: string;
  };
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  zh: {
    metaTitle: 'MusicReport · 余韻听歌报告',
    shell: {
      brandGlyph: '余',
      demoBadge: '演示数据',
      localBadge: '本地数据',
      loadingLocal: '正在读取本地数据…',
      switchProfileHint: '点击切换账号头像',
      subtitles: {
        overview: '个人听歌报告与音乐记忆',
        rankings: '深度排行与分栏洞察',
        import: '多平台数据导入与管理',
        design: 'M3 Expressive 设计规范实验室',
      },
    },
    nav: {
      ariaLabel: '主导航',
      overview: '概览',
      rankings: '排行',
      import: '导入',
      demoPillTitle: '余韻示例报告',
      userPillTitle: '我的听歌报告',
      playsShortSuffix: '次播放',
    },
    theme: {
      toLightAria: '切换到浅色模式',
      toDarkAria: '切换到深色模式',
      popoverAria: '主题色板与设计实验室',
      focusPrefix: '焦点',
      heading: 'SPEC_2025 动态色彩',
      subtitle: '源自 Yoin Expressive 取色规范',
      resetFocus: '重置焦点色',
      designLabLink: 'Yoin M3 Expressive 设计实验室',
    },
    language: {
      switchToEnAria: 'Switch language to English',
      switchToZhAria: '切换界面语言为中文',
    },
    services: {
      labels: {
        spotify: 'Spotify',
        apple_music: 'Apple Music',
        netease: '网易云音乐',
        youtube_music: 'YouTube Music',
        custom: '通用 / 本地',
      },
      cardFormats: {
        spotify: 'Streaming_History_Audio_*.json / StreamingHistory*.json',
        apple_music: 'Apple 隐私导出 .zip（整包拖入）',
        netease: 'JSON / CSV（含中英文字段自动识别）',
        youtube_music: 'Google Takeout .zip / watch-history.json',
        custom: '通用 CSV / JSON',
      },
      cardDescriptions: {
        spotify: '支持完整扩展历史与账户标准历史 JSON',
        apple_music: '支持 Apple 隐私门户导出的完整压缩包（每日播放记录 + 资料库专辑）',
        netease: '暂无官方导出，可按通用模板整理 CSV / JSON 导入',
        youtube_music: '支持 Google Takeout 导出的观看记录（JSON 或 HTML）',
        custom: '支持任意包含歌名、艺人、时长、时间的本地记录',
      },
    },
    overview: {
      activeDaysSuffix: '个活跃听歌日',
      noRecordsSpan: '暂无记录',
      heroTitle: '你的声音回响',
      yearEnd2026HeroTitle: '2026 年终听歌总结',
      yearEnd2026RangeBadge: '2026.01.01 — 2026.12.31',
      demoNotice: '当前已载入你的 Apple Music Replay 2026 真实听歌数据（Top 20 艺人、Top 100 单曲、流派与月度冠军）；待官方 Play Activity CSV 到达后可在「导入数据」一键替换为逐条完整流水。',
      localNotice: '以下报告全部基于你导入的本地历史文件在浏览器端即时生成，数据不上传服务器。',
      neteaseCumulativeNotice: '报告在浏览器本地生成。网易云只提供累计播放次数：每次同步都会保存一份快照，新增播放按两次同步之间的时间段计入——同步越频繁，月度和近期数据越准确。',
      timestampsNeededTitle: '需要逐条播放记录',
      timestampsNeededBody: '当前数据只有播放次数、没有播放时间。导入 Spotify 或 Apple Music 的完整历史（带时间戳）即可解锁听歌人格、时段分布和连续听歌天数。',
      exactPlaysBasisPrefix: '基于',
      exactPlaysBasisSuffix: '条带时间戳的播放',
      undatedExcludedNotice: '次播放没有具体日期（如网易云的累计历史），无法判断属于哪个时段，只计入「全部时段」。',
      undatedExcludedCta: '查看全部时段',
      importCtaDemo: '导入我的数据',
      importCtaAdd: '继续追加导入',
      rangeAria: '时间范围筛选',
      sourceAria: '音乐平台筛选',
      ranges: {
        all: '全部时段',
        '2026': '2026 年终总结',
        '1y': '近一年',
        '90d': '近 90 天',
        '30d': '近 30 天',
      },
      allSourcesLabel: '全部音源',
      totalListeningLabel: '累计聆听时长',
      hoursUnit: '小时',
      minutesUnit: '分钟',
      playsUnit: '次播放',
      dailyAvgLabel: '日均听歌',
      uniqueTracksLabel: '不同曲目',
      discoveryRateLabel: '探索率',
      topArtistLabel: '年度最爱艺人',
      noArtistFallback: '暂无艺人',
      topArtistFocusedHint: '已切换至艺人主题色（点击还原）',
      topArtistTapHint: '点击切换为该艺人主题色',
      personaLabel: '听歌人格',
      streakPrefix: '连续打卡',
      streakSuffix: '天',
      lateNightPrefix: '深夜占比',
      repeatChampionLabel: '单曲循环之最',
      mostIntenseDayLabel: '最沉浸的一天',
      emptyValue: '暂无',
      monthlyTrendTitle: '月度听歌趋势',
      noMonthlyData: '暂无月度数据',
      metricMinutes: '时长 (分)',
      metricPlays: '次数',
      artistsUnit: '位艺人',
      filteredEmpty: '当前筛选条件下暂无数据',
      rhythmTitle: '24 小时节律',
      peakLabel: '峰值',
      topArtistsHeading: '常听艺人 Top 5',
      allRankingsLink: '全部排行',
      topTracksHeading: '单曲热榜 Top 5',
      viewDetailsLink: '查看详情',
      sourceBreakdownHeading: '音源分布',
      sourceBreakdownNote: '支持同屏合并多个平台导出包，自动按固定色相家族与动态壁纸色协调区分。',
      replay2026: {
        sectionTitle: 'Apple Music Replay 2026 专属洞察',
        sectionSubtitle: '基于你提供的 2026 Replay 年度统计整理（流派分布、2026 vs 2025 对比、1–11 月度冠军）',
        genresTitle: '2026 最爱曲风 Top 5',
        comparisonTitle: '2026 vs 2025 年度对比',
        comparisonTitleShort: '年度对比',
        comparisonSwipeHint: '2026 vs 2025 · 滑动 →',
        comparisonArtistLabel: '年度艺人对比',
        comparisonSongLabel: '年度单曲对比',
        comparisonAlbumLabel: '年度专辑对比',
        monthlyChampionsTitle: '1–11 月月度冠军一览',
        monthlyChampionsTitleShort: '月度 #1 冠军',
        monthlyChampionsSwipeHint: '1–11月 · 滑动 →',
        monthlyArtistLabel: '月度艺人',
        monthlySongLabel: '月度单曲',
        monthlyAlbumLabel: '月度专辑',
      },
    },
    rankings: {
      heading: '深度排行',
      subtitle: '宽屏自动展开右栏详情（遵循 Yoin 自适应分栏原则：同一中性底色与无硬分割线）。',
      sortDuration: '按总时长',
      sortPlays: '按播放次数',
      tabsAria: '榜单类别',
      tabs: {
        tracks: '单曲排行',
        artists: '艺人排行',
        albums: '专辑排行',
      },
      searchPlaceholder: '搜索歌曲、艺人或专辑...',
      clearSearchAria: '清除搜索',
      emptyMatches: '没有匹配的排行条目',
      countPrefix: '共',
      countSuffix: '项记录',
      tapToOpenInsights: '点击条目查看洞察',
      closeInsightsAria: '关闭详情抽屉',
      sourceCountSuffix: '个音源',
      detailKind: {
        artist: '艺人洞察',
        track: '单曲洞察',
        album: '专辑洞察',
      },
      focusThemeActive: '已套用该条目动态主题色（点击还原）',
      focusThemeApply: '设为全局 SPEC_2025 动态主题色',
      metricDuration: '累计时长',
      metricPlays: '播放次数',
      metricCompletion: '完播率',
      monthlyTrail: '月度聆听轨迹',
      sharePrefix: '占比',
      relatedTracksTitle: '代表曲目',
    },
    importPage: {
      heading: '数据导入与音源管理',
      subtitle: '所有 JSON / CSV 文件仅在当前浏览器本地解析与分析，绝不上传至任何云端服务器。',
      serviceSelectorHint: '点击上方任一音乐平台卡片，在下方展开账号登录与实时同步面板；再次点击即可收起。',
      cardTapToConnect: '点击登录同步',
      cardTapToCollapse: '收起登录卡片',
      cardConnectedTag: '已连接',
      cardExperimentalTag: '实验功能',
      cardLocalHint: '下方上传文件',
      collapsePanelBtn: '收起面板',
      vaultTitle: '浏览器本地保险库 (Local-First)',
      vaultSubtitle: '你的全部听歌流水、歌单快照与实时同步结果均只加密/持久化在你当前浏览器的 IndexedDB 中，服务器零留存。',
      vaultBadgeIdb: 'IndexedDB 已就绪',
      vaultBadgeFallback: 'LocalStorage 兼容模式',
      exportBackupBtn: '导出本地备份 (.json)',
      importBackupBtn: '恢复备份文件',
      backupExportedToast: '已将完整本地数据与平台快照导出为备份文件。',
      backupRestoredPrefix: '已从备份文件恢复',
      backupRestoredSuffix: '条听歌记录到本地浏览器。',
      backupInvalidErr: '备份文件格式无效或已损坏，请确认选择的是 MusicReport 导出的 .json 备份。',
      viewReportCta: '查看我的听歌报告 →',
      recordsCountSuffix: '条',
      dropzoneTitle: '拖拽或选择听歌导出文件',
      dropzoneSubtitle: '可直接上传平台发来的压缩包（.zip / .tgz，会在浏览器内自动解压），也可多选 .json / .csv / .html 文件。',
      chooseFilesBtn: '选择本地文件',
      parsedOkPrefix: '已解析',
      parsedOkMiddle: '个文件，共识别出',
      parsedOkSuffix: '条有效播放记录，请选择导入方式。',
      parsedEmptyErr: '未能在所选文件中识别到有效播放记录，请检查文件格式或先下载示例文件对比。',
      extractingArchive: '正在浏览器内解压并解析，文件较大时可能需要几十秒…',
      archiveIssues: {
        unsupported: '暂不支持这种压缩格式，请改用 .zip 或解压后上传：',
        corrupt: '压缩包已损坏或下载不完整：',
        too_large: '文件过大（超过 400MB），已跳过：',
        empty: '压缩包里没有找到听歌记录文件：',
      },
      committedMergePrefix: '已合并',
      committedReplacePrefix: '已替换',
      committedSuffix: '条听歌记录到当前报告，请前往「概览」或「排行」查看！',
      sampleLoadedPrefix: '已加载',
      sampleLoadedSuffix: '条记录），可直接合并或替换。',
      previewTitle: '解析预览',
      previewSubtitle: '确认以下文件解析结果无误后，选择合并或替换当前报告。',
      mergeBtn: '合并到当前报告',
      replaceBtn: '替换当前报告',
      detectedFormatPrefix: '识别格式：',
      skippedRowsPrefix: '已跳过',
      skippedRowsSuffix: '条无效行',
      parserWarnings: {
        apple_no_artist:
          '这个 Apple Music 文件不含歌手名（新版导出已去掉该列）。请直接导入整个 Apple 导出压缩包，或其中的「Apple Music - Play History Daily Tracks.csv」。',
        apple_no_library: '没有找到资料库文件，专辑排行会缺失；直接导入整个 Apple 导出压缩包即可补全。',
      },
      samplesHeading: '手头暂时没有导出文件？试试示例数据',
      csvSampleLabel: 'CSV 示例模板',
      jsonSampleLabel: 'JSON 示例模板',
      tryImportBtn: '试导入',
      downloadSampleAriaPrefix: '下载示例',
      sourcesTitlePrefix: '当前生效的数据来源',
      modeDemo: '演示模式',
      modeLocal: '已导入本地数据',
      restoreDemoBtn: '恢复演示数据集',
      builtInBadge: '内置演示',
      removeSourceAriaPrefix: '移除',
      guidesTitle: '各平台听歌数据导出指南',
      guideFullLink: '完整图文教程',
      guideBanner: '第一次导入？先看看怎么从 Spotify、Apple Music、YouTube Music 拿到数据',
      guides: {
        spotifyTitle: 'Spotify · Extended Streaming History / Account Data',
        spotifySteps:
          '登录 spotify.com/account/privacy → 请求 "Extended streaming history"（或 "Account data"）→ 点确认邮件 → 收到下载邮件后，把 zip 直接拖入上方导入区即可（无需解压）。',
        appleTitle: 'Apple Music · 隐私门户数据导出',
        appleSteps:
          '登录 privacy.apple.com → 选择「请求获取您的数据副本」→ 勾选「Apple 媒体服务信息」→ 下载后把 zip 直接拖入上方导入区（无需解压，会自动读取里面的每日播放记录和资料库专辑）。',
        neteaseTitle: '网易云音乐 · 本地导出或自定义整理表',
        neteaseSteps:
          '支持导入通过第三方备份工具导出的 JSON / CSV 文件（自动识别 songName / 歌曲名、artistName / 歌手、albumName / 专辑、playedAt / 播放时间、durationMs / 时长、playCount / 播放次数）。',
        youtubeTitle: 'YouTube Music · Google Takeout 观看记录',
        youtubeSteps:
          '打开 takeout.google.com → 先「取消全选」，只勾选「YouTube 和 YouTube Music」→ 点「已包含所有 YouTube 数据」只保留「历史记录」，并在「多种格式」里把历史记录改为 JSON → 导出后把 zip 直接拖入上方导入区。注意：Takeout 不含播放时长和专辑，时长按每首约 3.5 分钟估算。',
      },
    },
    designPage: {
      heading: 'Yoin Material 3 Expressive 设计实验室',
      subtitle: '实时校验 SPEC_2025 动态取色、服务色协调、15 种连续形状、Google Sans Flex 可变字体轴与弹簧物理。',
      switchToLight: '切换浅色模式',
      switchToDark: '切换深色模式',
      sec1Prefix: '1. SPEC_2025 动态色板',
      sec1SeedPrefix: '当前种子：',
      sec2Title: '2. 音乐服务自定义色（向主色协调 ≤ 10°）',
      sec2Desc: '服务色不随歌曲封面漂移，仅向主色相协调最多 10° 以保证互不混淆。',
      sec3Title: '3. Motion Physics 弹簧物理对比',
      sec3Desc: '点击按钮触发 Compose 换算而来的 motion/react 真实弹簧曲线。',
      triggerSpringBtn: '触发弹簧位移',
      sec4Title: '4. 15 种 MaterialShapes 装饰容器',
      sec5Title: '5. 10 级圆角尺度 & Google Sans Flex',
      typePreviewTitle: 'Google Sans Flex · ROND 100 圆润标题',
      sec6Title: '6. Yoin Symbols 图标系统（1.5px 圆润描边 · 实心双态）',
    },
    appleMusic: {
      cardTitle: 'Apple Music 实时连接 (MusicKit JS v3)',
      cardSubtitle: '使用 Apple ID 一键登录，直接拉取最近播放、高频循环与曲库流派分布。',
      connectedBadge: '已连接',
      notConfiguredBadge: '待配置凭据',
      readyBadge: 'MusicKit 就绪',
      connectBtn: '登录并连接 Apple Music',
      connectingBtn: '正在连接与同步...',
      syncNowBtn: '立即同步',
      disconnectBtn: '断开连接',
      lastSyncedPrefix: '上次同步',
      storefrontPrefix: '曲库区域',
      apiScopeNote:
        'MusicKit 官方接口实时返回最近播放（约 30 首）、高频循环与曲库流派，每次点击同步都会自动去重并持续累积你的记录；如需补全过往整年精确分钟数，仍可在下方导入 Play Activity CSV。',
      manualTokenToggle: '或手动粘贴 Developer Token (JWT) 测试',
      manualTokenPlaceholder: '粘贴 ES256 Developer Token...',
      setupTitle: '服务端凭据配置指南（.env.local）',
      setupSteps: [
        '1. 登录 Apple Developer Portal → Certificates, Identifiers & Profiles → Keys，新建启用 MusicKit 的 Key（下载 .p8 私钥）。',
        '2. 复制项目根目录 .env.example 为 .env.local，填入 APPLE_MUSIC_TEAM_ID、APPLE_MUSIC_KEY_ID 与 APPLE_MUSIC_PRIVATE_KEY（换行替换为 \\n）。',
        '3. 重启 Next.js 服务后，/api/apple-music/token 会自动使用 ES256 签发短期 Developer Token，绝不向前端暴露私钥。',
      ],
      heavyRotationTitle: '近期高频循环 (Heavy Rotation)',
      heavyRotationHint: '点击任意专辑封面，立即抽取真实封面底色驱动全站 SPEC_2025 主题',
      librarySnapshotLabel: '曲库样本',
      songsUnit: '首歌曲',
      syncedOkPrefix: '已同步 Apple Music（新增',
      syncedOkMiddle: '条播放记录，高频循环',
      syncedOkSuffix: '张专辑）',
      overviewShelfTitle: 'Apple Music 高频循环',
      overviewShelfSubtitle: '点击封面可按封面真实底色实时切换全站主题',
      manageLink: '管理连接',
    },
    spotify: {
      cardTitle: 'Spotify',
      cardSubtitle: '用 Spotify 账号登录，同步最近播放、Top 单曲 / 艺人与流派。只读权限，数据只存在你的浏览器里。',
      connectedBadge: '已连接',
      readyBadge: 'Token 已就绪',
      notConfiguredBadge: '待配置凭据',
      connectBtn: '使用 Spotify 授权登录',
      connectingBtn: '正在跳转授权...',
      syncNowBtn: '立即同步',
      disconnectBtn: '断开连接',
      accountPrefix: '当前账号',
      planPremium: 'Premium',
      planFree: 'Free',
      regionPrefix: '曲库区域',
      lastSyncedPrefix: '上次同步',
      savedTracksPrefix: '红心曲库',
      songsUnit: '首歌曲',
      timeRangeLabel: '排行时间窗',
      ranges: {
        short_term: '近 4 周',
        medium_term: '近 6 个月',
        long_term: '全部时段',
      },
      apiScopeNote:
        'Spotify 每次只开放最近 50 首播放记录。保持连接后，每次打开本站都会自动补上新的播放，记录会越攒越完整。想要多年的完整历史，可在 Spotify 隐私设置申请「Extended streaming history」，再从下方导入 JSON。',
      topShelfTitle: 'Spotify 近期常听排行 (Top Tracks)',
      topShelfHint: '点击任意封面，立即抽取底色驱动全站 SPEC_2025 主题',
      overviewShelfTitle: 'Spotify 近期常听',
      overviewShelfSubtitle: '点击封面可按封面底色实时切换全站主题',
      manageLink: '管理连接',
      setupTitle: '服务端凭据配置指南（.env.local）',
      setupSteps: [
        '1. 在 developer.spotify.com/dashboard 创建应用，Redirect URIs 添加 http://127.0.0.1:3000/api/spotify/callback（Spotify 不再接受 localhost）以及线上域名的 /api/spotify/callback。',
        '2. 复制 .env.example 到 .env.local，填入 SPOTIFY_CLIENT_ID、SPOTIFY_CLIENT_SECRET 和 SESSION_COOKIE_SECRET。',
        '3. 开发模式的应用只允许 User Management 里添加过的 Spotify 账号登录。',
      ],
      manualTokenToggle: '或手动粘贴 Spotify Access Token 测试',
      manualTokenPlaceholder: '粘贴 Bearer Access Token (BQD...)...',
      syncedOkPrefix: '已同步 Spotify 实时数据（新增',
      syncedOkSuffix: '条播放记录至浏览器本地）',
      sessionReadyBadge: '已登录',
      errors: {
        access_denied: '你取消了 Spotify 授权。需要时可以再点一次登录。',
        invalid_state: '登录会话已过期或在另一个标签页打开，请重新点击登录。',
        token_exchange_failed: 'Spotify 登录没有完成，请重试。如果一直失败，可能是应用的回调地址配置有误。',
        not_configured: '这个站点还没有配置 Spotify 应用凭据。',
        session_secret_missing: '服务端缺少会话加密密钥（SESSION_COOKIE_SECRET），暂时无法登录。',
        session_expired: 'Spotify 登录已过期，请重新登录。',
        not_allowlisted: '这个 Spotify 账号还不在测试名单里。应用处于开发模式，需要作者在 Spotify 后台添加你登录用的邮箱后才能使用。',
        rate_limited: 'Spotify 请求太频繁了，请过一分钟再试。',
        spotify_unavailable: '暂时连不上 Spotify，请稍后再试。',
        unknown: 'Spotify 同步失败，请重试。',
      },
      signInAgainBtn: '重新登录',
    },
    netease: {
      cardTitle: '网易云音乐连接 (扫码 / 短信 / Cookie)',
      cardSubtitle: '支持网易云 App 扫码、手机号验证码或 UID / MUSIC_U 接入，同步周榜与累计听歌 Top 100。',
      connectedBadge: '已连接',
      previewBadge: '界面预览态',
      qrWaitingBadge: '等待扫码',
      notConnectedBadge: '待登录',
      syncNowBtn: '立即同步',
      previewBtn: '预览登录态',
      disconnectBtn: '断开连接',
      accountPrefix: '云村昵称',
      uidPrefix: 'UID',
      listenCountPrefix: '累计听歌',
      songsUnit: '首',
      lastSyncedPrefix: '上次同步',
      tabsAria: '网易云登录方式',
      tabs: {
        qr: 'App 扫码',
        phone: '手机验证码',
        cookie: 'UID / Cookie',
      },
      qrGenerateBtn: '生成二维码',
      qrRefreshBtn: '刷新二维码',
      qrSimScanBtn: '模拟扫码成功',
      qrInstructionTitle: '打开「网易云音乐」App 扫一扫',
      qrInstructionBody: '在手机端「发现页左上角 / 扫一扫」扫描右侧二维码并确认授权，即可同步最近一周与历史听歌排行。',
      qrExpiresPrefix: '有效期剩余',
      countryCodeAria: '国家或地区区号',
      phonePlaceholder: '输入网易云绑定手机号',
      codePlaceholder: '4–6 位短信验证码',
      sendCodeBtn: '获取验证码',
      resendCodeSuffix: 's 后重发',
      phoneLoginBtn: '登录并连接',
      phoneInvalidErr: '请输入有效的手机号码（至少 6 位数字）。',
      qrRejectedErr: '网易云拒绝了这次扫码登录，请刷新二维码重试',
      smsRiskHint: '网易云对验证码登录做了风控，建议改用扫码登录。',
      codeSentNotice: '验证码已发送至手机，请输入收到的短信验证码。',
      sessionSecretMissingErr: '服务端缺少 SESSION_COOKIE_SECRET 配置，暂时无法保存网易云登录会话。',
      cloudVerifyBlockedErr:
        '网易云检测到当前请求来自云端服务器 IP，触发了官方人机验证（-462 / 8821），第三方网页无法直接弹出网易滑块。建议直接使用「UID / 主页链接」免登录同步，或在浏览器登录 music.163.com 后粘贴 MUSIC_U。',
      switchToUidCta: '改用 UID / 主页链接同步 →',
      uidLabel: '网易云主页链接或 UID',
      uidPlaceholder: '粘贴网易云个人主页分享链接，或输入 UID（如 32953014）',
      uidHint:
        '可在网易云 App「我的 → 头像 → 右上角分享 → 复制链接」直接粘贴到这里；若账号已开启「听歌排行公开」，无需登录或验证码即可同步周榜 / 总榜 Top 100。',
      cookieLabel: 'MUSIC_U Cookie（可选，用于读取私密排行与红心歌单）',
      cookiePlaceholder: '粘贴 MUSIC_U=... 凭据值',
      cookieLoginBtn: '连接并拉取排行',
      uidOrCookieRequiredErr: '请至少填写网易云 UID 或 MUSIC_U Cookie。',
      rankTypeLabel: '听歌排行维度',
      rankWeek: '最近一周 Top 100',
      rankAll: '所有时间 Top 100',
      playsSuffix: '次',
      apiScopeNote:
        '网易云音乐接口提供 /user/record（最近一周与所有时间 Top 100 播放次数排行）及个人歌单快照；如需要逐条精确到秒的历史时间线，可配合下方本地 JSON / CSV 导入。',
      uiPendingNotice:
        '网易云登录后端接口即将接入，当前已为您切换到登录态界面预览，可体验周榜/总榜切换与封面取色。',
      topShelfTitle: '网易云听歌排行 (Top Tracks)',
      topShelfHint: '点击任意封面，立即抽取底色驱动全站 SPEC_2025 主题',
      overviewShelfTitle: '网易云音乐听歌排行',
      overviewShelfSubtitle: '点击封面可按封面底色实时切换全站主题',
      manageLink: '管理连接',
      setupTitle: '服务端接口配置指南（.env.local）',
      setupSteps: [
        '1. 本项目已内置网易云 weapi 加密客户端，无需部署任何第三方服务，打开「App 扫码」「手机验证码」或「UID / Cookie」即可直接真实登录与同步。',
        '2. 若线上遇到网易云风控拦截，可在 .env.local 配置可选的 NETEASE_API_BASE_URL（如自建 NeteaseCloudMusicApi 实例），接口会自动切换为代理模式。',
        '3. 登录会话通过 AES-256-GCM 加密保存在浏览器 HttpOnly Cookie，拉取的听歌记录仅存在用户本地 IndexedDB 中。',
      ],
      previewSyncedToast: '已载入网易云音乐登录态界面预览（支持切换周榜/总榜与点击封面换肤）',
      syncedOkPrefix: '已同步网易云音乐排行（写入',
      syncedOkSuffix: '条记录至浏览器本地）',
      sessionReadyBadge: '网易云会话就绪',
      proxyNeededHint: '扫码与手机短信登录需要配置 NETEASE_API_BASE_URL；你也可以直接切换到「UID / Cookie」直连同步，或点击「预览登录态」。',
      directUidReadyBadge: '扫码 / 直连就绪',
      qrScannedBadge: '已扫码 · 待确认',
      qrScannedHint: '已在手机端扫码，请在网易云音乐 App 点击「确认登录」...',
      qrLoadingLabel: '正在获取二维码...',
    },
  },
  en: {
    metaTitle: 'MusicReport · Yoin Listening Insights',
    shell: {
      brandGlyph: 'Y',
      demoBadge: 'Demo Data',
      localBadge: 'Local Data',
      loadingLocal: 'Loading your local data…',
      switchProfileHint: 'tap to switch account',
      subtitles: {
        overview: 'Personal Listening Report & Memories',
        rankings: 'Deep Rankings & Split-Column Insights',
        import: 'Multi-Platform Data Import & Sources',
        design: 'M3 Expressive Design System Lab',
      },
    },
    nav: {
      ariaLabel: 'Primary navigation',
      overview: 'Overview',
      rankings: 'Rankings',
      import: 'Import',
      demoPillTitle: 'Yoin Demo Report',
      userPillTitle: 'My Listening Report',
      playsShortSuffix: 'plays',
    },
    theme: {
      toLightAria: 'Switch to light mode',
      toDarkAria: 'Switch to dark mode',
      popoverAria: 'Color palette & Design Lab',
      focusPrefix: 'Focus',
      heading: 'SPEC_2025 Dynamic Color',
      subtitle: 'Ported from Yoin Expressive color system',
      resetFocus: 'Reset Focus',
      designLabLink: 'Yoin M3 Expressive Design Lab',
    },
    language: {
      switchToEnAria: 'Switch language to English',
      switchToZhAria: '切换界面语言为中文',
    },
    services: {
      labels: {
        spotify: 'Spotify',
        apple_music: 'Apple Music',
        netease: 'NetEase Cloud',
        youtube_music: 'YouTube Music',
        custom: 'Generic / Local',
      },
      cardFormats: {
        spotify: 'Streaming_History_Audio_*.json / StreamingHistory*.json',
        apple_music: 'Apple privacy export .zip (drop it whole)',
        netease: 'JSON / CSV (auto-detects EN & ZH headers)',
        youtube_music: 'Google Takeout .zip / watch-history.json',
        custom: 'Generic CSV / JSON',
      },
      cardDescriptions: {
        spotify: 'Supports Extended Streaming History & Account Data JSON',
        apple_music: 'Supports the full Apple Privacy Portal export (daily play history + library albums)',
        netease: 'No official export; fill in the generic CSV / JSON template',
        youtube_music: 'Supports Google Takeout watch history (JSON or HTML)',
        custom: 'Supports any file with track, artist, duration, and timestamp',
      },
    },
    overview: {
      activeDaysSuffix: 'active listening days',
      noRecordsSpan: 'No records',
      heroTitle: 'Your Sonic Afterglow',
      yearEnd2026HeroTitle: '2026 Year-End Summary',
      yearEnd2026RangeBadge: '2026.01.01 — 2026.12.31',
      demoNotice: 'Showing your Apple Music Replay 2026 listening summary (Top 20 Artists, Top 100 Songs, Genres & Monthly #1s). Once your Play Activity CSV arrives, import it to replace with exact play-by-play timestamps.',
      localNotice: 'Everything below is computed locally in your browser from your imported history—nothing is uploaded.',
      neteaseCumulativeNotice: 'Computed locally in your browser. NetEase only exposes cumulative play counts: each sync saves a snapshot and new plays are counted in the window between syncs — the more often you sync, the more precise monthly and recent stats get.',
      timestampsNeededTitle: 'Needs timestamped plays',
      timestampsNeededBody: 'Your current data has play counts but no play times. Import your full Spotify or Apple Music history (with timestamps) to unlock your listening persona, hourly rhythm and streaks.',
      exactPlaysBasisPrefix: 'Based on',
      exactPlaysBasisSuffix: 'timestamped plays',
      undatedExcludedNotice: 'plays have no known date (e.g. NetEase cumulative history), so they only count under "All Time".',
      undatedExcludedCta: 'View All Time',
      importCtaDemo: 'Import My Data',
      importCtaAdd: 'Add More Files',
      rangeAria: 'Time range filter',
      sourceAria: 'Music platform filter',
      ranges: {
        all: 'All Time',
        '2026': '2026 Year-End',
        '1y': 'Past Year',
        '90d': 'Last 90d',
        '30d': 'Last 30d',
      },
      allSourcesLabel: 'All Sources',
      totalListeningLabel: 'Total Listening Time',
      hoursUnit: 'hrs',
      minutesUnit: 'min',
      playsUnit: 'plays',
      dailyAvgLabel: 'Daily Avg',
      uniqueTracksLabel: 'Unique Tracks',
      discoveryRateLabel: 'Discovery',
      topArtistLabel: 'Top Artist',
      noArtistFallback: 'No Artist',
      topArtistFocusedHint: 'Dynamic theme active (tap to reset)',
      topArtistTapHint: 'Tap to apply artist dynamic theme',
      personaLabel: 'Listening Persona',
      streakPrefix: 'Streak',
      streakSuffix: 'd',
      lateNightPrefix: 'Late Night',
      repeatChampionLabel: 'Repeat Champion',
      mostIntenseDayLabel: 'Peak Listening Day',
      emptyValue: 'None',
      monthlyTrendTitle: 'Monthly Trend',
      noMonthlyData: 'No monthly data',
      metricMinutes: 'Minutes',
      metricPlays: 'Plays',
      artistsUnit: 'artists',
      filteredEmpty: 'No records match the current filters',
      rhythmTitle: '24-Hour Rhythm',
      peakLabel: 'Peak',
      topArtistsHeading: 'Top 5 Artists',
      allRankingsLink: 'View All',
      topTracksHeading: 'Top 5 Tracks',
      viewDetailsLink: 'Explore',
      sourceBreakdownHeading: 'Source Breakdown',
      sourceBreakdownNote: 'Merge exports across platforms; each service keeps a fixed harmonized hue family.',
      replay2026: {
        sectionTitle: 'Apple Music Replay 2026 Highlights',
        sectionSubtitle: 'Curated from your 2026 Replay snapshots (Top Genres, 2026 vs 2025 Comparison, Jan–Nov Monthly #1s)',
        genresTitle: 'Top 5 Genres of 2026',
        comparisonTitle: 'Remember Last Year? (2026 vs 2025)',
        comparisonTitleShort: 'Remember Last Year?',
        comparisonSwipeHint: '2026 vs 2025 · Swipe →',
        comparisonArtistLabel: 'Top Artist',
        comparisonSongLabel: 'Top Song',
        comparisonAlbumLabel: 'Top Album',
        monthlyChampionsTitle: 'Monthly #1 Champions (Jan – Nov 2026)',
        monthlyChampionsTitleShort: 'Monthly #1 Champions',
        monthlyChampionsSwipeHint: 'Jan–Nov · Swipe →',
        monthlyArtistLabel: 'Artist',
        monthlySongLabel: 'Song',
        monthlyAlbumLabel: 'Album',
      },
    },
    rankings: {
      heading: 'Deep Rankings',
      subtitle: 'Wide screens expand a detail column beside the list (Yoin Adaptive Principle #3: shared neutral surface).',
      sortDuration: 'By Duration',
      sortPlays: 'By Plays',
      tabsAria: 'Ranking category',
      tabs: {
        tracks: 'Tracks',
        artists: 'Artists',
        albums: 'Albums',
      },
      searchPlaceholder: 'Search tracks, artists, or albums...',
      clearSearchAria: 'Clear search',
      emptyMatches: 'No matching items',
      countPrefix: '',
      countSuffix: 'items',
      tapToOpenInsights: 'Tap item to open insights',
      closeInsightsAria: 'Close insights drawer',
      sourceCountSuffix: 'sources',
      detailKind: {
        artist: 'Artist Insights',
        track: 'Track Insights',
        album: 'Album Insights',
      },
      focusThemeActive: 'Dynamic Theme Active (Tap to Reset)',
      focusThemeApply: 'Apply as Global SPEC_2025 Theme',
      metricDuration: 'Duration',
      metricPlays: 'Plays',
      metricCompletion: 'Completion',
      monthlyTrail: 'Monthly Listening Trail',
      sharePrefix: 'Share',
      relatedTracksTitle: 'Top Tracks',
    },
    importPage: {
      heading: 'Data Import & Sources',
      subtitle: 'All JSON and CSV files are parsed and analyzed strictly inside your browser with zero server uploads.',
      serviceSelectorHint: 'Tap a streaming service card to expand its account sign-in & live sync panel below; tap again to collapse.',
      cardTapToConnect: 'Tap to sign in',
      cardTapToCollapse: 'Hide sign-in',
      cardConnectedTag: 'Connected',
      cardExperimentalTag: 'Experimental',
      cardLocalHint: 'Drop files below',
      collapsePanelBtn: 'Close panel',
      vaultTitle: 'Browser Local Vault (Local-First)',
      vaultSubtitle: 'All listening history, snapshots, and live sync records stay inside your browser IndexedDB with zero server database storage.',
      vaultBadgeIdb: 'IndexedDB Active',
      vaultBadgeFallback: 'LocalStorage Fallback',
      exportBackupBtn: 'Export Local Backup (.json)',
      importBackupBtn: 'Restore Backup File',
      backupExportedToast: 'Exported your full local dataset and platform snapshots as a JSON backup.',
      backupRestoredPrefix: 'Restored',
      backupRestoredSuffix: 'listening plays into your browser vault.',
      backupInvalidErr: 'Invalid or corrupted backup file. Please select a MusicReport .json backup.',
      viewReportCta: 'View My Report →',
      recordsCountSuffix: 'plays',
      dropzoneTitle: 'Drop or Choose Listening Export Files',
      dropzoneSubtitle: 'Drop the archive your service emailed you (.zip / .tgz — unpacked right in your browser), or pick several .json / .csv / .html files.',
      chooseFilesBtn: 'Choose Local Files',
      parsedOkPrefix: 'Parsed',
      parsedOkMiddle: 'file(s) with',
      parsedOkSuffix: 'valid plays. Choose how to apply them below.',
      parsedEmptyErr: 'No valid playback records found. Check the file format or download a sample template to compare.',
      extractingArchive: 'Unpacking and parsing in your browser — large exports can take a few seconds…',
      archiveIssues: {
        unsupported: 'This archive format is not supported; use .zip or extract it first:',
        corrupt: 'Archive is damaged or incompletely downloaded:',
        too_large: 'File is too large (over 400 MB) and was skipped:',
        empty: 'No listening-history files found in archive:',
      },
      committedMergePrefix: 'Merged',
      committedReplacePrefix: 'Replaced report with',
      committedSuffix: 'plays! Switch to Overview or Rankings to explore.',
      sampleLoadedPrefix: 'Loaded',
      sampleLoadedSuffix: 'plays) — ready to merge or replace.',
      previewTitle: 'Parse Preview',
      previewSubtitle: 'Verify detected formats and counts before merging or replacing your active report.',
      mergeBtn: 'Merge into Report',
      replaceBtn: 'Replace Report',
      detectedFormatPrefix: 'Format: ',
      skippedRowsPrefix: 'skipped',
      skippedRowsSuffix: 'invalid rows',
      parserWarnings: {
        apple_no_artist:
          'This Apple Music file has no artist names (newer exports dropped that column). Import the whole Apple export zip, or “Apple Music - Play History Daily Tracks.csv” from it.',
        apple_no_library: 'No library file found, so album rankings will be missing. Import the whole Apple export zip to fill them in.',
      },
      samplesHeading: 'No export files on hand? Try a sample dataset',
      csvSampleLabel: 'CSV Sample Template',
      jsonSampleLabel: 'JSON Sample Template',
      tryImportBtn: 'Try Import',
      downloadSampleAriaPrefix: 'Download sample for',
      sourcesTitlePrefix: 'Active Data Sources',
      modeDemo: 'Demo Mode',
      modeLocal: 'Local Imports',
      restoreDemoBtn: 'Restore Demo Dataset',
      builtInBadge: 'Built-in Demo',
      removeSourceAriaPrefix: 'Remove',
      guidesTitle: 'Platform Export Guides',
      guideFullLink: 'Full guide',
      guideBanner: 'First time? See how to get your data out of Spotify, Apple Music and YouTube Music',
      guides: {
        spotifyTitle: 'Spotify · Extended Streaming History / Account Data',
        spotifySteps:
          'Sign in at spotify.com/account/privacy → request "Extended streaming history" (or "Account data") → confirm the email → when the download arrives, drop the zip above as-is (no need to extract).',
        appleTitle: 'Apple Music · Privacy Portal data export',
        appleSteps:
          'Sign in at privacy.apple.com → choose "Request a copy of your data" → check "Apple Media Services information" → drop the downloaded zip above (no need to unzip — daily play history and library albums are read automatically).',
        neteaseTitle: 'NetEase Cloud Music · Local JSON or CSV Exports',
        neteaseSteps:
          'Supports JSON or CSV exports from backup scripts (automatically matches songName/歌曲名, artistName/歌手, albumName/专辑, playedAt/播放时间, durationMs/时长, playCount/播放次数).',
        youtubeTitle: 'YouTube Music · Google Takeout Watch History',
        youtubeSteps:
          'Open takeout.google.com → "Deselect all", then tick only "YouTube and YouTube Music" → under "All YouTube data included" keep only "history", and under "Multiple formats" set history to JSON → export and drop the zip above. Note: Takeout has no play duration or album, so each play is estimated at ~3.5 minutes.',
      },
    },
    designPage: {
      heading: 'Yoin Material 3 Expressive Design Lab',
      subtitle: 'Live inspection of SPEC_2025 dynamic color roles, harmonized service hues, 15 continuous shapes, Google Sans Flex axes, and springs.',
      switchToLight: 'Switch to Light',
      switchToDark: 'Switch to Dark',
      sec1Prefix: '1. SPEC_2025 Dynamic Palette',
      sec1SeedPrefix: 'Seed: ',
      sec2Title: '2. Harmonized Service Hues (Capped at ≤ 10°)',
      sec2Desc: 'Service colors never drift with song covers; they harmonize at most 10° toward the wallpaper primary.',
      sec3Title: '3. Motion Physics Spring Comparison',
      sec3Desc: 'Click to trigger real spring curves converted from Jetpack Compose physics to motion/react.',
      triggerSpringBtn: 'Trigger Springs',
      sec4Title: '4. 15 MaterialShapes Containers',
      sec5Title: '5. 10-Level Radii & Google Sans Flex',
      typePreviewTitle: 'Google Sans Flex · ROND 100 Rounded Display',
      sec6Title: '6. Yoin Symbols Iconography (1.5px Rounded Stroke)',
    },
    appleMusic: {
      cardTitle: 'Apple Music Live Sync (MusicKit JS v3)',
      cardSubtitle: 'Sign in with Apple ID to fetch recently played tracks, Heavy Rotation, and library genre insights.',
      connectedBadge: 'Connected',
      notConfiguredBadge: 'Setup Required',
      readyBadge: 'MusicKit Ready',
      connectBtn: 'Sign in & Connect Apple Music',
      connectingBtn: 'Connecting & Syncing...',
      syncNowBtn: 'Sync Now',
      disconnectBtn: 'Disconnect',
      lastSyncedPrefix: 'Last synced',
      storefrontPrefix: 'Storefront',
      apiScopeNote:
        'MusicKit live APIs provide ~30 recent plays, Heavy Rotation, and library snapshots. Each sync deduplicates and accumulates history over time; use Play Activity CSV below if you need exact full-year historical minutes.',
      manualTokenToggle: 'Or paste a Developer Token (JWT) manually to test',
      manualTokenPlaceholder: 'Paste ES256 Developer Token...',
      setupTitle: 'Server Credential Setup (.env.local)',
      setupSteps: [
        '1. In Apple Developer Portal -> Certificates, Identifiers & Profiles -> Keys, create a MusicKit-enabled key and download the .p8 file.',
        '2. Copy .env.example to .env.local and set APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID, and APPLE_MUSIC_PRIVATE_KEY (escape newlines as \\n).',
        '3. Restart Next.js; /api/apple-music/token signs short-lived ES256 JWTs on the server without exposing your private key.',
      ],
      heavyRotationTitle: 'Heavy Rotation (Live)',
      heavyRotationHint: 'Tap any artwork to apply its real bgColor to the global SPEC_2025 Expressive theme',
      librarySnapshotLabel: 'Library Sample',
      songsUnit: 'songs',
      syncedOkPrefix: 'Synced Apple Music (added',
      syncedOkMiddle: 'plays,',
      syncedOkSuffix: 'Heavy Rotation items)',
      overviewShelfTitle: 'Apple Music Heavy Rotation',
      overviewShelfSubtitle: 'Tap any cover to shift the global SPEC_2025 palette from its artwork color',
      manageLink: 'Manage Sync',
    },
    spotify: {
      cardTitle: 'Spotify',
      cardSubtitle: 'Sign in with Spotify to sync recent plays, top tracks & artists and genres. Read-only, and your data stays in this browser.',
      connectedBadge: 'Connected',
      readyBadge: 'Token Ready',
      notConfiguredBadge: 'Setup Required',
      connectBtn: 'Sign in with Spotify',
      connectingBtn: 'Redirecting to Spotify...',
      syncNowBtn: 'Sync Now',
      disconnectBtn: 'Disconnect',
      accountPrefix: 'Account',
      planPremium: 'Premium',
      planFree: 'Free',
      regionPrefix: 'Region',
      lastSyncedPrefix: 'Last synced',
      savedTracksPrefix: 'Liked Songs',
      songsUnit: 'songs',
      timeRangeLabel: 'Ranking Window',
      ranges: {
        short_term: 'Last 4 Weeks',
        medium_term: 'Last 6 Months',
        long_term: 'All Time',
      },
      apiScopeNote:
        'Spotify only exposes your last 50 plays at a time. Stay connected and every visit tops up new plays automatically, so your history keeps growing. For years of full history, request "Extended streaming history" in Spotify\'s privacy settings and import the JSON below.',
      topShelfTitle: 'Spotify Top Tracks',
      topShelfHint: 'Tap any artwork to apply its color to the global SPEC_2025 Expressive theme',
      overviewShelfTitle: 'Spotify Top Tracks',
      overviewShelfSubtitle: 'Tap any cover to shift the global SPEC_2025 palette from its artwork color',
      manageLink: 'Manage Sync',
      setupTitle: 'Server Credential Setup (.env.local)',
      setupSteps: [
        '1. Create an app at developer.spotify.com/dashboard. Add http://127.0.0.1:3000/api/spotify/callback (Spotify rejects localhost) and your production /api/spotify/callback to Redirect URIs.',
        '2. Copy .env.example to .env.local and fill in SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET and SESSION_COOKIE_SECRET.',
        '3. Development-mode apps only allow Spotify accounts added under User Management.',
      ],
      manualTokenToggle: 'Or paste a Spotify Access Token manually to test',
      manualTokenPlaceholder: 'Paste Bearer Access Token (BQD...)...',
      syncedOkPrefix: 'Synced Spotify live data (added',
      syncedOkSuffix: 'plays to browser vault)',
      sessionReadyBadge: 'Signed in',
      errors: {
        access_denied: 'You cancelled the Spotify sign-in. Tap sign in again whenever you like.',
        invalid_state: 'The sign-in session expired or was opened in another tab. Please sign in again.',
        token_exchange_failed: "Spotify sign-in didn't complete. Please retry; if it keeps failing, the app's redirect URI may be misconfigured.",
        not_configured: "This site doesn't have Spotify app credentials configured yet.",
        session_secret_missing: 'The server is missing its session encryption secret (SESSION_COOKIE_SECRET), so sign-in is unavailable.',
        session_expired: 'Your Spotify sign-in expired. Please sign in again.',
        not_allowlisted: "This Spotify account isn't on the tester list yet. The app is in development mode, so the owner has to add your Spotify email in the Spotify dashboard first.",
        rate_limited: 'Too many Spotify requests. Please try again in a minute.',
        spotify_unavailable: "Couldn't reach Spotify. Please try again later.",
        unknown: 'Spotify sync failed. Please try again.',
      },
      signInAgainBtn: 'Sign in again',
    },
    netease: {
      cardTitle: 'NetEase Cloud Music (QR / SMS / Cookie)',
      cardSubtitle: 'Sign in via NetEase QR scan, phone SMS, or UID / MUSIC_U cookie to sync weekly and all-time Top 100 rankings.',
      connectedBadge: 'Connected',
      previewBadge: 'UI Preview',
      qrWaitingBadge: 'Awaiting Scan',
      notConnectedBadge: 'Sign-In Needed',
      syncNowBtn: 'Sync Now',
      previewBtn: 'Preview UI',
      disconnectBtn: 'Disconnect',
      accountPrefix: 'Nickname',
      uidPrefix: 'UID',
      listenCountPrefix: 'Listened',
      songsUnit: 'songs',
      lastSyncedPrefix: 'Last synced',
      tabsAria: 'NetEase sign-in method',
      tabs: {
        qr: 'QR Scan',
        phone: 'Phone SMS',
        cookie: 'UID / Cookie',
      },
      qrGenerateBtn: 'Generate QR',
      qrRefreshBtn: 'Refresh QR',
      qrSimScanBtn: 'Simulate Scan',
      qrInstructionTitle: 'Scan with the NetEase Cloud Music App',
      qrInstructionBody: 'Open Discover -> Scan in the NetEase mobile app to authorize and sync your 7-day and all-time listening rankings.',
      qrExpiresPrefix: 'Expires in',
      countryCodeAria: 'Country dialing code',
      phonePlaceholder: 'Bound phone number',
      codePlaceholder: 'SMS code (4–6 digits)',
      sendCodeBtn: 'Send Code',
      resendCodeSuffix: 's resend',
      phoneLoginBtn: 'Sign in & Connect',
      phoneInvalidErr: 'Please enter a valid phone number (at least 6 digits).',
      qrRejectedErr: 'NetEase rejected this QR login. Refresh the code and try again',
      smsRiskHint: 'NetEase risk control blocked SMS login. Try QR login instead.',
      codeSentNotice: 'Verification code sent — enter the SMS code to sign in.',
      sessionSecretMissingErr: 'Server is missing SESSION_COOKIE_SECRET and cannot persist NetEase sessions.',
      cloudVerifyBlockedErr:
        'NetEase flagged the cloud server IP and requested an official human-verification challenge (-462 / 8821) that third-party sites cannot embed. Switch to "UID / Cookie" to sync directly with your profile share link / UID, or paste MUSIC_U from music.163.com.',
      switchToUidCta: 'Use UID / Profile Link →',
      uidLabel: 'NetEase Profile Link or UID',
      uidPlaceholder: 'Paste NetEase profile share link or UID (e.g. 32953014)',
      uidHint:
        'In the NetEase app, share your profile and paste the copied link (or numeric UID) here. If listening rankings are public, this syncs weekly & all-time Top 100 without signing in.',
      cookieLabel: 'MUSIC_U Cookie (optional, for private rankings & liked playlists)',
      cookiePlaceholder: 'Paste MUSIC_U=... cookie value',
      cookieLoginBtn: 'Connect & Fetch Rankings',
      uidOrCookieRequiredErr: 'Please enter either a NetEase UID or a MUSIC_U cookie.',
      rankTypeLabel: 'Ranking Window',
      rankWeek: 'Last 7 Days Top 100',
      rankAll: 'All-Time Top 100',
      playsSuffix: 'plays',
      apiScopeNote:
        'NetEase APIs provide /user/record (weekly and all-time Top 100 play counts) and playlist snapshots; pair with local JSON / CSV import below for exact timestamped timelines.',
      uiPendingNotice:
        'NetEase backend proxy is coming next — switched to the connected UI preview so you can test ranking toggles and dynamic cover theming.',
      topShelfTitle: 'NetEase Top Listening Rankings',
      topShelfHint: 'Tap any artwork to apply its color to the global SPEC_2025 Expressive theme',
      overviewShelfTitle: 'NetEase Top Rankings',
      overviewShelfSubtitle: 'Tap any cover to shift the global SPEC_2025 palette from its artwork color',
      manageLink: 'Manage Sync',
      setupTitle: 'Server API Setup (.env.local)',
      setupSteps: [
        '1. Built-in NetEase weapi encryption is active out of the box—QR Scan, Phone SMS, and UID / Cookie sync all work directly with zero external backend.',
        '2. Optionally set NETEASE_API_BASE_URL in .env.local (e.g. your own NeteaseCloudMusicApi instance) to route requests through a proxy if needed.',
        '3. Session credentials stay encrypted via AES-256-GCM inside your browser HttpOnly cookie, and synced tracks live only in your local IndexedDB.',
      ],
      previewSyncedToast: 'Loaded NetEase connected UI preview (try switching weekly/all-time or tapping covers)',
      syncedOkPrefix: 'Synced NetEase rankings (saved',
      syncedOkSuffix: 'plays to browser vault)',
      sessionReadyBadge: 'NetEase Session Ready',
      proxyNeededHint: 'QR and SMS login require NETEASE_API_BASE_URL; you can also switch to "UID / Cookie" for direct sync, or tap "Preview UI".',
      directUidReadyBadge: 'Live Auth Ready',
      qrScannedBadge: 'Scanned · Confirm',
      qrScannedHint: 'QR scanned! Tap "Confirm" in your NetEase mobile app to finish signing in...',
      qrLoadingLabel: 'Generating QR...',
    },
  },
};

export function getServiceLabel(source: MusicSource, locale: Locale): string {
  return DICTIONARIES[locale].services.labels[source];
}

const PERSONA_COPY: Record<Locale, Record<ListeningPersona['id'], { title: string; subtitle: string }>> = {
  zh: {
    night_owl: {
      title: '深夜余韵',
      subtitle: '夜色越深，你的耳机越清醒，偏爱在寂静时段反复咀嚼旋律。',
    },
    morning_commuter: {
      title: '晨光通勤',
      subtitle: '节奏总与早高峰同行，用清晰的节拍开启一天。',
    },
    afternoon_wanderer: {
      title: '午后漫游',
      subtitle: '阳光斜照与专注工作的间隙，音乐是你最稳定的背景声场。',
    },
    all_day_explorer: {
      title: '全天候乐迷',
      subtitle: '从日落到入夜分布均衡，随时随地都能切入心仪的唱片。',
    },
  },
  en: {
    night_owl: {
      title: 'Midnight Echoes',
      subtitle: 'Your headphones come alive after dark, lingering over melodies in the quiet hours.',
    },
    morning_commuter: {
      title: 'Morning Transit',
      subtitle: 'Your rhythm moves with the morning rush, setting the tone for the day ahead.',
    },
    afternoon_wanderer: {
      title: 'Afternoon Drift',
      subtitle: 'Between sunlit hours and deep focus, music forms your steadiest soundscape.',
    },
    all_day_explorer: {
      title: 'All-Day Listener',
      subtitle: 'Balanced from dusk to midnight—always ready to drop into the right record.',
    },
  },
};

export function getPersonaCopy(id: ListeningPersona['id'], locale: Locale): { title: string; subtitle: string } {
  return PERSONA_COPY[locale][id];
}

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMonthLabel(monthKey: string, locale: Locale): string {
  const [, mStr] = monthKey.split('-');
  const m = Number(mStr);
  if (!Number.isFinite(m) || m < 1 || m > 12) return monthKey;
  return locale === 'zh' ? `${m}月` : EN_MONTHS[m - 1];
}

export function localizeDemoSourceMeta(
  id: string,
  fileName: string,
  detectedFormatLabel: string,
  locale: Locale
): { fileName: string; detectedFormatLabel: string } {
  if (id === 'live_apple_music') {
    return locale === 'zh'
      ? { fileName, detectedFormatLabel }
      : { fileName: 'Apple Music Live Sync', detectedFormatLabel: 'MusicKit JS v3 Live Sync' };
  }
  if (id === 'live_spotify') {
    return locale === 'zh'
      ? { fileName, detectedFormatLabel }
      : { fileName: 'Spotify Live Sync', detectedFormatLabel: 'Spotify Web API Live Sync' };
  }
  if (id === 'live_netease') {
    return locale === 'zh'
      ? { fileName, detectedFormatLabel }
      : { fileName: 'NetEase Cloud Live Sync', detectedFormatLabel: 'NetEase Top 100 Live Sync' };
  }
  if (locale === 'zh') return { fileName, detectedFormatLabel };
  if (id === 'demo_spotify') {
    return { fileName: 'Spotify Sample Listening History', detectedFormatLabel: 'Built-in Demo Dataset' };
  }
  if (id === 'demo_apple_music') {
    return {
      fileName: 'Apple Music Replay 2026 Summary',
      detectedFormatLabel: 'Curated Replay 2026 Dataset',
    };
  }
  if (id === 'demo_netease') {
    return { fileName: 'NetEase Cloud Sample Export', detectedFormatLabel: 'Built-in Demo Dataset' };
  }
  return { fileName, detectedFormatLabel };
}
