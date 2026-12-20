import * as XLSX from 'xlsx';
import type {
  CalendarEntry,
  ChannelAnalytics,
  ChannelGoals,
  ChannelSnapshot,
  RecentVideo,
  SnapshotHistory,
  WorkspaceBackup,
} from '../types';
import { csvCell, downloadFile } from './formatters';

export const SNAPSHOTS_STORAGE_KEY = 'creatoriq.channelSnapshots.v1';
export const CALENDAR_STORAGE_KEY = 'creatoriq.contentCalendar.v1';
export const DESCRIPTION_DRAFT_STORAGE_KEY = 'creatoriq.video-description-draft';
export const GOALS_STORAGE_PREFIX = 'creatoriq.channelGoals.';

export function exportChannelJson(channel: ChannelAnalytics, history: ChannelSnapshot[]) {
  const report = {
    exportedAt: new Date().toISOString(),
    source: channel.channelId.startsWith('SAMPLE_')
      ? 'CreatorIQ Sample Dataset'
      : channel.channelId.startsWith('IMPORTED_')
      ? 'Imported CSV/Excel Dataset'
      : 'YouTube Data API v3',
    channel,
    history,
  };
  downloadFile(
    `creatoriq-${channel.channelId}-report.json`,
    JSON.stringify(report, null, 2),
    'application/json;charset=utf-8',
  );
}

export function exportChannelCsv(channel: ChannelAnalytics, history: ChannelSnapshot[]) {
  const rows = [
    [
      'recordType',
      'capturedAt',
      'title',
      'publishedAt',
      'subscribers',
      'totalViews',
      'totalVideos',
      'videoViews',
      'likes',
      'comments',
      'videoUrl',
    ],
    [
      'channel',
      '',
      channel.title,
      channel.publishedAt,
      channel.subscribers,
      channel.views,
      channel.videos,
      '',
      '',
      '',
      channel.channelUrl,
    ],
    ...history.map((snapshot) => [
      'snapshot',
      snapshot.capturedAt,
      channel.title,
      '',
      snapshot.subscribers,
      snapshot.views,
      snapshot.videos,
      '',
      '',
      '',
      '',
    ]),
    ...channel.recentVideos.map((video) => [
      'video',
      '',
      video.title,
      video.publishedAt,
      '',
      '',
      '',
      video.views,
      video.likes,
      video.comments,
      video.url,
    ]),
  ];
  const csv = rows.map((row) => row.map((value) => csvCell(value)).join(',')).join('\r\n');
  downloadFile(`creatoriq-${channel.channelId}-report.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
}

export function exportHistoryCsv(channelId: string, history: ChannelSnapshot[]) {
  const rows = [
    ['capturedAt', 'subscribers', 'lifetimeViews', 'publishedVideos'],
    ...history.map((snapshot) => [
      snapshot.capturedAt,
      snapshot.subscribers ?? '',
      snapshot.views,
      snapshot.videos,
    ]),
  ];
  const csv = rows.map((row) => row.map((value) => csvCell(value)).join(',')).join('\r\n');
  downloadFile(
    `creatoriq-${channelId}-history.csv`,
    `\uFEFF${csv}`,
    'text/csv;charset=utf-8',
  );
}

export function buildWorkspaceBackup(): WorkspaceBackup {
  let snapshots: SnapshotHistory = {};
  let calendar: CalendarEntry[] = [];
  let descriptionDraft = '';
  const goalsByChannel: Record<string, ChannelGoals> = {};

  try {
    const rawSnaps = window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
    if (rawSnaps) snapshots = JSON.parse(rawSnaps) as SnapshotHistory;
  } catch {
    snapshots = {};
  }

  try {
    const rawCal = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
    if (rawCal) calendar = JSON.parse(rawCal) as CalendarEntry[];
  } catch {
    calendar = [];
  }

  try {
    descriptionDraft = window.localStorage.getItem(DESCRIPTION_DRAFT_STORAGE_KEY) ?? '';
  } catch {
    descriptionDraft = '';
  }

  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(GOALS_STORAGE_PREFIX)) {
        const channelId = key.slice(GOALS_STORAGE_PREFIX.length);
        const val = window.localStorage.getItem(key);
        if (val) {
          goalsByChannel[channelId] = JSON.parse(val) as ChannelGoals;
        }
      }
    }
  } catch {
    // Ignore restricted localStorage
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    snapshots,
    calendar,
    goalsByChannel,
    descriptionDraft,
  };
}

export function exportWorkspaceBackup() {
  const backup = buildWorkspaceBackup();
  const stamp = new Date().toISOString().slice(0, 10);
  downloadFile(
    `creatoriq-workspace-backup-${stamp}.json`,
    JSON.stringify(backup, null, 2),
    'application/json;charset=utf-8',
  );
}

export function parseWorkspaceBackup(rawText: string): WorkspaceBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected backup file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid workspace backup structure.');
  }

  const record = parsed as Partial<WorkspaceBackup>;
  if (
    typeof record.snapshots !== 'object' &&
    !Array.isArray(record.calendar) &&
    typeof record.goalsByChannel !== 'object'
  ) {
    throw new Error('This JSON file does not look like a CreatorIQ workspace backup.');
  }

  return {
    version: 1,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : new Date().toISOString(),
    snapshots:
      record.snapshots && typeof record.snapshots === 'object' && !Array.isArray(record.snapshots)
        ? record.snapshots
        : {},
    calendar: Array.isArray(record.calendar) ? record.calendar : [],
    goalsByChannel:
      record.goalsByChannel && typeof record.goalsByChannel === 'object'
        ? record.goalsByChannel
        : {},
    descriptionDraft: typeof record.descriptionDraft === 'string' ? record.descriptionDraft : '',
  };
}

function normalizeColumnKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

const COLUMN_ALIASES: Record<string, string> = {
  channel_name: 'channel',
  channel_title: 'channel',
  name: 'channel',
  title: 'channel',
  subscriber_count: 'subscribers',
  subscriber_count_total: 'subscribers',
  subscriber: 'subscribers',
  subscribers_count: 'subscribers',
  view_count: 'views',
  views_count: 'views',
  total_views: 'views',
  lifetime_views: 'views',
  video_count: 'videos',
  videos_count: 'videos',
  total_videos: 'videos',
  published_videos: 'videos',
  published_at: 'date',
  snapshot_date: 'date',
  captured_at: 'date',
  capturedat: 'date',
};

function toCleanNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : NaN;
  }
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/,/g, '').trim();
    if (!cleaned) return 0;
    return Number(cleaned);
  }
  return 0;
}

function toIsoDate(raw: unknown): string | null {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return raw.toISOString();
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    // Handle Excel serial date numbers if not parsed as Date
    const utcDays = Math.floor(raw - 25569);
    const parsed = new Date(utcDays * 86400 * 1000);
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = new Date(raw.trim());
    return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
  }
  return null;
}

function slugChannelId(title: string): string {
  const slug = title
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return `IMPORTED_${slug || 'CHANNEL'}`;
}

export async function parseImportedChannelFile(file: File): Promise<{
  channels: ChannelAnalytics[];
  snapshots: SnapshotHistory;
  warnings: string[];
}> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.json')) {
    const text = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('Could not parse JSON file.');
    }
    const obj = parsed as { channel?: ChannelAnalytics; history?: ChannelSnapshot[] };
    if (obj && obj.channel && typeof obj.channel.channelId === 'string') {
      const history = Array.isArray(obj.history) ? obj.history : [];
      return {
        channels: [obj.channel],
        snapshots: history.length ? { [obj.channel.channelId]: history } : {},
        warnings: [],
      };
    }
    throw new Error('JSON file must be a CreatorIQ channel report containing a "channel" object.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded workbook contains no sheets.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (!rawRows.length) {
    throw new Error('No data rows were found in the uploaded file.');
  }

  // Check if this is a CreatorIQ exported report CSV (has recordType column)
  const firstKeys = Object.keys(rawRows[0]).map(normalizeColumnKey);
  if (firstKeys.includes('recordtype') || firstKeys.includes('record_type')) {
    return parseCreatorIqReportRows(rawRows);
  }

  // Otherwise parse generic channel history CSV/XLSX (e.g. date, channel, subscribers, views, videos)
  const grouped = new Map<string, ChannelSnapshot[]>();
  const warnings: string[] = [];
  let skippedInvalidDates = 0;

  for (const rawRow of rawRows) {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawRow)) {
      const normKey = normalizeColumnKey(k);
      const mapped = COLUMN_ALIASES[normKey] ?? normKey;
      if (!(mapped in normalized)) {
        normalized[mapped] = v;
      }
    }

    const channelName = String(normalized.channel ?? '').trim() || 'Imported Channel';
    const rawDate = normalized.date;
    const isoDate = rawDate === '' || rawDate == null ? new Date().toISOString() : toIsoDate(rawDate);
    if (!isoDate) {
      skippedInvalidDates += 1;
      continue;
    }

    const subscribers = normalized.subscribers === '' || normalized.subscribers == null
      ? null
      : toCleanNumber(normalized.subscribers);
    const views = toCleanNumber(normalized.views);
    const videos = toCleanNumber(normalized.videos);

    if (
      (subscribers !== null && (!Number.isFinite(subscribers) || subscribers < 0)) ||
      !Number.isFinite(views) ||
      views < 0 ||
      !Number.isFinite(videos) ||
      videos < 0
    ) {
      throw new Error('Imported metrics contain invalid or negative numbers. Please fix the spreadsheet and retry.');
    }

    const list = grouped.get(channelName) ?? [];
    list.push({
      capturedAt: isoDate,
      subscribers: subscribers == null ? null : Math.round(subscribers),
      views: Math.round(views),
      videos: Math.round(videos),
    });
    grouped.set(channelName, list);
  }

  if (skippedInvalidDates > 0) {
    warnings.push(`Skipped ${skippedInvalidDates} row(s) with unrecognized date values.`);
  }

  if (grouped.size === 0) {
    throw new Error('No valid rows remained after reading dates and metrics.');
  }

  const channels: ChannelAnalytics[] = [];
  const snapshots: SnapshotHistory = {};

  for (const [title, rawSnaps] of grouped.entries()) {
    const sortedSnaps = [...rawSnaps]
      .sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime())
      .slice(-180);
    const latest = sortedSnaps[sortedSnaps.length - 1];
    const channelId = slugChannelId(title);

    snapshots[channelId] = sortedSnaps;
    channels.push({
      channelId,
      title,
      description: `Imported from ${file.name} (${sortedSnaps.length} snapshot${sortedSnaps.length === 1 ? '' : 's'}).`,
      customUrl: null,
      channelUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(title)}`,
      thumbnail: null,
      subscribers: latest.subscribers,
      views: latest.views,
      videos: latest.videos,
      country: null,
      publishedAt: sortedSnaps[0]?.capturedAt ?? null,
      recentVideos: [],
      recentVideoCount: 0,
      averageRecentViews: null,
      averageRecentLikes: null,
      averageRecentComments: null,
      recentEngagementRate: null,
      latestUploadAt: null,
      averageViewsPerVideo: latest.videos > 0 ? Math.round(latest.views / latest.videos) : null,
    });
  }

  return { channels, snapshots, warnings };
}

function parseCreatorIqReportRows(rawRows: Record<string, unknown>[]): {
  channels: ChannelAnalytics[];
  snapshots: SnapshotHistory;
  warnings: string[];
} {
  let channelTitle = 'Imported Channel';
  let channelUrl = 'https://www.youtube.com';
  let publishedAt: string | null = null;
  let subscribers: number | null = null;
  let totalViews = 0;
  let totalVideos = 0;
  const snapshotsList: ChannelSnapshot[] = [];
  const videosList: RecentVideo[] = [];

  for (const row of rawRows) {
    const norm: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      norm[normalizeColumnKey(k)] = v;
    }
    const kind = String(norm.recordtype ?? norm.record_type ?? '').trim().toLowerCase();
    if (kind === 'channel') {
      channelTitle = String(norm.title ?? '').trim() || channelTitle;
      channelUrl = String(norm.videourl ?? norm.video_url ?? '').trim() || channelUrl;
      publishedAt = toIsoDate(norm.publishedat ?? norm.published_at);
      const rawSubs = norm.subscribers;
      subscribers = rawSubs === '' || rawSubs == null ? null : Math.round(toCleanNumber(rawSubs));
      totalViews = Math.round(toCleanNumber(norm.totalviews ?? norm.total_views));
      totalVideos = Math.round(toCleanNumber(norm.totalvideos ?? norm.total_videos));
    } else if (kind === 'snapshot') {
      const capturedAt = toIsoDate(norm.capturedat ?? norm.captured_at) ?? new Date().toISOString();
      const rawSubs = norm.subscribers;
      snapshotsList.push({
        capturedAt,
        subscribers: rawSubs === '' || rawSubs == null ? null : Math.round(toCleanNumber(rawSubs)),
        views: Math.round(toCleanNumber(norm.totalviews ?? norm.total_views)),
        videos: Math.round(toCleanNumber(norm.totalvideos ?? norm.total_videos)),
      });
    } else if (kind === 'video') {
      const videoUrl = String(norm.videourl ?? norm.video_url ?? '').trim();
      const idMatch = /[?&]v=([^&]+)/.exec(videoUrl);
      const videoId = idMatch?.[1] ?? `imp_${videosList.length + 1}`;
      const rawLikes = norm.likes;
      const rawComments = norm.comments;
      videosList.push({
        videoId,
        title: String(norm.title ?? 'Untitled video'),
        thumbnail: null,
        publishedAt: toIsoDate(norm.publishedat ?? norm.published_at),
        views: Math.round(toCleanNumber(norm.videoviews ?? norm.video_views)),
        likes: rawLikes === '' || rawLikes == null ? null : Math.round(toCleanNumber(rawLikes)),
        comments: rawComments === '' || rawComments == null ? null : Math.round(toCleanNumber(rawComments)),
        url: videoUrl || 'https://www.youtube.com',
      });
    }
  }

  const channelId = slugChannelId(channelTitle);
  const recentViews = videosList.map((v) => v.views);
  const recentLikes = videosList.flatMap((v) => (v.likes == null ? [] : [v.likes]));
  const recentComments = videosList.flatMap((v) => (v.comments == null ? [] : [v.comments]));
  const totalRecentViews = recentViews.reduce((s, v) => s + v, 0);
  const totalEngagements = videosList.reduce((s, v) => s + (v.likes ?? 0) + (v.comments ?? 0), 0);

  const channel: ChannelAnalytics = {
    channelId,
    title: channelTitle,
    description: 'Restored from an exported CreatorIQ CSV report.',
    customUrl: null,
    channelUrl,
    thumbnail: null,
    subscribers,
    views: totalViews,
    videos: totalVideos,
    country: null,
    publishedAt,
    recentVideos: videosList,
    recentVideoCount: videosList.length,
    averageRecentViews: recentViews.length ? Math.round(totalRecentViews / recentViews.length) : null,
    averageRecentLikes: recentLikes.length
      ? Math.round(recentLikes.reduce((s, v) => s + v, 0) / recentLikes.length)
      : null,
    averageRecentComments: recentComments.length
      ? Math.round(recentComments.reduce((s, v) => s + v, 0) / recentComments.length)
      : null,
    recentEngagementRate: totalRecentViews
      ? Number(((totalEngagements / totalRecentViews) * 100).toFixed(2))
      : null,
    latestUploadAt: videosList[0]?.publishedAt ?? null,
    averageViewsPerVideo: totalVideos > 0 ? Math.round(totalViews / totalVideos) : null,
  };

  return {
    channels: [channel],
    snapshots: snapshotsList.length ? { [channelId]: snapshotsList } : {},
    warnings: [],
  };
}
