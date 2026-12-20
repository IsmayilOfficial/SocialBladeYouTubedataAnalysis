export type RecentVideo = {
  videoId: string;
  title: string;
  thumbnail: string | null;
  publishedAt: string | null;
  views: number;
  likes: number | null;
  comments: number | null;
  url: string;
};

export type ChannelAnalytics = {
  channelId: string;
  title: string;
  description: string;
  customUrl: string | null;
  channelUrl: string;
  thumbnail: string | null;
  subscribers: number | null;
  views: number;
  videos: number;
  country: string | null;
  publishedAt: string | null;
  recentVideos: RecentVideo[];
  recentVideoCount: number;
  averageRecentViews: number | null;
  averageRecentLikes: number | null;
  averageRecentComments: number | null;
  recentEngagementRate: number | null;
  latestUploadAt: string | null;
  averageViewsPerVideo: number | null;
};

export type ApiPayload = {
  channel?: ChannelAnalytics;
  error?: string;
};

export type ChannelSnapshot = {
  capturedAt: string;
  subscribers: number | null;
  views: number;
  videos: number;
};

export type SnapshotHistory = Record<string, ChannelSnapshot[]>;

export type ChannelGoals = {
  subscribers: string;
  views: string;
  videos: string;
};

export type CalendarStatus = 'idea' | 'planned' | 'published';
export type CalendarFormat = 'Long-form' | 'Shorts' | 'Live';

export type CalendarEntry = {
  id: string;
  title: string;
  date: string;
  status: CalendarStatus;
  format: CalendarFormat;
  notes: string;
};

export type WorkspaceTab = 'overview' | 'videos' | 'strategy' | 'lab';

export type ChannelDataSource = 'live' | 'sample' | 'imported';

export type WorkspaceBackup = {
  version: 1;
  exportedAt: string;
  snapshots: SnapshotHistory;
  calendar: CalendarEntry[];
  goalsByChannel: Record<string, ChannelGoals>;
  descriptionDraft: string;
};
