import type { ChannelAnalytics, ChannelSnapshot, RecentVideo } from '../types';

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(15, 0, 0, 0);
  return d.toISOString();
}

function buildChannel(
  channelId: string,
  title: string,
  customUrl: string,
  description: string,
  country: string,
  publishedAt: string,
  subscribers: number,
  totalViews: number,
  totalVideos: number,
  videoSpecs: Array<{
    id: string;
    title: string;
    daysAgo: number;
    views: number;
    likes: number;
    comments: number;
  }>,
): ChannelAnalytics {
  const recentVideos: RecentVideo[] = videoSpecs.map((spec) => ({
    videoId: spec.id,
    title: spec.title,
    thumbnail: null,
    publishedAt: daysAgoIso(spec.daysAgo),
    views: spec.views,
    likes: spec.likes,
    comments: spec.comments,
    url: `https://www.youtube.com/watch?v=${spec.id}`,
  }));

  const recentViews = recentVideos.reduce((s, v) => s + v.views, 0);
  const recentLikes = recentVideos.reduce((s, v) => s + (v.likes ?? 0), 0);
  const recentComments = recentVideos.reduce((s, v) => s + (v.comments ?? 0), 0);

  return {
    channelId,
    title,
    description,
    customUrl,
    channelUrl: `https://www.youtube.com/${customUrl}`,
    thumbnail: null,
    subscribers,
    views: totalViews,
    videos: totalVideos,
    country,
    publishedAt,
    recentVideos,
    recentVideoCount: recentVideos.length,
    averageRecentViews: Math.round(recentViews / recentVideos.length),
    averageRecentLikes: Math.round(recentLikes / recentVideos.length),
    averageRecentComments: Math.round(recentComments / recentVideos.length),
    recentEngagementRate: Number((((recentLikes + recentComments) / recentViews) * 100).toFixed(2)),
    latestUploadAt: recentVideos[0]?.publishedAt ?? null,
    averageViewsPerVideo: Math.round(totalViews / totalVideos),
  };
}

function buildSnapshots(
  baseSubs: number,
  subStep: number,
  baseViews: number,
  viewStep: number,
  baseVideos: number,
): ChannelSnapshot[] {
  const offsets = [84, 70, 56, 42, 28, 21, 14, 10, 7, 4, 2, 0];
  return offsets.map((daysAgo, idx) => ({
    capturedAt: daysAgoIso(daysAgo),
    subscribers: baseSubs + idx * subStep,
    views: baseViews + idx * viewStep,
    videos: baseVideos + Math.floor(idx / 2),
  }));
}

export const SAMPLE_CHANNELS: ChannelAnalytics[] = [
  buildChannel(
    'SAMPLE_NORTHSTAR',
    'Northstar Studio',
    '@NorthstarStudioSample',
    'Sample creator channel for exploring CreatorIQ analytics: camera gear breakdowns, editing workflows, and studio lighting deep dives.',
    'US',
    '2021-04-12T00:00:00Z',
    118400,
    9840000,
    146,
    [
      { id: 'ns_01', title: 'Why Studio Lighting Changes Everything? (2026 Breakdown)', daysAgo: 2, views: 64200, likes: 3890, comments: 312 },
      { id: 'ns_02', title: '5 Studio Lighting Mistakes Beginners Still Make', daysAgo: 8, views: 88400, likes: 5120, comments: 445 },
      { id: 'ns_03', title: 'Desk Setup Tour: How I Built a Silent Editing Suite', daysAgo: 15, views: 51300, likes: 2740, comments: 198 },
      { id: 'ns_04', title: 'Camera Gear Review: Is This 35mm Lens Worth It?', daysAgo: 22, views: 42900, likes: 2150, comments: 264 },
      { id: 'ns_05', title: 'How I Color Grade Log Footage [Step-by-Step Guide]', daysAgo: 29, views: 112500, likes: 6810, comments: 520 },
      { id: 'ns_06', title: 'Editing Workflow Speedrun — Cut 40% Off Your Timeline', daysAgo: 37, views: 38600, likes: 1940, comments: 141 },
      { id: 'ns_07', title: '7 Camera Gear Upgrades Under $150', daysAgo: 44, views: 79400, likes: 4320, comments: 356 },
      { id: 'ns_08', title: 'Should You Upgrade Your Audio Before Camera Gear?', daysAgo: 52, views: 31200, likes: 1620, comments: 185 },
      { id: 'ns_09', title: 'Studio Lighting for Small Rooms [Budget Setup]', daysAgo: 61, views: 57900, likes: 3180, comments: 230 },
      { id: 'ns_10', title: '3 Editing Workflow Tricks I Use Every Single Week', daysAgo: 69, views: 49800, likes: 2690, comments: 174 },
      { id: 'ns_11', title: 'Behind the Scenes: Filming a Product Commercial Alone', daysAgo: 78, views: 27400, likes: 1480, comments: 112 },
      { id: 'ns_12', title: 'My Honest Review After 1 Year With This Cinema Rig', daysAgo: 86, views: 66800, likes: 3410, comments: 289 },
    ],
  ),
  buildChannel(
    'SAMPLE_PIXELKITCHEN',
    'Pixel Kitchen',
    '@PixelKitchenSample',
    'Sample design and motion graphics channel: UI teardowns, Figma component architecture, and kinetic typography tutorials.',
    'CA',
    '2022-01-19T00:00:00Z',
    68200,
    4620000,
    92,
    [
      { id: 'pk_01', title: 'Design Systems That Actually Scale (Figma Tutorial)', daysAgo: 3, views: 44100, likes: 2650, comments: 190 },
      { id: 'pk_02', title: 'Why Most Motion Graphics Feel Robotic?', daysAgo: 11, views: 58900, likes: 3540, comments: 275 },
      { id: 'pk_03', title: '6 Figma Shortcuts Every UI Designer Should Master', daysAgo: 19, views: 71200, likes: 4120, comments: 305 },
      { id: 'pk_04', title: 'Motion Graphics Breakdown — Frame-by-Frame Timing', daysAgo: 28, views: 33400, likes: 1890, comments: 122 },
      { id: 'pk_05', title: 'Redesigning a Cluttered Analytics Dashboard [Live Process]', daysAgo: 36, views: 62700, likes: 3780, comments: 298 },
      { id: 'pk_06', title: 'Typography Hierarchy: 4 Rules I Never Break', daysAgo: 46, views: 49300, likes: 2910, comments: 167 },
      { id: 'pk_07', title: 'How to Build Glassmorphism UI Without Hurting Readability', daysAgo: 55, views: 39800, likes: 2140, comments: 148 },
      { id: 'pk_08', title: 'Figma Auto Layout Masterclass — 10 Real Patterns', daysAgo: 66, views: 83400, likes: 4950, comments: 364 },
    ],
  ),
  buildChannel(
    'SAMPLE_DAILYBUILD',
    'The Daily Build',
    '@TheDailyBuildSample',
    'Sample engineering channel covering TypeScript architecture, developer tooling, and full-stack product builds.',
    'GB',
    '2020-08-05T00:00:00Z',
    184500,
    15200000,
    210,
    [
      { id: 'db_01', title: 'Shipping a Full-Stack App in 48 Hours [Postmortem]', daysAgo: 1, views: 94200, likes: 5410, comments: 482 },
      { id: 'db_02', title: 'TypeScript Patterns That Prevent Production Bugs', daysAgo: 7, views: 118000, likes: 6890, comments: 514 },
      { id: 'db_03', title: 'Why I Replaced 400 Lines of State Logic With One Reducer?', daysAgo: 14, views: 76500, likes: 4120, comments: 339 },
      { id: 'db_04', title: '5 API Performance Bottlenecks We Fixed This Month', daysAgo: 21, views: 88900, likes: 4760, comments: 310 },
      { id: 'db_05', title: 'Build Log: Local-First Sync Without a Backend', daysAgo: 30, views: 64100, likes: 3520, comments: 271 },
      { id: 'db_06', title: 'Code Review Habits — What Senior Engineers Look For', daysAgo: 38, views: 103400, likes: 5980, comments: 425 },
      { id: 'db_07', title: 'React Rendering Pitfalls: 8 Real-World Fixes', daysAgo: 45, views: 81700, likes: 4410, comments: 294 },
      { id: 'db_08', title: 'Architecture Deep Dive: Event-Driven Dashboards', daysAgo: 54, views: 52300, likes: 2790, comments: 188 },
    ],
  ),
];

export const SAMPLE_SNAPSHOTS: Record<string, ChannelSnapshot[]> = {
  SAMPLE_NORTHSTAR: buildSnapshots(101200, 1560, 8450000, 126000, 140),
  SAMPLE_PIXELKITCHEN: buildSnapshots(56800, 1030, 3810000, 73600, 86),
  SAMPLE_DAILYBUILD: buildSnapshots(162000, 2045, 13100000, 190900, 204),
};
