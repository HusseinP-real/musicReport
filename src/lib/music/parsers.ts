import {
  looksLikeYoutubeTakeoutHtml,
  looksLikeYoutubeTakeoutJson,
  parseYoutubeTakeoutHtml,
  parseYoutubeTakeoutJson,
} from './youtubeMusic';
import { looksLikeAppleDailyTracks, parseAppleDailyTracks } from './appleExport';
import type { MusicSource, ParseMusicResult, PlayRecord } from './types';

/**
 * RFC-4180 compliant CSV parser handling UTF-8 BOM, quoted commas,
 * escaped quotes (`""`), and CRLF/LF line endings.
 */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }

  return rows;
}

function parseTimestamp(value: unknown, fallbackTime: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallbackTime;
    if (/^\d{10,13}$/.test(trimmed)) {
      const n = Number(trimmed);
      return n < 1e12 ? n * 1000 : n;
    }
    // Support Spotify Account Data "YYYY-MM-DD HH:MM"
    const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed)
      ? trimmed.replace(' ', 'T')
      : trimmed;
    const parsed = Date.parse(normalized);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallbackTime;
}

function parseDurationMs(value: unknown, fallbackMs = 195_000, assumeMilliseconds = false): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return !assumeMilliseconds && value > 0 && value < 1000 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallbackMs;
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const n = Number(trimmed);
      return !assumeMilliseconds && n > 0 && n < 1000 ? n * 1000 : n;
    }
    // Support "mm:ss"
    const mmss = trimmed.match(/^(\d+):(\d{2})$/);
    if (mmss) {
      return (Number(mmss[1]) * 60 + Number(mmss[2])) * 1000;
    }
  }
  return fallbackMs;
}

function makeRecordId(prefix: string, idx: number, track: string, playedAt: number): string {
  return `${prefix}_${idx}_${playedAt}_${track.slice(0, 12).replace(/\s+/g, '_')}`;
}

function normalizeText(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim() || fallback;
  if (typeof val === 'number') return String(val);
  return fallback;
}

function pickField(obj: Record<string, unknown>, keys: string[]): unknown {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.toLowerCase().trim(), v);
  }
  for (const key of keys) {
    const found = lowerMap.get(key.toLowerCase());
    if (found !== undefined && found !== null && String(found).trim() !== '') {
      return found;
    }
  }
  return undefined;
}

function parseJsonArray(parsed: unknown, fileName: string): ParseMusicResult {
  const arr: Record<string, unknown>[] = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null
      ? ((
          (parsed as Record<string, unknown>).records ||
          (parsed as Record<string, unknown>).history ||
          (parsed as Record<string, unknown>).tracks ||
          (parsed as Record<string, unknown>).data ||
          (parsed as Record<string, unknown>).items ||
          []
        ) as Record<string, unknown>[])
      : [];

  if (!Array.isArray(arr) || arr.length === 0) {
    return {
      source: 'custom',
      detectedFormatLabel: 'JSON（空记录）',
      records: [],
      skippedRows: 0,
      warnings: ['未在 JSON 文件中找到有效的播放记录数组。'],
    };
  }

  const sample = arr[0] ?? {};
  const isSpotifyExtended =
    'master_metadata_track_name' in sample || 'ms_played' in sample || 'spotify_track_uri' in sample;
  const isSpotifyAccount =
    'endTime' in sample && 'trackName' in sample && 'msPlayed' in sample;

  const baseFallbackTime = Date.now();
  const records: PlayRecord[] = [];
  let skippedRows = 0;

  if (isSpotifyExtended) {
    arr.forEach((item, idx) => {
      const trackName = normalizeText(item.master_metadata_track_name);
      const artistName = normalizeText(item.master_metadata_album_artist_name, '未知艺人');
      const albumName = normalizeText(item.master_metadata_album_album_name, '未知专辑');
      const msPlayed = Number(item.ms_played ?? 0);

      if (!trackName || !Number.isFinite(msPlayed) || msPlayed < 1000) {
        skippedRows++;
        return;
      }

      const playedAt = parseTimestamp(item.ts, baseFallbackTime - idx * 240_000);
      records.push({
        id: makeRecordId('sp_ext', idx, trackName, playedAt),
        trackName,
        artistName,
        albumName,
        playedAt,
        msPlayed,
        source: 'spotify',
        skipped: Boolean(item.skipped),
      });
    });

    return {
      source: 'spotify',
      detectedFormatLabel: 'Spotify Extended Streaming History (JSON)',
      records,
      skippedRows,
      warnings:
        skippedRows > 0
          ? [`已过滤 ${skippedRows} 条非歌曲/少于 1 秒的跳过记录。`]
          : [],
    };
  }

  if (isSpotifyAccount) {
    arr.forEach((item, idx) => {
      const trackName = normalizeText(item.trackName);
      const artistName = normalizeText(item.artistName, '未知艺人');
      const msPlayed = Number(item.msPlayed ?? 0);

      if (!trackName || !Number.isFinite(msPlayed) || msPlayed < 1000) {
        skippedRows++;
        return;
      }

      const playedAt = parseTimestamp(item.endTime, baseFallbackTime - idx * 240_000);
      records.push({
        id: makeRecordId('sp_acc', idx, trackName, playedAt),
        trackName,
        artistName,
        albumName: normalizeText(item.albumName, `${artistName} · 单曲集`),
        playedAt,
        msPlayed,
        source: 'spotify',
        skipped: msPlayed < 30_000,
      });
    });

    return {
      source: 'spotify',
      detectedFormatLabel: 'Spotify Account Data StreamingHistory (JSON)',
      records,
      skippedRows,
      warnings:
        skippedRows > 0
          ? [`已过滤 ${skippedRows} 条无效或短于 1 秒的记录。`]
          : [],
    };
  }

  // NetEase or generic JSON
  const looksNetease =
    fileName.toLowerCase().includes('netease') ||
    fileName.toLowerCase().includes('ncm') ||
    fileName.includes('网易') ||
    'songName' in sample ||
    'playTime' in sample ||
    'playCount' in sample ||
    '歌曲名' in sample;

  const detectedSource: MusicSource = looksNetease ? 'netease' : 'custom';

  arr.forEach((item, idx) => {
    const trackName = normalizeText(
      pickField(item, ['trackName', 'songName', 'name', 'title', 'song', 'track', '歌曲名', '歌名', '歌曲'])
    );
    if (!trackName) {
      skippedRows++;
      return;
    }
    const artistRaw = pickField(item, ['artistName', 'artist', 'artists', 'singer', '歌手', '艺人']);
    const artistName = Array.isArray(artistRaw)
      ? artistRaw.map((a) => (typeof a === 'object' && a && 'name' in a ? String((a as { name: unknown }).name) : String(a))).join(' / ')
      : normalizeText(artistRaw, '未知艺人');

    const albumRaw = pickField(item, ['albumName', 'album', '专辑', '专辑名']);
    const albumName =
      typeof albumRaw === 'object' && albumRaw && 'name' in albumRaw
        ? normalizeText((albumRaw as { name: unknown }).name, '未知专辑')
        : normalizeText(albumRaw, '未知专辑');

    const countVal = Number(pickField(item, ['playCount', 'count', 'plays', '播放次数']) ?? 1);
    const repeatCount = Number.isFinite(countVal) && countVal > 1 && countVal <= 500 ? Math.round(countVal) : 1;
    const msPlayed = parseDurationMs(
      pickField(item, ['msPlayed', 'ms_played', 'durationMs', 'duration', 'playDuration', '时长']),
      210_000
    );
    const baseTime = parseTimestamp(
      pickField(item, ['playedAt', 'playTime', 'ts', 'time', 'timestamp', 'date', 'endTime', '播放时间']),
      baseFallbackTime - idx * 3600_000
    );

    for (let c = 0; c < repeatCount; c++) {
      const playedAt = baseTime - c * 1800_000;
      records.push({
        id: makeRecordId(detectedSource, idx * 1000 + c, trackName, playedAt),
        trackName,
        artistName,
        albumName,
        playedAt,
        msPlayed,
        source: detectedSource,
        skipped: Boolean(item.skipped),
      });
    }
  });

  return {
    source: detectedSource,
    detectedFormatLabel: looksNetease ? '网易云音乐导出数据 (JSON)' : '通用音乐记录 (JSON)',
    records,
    skippedRows,
    warnings: [],
  };
}

function parseCsvRecords(content: string, fileName: string): ParseMusicResult {
  const rows = parseCsv(content);
  if (rows.length < 2) {
    return {
      source: 'custom',
      detectedFormatLabel: 'CSV（无数据行）',
      records: [],
      skippedRows: 0,
      warnings: ['CSV 文件至少需要包含表头与一行记录。'],
    };
  }

  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const findCol = (candidates: string[], exclude?: RegExp) =>
    headers.findIndex((h) => !(exclude && exclude.test(h)) && candidates.some((c) => h === c || h.includes(c)));

  const isAppleMusic =
    headers.some((h) => h.includes('play duration milliseconds')) ||
    headers.some((h) => h.includes('event start timestamp')) ||
    headers.some((h) => h.includes('track description'));

  const trackCol = findCol([
    'song name',
    'track description',
    'track name',
    'trackname',
    'song',
    'title',
    '歌曲名',
    '歌名',
    '歌曲',
  ]);
  // "Container Artist Name" is the album/playlist owner, not the track's artist.
  const artistCol = findCol(['artist name', 'artist', 'artists', 'singer', '歌手', '艺人'], /container/);
  const albumCol = findCol(['album name', 'container description', 'album', '专辑'], /container (?!description)/);
  // Apple Play Activity logs several events per play (start, end, lyrics); only PLAY_END carries the play.
  const eventTypeCol = isAppleMusic ? headers.indexOf('event type') : -1;
  const timeCol = findCol([
    'event start timestamp',
    'event end timestamp',
    'played at',
    'playedat',
    'play time',
    'timestamp',
    'endtime',
    'date',
    'time',
    '播放时间',
  ]);
  const durationCol = findCol([
    'play duration milliseconds',
    'ms_played',
    'msplayed',
    'duration_ms',
    'duration',
    '时长',
  ]);
  const reasonCol = findCol(['end reason type', 'skipped']);
  const countCol = findCol(['playcount', 'play count', 'plays', '播放次数']);

  const looksNetease =
    !isAppleMusic &&
    (fileName.toLowerCase().includes('netease') ||
      fileName.includes('网易') ||
      headers.some((h) => /[\u4e00-\u9fa5]/.test(h)));

  const source: MusicSource = isAppleMusic ? 'apple_music' : looksNetease ? 'netease' : 'custom';
  const baseFallbackTime = Date.now();
  const records: PlayRecord[] = [];
  let skippedRows = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (eventTypeCol >= 0) {
      const eventType = (row[eventTypeCol] ?? '').toUpperCase();
      if (eventType && eventType !== 'PLAY_END') {
        skippedRows++;
        continue;
      }
    }
    const rawTrack = trackCol >= 0 ? row[trackCol] : row[0];
    let trackName = normalizeText(rawTrack);
    let artistName = artistCol >= 0 ? normalizeText(row[artistCol], '未知艺人') : '未知艺人';

    // Apple Music sometimes formats "Artist - Track" inside Track Description
    if (isAppleMusic && trackName.includes(' - ') && artistName === '未知艺人') {
      const parts = trackName.split(' - ');
      artistName = parts[0].trim();
      trackName = parts.slice(1).join(' - ').trim();
    }

    if (!trackName) {
      skippedRows++;
      continue;
    }

    const albumName = albumCol >= 0 ? normalizeText(row[albumCol], '未知专辑') : '未知专辑';
    const durationHeader = durationCol >= 0 ? headers[durationCol] : '';
    const assumeMilliseconds =
      isAppleMusic ||
      durationHeader.includes('ms') ||
      durationHeader.includes('millisecond');
    // Apple rows without a play duration are not plays (never invent a default there).
    const msPlayed =
      durationCol >= 0 ? parseDurationMs(row[durationCol], isAppleMusic ? 0 : 200_000, assumeMilliseconds) : 200_000;

    if (isAppleMusic && msPlayed < 1000) {
      skippedRows++;
      continue;
    }

    const baseTime =
      timeCol >= 0 ? parseTimestamp(row[timeCol], baseFallbackTime - i * 300_000) : baseFallbackTime - i * 300_000;

    const endReason = reasonCol >= 0 ? (row[reasonCol] ?? '').toLowerCase() : '';
    const skipped =
      endReason.includes('skip') || endReason === 'true' || (msPlayed > 0 && msPlayed < 20_000);

    const rawCount = countCol >= 0 ? Number(row[countCol] ?? 1) : 1;
    const repeatCount = Number.isFinite(rawCount) && rawCount > 1 && rawCount <= 500 ? Math.round(rawCount) : 1;

    for (let c = 0; c < repeatCount; c++) {
      const playedAt = baseTime - c * 1800_000;
      records.push({
        id: makeRecordId(source, i * 1000 + c, trackName, playedAt),
        trackName,
        artistName,
        albumName,
        playedAt,
        msPlayed,
        source,
        skipped,
      });
    }
  }

  const warnings: string[] = [];
  if (isAppleMusic && artistCol < 0 && records.length > 0) {
    warnings.push('apple_no_artist');
  }

  return {
    source,
    detectedFormatLabel: isAppleMusic
      ? 'Apple Music Play Activity (CSV)'
      : looksNetease
        ? '网易云音乐导出数据 (CSV)'
        : '通用音乐历史 (CSV)',
    records,
    skippedRows,
    warnings,
  };
}

/**
 * Automatically detects and parses Spotify JSON, Apple Music CSV,
 * YouTube Music Takeout JSON/HTML, NetEase JSON/CSV, or generic CSV/JSON listening history files.
 */
export function parseMusicFile(fileName: string, content: string): ParseMusicResult {
  const trimmed = content.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return {
      source: 'custom',
      detectedFormatLabel: '空文件',
      records: [],
      skippedRows: 0,
      warnings: ['文件内容为空。'],
    };
  }

  if (trimmed.startsWith('[') || trimmed.startsWith('{') || fileName.toLowerCase().endsWith('.json')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (looksLikeYoutubeTakeoutJson(parsed)) return parseYoutubeTakeoutJson(parsed as unknown[]);
      return parseJsonArray(parsed, fileName);
    } catch {
      return {
        source: 'custom',
        detectedFormatLabel: '无效 JSON',
        records: [],
        skippedRows: 0,
        warnings: ['JSON 解析失败，请检查文件是否完整。'],
      };
    }
  }

  if (trimmed.startsWith('<') || /\.html?$/i.test(fileName)) {
    if (looksLikeYoutubeTakeoutHtml(trimmed)) return parseYoutubeTakeoutHtml(trimmed);
    return {
      source: 'custom',
      detectedFormatLabel: 'HTML',
      records: [],
      skippedRows: 0,
      warnings: ['无法识别的 HTML 文件。'],
    };
  }

  const firstNewline = trimmed.indexOf('\n');
  const headerLine = firstNewline >= 0 ? trimmed.slice(0, firstNewline) : trimmed;
  if (looksLikeAppleDailyTracks(parseCsv(headerLine)[0] ?? [])) return parseAppleDailyTracks(trimmed);

  return parseCsvRecords(trimmed, fileName);
}

/**
 * Generates realistic downloadable sample files so users can immediately test importing.
 */
export function generateSampleExport(platform: 'spotify' | 'apple_music' | 'netease'): {
  fileName: string;
  mimeType: string;
  content: string;
} {
  const now = Date.now();
  const day = 86_400_000;

  if (platform === 'spotify') {
    const sample = [
      {
        ts: new Date(now - 1 * day).toISOString(),
        ms_played: 248000,
        master_metadata_track_name: '大风吹',
        master_metadata_album_artist_name: '草东没有派对',
        master_metadata_album_album_name: '丑奴儿',
        skipped: false,
      },
      {
        ts: new Date(now - 2 * day).toISOString(),
        ms_played: 295000,
        master_metadata_track_name: 'My Jinji',
        master_metadata_album_artist_name: '落日飞车',
        master_metadata_album_album_name: 'JINJI KIKKO',
        skipped: false,
      },
      {
        ts: new Date(now - 3 * day).toISOString(),
        ms_played: 312000,
        master_metadata_track_name: 'Merry Christmas Mr. Lawrence',
        master_metadata_album_artist_name: '坂本龙一',
        master_metadata_album_album_name: '1996',
        skipped: false,
      },
      {
        ts: new Date(now - 5 * day).toISOString(),
        ms_played: 263000,
        master_metadata_track_name: 'First Love',
        master_metadata_album_artist_name: '宇多田光',
        master_metadata_album_album_name: 'First Love',
        skipped: false,
      },
      {
        ts: new Date(now - 8 * day).toISOString(),
        ms_played: 18500,
        master_metadata_track_name: 'Intro (Skipped)',
        master_metadata_album_artist_name: 'Radiohead',
        master_metadata_album_album_name: 'OK Computer',
        skipped: true,
      },
    ];
    return {
      fileName: 'Streaming_History_Audio_Sample.json',
      mimeType: 'application/json',
      content: JSON.stringify(sample, null, 2),
    };
  }

  if (platform === 'apple_music') {
    const csv = [
      'Song Name,Artist Name,Album Name,Event Start Timestamp,Play Duration Milliseconds,End Reason Type',
      `"杀死那个石家庄人","万能青年旅店","万能青年旅店","${new Date(now - 1 * day).toISOString()}",344000,NATURAL_END_OF_TRACK`,
      `"Nights","Frank Ocean","Blonde","${new Date(now - 2 * day).toISOString()}",307000,NATURAL_END_OF_TRACK`,
      `"Instant Crush (feat. Julian Casablancas)","Daft Punk","Random Access Memories","${new Date(now - 4 * day).toISOString()}",337000,NATURAL_END_OF_TRACK`,
      `"至少还有你","林忆莲","林忆莲's","${new Date(now - 6 * day).toISOString()}",273000,NATURAL_END_OF_TRACK`,
    ].join('\n');
    return {
      fileName: 'Apple Music Play Activity.csv',
      mimeType: 'text/csv',
      content: csv,
    };
  }

  const neteaseSample = [
    {
      songName: '普通朋友',
      artistName: '陶喆',
      albumName: "I'm ok",
      playedAt: new Date(now - 1 * day).toISOString(),
      durationMs: 254000,
    },
    {
      songName: 'Luv(sic.) pt3 (feat. Shing02)',
      artistName: 'Nujabes',
      albumName: 'Modal Soul',
      playedAt: new Date(now - 2 * day).toISOString(),
      durationMs: 336000,
    },
    {
      songName: 'アイドル',
      artistName: 'YOASOBI',
      albumName: 'THE BOOK 3',
      playedAt: new Date(now - 3 * day).toISOString(),
      durationMs: 213000,
    },
    {
      songName: 'From The Start',
      artistName: 'Laufey',
      albumName: 'Bewitched',
      playedAt: new Date(now - 5 * day).toISOString(),
      durationMs: 169000,
    },
  ];
  return {
    fileName: 'netease_listening_history.json',
    mimeType: 'application/json',
    content: JSON.stringify(neteaseSample, null, 2),
  };
}
