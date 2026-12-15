import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  LoaderCircle,
  MessageCircle,
  Search,
  ShieldCheck,
  ThumbsUp,
  TrendingUp,
  Users,
  Video,
  Youtube,
} from 'lucide-react';

type RecentVideo = {
  videoId: string;
  title: string;
  thumbnail: string | null;
  publishedAt: string | null;
  views: number;
  likes: number | null;
  comments: number | null;
  url: string;
};

type ChannelAnalytics = {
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

function formatNumber(value: number | null | undefined): string {
  if (value == null) return '—';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value);
}

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not available' : date.toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function MetricCard({ label, value, detail, icon: Icon }: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600"><Icon className="h-4 w-4" /></span>
      </div>
      <div className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{value}</div>
      <div className="mt-1 text-xs text-slate-500">{detail}</div>
    </div>
  );
}

export default function App() {
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState<ChannelAnalytics | null>(null);

  const recentVideoBars = useMemo(() => {
    if (!channel?.recentVideos.length) return [];
    const maxViews = Math.max(...channel.recentVideos.map((video) => video.views), 1);
    return channel.recentVideos.slice(0, 8).map((video) => ({
      ...video,
      width: Math.max(4, (video.views / maxViews) * 100),
    }));
  }, [channel]);

  const analyzeChannel = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setChannel(null);

    try {
      const response = await fetch('/api/youtube/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, reference }),
      });
      const payload = await response.json() as { channel?: ChannelAnalytics; error?: string };
      if (!response.ok || !payload.channel) {
        throw new Error(payload.error || `YouTube lookup failed (HTTP ${response.status}).`);
      }
      setChannel(payload.channel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze this channel.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7fc] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-red-50 p-2.5 text-red-600"><Youtube className="h-6 w-6" /></div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">CreatorIQ</h1>
              <p className="text-xs text-slate-500">YouTube channel intelligence</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Official YouTube Data API v3
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-7 px-5 py-8 lg:px-8">
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-8">
          <div className="max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">
              <BarChart3 className="h-3.5 w-3.5" /> Creator analytics workspace
            </div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Understand your YouTube growth.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-indigo-100 sm:text-base">
              Analyze any public YouTube channel with official channel statistics and performance from its latest videos.
            </p>
          </div>

          <form onSubmit={analyzeChannel} className="mt-7 grid gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur sm:grid-cols-[1fr_1.2fr_auto]">
            <div className="min-w-0">
              <label htmlFor="api-key" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-indigo-100">Your YouTube API key</label>
              <div className="flex items-center rounded-xl border border-white/20 bg-slate-950/40 focus-within:border-indigo-300">
                <KeyRound className="ml-3 h-4 w-4 shrink-0 text-indigo-200" />
                <input id="api-key" type={showApiKey ? 'text' : 'password'} autoComplete="off" required value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)} placeholder="Paste your API key"
                  className="min-w-0 w-full bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-indigo-200/60" />
                <button type="button" onClick={() => setShowApiKey((value) => !value)} aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                  className="mr-2 rounded-lg p-2 text-indigo-100 hover:bg-white/10">
                  {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="channel-reference" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-indigo-100">Channel name, @handle, ID or URL</label>
              <div className="flex items-center rounded-xl border border-white/20 bg-slate-950/40 focus-within:border-indigo-300">
                <Search className="ml-3 h-4 w-4 shrink-0 text-indigo-200" />
                <input id="channel-reference" required value={reference} onChange={(event) => setReference(event.target.value)}
                  placeholder="e.g. @MrBeast or youtube.com/@MrBeast"
                  className="min-w-0 w-full bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-indigo-200/60" />
              </div>
            </div>
            <div className="flex items-end">
              <button type="submit" disabled={loading || !apiKey.trim() || !reference.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-950 shadow-lg transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
                {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                {loading ? 'Analyzing…' : 'Analyze channel'}
              </button>
            </div>
          </form>
          <div className="mt-3 flex items-start gap-2 text-xs leading-5 text-indigo-100/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Your key is used for the request only. It is not written to storage, logs, or the repository; refreshing the page clears it.
          </div>
        </section>

        {error && (
          <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /> {error}
          </div>
        )}

        {channel && (
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                {channel.thumbnail
                  ? <img src={channel.thumbnail} alt="" className="h-20 w-20 rounded-2xl object-cover shadow-sm" />
                  : <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Youtube className="h-9 w-9" /></div>}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-2xl font-bold tracking-tight text-slate-950">{channel.title}</h3>
                    {channel.customUrl && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{channel.customUrl}</span>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Channel ID: {channel.channelId}</p>
                  <p className="mt-3 max-w-4xl whitespace-pre-line text-sm leading-6 text-slate-600">{channel.description || 'This channel has no public description.'}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                    <span>{channel.country || 'Country not provided'}</span>
                    <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> Joined {formatDate(channel.publishedAt)}</span>
                    <a href={channel.channelUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800">Open channel <ExternalLink className="h-3 w-3" /></a>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Channel overview</h3>
                <span className="text-xs text-slate-400">Live public totals</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Subscribers" value={channel.subscribers == null ? 'Hidden' : formatNumber(channel.subscribers)} detail={channel.subscribers == null ? 'Hidden by channel owner' : 'Public subscriber count'} icon={Users} />
                <MetricCard label="Total views" value={formatNumber(channel.views)} detail="Lifetime channel views" icon={Eye} />
                <MetricCard label="Videos published" value={formatNumber(channel.videos)} detail="Total public uploads" icon={Video} />
                <MetricCard label="Average views / video" value={formatNumber(channel.averageViewsPerVideo)} detail="Lifetime views divided by uploads" icon={TrendingUp} />
              </div>
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Recent video performance</h3>
                <span className="text-xs text-slate-400">Latest {channel.recentVideoCount} public uploads</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard label="Average recent views" value={formatNumber(channel.averageRecentViews)} detail="Across latest videos" icon={BarChart3} />
                <MetricCard label="Average likes" value={formatNumber(channel.averageRecentLikes)} detail="Where likes are public" icon={ThumbsUp} />
                <MetricCard label="Average comments" value={formatNumber(channel.averageRecentComments)} detail="Where comments are public" icon={MessageCircle} />
                <MetricCard label="Recent engagement" value={channel.recentEngagementRate == null ? '—' : `${channel.recentEngagementRate}%`} detail="(Likes + comments) / views" icon={TrendingUp} />
              </div>
            </section>

            {recentVideoBars.length > 0 && (
              <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5">
                    <h3 className="font-semibold text-slate-900">Latest uploads · views</h3>
                    <p className="mt-1 text-xs text-slate-500">Relative comparison of the latest videos returned by YouTube.</p>
                  </div>
                  <div className="space-y-4">
                    {recentVideoBars.map((video) => (
                      <div key={video.videoId}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                          <span className="max-w-[75%] truncate font-medium text-slate-700">{video.title}</span>
                          <span className="shrink-0 tabular-nums text-slate-500">{formatNumber(video.views)}</span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${video.width}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="font-semibold text-slate-900">Publishing activity</h3>
                  <p className="mt-1 text-xs text-slate-500">Latest upload found in the channel's uploads playlist.</p>
                  <div className="mt-6 rounded-2xl bg-indigo-50 p-5">
                    <div className="text-xs font-medium text-indigo-600">Most recent upload</div>
                    <div className="mt-2 text-2xl font-bold text-indigo-950">{formatDate(channel.latestUploadAt)}</div>
                  </div>
                  <div className="mt-4 text-sm text-slate-600">
                    <div className="flex justify-between border-b border-slate-100 py-3"><span>Videos analyzed</span><strong>{channel.recentVideoCount}</strong></div>
                    <div className="flex justify-between border-b border-slate-100 py-3"><span>Recent views total</span><strong>{formatNumber(channel.recentVideos.reduce((sum, video) => sum + video.views, 0))}</strong></div>
                    <div className="flex justify-between py-3"><span>Average recent views</span><strong>{formatNumber(channel.averageRecentViews)}</strong></div>
                  </div>
                </div>
              </section>
            )}

            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
                <h3 className="font-semibold text-slate-900">Latest videos</h3>
                <p className="mt-1 text-xs text-slate-500">Video-level public statistics from YouTube Data API v3.</p>
              </div>
              {channel.recentVideos.length ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <tr><th className="px-5 py-3">Video</th><th className="px-4 py-3">Published</th><th className="px-4 py-3 text-right">Views</th><th className="px-4 py-3 text-right">Likes</th><th className="px-5 py-3 text-right">Comments</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {channel.recentVideos.map((video) => (
                        <tr key={video.videoId} className="hover:bg-slate-50/80">
                          <td className="min-w-[260px] px-5 py-3">
                            <a href={video.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 font-medium text-slate-800 hover:text-indigo-600">
                              {video.thumbnail && <img src={video.thumbnail} alt="" className="h-12 w-20 rounded-lg object-cover" />}
                              <span className="line-clamp-2">{video.title}</span>
                            </a>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(video.publishedAt)}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatNumber(video.views)}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatNumber(video.likes)}</td>
                          <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">{formatNumber(video.comments)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-slate-500">YouTube did not return recent public video statistics for this channel.</div>
              )}
            </section>
            <p className="text-xs leading-5 text-slate-500">
              Data source: official YouTube Data API v3. Recent video metrics cover up to the latest 10 uploads, not the channel's full history. Like and comment counts may be unavailable when disabled or hidden. The API does not provide historical daily subscriber totals.
            </p>
          </div>
        )}

        {!channel && !loading && !error && (
          <section className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><BarChart3 className="h-7 w-7" /></div>
            <h3 className="mt-4 text-lg font-semibold text-slate-900">Your channel analytics will appear here</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">Enter your API key and a YouTube channel name, @handle, ID, or URL above to load channel totals and recent video performance.</p>
          </section>
        )}
      </main>
      <footer className="border-t border-slate-200 bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 px-5 text-xs text-slate-400 sm:flex-row lg:px-8">
          <span>CreatorIQ · YouTube Analytics</span>
          <span>Powered by YouTube Data API v3</span>
        </div>
      </footer>
    </div>
  );
}
