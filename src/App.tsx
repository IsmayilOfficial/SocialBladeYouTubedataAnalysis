import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, BarChart3, Copy, Trash2, CalendarDays, CheckCircle2, ExternalLink, Eye, EyeOff,
  KeyRound, LoaderCircle, MessageCircle, Moon, Search, ShieldCheck, Sun,
  ThumbsUp, TrendingUp, Users, Video, Activity, Download, ChevronLeft, ChevronRight, Plus, Pencil, Save, X, Sparkles, Lightbulb,
} from 'lucide-react';

type RecentVideo = {
  videoId: string; title: string; thumbnail: string | null; publishedAt: string | null;
  views: number; likes: number | null; comments: number | null; url: string;
};
type ChannelAnalytics = {
  channelId: string; title: string; description: string; customUrl: string | null;
  channelUrl: string; thumbnail: string | null; subscribers: number | null;
  views: number; videos: number; country: string | null; publishedAt: string | null;
  recentVideos: RecentVideo[]; recentVideoCount: number; averageRecentViews: number | null;
  averageRecentLikes: number | null; averageRecentComments: number | null;
  recentEngagementRate: number | null; latestUploadAt: string | null;
  averageViewsPerVideo: number | null;
};
type ApiPayload = { channel?: ChannelAnalytics; error?: string };
type ChannelSnapshot = { capturedAt: string; subscribers: number | null; views: number; videos: number };
type SnapshotHistory = Record<string, ChannelSnapshot[]>;
type VideoObservation = { capturedAt: string; views: number; likes: number | null; comments: number | null };
type VideoSnapshotHistory = Record<string, Record<string, VideoObservation[]>>;

function TrendLine({ title, values, formatter }: { title: string; values: number[]; formatter: (value: number) => string }) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);
  const x = (index: number) => values.length === 1 ? 300 : 18 + index * (564 / (values.length - 1));
  const y = (value: number) => 128 - ((value - min) / range) * 108;
  const points = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');
  return <div className="trend-chart"><div className="trend-chart-heading"><span>{title}</span><strong>{formatter(values[values.length - 1] ?? 0)}</strong></div><svg viewBox="0 0 600 150" role="img" aria-label={`${title} history trend`}><line x1="12" y1="20" x2="588" y2="20"/><line x1="12" y1="74" x2="588" y2="74"/><line x1="12" y1="128" x2="588" y2="128"/><polyline points={points}/>{values.map((value,index)=><circle key={index} cx={x(index)} cy={y(value)} r="3.5"/>)}</svg><div className="trend-chart-foot"><span>{values.length} saved snapshots</span><span>Latest: {formatter(values[values.length - 1] ?? 0)}</span></div></div>;
}

function formatNumber(value: number | null | undefined): string {
  return value == null ? '—' : new Intl.NumberFormat('en-US', {
    notation: 'compact', maximumFractionDigits: 2,
  }).format(value);
}
function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not available' : date.toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}
function downloadFile(filename: string, contents: string, mimeType: string) {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}
function exportChannelJson(channel: ChannelAnalytics, history: ChannelSnapshot[]) {
  const report = { exportedAt: new Date().toISOString(), source: 'YouTube Data API v3', channel, history };
  downloadFile(`creatoriq-${channel.channelId}-report.json`, JSON.stringify(report, null, 2), 'application/json;charset=utf-8');
}
function exportChannelCsv(channel: ChannelAnalytics, history: ChannelSnapshot[]) {
  const rows = [
    ['recordType', 'capturedAt', 'title', 'publishedAt', 'subscribers', 'totalViews', 'totalVideos', 'videoViews', 'likes', 'comments', 'videoUrl'],
    ['channel', '', channel.title, channel.publishedAt, channel.subscribers, channel.views, channel.videos, '', '', '', channel.channelUrl],
    ...history.map(snapshot => ['snapshot', snapshot.capturedAt, channel.title, '', snapshot.subscribers, snapshot.views, snapshot.videos, '', '', '', '']),
    ...channel.recentVideos.map(video => ['video', '', video.title, video.publishedAt, '', '', '', video.views, video.likes, video.comments, video.url]),
  ];
              const csv = rows.map(row => row.map(value => csvCell(value)).join(',')).join('\r\n');
              downloadFile(\`creatoriq-\${channel?.channelId ?? 'channel'}-history.csv\`, \`\uFEFF\${csv}\`, 'text/csv;charset=utf-8');
}

async function readApiResponse(response: Response): Promise<ApiPayload> {
  const raw = await response.text();
  if (!raw.trim()) {
    throw new Error(response.ok
      ? 'The analytics server returned an empty response. Please retry.'
      : `The analytics server returned HTTP ${response.status} without an error message.`);
  }
  let payload: ApiPayload;
  try {
    payload = JSON.parse(raw) as ApiPayload;
  } catch {
    const contentType = response.headers.get('content-type') || 'unknown content type';
    throw new Error(
      `The server returned an unreadable response (HTTP ${response.status}, ${contentType}). Check that the latest app version is running, then retry.`,
    );
  }
  if (!response.ok || !payload.channel) {
    throw new Error(payload.error || `Channel lookup failed (HTTP ${response.status}).`);
  }
  return payload;
}

function MetricCard({ label, value, detail, icon: Icon }: {
  label: string; value: string; detail: string; icon: React.ElementType;
}) {
  return <article className="glass-card metric-card">
    <div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={18}/></span></div>
    <strong className="metric-value">{value}</strong><span className="metric-detail">{detail}</span>
  </article>;
}


function VideoTitleLab({ channelTitle }: { channelTitle: string }) {
  const [draft, setDraft] = useState('');
  const title = draft.trim();
  const characterCount = Array.from(draft).length;
  const words = title ? title.split(/\s+/).filter(Boolean) : [];
  const hashtags = (draft.match(/#[^\s#]+/g) ?? []).length;
  const repeatedPunctuation = /[!?]{2,}|\.{3,}/.test(draft);
  const checks = [
    { label: 'YouTube title length', detail: characterCount <= 100 ? `${characterCount} of 100 characters` : `${characterCount - 100} characters over the limit`, pass: characterCount > 0 && characterCount <= 100 },
    { label: 'Readable word count', detail: `${words.length} ${words.length === 1 ? 'word' : 'words'}`, pass: words.length > 0 },
    { label: 'Hashtag density', detail: hashtags === 0 ? 'No hashtags' : `${hashtags} ${hashtags === 1 ? 'hashtag' : 'hashtags'}`, pass: hashtags <= 3 },
    { label: 'Punctuation', detail: repeatedPunctuation ? 'Repeated punctuation detected' : 'No repeated punctuation pattern', pass: !repeatedPunctuation },
  ];
  return <section className="glass-panel title-lab-panel">
    <div className="section-heading"><div><span className="section-kicker">03 / CREATOR WORKSPACE</span><h3>Video Title Lab</h3><p className="muted-copy">Draft a title and preview how it fits before publishing.</p></div><span className="section-note">LIVE TITLE CHECK</span></div>
    <label className="title-lab-label" htmlFor="video-title-draft">Your video title</label>
    <input id="video-title-draft" className="title-lab-input" type="text" value={draft} maxLength={140} onChange={event => setDraft(event.target.value)} placeholder="Write or paste a YouTube video title…" />
    <div className="title-lab-meter"><div className="title-lab-track"><span className={characterCount > 100 ? 'is-over-limit' : ''} style={{width: `${Math.min(characterCount, 100)}%`}} /></div><strong className={characterCount > 100 ? 'is-over-limit' : ''}>{characterCount} / 100</strong></div>
    <div className="title-lab-grid">
      <div className="title-lab-preview"><span className="section-kicker">PREVIEW</span><div className="title-lab-video-card">
        <div className="title-lab-thumb">{channelTitle ? channelTitle.slice(0, 1).toUpperCase() : '▶'}</div>
        <div className="title-lab-preview-copy"><strong>{title || 'Your video title will appear here'}</strong><small>{channelTitle} · Just now</small></div>
      </div><p className="title-lab-hint">Text preview only. The actual appearance can vary across YouTube devices and surfaces.</p></div>
      <div className="title-lab-checks"><span className="section-kicker">QUICK CHECKS</span>{checks.map(check => <div className="title-lab-check" key={check.label}>
        <span className={check.pass ? 'check-pass' : 'check-note'}>{check.pass ? <CheckCircle2 size={15}/> : <AlertCircle size={15}/>}</span><span><strong>{check.label}</strong><small>{check.detail}</small></span>
      </div>)}</div>
    </div>
    <p className="compare-disclaimer">The 100-character limit reflects YouTube's published video-title limit. Word count, hashtag count, and punctuation checks are simple drafting aids—not ranking factors or predictions of views.</p>
  </section>;
}



function VideoDescriptionLab() {
  const [draft, setDraft] = useState(() => {
    try { return window.localStorage.getItem('creatoriq-video-description-draft') ?? ''; }
    catch { return ''; }
  });
  const [copyMessage, setCopyMessage] = useState('');
  useEffect(() => {
    try { window.localStorage.setItem('creatoriq-video-description-draft', draft); }
    catch { /* Storage may be disabled; editing still works for this session. */ }
  }, [draft]);

  const trimmed = draft.trim();
  const characterCount = Array.from(draft).length;
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(Boolean).length : 0;
  const links = draft.match(/https?:\/\/[^\s]+/gi) ?? [];
  const hashtags = draft.match(/#[^\s#]+/g) ?? [];
  const hasCallToAction = /\b(subscribe|comment|share|follow|watch|visit|download|join)\b/i.test(draft);

  async function copyDraft() {
    if (!trimmed) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopyMessage('Copied to clipboard');
    } catch {
      setCopyMessage('Clipboard access is unavailable in this browser');
    }
  }

  return <section className="glass-panel description-lab-panel">
    <div className="section-heading">
      <div><span className="section-kicker">04 / CREATOR WORKSPACE</span><h3>Video Description Lab</h3><p className="muted-copy">Write, structure, and review a description before you publish.</p></div>
      <span className="section-note">LOCAL DRAFT</span>
    </div>
    <label className="description-lab-label" htmlFor="video-description-draft">Your video description</label>
    <textarea id="video-description-draft" className="description-lab-input" value={draft} maxLength={5000} onChange={event => { setDraft(event.target.value); setCopyMessage(''); }} placeholder="Start with a clear summary of your video…\n\nAdd useful links, chapters, credits, and a call to action where relevant." />
    <div className="description-lab-toolbar">
      <div className="description-lab-meter"><div className="description-lab-track"><span style={{width: `${Math.min(characterCount / 5000 * 100, 100)}%`}} /></div><strong>{characterCount.toLocaleString()} / 5,000</strong></div>
      <div className="description-lab-actions">
        <button type="button" className="export-button" onClick={() => { setDraft(''); setCopyMessage('Draft cleared'); }} disabled={!draft}><Trash2 size={13}/> Clear</button>
        <button type="button" className="export-button" onClick={() => void copyDraft()} disabled={!trimmed}><Copy size={13}/> Copy description</button>
      </div>
    </div>
    {copyMessage && <p className="description-lab-feedback" role="status">{copyMessage}</p>}
    <div className="description-lab-stats">
      <article><span>Words</span><strong>{words.toLocaleString()}</strong></article>
      <article><span>Paragraphs</span><strong>{paragraphs}</strong></article>
      <article><span>Links</span><strong>{links.length}</strong></article>
      <article><span>Hashtags</span><strong>{hashtags.length}</strong></article>
    </div>
    <div className="description-lab-review">
      <span className="section-kicker">STRUCTURE REVIEW</span>
      <div className="description-lab-review-grid">
        <div><span className={paragraphs >= 2 ? 'check-pass' : 'check-note'}>{paragraphs >= 2 ? <CheckCircle2 size={15}/> : <AlertCircle size={15}/>}</span><span><strong>Paragraph structure</strong><small>{paragraphs === 0 ? 'Add a description to begin' : paragraphs === 1 ? 'One paragraph detected' : `${paragraphs} paragraphs detected`}</small></span></div>
        <div><span className={hasCallToAction ? 'check-pass' : 'check-note'}>{hasCallToAction ? <CheckCircle2 size={15}/> : <AlertCircle size={15}/>}</span><span><strong>Call to action</strong><small>{hasCallToAction ? 'A common action phrase was found' : 'Consider whether a next step is useful'}</small></span></div>
        <div><span className="check-pass"><CheckCircle2 size={15}/></span><span><strong>Links and hashtags</strong><small>{links.length} links · {hashtags.length} hashtags detected</small></span></div>
      </div>
    </div>
    <p className="compare-disclaimer">Your draft is saved only in this browser's local storage. It is not sent to CreatorIQ or YouTube, and it never changes a published video. Counts and structure checks are writing aids—not SEO scores or predictions of performance.</p>
  </section>;
}



type ChannelGoals = { subscribers: string; views: string; videos: string };
function ChannelMilestoneTracker({ channel }: { channel: ChannelAnalytics }) {
  const storageKey = `creatoriq.channelGoals.${channel.channelId}`;
  const [goals, setGoals] = useState<ChannelGoals>(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) return { subscribers: '', views: '', videos: '', ...(JSON.parse(saved) as Partial<ChannelGoals>) };
    } catch { /* Goals remain editable for this session if storage is unavailable. */ }
    return { subscribers: '', views: '', videos: '' };
  });

  useEffect(() => {
    try { window.localStorage.setItem(storageKey, JSON.stringify(goals)); }
    catch { /* Storage restrictions must not block goal tracking. */ }
  }, [storageKey, goals]);

  const metrics = [
    { key: 'subscribers' as const, label: 'Subscribers', current: channel.subscribers, icon: Users, available: channel.subscribers != null },
    { key: 'views' as const, label: 'Total channel views', current: channel.views, icon: Eye, available: true },
    { key: 'videos' as const, label: 'Published videos', current: channel.videos, icon: Video, available: true },
  ];

  function updateGoal(key: keyof ChannelGoals, value: string) {
    setGoals(previous => ({ ...previous, [key]: value.replace(/[^0-9]/g, '').slice(0, 16) }));
  }

  return <section className="glass-panel milestone-panel">
    <div className="section-heading">
      <div><span className="section-kicker">05 / CHANNEL GROWTH</span><h3>Channel Milestone Tracker</h3><p className="muted-copy">Set your own targets and track progress against the latest public channel totals.</p></div>
      <span className="section-note">PERSONAL GOALS</span>
    </div>
    <div className="milestone-grid">
      {metrics.map(metric => {
        const target = Number(goals[metric.key]);
        const hasGoal = goals[metric.key].trim() !== '' && Number.isSafeInteger(target) && target > 0;
        const current = metric.current ?? 0;
        const progress = hasGoal && metric.available ? Math.min(100, (current / target) * 100) : 0;
        const remaining = hasGoal && metric.available ? Math.max(0, target - current) : null;
        const achieved = hasGoal && metric.available && current >= target;
        const Icon = metric.icon;
        return <article className="milestone-card" key={metric.key}>
          <div className="milestone-card-heading"><span className="milestone-icon"><Icon size={16}/></span><strong>{metric.label}</strong></div>
          <div className="milestone-current"><span>Current</span><strong>{metric.available ? formatNumber(metric.current) : 'Hidden by channel'}</strong></div>
          <label className="milestone-input-label" htmlFor={`milestone-${metric.key}`}>Your target</label>
          <input id={`milestone-${metric.key}`} className="milestone-input" type="number" min="1" max="9007199254740991" step="1" inputMode="numeric" value={goals[metric.key]} onChange={event => updateGoal(metric.key, event.target.value)} placeholder="Enter a goal" />
          {hasGoal && metric.available ? <>
            <div className="milestone-progress-meta"><span>{formatNumber(current)} of {formatNumber(target)}</span><strong>{progress.toFixed(1)}%</strong></div>
            <div className="milestone-progress-track"><span style={{ width: `${progress}%` }}/></div>
            <p className={achieved ? 'milestone-status is-achieved' : 'milestone-status'}>{achieved ? 'Milestone reached!' : `${formatNumber(remaining)} to go`}</p>
          </> : <p className="milestone-status">{!metric.available ? 'Subscriber count is not public for this channel.' : 'Add a target to see your progress.'}</p>}
        </article>;
      })}
    </div>
    <div className="milestone-footer"><p className="compare-disclaimer">Goals are private to this browser and saved separately for each channel. Progress uses the latest public totals returned by YouTube; it does not estimate growth speed or predict when a goal will be reached.</p><button type="button" className="export-button" onClick={() => setGoals({ subscribers: '', views: '', videos: '' })} disabled={!goals.subscribers && !goals.views && !goals.videos}><Trash2 size={13}/> Clear goals</button></div>
  </section>;
}


function EngagementBreakdownAnalyzer({ channel }: { channel: ChannelAnalytics }) {
  const eligible = channel.recentVideos.filter(video => video.views > 0 && (video.likes != null || video.comments != null));
  const likeSample = eligible.filter(video => video.likes != null);
  const commentSample = eligible.filter(video => video.comments != null);
  const completeSample = eligible.filter(video => video.likes != null && video.comments != null);
  const likeViews = likeSample.reduce((sum, video) => sum + video.views, 0);
  const commentViews = commentSample.reduce((sum, video) => sum + video.views, 0);
  const completeViews = completeSample.reduce((sum, video) => sum + video.views, 0);
  const totalLikes = likeSample.reduce((sum, video) => sum + (video.likes ?? 0), 0);
  const totalComments = commentSample.reduce((sum, video) => sum + (video.comments ?? 0), 0);
  const likeRate = likeViews > 0 ? totalLikes / likeViews * 1000 : null;
  const commentRate = commentViews > 0 ? totalComments / commentViews * 1000 : null;
  const combinedRate = completeViews > 0
    ? completeSample.reduce((sum, video) => sum + (video.likes ?? 0) + (video.comments ?? 0), 0) / completeViews * 1000
    : null;
  const ranked = [...completeSample].map(video => ({
    ...video,
    likeRate: (video.likes ?? 0) / video.views * 1000,
    commentRate: (video.comments ?? 0) / video.views * 1000,
    interactionRate: ((video.likes ?? 0) + (video.comments ?? 0)) / video.views * 1000,
  })).sort((a, b) => b.interactionRate - a.interactionRate).slice(0, 5);
  const rateLabel = (value: number | null) => value == null ? '—' : value.toFixed(2);
  return <section className="glass-panel engagement-breakdown-panel">
    <div className="section-heading">
      <div><span className="section-kicker">06 / AUDIENCE RESPONSE</span><h3>Engagement Breakdown Analyzer</h3><p className="muted-copy">Compare likes and comments relative to views across the latest public uploads.</p></div>
      <span className="section-note">PER 1,000 VIEWS</span>
    </div>
    {eligible.length ? <>
      <div className="engagement-breakdown-summary">
        <article><span>Likes per 1,000 views</span><strong>{rateLabel(likeRate)}</strong><small>{likeSample.length} videos with visible like counts</small></article>
        <article><span>Comments per 1,000 views</span><strong>{rateLabel(commentRate)}</strong><small>{commentSample.length} videos with visible comment counts</small></article>
        <article><span>Combined interactions / 1,000</span><strong>{rateLabel(combinedRate)}</strong><small>{completeSample.length} videos with both metrics</small></article>
      </div>
      <div className="engagement-breakdown-table-wrap">
        <div className="engagement-breakdown-table-heading"><strong>Highest observed interaction rates</strong><span>Ranked only where both counts are available</span></div>
        {ranked.length ? <div className="engagement-breakdown-table">
          <div className="engagement-breakdown-row is-header"><span>Video</span><span>Views</span><span>Likes / 1k</span><span>Comments / 1k</span><span>Total / 1k</span></div>
          {ranked.map(video => <a className="engagement-breakdown-row" href={video.url} target="_blank" rel="noreferrer" key={video.videoId}>
            <span className="engagement-breakdown-video">{video.thumbnail ? <img src={video.thumbnail} alt="" /> : <span className="engagement-breakdown-thumb"><Video size={15}/></span>}<strong>{video.title}</strong></span>
            <span>{formatNumber(video.views)}</span><span>{video.likeRate.toFixed(2)}</span><span>{video.commentRate.toFixed(2)}</span><strong>{video.interactionRate.toFixed(2)}</strong>
          </a>)}
        </div> : <div className="history-empty"><Activity size={20}/><strong>Not enough complete engagement data to rank videos.</strong><span>Likes and comments must both be publicly available.</span></div>}
      </div>
      <p className="compare-disclaimer">Rates are weighted by views within each metric's available sample. Hidden likes or comments are excluded rather than treated as zero. These are public lifetime counts, not private YouTube Analytics metrics, and do not adjust for video age, impressions, or audience size.</p>
    </> : <div className="history-empty"><Activity size={22}/><strong>Engagement data is not available for this sample.</strong><span>Videos need at least one visible interaction count and a non-zero view count.</span></div>}
  </section>;
}




function ChannelHealthScore({ channel, snapshots }: { channel: ChannelAnalytics; snapshots: ChannelSnapshot[] }) {
  const scorecard = useMemo(() => {
    const dated = channel.recentVideos
      .filter(video => video.publishedAt && Number.isFinite(new Date(video.publishedAt).getTime()))
      .map(video => new Date(video.publishedAt!).getTime())
      .sort((a, b) => b - a);
    const now = Date.now();
    const ageDays = dated.length ? Math.max(0, (now - dated[0]) / 86400000) : null;
    const activityScore = ageDays == null ? 0 : ageDays <= 30 ? 25 : ageDays <= 90 ? 19 : ageDays <= 180 ? 12 : 5;
    const gaps = dated.slice(0, -1).map((date, index) => (date - dated[index + 1]) / 86400000).filter(gap => gap >= 0);
    let consistencyScore = 0;
    let consistencyDetail = 'Need at least two dated uploads to assess cadence.';
    if (gaps.length >= 3) {
      const sorted = [...gaps].sort((a, b) => a - b);
      const medianGap = sorted.length % 2 ? sorted[Math.floor(sorted.length / 2)] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      const deviations = gaps.map(gap => Math.abs(gap - medianGap)).sort((a, b) => a - b);
      const mad = deviations.length % 2 ? deviations[Math.floor(deviations.length / 2)] : (deviations[deviations.length / 2 - 1] + deviations[deviations.length / 2]) / 2;
      const variability = medianGap > 0 ? mad / medianGap : mad === 0 ? 0 : 1;
      consistencyScore = variability <= 0.35 ? 25 : variability <= 0.7 ? 20 : variability <= 1.2 ? 14 : 8;
      consistencyDetail = 'Median gap ' + Math.round(medianGap) + ' days; cadence variation ' + Math.round(variability * 100) + '%.';
    } else if (gaps.length) {
      consistencyScore = 10;
      consistencyDetail = 'Only ' + gaps.length + ' interval available; more dated uploads will improve this estimate.';
    }
    const profileFields = [Boolean(channel.description.trim()), Boolean(channel.customUrl?.trim()), Boolean(channel.thumbnail), Boolean(channel.country?.trim())];
    const profileScore = profileFields.filter(Boolean).length * 5;
    const interactionVisible = channel.recentVideos.filter(video => video.likes != null || video.comments != null).length;
    const interactionCoverage = channel.recentVideos.length ? interactionVisible / channel.recentVideos.length : 0;
    const engagementScore = interactionCoverage >= 0.8 ? 15 : interactionCoverage >= 0.5 ? 11 : interactionCoverage > 0 ? 6 : 0;
    const historyScore = snapshots.length >= 6 ? 15 : snapshots.length >= 3 ? 10 : snapshots.length >= 2 ? 6 : snapshots.length === 1 ? 3 : 0;
    const items = [
      { label: 'Recent channel activity', score: activityScore, max: 25, detail: ageDays == null ? 'No recent upload dates available.' : ageDays < 1 ? 'Latest dated upload is less than a day old.' : 'Latest dated upload was ' + Math.floor(ageDays) + ' days ago.' },
      { label: 'Publishing consistency', score: consistencyScore, max: 25, detail: consistencyDetail },
      { label: 'Public profile completeness', score: profileScore, max: 20, detail: profileFields.filter(Boolean).length + ' of 4 public profile fields are available.' },
      { label: 'Engagement data visibility', score: engagementScore, max: 15, detail: interactionVisible + ' of ' + channel.recentVideos.length + ' sampled videos expose likes or comments.' },
      { label: 'Historical tracking', score: historyScore, max: 15, detail: snapshots.length + ' saved channel snapshots recorded in this browser.' },
    ];
    const total = items.reduce((sum, item) => sum + item.score, 0);
    const label = total >= 80 ? 'Strong data readiness' : total >= 60 ? 'Good foundation' : total >= 40 ? 'Room to improve' : 'Limited public signals';
    return { total, label, items };
  }, [channel, snapshots]);
  const nextStep = [...scorecard.items].sort((a, b) => (b.max - b.score) - (a.max - a.score))[0];
  return <section className="glass-panel health-score-panel">
    <div className="section-heading">
      <div><span className="section-kicker">08 / CHANNEL OVERVIEW</span><h3>Channel Health Score</h3><p className="muted-copy">A transparent readiness snapshot from public channel data and locally saved history.</p></div>
      <span className="section-note">CREATORIQ INDICATOR</span>
    </div>
    <div className="health-score-layout">
      <div className="health-score-orb" style={{ '--health-progress': scorecard.total * 3.6 + 'deg' } as React.CSSProperties}>
        <div><strong>{scorecard.total}</strong><span>out of 100</span></div>
      </div>
      <div className="health-score-overview"><span className="health-score-label">{scorecard.label}</span><h4>Public channel readiness</h4><p>This score measures how complete and analyzable the available public signals are. It is not a rating of creator quality, audience satisfaction, or future growth.</p><div className="health-score-next"><span>Biggest improvement opportunity</span><strong>{nextStep.label}</strong><small>{nextStep.max - nextStep.score} possible points from this category</small></div></div>
    </div>
    <div className="health-score-breakdown">
      {scorecard.items.map(item => <article key={item.label}>
        <div className="health-score-item-heading"><strong>{item.label}</strong><b>{item.score}<span> / {item.max}</span></b></div>
        <div className="health-score-track"><span style={{ width: (item.score / item.max * 100) + '%' }}/></div>
        <p>{item.detail}</p>
      </article>)}
    </div>
    <p className="compare-disclaimer">Scoring uses only available public channel metadata, recent upload dates, visible interaction counts, and snapshots saved in this browser. Hidden likes/comments are treated as unavailable—not zero performance. Cadence is estimated from the limited recent upload sample. This is a CreatorIQ heuristic, not an official YouTube metric or recommendation.</p>
  </section>;
}


function ContentStrategyAnalyzer({ channel }: { channel: ChannelAnalytics }) {
  const analysis = useMemo(() => {
    const stopWords = new Set([
      'about','after','again','also','been','before','being','best','could','from','have','here','into','just','more','most','over','some','than','that','their','there','these','they','this','those','through','under','very','what','when','where','which','while','with','would','your','you','the','and','for','are','was','were','will','how','why','who','not','but','out','all','new','one','our','its','get','has','his','her','she','him','can','day','video','videos','part','episode'
    ]);
    const groups = new Map<string, { videos: RecentVideo[] }>();
    channel.recentVideos.forEach(video => {
      const words = video.title.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
      const phrases = new Set<string>();
      for (const size of [2, 3]) {
        for (let index = 0; index <= words.length - size; index += 1) {
          const chunk = words.slice(index, index + size);
          if (chunk.some(word => word.length < 3 || stopWords.has(word) || /^\d+$/.test(word))) continue;
          phrases.add(chunk.join(' '));
        }
      }
      phrases.forEach(phrase => {
        const item = groups.get(phrase) ?? { videos: [] };
        item.videos.push(video);
        groups.set(phrase, item);
      });
    });
    const median = (values: number[]) => {
      if (!values.length) return 0;
      const sorted = [...values].sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    };
    const sampleMedian = median(channel.recentVideos.map(video => video.views));
    const rows = [...groups.entries()]
      .filter(([, item]) => item.videos.length >= 2)
      .map(([phrase, item]) => {
        const views = item.videos.map(video => video.views);
        const medianViews = median(views);
        const interactionVideos = item.videos.filter(video => video.views > 0 && video.likes != null && video.comments != null);
        const interactionViews = interactionVideos.reduce((sum, video) => sum + video.views, 0);
        const interactions = interactionVideos.reduce((sum, video) => sum + (video.likes ?? 0) + (video.comments ?? 0), 0);
        const interactionRate = interactionViews > 0 ? interactions / interactionViews * 1000 : null;
        const relative = sampleMedian > 0 ? medianViews / sampleMedian : null;
        return { phrase, count: item.videos.length, medianViews, relative, interactionRate, videos: item.videos };
      })
      .sort((left, right) => right.medianViews - left.medianViews || right.count - left.count)
      .slice(0, 8);
    return { rows, sampleMedian, sampleSize: channel.recentVideos.length, phraseCount: groups.size };
  }, [channel]);
  const classification = (relative: number | null) => {
    if (relative == null) return { label: 'Not comparable', action: 'Collect more public view data' };
    if (relative >= 1.2) return { label: 'Above sample median', action: 'Explore a fresh follow-up angle' };
    if (relative <= 0.8) return { label: 'Below sample median', action: 'Retest the framing before repeating' };
    return { label: 'Near sample median', action: 'Keep as a balanced content pillar' };
  };
  return <section className="glass-panel content-strategy-panel">
    <div className="section-heading">
      <div><span className="section-kicker">07 / CONTENT INTELLIGENCE</span><h3>Content Strategy Analyzer</h3><p className="muted-copy">Find recurring title phrases and compare their typical public view counts.</p></div>
      <span className="section-note">PHRASE PERFORMANCE</span>
    </div>
    <div className="content-strategy-summary">
      <article><span>Recent uploads sampled</span><strong>{analysis.sampleSize}</strong><small>Returned by the public YouTube API</small></article>
      <article><span>Repeated phrases found</span><strong>{analysis.rows.length}</strong><small>Two or more matching uploads</small></article>
      <article><span>Sample median views</span><strong>{formatNumber(analysis.sampleMedian)}</strong><small>Baseline across returned uploads</small></article>
    </div>
    {analysis.rows.length ? <div className="content-strategy-list">
      {analysis.rows.map(row => {
        const signal = classification(row.relative);
        return <article className="content-strategy-row" key={row.phrase}>
          <div className="content-strategy-main">
            <div><strong>{row.phrase}</strong><span>{row.count} matching uploads</span></div>
            <div className="content-strategy-metrics">
              <span><small>Median views</small><b>{formatNumber(row.medianViews)}</b></span>
              <span><small>vs. sample median</small><b>{row.relative == null ? '—' : row.relative.toFixed(2) + '×'}</b></span>
              <span><small>Interactions / 1k views</small><b>{row.interactionRate == null ? '—' : row.interactionRate.toFixed(2)}</b></span>
            </div>
          </div>
          <div className="content-strategy-signal"><span>{signal.label}</span><small>{signal.action}</small></div>
          <div className="content-strategy-sources">{row.videos.slice(0, 3).map(video => <a href={video.url} target="_blank" rel="noreferrer" key={video.videoId}>{video.title}<ExternalLink size={11}/></a>)}</div>
        </article>;
      })}
    </div> : <div className="history-empty"><Activity size={22}/><strong>Not enough repeated phrases yet.</strong><span>Phrase comparisons appear when at least two recent titles share a meaningful two- or three-word phrase.</span></div>}
    <p className="compare-disclaimer">This analyzer uses title phrases as a lightweight topic proxy—not transcripts, semantic understanding, search demand, or audience intent. Median views are current lifetime counts and are not adjusted for video age. Results describe this limited recent sample and do not prove that a phrase caused higher performance.</p>
  </section>;
}



type CalendarStatus = 'idea' | 'planned' | 'published';
type CalendarFormat = 'Long-form' | 'Shorts' | 'Live';
type CalendarEntry = { id: string; title: string; date: string; status: CalendarStatus; format: CalendarFormat; notes: string };

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}


function VideoGrowthPerformanceAnalyzer({ channel }: { channel: ChannelAnalytics }) {
  const analyzed = channel.recentVideos.flatMap(video => {
    if (!video.publishedAt) return [];
    const published = new Date(video.publishedAt).getTime();
    if (!Number.isFinite(published) || published > Date.now()) return [];
    const ageDays = Math.max(1, (Date.now() - published) / 86400000);
    return [{ ...video, ageDays, viewsPerDay: video.views / ageDays }];
  });
  const rates = analyzed.map(video => video.viewsPerDay).sort((a, b) => a - b);
  const middle = Math.floor(rates.length / 2);
  const medianRate = rates.length ? (rates.length % 2 ? rates[middle] : (rates[middle - 1] + rates[middle]) / 2) : 0;
  const ranked = [...analyzed].sort((a, b) => b.viewsPerDay - a.viewsPerDay);
  const averageRate = analyzed.length ? analyzed.reduce((sum, video) => sum + video.viewsPerDay, 0) / analyzed.length : 0;
  const fmt = (value: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);
  const rows = (videos: typeof ranked, label: string) => <div className="video-growth-list">
    <div className="video-growth-list-heading"><strong>{label}</strong><span>Lifetime views divided by elapsed days</span></div>
    {videos.map(video => <a className="video-growth-row" href={video.url} target="_blank" rel="noreferrer" key={video.videoId}>
      {video.thumbnail ? <img src={video.thumbnail} alt=""/> : <span className="video-growth-thumb"><Video size={16}/></span>}
      <span className="video-growth-copy"><strong>{video.title}</strong><small>{formatNumber(video.views)} views · {Math.floor(video.ageDays)} days since upload</small></span>
      <span className="video-growth-rate"><strong>{fmt(video.viewsPerDay)}</strong><small>views/day</small></span>
      <span className="video-growth-relative">{medianRate > 0 ? (video.viewsPerDay / medianRate).toFixed(1) + '× median' : '—'}</span>
    </a>)}
  </div>;
  return <section className="glass-panel video-growth-panel">
    <div className="section-heading"><div><span className="section-kicker">07 / VIDEO LIFECYCLE ANALYSIS</span><h3>Video Growth &amp; Performance Analyzer</h3><p className="muted-copy">Compare public lifetime views against upload age to reduce the bias toward older videos.</p></div><span className="section-note">AGE-ADJUSTED SAMPLE</span></div>
    {analyzed.length ? <>
      <div className="video-growth-summary">
        <article><span>Analyzed uploads</span><strong>{analyzed.length}</strong><small>With a valid published date</small></article>
        <article><span>Median lifetime views / day</span><strong>{fmt(medianRate)}</strong><small>Middle rate in this returned sample</small></article>
        <article><span>Average lifetime views / day</span><strong>{fmt(averageRate)}</strong><small>Mean across analyzed uploads</small></article>
      </div>
      <div className="video-growth-columns">{rows(ranked.slice(0, 5), 'Highest age-adjusted rate')}{rows([...ranked].reverse().slice(0, 5), 'Lowest age-adjusted rate')}</div>
      <p className="compare-disclaimer">Views per day is a lifetime average (current public views divided by elapsed days), not measured daily growth or a prediction. It does not account for impressions, retention, promotion, audience size, or changes in view velocity. Results cover only the latest videos returned by YouTube.</p>
    </> : <div className="history-empty"><Activity size={22}/><strong>No videos with usable upload dates are available.</strong><span>Refresh the channel data or try another channel.</span></div>}
  </section>;
}


function SmartContentCalendar() {
  const [entries, setEntries] = useState<CalendarEntry[]>(() => {
    try {
      const saved = window.localStorage.getItem('creatoriq.contentCalendar.v1');
      return saved ? JSON.parse(saved) as CalendarEntry[] : [];
    } catch { return []; }
  });
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()));
  const [draft, setDraft] = useState({ title: '', date: localDateKey(new Date()), status: 'planned' as CalendarStatus, format: 'Long-form' as CalendarFormat, notes: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    try { window.localStorage.setItem('creatoriq.contentCalendar.v1', JSON.stringify(entries)); }
    catch { /* Calendar remains usable for this session if browser storage is unavailable. */ }
  }, [entries]);

  useEffect(() => {
    const syncCalendar = () => {
      try {
        const saved = window.localStorage.getItem('creatoriq.contentCalendar.v1');
        if (saved) setEntries(JSON.parse(saved) as CalendarEntry[]);
      } catch { /* Ignore malformed or unavailable browser storage. */ }
    };
    window.addEventListener('creatoriq-calendar-update', syncCalendar);
    return () => window.removeEventListener('creatoriq-calendar-update', syncCalendar);
  }, []);

  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, [month]);

  const selectedEntries = entries.filter(entry => entry.date === selectedDate).sort((a, b) => a.title.localeCompare(b.title));
  const monthEntries = entries.filter(entry => entry.date.slice(0, 7) === localDateKey(month).slice(0, 7));
  const upcoming = entries.filter(entry => entry.date >= localDateKey(new Date()) && entry.status !== 'published')
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);

  const openNew = () => {
    setEditingId(null);
    setDraft({ title: '', date: selectedDate, status: 'planned', format: 'Long-form', notes: '' });
    setFormOpen(true);
  };
  const editEntry = (entry: CalendarEntry) => {
    setEditingId(entry.id);
    setDraft({ title: entry.title, date: entry.date, status: entry.status, format: entry.format, notes: entry.notes });
    setFormOpen(true);
  };
  const saveEntry = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title || !draft.date) return;
    if (editingId) {
      setEntries(previous => previous.map(entry => entry.id === editingId ? { ...entry, ...draft, title } : entry));
    } else {
      setEntries(previous => [...previous, { ...draft, title, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8) }]);
    }
    setSelectedDate(draft.date);
    const parsed = new Date(draft.date + 'T12:00:00');
    setMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    setFormOpen(false);
    setEditingId(null);
  };
  const deleteEntry = (id: string) => setEntries(previous => previous.filter(entry => entry.id !== id));
  const statusLabel = (status: CalendarStatus) => status === 'idea' ? 'Idea' : status === 'planned' ? 'Planned' : 'Published';

  return <section className="glass-panel smart-calendar-panel">
    <div className="section-heading">
      <div><span className="section-kicker">CREATOR WORKSPACE</span><h3>Smart Content Calendar</h3><p className="muted-copy">Plan ideas, schedule uploads, and track what has been published.</p></div>
      <button type="button" className="calendar-add-button" onClick={openNew}><Plus size={15}/> Add content</button>
    </div>
    <div className="calendar-summary">
      <article><span>This month</span><strong>{monthEntries.length}</strong><small>content items</small></article>
      <article><span>Ideas</span><strong>{monthEntries.filter(item => item.status === 'idea').length}</strong><small>to develop</small></article>
      <article><span>Planned</span><strong>{monthEntries.filter(item => item.status === 'planned').length}</strong><small>scheduled uploads</small></article>
      <article><span>Published</span><strong>{monthEntries.filter(item => item.status === 'published').length}</strong><small>completed</small></article>
    </div>
    <div className="calendar-workspace">
      <div className="calendar-main">
        <div className="calendar-month-heading">
          <div><strong>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</strong><span>Choose a day to view or add content</span></div>
          <div className="calendar-nav">
            <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={17}/></button>
            <button type="button" onClick={() => { const now = new Date(); setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelectedDate(localDateKey(now)); }}>Today</button>
            <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={17}/></button>
          </div>
        </div>
        <div className="calendar-grid" role="grid" aria-label="Content calendar">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <div className="calendar-weekday" role="columnheader" key={day}>{day}</div>)}
          {calendarDays.map(day => {
            const key = localDateKey(day);
            const dayItems = entries.filter(entry => entry.date === key);
            const inMonth = day.getMonth() === month.getMonth();
            return <button type="button" role="gridcell" aria-label={day.toLocaleDateString() + ', ' + dayItems.length + ' content items'} aria-selected={selectedDate === key} className={'calendar-day' + (inMonth ? '' : ' is-outside') + (selectedDate === key ? ' is-selected' : '') + (key === localDateKey(new Date()) ? ' is-today' : '')} key={key} onClick={() => { setSelectedDate(key); setFormOpen(false); }}>
              <span>{day.getDate()}</span>
              {dayItems.length > 0 && <div className="calendar-dots">{dayItems.slice(0, 3).map(item => <i key={item.id} className={'calendar-dot status-' + item.status}/>)}</div>}
              {dayItems.length > 0 && <small>{dayItems.length}</small>}
            </button>;
          })}
        </div>
        <div className="calendar-legend"><span><i className="calendar-dot status-idea"/> Idea</span><span><i className="calendar-dot status-planned"/> Planned</span><span><i className="calendar-dot status-published"/> Published</span></div>
      </div>
      <aside className="calendar-day-panel">
        <div className="calendar-day-title"><span className="section-kicker">SELECTED DAY</span><strong>{new Date(selectedDate + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</strong></div>
        {selectedEntries.length ? <div className="calendar-entry-list">{selectedEntries.map(entry => <article className="calendar-entry" key={entry.id}>
          <div className="calendar-entry-top"><span className={'calendar-status status-' + entry.status}>{statusLabel(entry.status)}</span><span>{entry.format}</span></div>
          <strong>{entry.title}</strong>
          {entry.notes && <p>{entry.notes}</p>}
          <div className="calendar-entry-actions"><button type="button" onClick={() => editEntry(entry)}><Pencil size={12}/> Edit</button><button type="button" onClick={() => deleteEntry(entry.id)}><Trash2 size={12}/> Delete</button></div>
        </article>)}</div> : <div className="calendar-empty"><CalendarDays size={20}/><strong>No content planned</strong><span>Add an idea or schedule an upload for this day.</span></div>}
        <button type="button" className="calendar-add-day" onClick={openNew}><Plus size={14}/> Add to this day</button>
      </aside>
    </div>
    {formOpen && <form className="calendar-editor" onSubmit={saveEntry}>
      <div className="calendar-editor-heading"><div><span className="section-kicker">{editingId ? 'UPDATE CONTENT' : 'NEW CONTENT'}</span><strong>{editingId ? 'Edit calendar item' : 'Plan your next upload'}</strong></div><button type="button" aria-label="Close editor" onClick={() => setFormOpen(false)}><X size={17}/></button></div>
      <label>Content title<input autoFocus required maxLength={120} value={draft.title} onChange={event => setDraft(previous => ({ ...previous, title: event.target.value }))} placeholder="e.g. 5 lessons I learned this month"/></label>
      <div className="calendar-form-grid">
        <label>Publish date<input required type="date" value={draft.date} onChange={event => setDraft(previous => ({ ...previous, date: event.target.value }))}/></label>
        <label>Format<select value={draft.format} onChange={event => setDraft(previous => ({ ...previous, format: event.target.value as CalendarFormat }))}><option>Long-form</option><option>Shorts</option><option>Live</option></select></label>
        <label>Status<select value={draft.status} onChange={event => setDraft(previous => ({ ...previous, status: event.target.value as CalendarStatus }))}><option value="idea">Idea</option><option value="planned">Planned</option><option value="published">Published</option></select></label>
      </div>
      <label>Notes (optional)<textarea rows={2} maxLength={500} value={draft.notes} onChange={event => setDraft(previous => ({ ...previous, notes: event.target.value }))} placeholder="Outline, links, reminders, or production notes…"/></label>
      <div className="calendar-editor-actions"><button type="button" className="calendar-cancel" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="calendar-save"><Save size={14}/> {editingId ? 'Save changes' : 'Save content'}</button></div>
    </form>}
    <div className="calendar-upcoming">
      <div><span className="section-kicker">COMING UP</span><strong>Next planned content</strong></div>
      {upcoming.length ? upcoming.map(entry => <button type="button" key={entry.id} onClick={() => { setSelectedDate(entry.date); const d = new Date(entry.date + 'T12:00:00'); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>
        <span>{new Date(entry.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><strong>{entry.title}</strong><small>{entry.format} · {statusLabel(entry.status)}</small>
      </button>) : <p>No upcoming ideas or planned uploads yet.</p>}
    </div>
    <p className="compare-disclaimer">Your calendar is saved in this browser only. It is not synced across devices, uploaded to CreatorIQ, or published to YouTube. Calendar status and dates are planning tools, not YouTube scheduling controls.</p>
  </section>;
}




function VideoIdeaGenerator({ channel }: { channel: ChannelAnalytics }) {
  const [format, setFormat] = useState<CalendarFormat>('Long-form');
  const [angle, setAngle] = useState('Educational');
  const [topic, setTopic] = useState('auto');
  const [refresh, setRefresh] = useState(0);
  const [savedId, setSavedId] = useState<string | null>(null);

  const topics = useMemo(() => {
    const stop = new Set(['about','after','again','also','been','best','better','between','could','does','dont','from','have','here','into','just','more','most','myself','never','only','other','over','really','should','some','than','that','their','them','then','there','these','they','this','through','tips','very','what','when','where','which','while','with','would','your','youtube','video','videos','channel','shorts','how','why','the','and','for','you','are','was','will','can','not','all','new','one','get','make','made','day','days','part']);
    const counts = new Map<string, number>();
    channel.recentVideos.forEach(video => {
      const words = video.title.toLowerCase().replace(/[^a-z0-9\\s]/g, ' ').split(/\\s+/).filter(word => word.length > 3 && !stop.has(word));
      words.forEach(word => counts.set(word, (counts.get(word) ?? 0) + 1));
    });
    const repeated = [...counts.entries()].filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]).map(([word]) => word);
    const unique = [...new Set([...repeated, ...[...counts.entries()].sort((a,b) => b[1]-a[1]).map(([word]) => word)])];
    return unique.slice(0, 8).map(word => word.charAt(0).toUpperCase() + word.slice(1));
  }, [channel.recentVideos]);

  const selectedTopic = topic === 'auto' ? (topics[refresh % Math.max(1, topics.length)] ?? channel.title) : topic;
  const ideas = useMemo(() => {
    const subject = selectedTopic || channel.title;
    const templates = angle === 'Story'
      ? ['The story behind ' + subject + ' — what really happened', 'I almost gave up on ' + subject + ' until this happened', 'What ' + subject + ' taught me about starting over', 'The biggest lesson I learned from ' + subject]
      : angle === 'Challenge'
      ? ['I tried ' + subject + ' for 7 days — here are the results', 'Can I improve ' + subject + ' in one week?', 'I tested 3 ways to approach ' + subject, 'The 30-day ' + subject + ' challenge: honest results']
      : angle === 'Curiosity'
      ? ['The truth about ' + subject + ' nobody explains', '5 surprising things about ' + subject, 'What most people get wrong about ' + subject, 'I wish I knew this before ' + subject]
      : ['A beginner’s guide to ' + subject, '5 practical ways to improve ' + subject, subject + ': 7 mistakes to avoid, ' + 'What actually works for ' + subject + ' in 2027'];
    const shortTemplates = ['Stop doing this with ' + subject, 'One ' + subject + ' tip you can use today', 'The biggest ' + subject + ' mistake', 'Try this before you give up on ' + subject, 'Nobody tells beginners this about ' + subject];
    const titles = format === 'Shorts' ? shortTemplates : format === 'Live' ? ['Let’s talk about ' + subject + ' — live Q&A', 'Answering your biggest questions about ' + subject, 'Behind the scenes: ' + subject] : templates;
    return titles.map((title, index) => ({
      title,
      hook: format === 'Shorts' ? 'Open with the key insight in the first 2 seconds, then show one example.' : angle === 'Story' ? 'Start with a specific moment, explain the turning point, and end with the lesson.' : angle === 'Challenge' ? 'Set a clear goal, show the process, and share an honest result.' : 'Lead with the viewer problem, give concrete steps, and support each point with an example.',
      index,
    }));
  }, [selectedTopic, angle, format, channel.title, refresh]);

  const saveToCalendar = (title: string, id: string) => {
    try {
      const saved = window.localStorage.getItem('creatoriq.contentCalendar.v1');
      const entries = saved ? JSON.parse(saved) as CalendarEntry[] : [];
      const duplicate = entries.some(entry => entry.title.toLowerCase() === title.toLowerCase() && entry.status !== 'published');
      if (duplicate) { setSavedId('duplicate-' + id); return; }
      const date = new Date();
      date.setDate(date.getDate() + 7);
      entries.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        title, date: localDateKey(date), status: 'idea', format, notes: 'Generated from channel title patterns. Refine the hook and outline before production.',
      });
      window.localStorage.setItem('creatoriq.contentCalendar.v1', JSON.stringify(entries));
      window.dispatchEvent(new Event('creatoriq-calendar-update'));
      setSavedId(id);
    } catch { setSavedId('storage-error'); }
  };

  return <section className="glass-panel idea-generator-panel">
    <div className="section-heading">
      <div><span className="section-kicker">CREATOR WORKSPACE</span><h3>Video Idea Generator</h3><p className="muted-copy">Turn your channel’s recurring title topics into fresh video concepts.</p></div>
      <span className="idea-generator-icon"><Sparkles size={19}/></span>
    </div>
    <div className="idea-generator-controls">
      <label>Topic<select value={topic} onChange={event => { setTopic(event.target.value); setSavedId(null); }}><option value="auto">Use channel topics automatically</option>{topics.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <label>Content format<select value={format} onChange={event => { setFormat(event.target.value as CalendarFormat); setSavedId(null); }}><option>Long-form</option><option>Shorts</option><option>Live</option></select></label>
      <label>Creative angle<select value={angle} onChange={event => { setAngle(event.target.value); setSavedId(null); }}><option>Educational</option><option>Story</option><option>Challenge</option><option>Curiosity</option></select></label>
      <button type="button" onClick={() => { setRefresh(value => value + 1); setSavedId(null); }}><Sparkles size={14}/> Refresh ideas</button>
    </div>
    <div className="idea-source-note"><Lightbulb size={14}/><span>{topics.length ? 'Topic suggestions are derived from words in ' + channel.recentVideos.length + ' recent public video titles.' : 'No clear repeated topics found; suggestions use your channel name as a starting point.'}</span></div>
    <div className="idea-generator-grid">{ideas.map(idea => <article className="generated-idea-card" key={idea.index + '-' + idea.title}>
      <span className="idea-number">IDEA 0{idea.index + 1}</span><strong>{idea.title}</strong><p>{idea.hook}</p>
      <div className="generated-idea-actions">
        <button type="button" onClick={() => { void navigator.clipboard?.writeText(idea.title); setSavedId('copied-' + idea.index); }}><Copy size={12}/> {savedId === 'copied-' + idea.index ? 'Copied' : 'Copy title'}</button>
        <button type="button" onClick={() => saveToCalendar(idea.title, String(idea.index))}><Plus size={12}/> {savedId === String(idea.index) ? 'Saved to calendar' : 'Save idea'}</button>
      </div>
      {savedId === 'duplicate-' + idea.index && <small className="idea-feedback">This idea is already in your calendar.</small>}
    </article>)}</div>
    {savedId === 'storage-error' && <p className="idea-feedback">Browser storage is unavailable. Please check your browser privacy settings.</p>}
    <p className="compare-disclaimer">This is a transparent, template-based idea assistant—not a generative AI model. Topics are extracted from the limited recent public video-title sample; it does not analyze transcripts, search volume, audience demographics, or predict performance. Refine each idea with your own research and creative judgment.</p>
  </section>;
}




function TitlePatternAnalyzer({ channel }: { channel: ChannelAnalytics }) {
  const analysis = useMemo(() => {
    const groups = [
      { key: 'question', label: 'Question-led', detail: 'Titles that contain a question mark', test: (title: string) => /\?/.test(title) },
      { key: 'number', label: 'Number-led', detail: 'Titles that contain a number', test: (title: string) => /\d/.test(title) },
      { key: 'bracket', label: 'Bracketed', detail: 'Titles using brackets or parentheses', test: (title: string) => /[\[\]()]/.test(title) },
      { key: 'colon', label: 'Colon or dash', detail: 'Titles structured with a colon or dash', test: (title: string) => /[:—–-]/.test(title) },
      { key: 'plain', label: 'No marker detected', detail: 'Titles without the patterns above', test: (title: string) => !(/[?]/.test(title) || /\d/.test(title) || /[\[\]()]/.test(title) || /[:—–-]/.test(title)) },
    ];
    const rows = groups.map(group => {
      const videos = channel.recentVideos.filter(video => group.test(video.title));
      const views = videos.map(video => video.views).sort((a, b) => a - b);
      const middle = Math.floor(views.length / 2);
      const medianViews = views.length
        ? (views.length % 2 ? views[middle] : (views[middle - 1] + views[middle]) / 2)
        : null;
      return { ...group, count: videos.length, medianViews };
    });
    const allViews = channel.recentVideos.map(video => video.views).sort((a, b) => a - b);
    const middle = Math.floor(allViews.length / 2);
    const sampleMedian = allViews.length
      ? (allViews.length % 2 ? allViews[middle] : (allViews[middle - 1] + allViews[middle]) / 2)
      : null;
    return { rows, sampleMedian, total: channel.recentVideos.length };
  }, [channel.recentVideos]);

  return <section className="glass-panel title-pattern-panel">
    <div className="section-heading">
      <div><span className="section-kicker">CONTENT INTELLIGENCE / TITLE STRUCTURE</span><h3>Title Pattern Analyzer</h3><p className="muted-copy">Explore how common title structures compare within this channel's recent upload sample.</p></div>
      <span className="section-note">{analysis.total} VIDEOS SAMPLED</span>
    </div>
    {analysis.total ? <div className="title-pattern-grid">
      {analysis.rows.map(row => {
        const difference = row.count >= 2 && row.medianViews != null && analysis.sampleMedian != null && analysis.sampleMedian > 0
          ? ((row.medianViews / analysis.sampleMedian) - 1) * 100
          : null;
        return <article className="title-pattern-card" key={row.key}>
          <div className="title-pattern-card-top"><strong>{row.label}</strong><span>{row.count} {row.count === 1 ? 'video' : 'videos'}</span></div>
          <p>{row.detail}</p>
          <div className="title-pattern-metric"><span>Median views</span><strong>{row.medianViews == null ? '—' : formatNumber(row.medianViews)}</strong></div>
          {difference == null
            ? <small className="title-pattern-note">Need at least two videos and a non-zero sample median for comparison.</small>
            : <small className={difference >= 0 ? 'title-pattern-delta is-positive' : 'title-pattern-delta is-negative'}>{difference >= 0 ? '+' : ''}{difference.toFixed(1)}% vs. recent sample median</small>}
        </article>;
      })}
    </div> : <div className="history-empty"><Activity size={22}/><strong>No recent titles are available.</strong><span>Load a channel with public recent uploads to analyze title structure.</span></div>}
    <p className="compare-disclaimer">Each video is assigned to one structural group using a simple rule priority: question mark, number, brackets, colon/dash, then no marker. Groups with fewer than two videos are shown but not compared. These are descriptive lifetime-view medians from up to 25 recent uploads—not evidence that a title pattern causes more views, and not adjusted for video age, topic, format, impressions, or promotion.</p>
  </section>;
}


function ObservedVideoGrowth({ channel, history }: { channel: ChannelAnalytics; history: Record<string, VideoObservation[]> }) {
  const rows = useMemo(() => channel.recentVideos.map(video => {
    const observations = [...(history[video.videoId] ?? [])]
      .filter(item => Number.isFinite(new Date(item.capturedAt).getTime()))
      .sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime());
    const previous = observations.length >= 2 ? observations[observations.length - 2] : null;
    const latest = observations.length ? observations[observations.length - 1] : null;
    const elapsedMs = previous && latest
      ? new Date(latest.capturedAt).getTime() - new Date(previous.capturedAt).getTime()
      : 0;
    const delta = previous && latest ? latest.views - previous.views : null;
    const days = elapsedMs > 0 ? elapsedMs / 86400000 : null;
    return { video, observations: observations.length, previous, latest, delta, days, perDay: delta != null && days != null ? delta / days : null };
  }), [channel.recentVideos, history]);
  const tracked = rows.filter(row => row.observations >= 2 && row.delta != null);
  const latestCapture = rows.reduce<string | null>((latest, row) => {
    const capturedAt = row.latest?.capturedAt ?? null;
    return capturedAt && (!latest || new Date(capturedAt).getTime() > new Date(latest).getTime()) ? capturedAt : latest;
  }, null);
  const exportRows = Object.entries(history).flatMap(([videoId, observations]) =>
    observations.map(item => [videoId, item.capturedAt, item.views, item.likes ?? '', item.comments ?? '']));
  return <section className="glass-panel observed-growth-panel">
    <div className="section-heading">
      <div><span className="section-kicker">VIDEO INTELLIGENCE / LOCAL SNAPSHOTS</span><h3>Observed Video Growth</h3><p className="muted-copy">See how public video counters changed between your successful channel lookups.</p></div>
      <span className="section-note">{tracked.length} VIDEOS WITH COMPARISONS</span>
    </div>
    <div className="observed-growth-summary">
      <article><span>Videos compared</span><strong>{tracked.length}</strong><small>At least two saved observations</small></article>
      <article><span>Latest capture</span><strong>{latestCapture ? formatDate(latestCapture) : '—'}</strong><small>Most recent saved lookup</small></article>
      <article><span>Saved observations</span><strong>{rows.reduce((sum, row) => sum + row.observations, 0)}</strong><small>For currently returned videos</small></article>
    </div>
    {rows.length ? <div className="observed-growth-list">
      {rows.map(({ video, observations, previous, latest, delta, days, perDay }) => <article className="observed-growth-row" key={video.videoId}>
        {video.thumbnail ? <img src={video.thumbnail} alt="" /> : <span className="observed-growth-thumb"><Video size={17}/></span>}
        <div className="observed-growth-copy"><a href={video.url} target="_blank" rel="noreferrer">{video.title}<ExternalLink size={11}/></a><small>{observations} saved {observations === 1 ? 'observation' : 'observations'}{previous && latest ? ` · ${formatDate(previous.capturedAt)} → ${formatDate(latest.capturedAt)}` : ' · Baseline recorded'}</small></div>
        <div className="observed-growth-values">
          <strong className={delta == null ? '' : delta > 0 ? 'is-positive' : delta < 0 ? 'is-negative' : ''}>{delta == null ? 'Building baseline' : `${delta > 0 ? '+' : ''}${formatNumber(delta)} views`}</strong>
          <small>{perDay == null || days == null ? 'Run another lookup later' : `${perDay > 0 ? '+' : ''}${formatNumber(Math.round(perDay))} views/day observed over ${days < 1 ? `${Math.max(1, Math.round(days * 24))}h` : `${days.toFixed(1)}d`}`}</small>
        </div>
      </article>)}
    </div> : <div className="history-empty"><Activity size={22}/><strong>No recent videos are available to track.</strong><span>Load a channel with public recent uploads to start saving video counters.</span></div>}
    <div className="observed-growth-footer">
      <span>Snapshots are saved only in this browser. Comparisons use the two latest successful lookups for each video; they are observed changes over the actual elapsed interval, not predictions.</span>
      <button type="button" className="export-button" onClick={() => {
        const csvRows = [['videoId','capturedAt','views','likes','comments'], ...exportRows];
        const csv = csvRows.map(row => row.map(value => csvCell(value)).join(',')).join('\r\n');
        downloadFile(\`creatoriq-\${channel.channelId}-video-observations.csv\`, \`\uFEFF\${csv}\`, 'text/csv;charset=utf-8');
      }} disabled={!exportRows.length}><Download size={13}/> Export observations</button>
    </div>
    <p className="compare-disclaimer">YouTube Data API v3 returns current public lifetime counters, not private daily analytics. This tracker can only measure the difference between snapshots captured after you use CreatorIQ; it cannot recover views between lookups or for videos outside the returned recent-upload sample. Counts can occasionally change due to YouTube adjustments or removals.</p>
  </section>;
}


function DataCoveragePanel({ channel, snapshots }: { channel: ChannelAnalytics; snapshots: ChannelSnapshot[] }) {
  const coverage = useMemo(() => {
    const videos = channel.recentVideos;
    const total = videos.length;
    const dated = videos.filter(video => video.publishedAt && Number.isFinite(new Date(video.publishedAt).getTime())).length;
    const likes = videos.filter(video => video.likes != null).length;
    const comments = videos.filter(video => video.comments != null).length;
    const profileFields = [
      { label: 'Channel description', available: Boolean(channel.description.trim()) },
      { label: 'Custom channel URL', available: Boolean(channel.customUrl?.trim()) },
      { label: 'Channel thumbnail', available: Boolean(channel.thumbnail) },
      { label: 'Country', available: Boolean(channel.country?.trim()) },
    ];
    const rows = [
      { label: 'Upload dates', count: dated, total, detail: 'Used for publishing rhythm and video age calculations.' },
      { label: 'Public likes', count: likes, total, detail: 'Used only where YouTube returns a visible like count.' },
      { label: 'Public comments', count: comments, total, detail: 'Used only where YouTube returns a visible comment count.' },
      { label: 'Channel profile fields', count: profileFields.filter(field => field.available).length, total: profileFields.length, detail: 'Description, custom URL, thumbnail, and country.' },
    ];
    return {
      rows,
      dated,
      likes,
      comments,
      total,
      hiddenSubscribers: channel.subscribers == null,
      snapshots: snapshots.length,
      profileFields,
    };
  }, [channel, snapshots]);
  return <section className="glass-panel data-coverage-panel">
    <div className="section-heading">
      <div><span className="section-kicker">09 / DATA TRANSPARENCY</span><h3>Data coverage & availability</h3><p className="muted-copy">See exactly which public fields are available to power CreatorIQ insights.</p></div>
      <span className="section-note"><ShieldCheck size={12}/> SOURCE-AWARE ANALYSIS</span>
    </div>
    <div className="coverage-summary-grid">
      <article><span>Recent videos sampled</span><strong>{coverage.total}</strong><small>Returned by the YouTube Data API</small></article>
      <article><span>Saved history snapshots</span><strong>{coverage.snapshots}</strong><small>Stored locally in this browser</small></article>
      <article><span>Subscriber count</span><strong>{coverage.hiddenSubscribers ? 'Hidden' : formatNumber(channel.subscribers)}</strong><small>{coverage.hiddenSubscribers ? 'Not publicly available' : 'Public channel total'}</small></article>
    </div>
    <div className="coverage-list">
      {coverage.rows.map(row => {
        const percent = row.total ? Math.round(row.count / row.total * 100) : 0;
        return <article key={row.label}>
          <div className="coverage-row-heading"><strong>{row.label}</strong><b>{row.count} <span>/ {row.total}</span></b></div>
          <div className="coverage-track" role="progressbar" aria-label={row.label} aria-valuemin={0} aria-valuemax={row.total} aria-valuenow={row.count}><span style={{width: percent + '%'}}/></div>
          <p>{row.detail}</p>
        </article>;
      })}
    </div>
    <div className="coverage-footnote"><Eye size={14}/><span>Unavailable public fields are shown as unavailable, never assumed to be zero. Coverage describes this returned sample only; it is not an estimate of total channel data or private YouTube Analytics access.</span></div>
  </section>;
}

export default function App() {
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState<ChannelAnalytics | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [competitorReferences, setCompetitorReferences] = useState('');
  const [competitors, setCompetitors] = useState<ChannelAnalytics[]>([]);
  const [comparisonFailures, setComparisonFailures] = useState<string[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [snapshotHistory, setSnapshotHistory] = useState<SnapshotHistory>({});
  const [videoSnapshotHistory, setVideoSnapshotHistory] = useState<VideoSnapshotHistory>({});
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [historyRange, setHistoryRange] = useState<'7d' | '30d' | '90d' | 'all'>('all');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('creatoriq.channelSnapshots.v1');
      if (saved) setSnapshotHistory(JSON.parse(saved) as SnapshotHistory);
      const savedVideos = window.localStorage.getItem('creatoriq.videoSnapshots.v1');
      if (savedVideos) setVideoSnapshotHistory(JSON.parse(savedVideos) as VideoSnapshotHistory);
    } catch { /* Browser storage may be unavailable; live analytics still work. */ }
    finally { setHistoryLoaded(true); }
  }, []);

  useEffect(() => {
    if (!historyLoaded) return;
    try { window.localStorage.setItem('creatoriq.channelSnapshots.v1', JSON.stringify(snapshotHistory)); }
    catch { /* Storage quota or privacy settings must not block channel lookups. */ }
  }, [snapshotHistory, historyLoaded]);

  useEffect(() => {
    if (!historyLoaded) return;
    try { window.localStorage.setItem('creatoriq.videoSnapshots.v1', JSON.stringify(videoSnapshotHistory)); }
    catch { /* Storage limits must not block live channel analysis. */ }
  }, [videoSnapshotHistory, historyLoaded]);

  useEffect(() => {
    setSelectedVideoIds(channel ? channel.recentVideos.slice(0, 2).map(video => video.videoId) : []);
  }, [channel?.channelId]);

  const toggleComparedVideo = (videoId: string) => {
    setSelectedVideoIds(previous => previous.includes(videoId)
      ? previous.filter(id => id !== videoId)
      : previous.length < 4 ? [...previous, videoId] : previous);
  };

  const recordSnapshot = (item: ChannelAnalytics) => {
    const capturedAt = new Date().toISOString();
    setSnapshotHistory(previous => {
      const next = [...(previous[item.channelId] ?? []), {
        capturedAt, subscribers: item.subscribers, views: item.views, videos: item.videos,
      }];
      return { ...previous, [item.channelId]: next.slice(-180) };
    });
    setVideoSnapshotHistory(previous => {
      const channelHistory = { ...(previous[item.channelId] ?? {}) };
      item.recentVideos.forEach(video => {
        const observations = [...(channelHistory[video.videoId] ?? [])];
        observations.push({ capturedAt, views: video.views, likes: video.likes, comments: video.comments });
        channelHistory[video.videoId] = observations.slice(-50);
      });
      return { ...previous, [item.channelId]: channelHistory };
    });
  };

  const bars = useMemo(() => {
    if (!channel?.recentVideos.length) return [];
    const max = Math.max(...channel.recentVideos.map(v => v.views), 1);
    return channel.recentVideos.slice(0, 8).map(v => ({ ...v, width: Math.max(3, v.views / max * 100) }));
  }, [channel]);

  const topVideos = useMemo(
    () => channel ? [...channel.recentVideos].sort((a, b) => b.views - a.views).slice(0, 5) : [],
    [channel],
  );
  const videoViewDistribution = useMemo(() => {
    if (!channel || channel.recentVideos.length < 3) return null;
    const sortedViews = channel.recentVideos.map(video => video.views).sort((a, b) => a - b);
    const middle = Math.floor(sortedViews.length / 2);
    const medianViews = sortedViews.length % 2
      ? sortedViews[middle]
      : (sortedViews[middle - 1] + sortedViews[middle]) / 2;
    const ranked = channel.recentVideos.map(video => ({
      ...video,
      ratio: medianViews > 0 ? video.views / medianViews : null,
    }));
    return {
      medianViews,
      sampleSize: ranked.length,
      aboveTypical: medianViews > 0 ? ranked.filter(video => video.ratio != null && video.ratio >= 1.5).length : 0,
      belowTypical: medianViews > 0 ? ranked.filter(video => video.ratio != null && video.ratio <= 0.5).length : 0,
      strongest: medianViews > 0 ? [...ranked].sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0)).slice(0, 3) : [],
      weakest: medianViews > 0 ? [...ranked].sort((a, b) => (a.ratio ?? 0) - (b.ratio ?? 0)).slice(0, 3) : [],
    };
  }, [channel]);
  const channelHistory = channel ? snapshotHistory[channel.channelId] ?? [] : [];
  const visibleChannelHistory = useMemo(() => {
    if (historyRange === 'all') return channelHistory;
    const days = historyRange === '7d' ? 7 : historyRange === '30d' ? 30 : 90;
    const cutoff = Date.now() - days * 86400000;
    return channelHistory.filter(snapshot => {
      const capturedAt = new Date(snapshot.capturedAt).getTime();
      return Number.isFinite(capturedAt) && capturedAt >= cutoff;
    });
  }, [channelHistory, historyRange]);
  const historyChange = useMemo(() => {
    if (visibleChannelHistory.length < 2) return null;
    const first = visibleChannelHistory[0];
    const latest = visibleChannelHistory[visibleChannelHistory.length - 1];
    const delta = (current: number | null, previous: number | null) =>
      current == null || previous == null ? null : current - previous;
    return {
      subscribers: delta(latest.subscribers, first.subscribers),
      views: delta(latest.views, first.views),
      videos: delta(latest.videos, first.videos),
    };
  }, [visibleChannelHistory]);

  const comparedVideos = channel ? channel.recentVideos.filter(video => selectedVideoIds.includes(video.videoId)) : [];
  const comparedViewsTotal = comparedVideos.reduce((sum, video) => sum + video.views, 0);
  const bestComparedVideo = comparedVideos.length ? [...comparedVideos].sort((a, b) => b.views - a.views)[0] : null;

  const profileChecks = channel ? [
    { label: 'Channel description', available: Boolean(channel.description.trim()), detail: channel.description.trim() ? `${channel.description.trim().length.toLocaleString()} characters published` : 'No public description returned' },
    { label: 'Custom channel URL', available: Boolean(channel.customUrl?.trim()), detail: channel.customUrl?.trim() || 'No custom URL returned' },
    { label: 'Channel thumbnail', available: Boolean(channel.thumbnail), detail: channel.thumbnail ? 'Public channel image available' : 'No thumbnail returned' },
    { label: 'Country metadata', available: Boolean(channel.country?.trim()), detail: channel.country?.trim() || 'Country not provided' },
  ] : [];
  const profileCheckCount = profileChecks.filter(check => check.available).length;

  const topicPatterns = useMemo(() => {
    if (!channel) return [];
    const stopWords = new Set(['about','after','again','also','been','before','being','best','could','from','have','here','into','just','more','most','over','some','than','that','their','there','these','they','this','those','through','under','very','what','when','where','which','while','with','would','your','you','the','and','for','are','was','were','will','how','why','who','what','not','but','out','all','new','one','our','its','get','has','his','her','she','him','can','day','video','videos']);
    const counts = new Map<string, { count: number; views: number }>();
    channel.recentVideos.forEach(video => {
      const terms = new Set(video.title.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
      terms.forEach(term => {
        if (stopWords.has(term) || /^\d+$/.test(term)) return;
        const item = counts.get(term) ?? { count: 0, views: 0 };
        item.count += 1; item.views += video.views; counts.set(term, item);
      });
    });
    return [...counts.entries()].filter(([, item]) => item.count >= 2)
      .map(([term, item]) => ({ term, count: item.count, averageViews: Math.round(item.views / item.count) }))
      .sort((x, y) => y.averageViews - x.averageViews || y.count - x.count).slice(0, 6);
  }, [channel]);

  const publishingRhythm = useMemo(() => {
    if (!channel) return null;
    const datedVideos = channel.recentVideos
      .filter(video => video.publishedAt && Number.isFinite(new Date(video.publishedAt).getTime()))
      .sort((left, right) => new Date(right.publishedAt!).getTime() - new Date(left.publishedAt!).getTime());
    const monthCounts = new Map<string, number>();
    datedVideos.forEach(video => {
      const date = new Date(video.publishedAt!);
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      monthCounts.set(key, (monthCounts.get(key) ?? 0) + 1);
    });
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth() - (5 - index));
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      return { key, label: date.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }), count: monthCounts.get(key) ?? 0 };
    });
    const gaps = datedVideos.slice(0, -1).map((video, index) =>
      (new Date(video.publishedAt!).getTime() - new Date(datedVideos[index + 1].publishedAt!).getTime()) / 86400000,
    ).filter(gap => gap >= 0);
    const sortedGaps = [...gaps].sort((left, right) => left - right);
    const medianGap = sortedGaps.length
      ? sortedGaps.length % 2
        ? sortedGaps[Math.floor(sortedGaps.length / 2)]
        : (sortedGaps[sortedGaps.length / 2 - 1] + sortedGaps[sortedGaps.length / 2]) / 2
      : null;
    const latestAge = datedVideos.length
      ? Math.max(0, (Date.now() - new Date(datedVideos[0].publishedAt!).getTime()) / 86400000)
      : null;
    const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weekdayStats = weekdayNames.map((day, weekday) => {
      const videos = datedVideos.filter(video => new Date(video.publishedAt!).getUTCDay() === weekday);
      return { day, count: videos.length, averageViews: videos.length ? Math.round(videos.reduce((sum, video) => sum + video.views, 0) / videos.length) : 0 };
    });
    const eligibleDays = weekdayStats.filter(day => day.count >= 2);
    const strongestDay = eligibleDays.length
      ? [...eligibleDays].sort((left, right) => right.averageViews - left.averageViews)[0]
      : null;
    return { datedVideos, months, maxMonthCount: Math.max(...months.map(month => month.count), 1), medianGap, latestAge, weekdayStats, strongestDay, maxWeekdayViews: Math.max(...weekdayStats.map(day => day.averageViews), 1) };
  }, [channel]);

  const performanceSignals = useMemo(() => {
    if (!channel) return [];
    const signals: { label: string; value: string; detail: string; tone: 'positive' | 'neutral' | 'caution' }[] = [];
    const recent = channel.averageRecentViews;
    const lifetime = channel.averageViewsPerVideo;
    if (recent != null && lifetime != null && lifetime > 0) {
      const ratio = recent / lifetime;
      signals.push({ label: 'Recent reach vs. lifetime average', value: `${Math.round(ratio * 100)}% of baseline`, detail: ratio >= 1.15 ? 'Recent uploads average above the channel lifetime views-per-upload baseline.' : ratio <= 0.85 ? 'Recent uploads average below the channel lifetime views-per-upload baseline.' : 'Recent uploads are broadly aligned with the lifetime views-per-upload baseline.', tone: ratio >= 1.15 ? 'positive' : ratio <= 0.85 ? 'caution' : 'neutral' });
    } else signals.push({ label: 'Recent reach vs. lifetime average', value: 'Not enough data', detail: 'Both recent views and a non-zero lifetime average are needed.', tone: 'neutral' });
    signals.push(channel.recentEngagementRate != null
      ? { label: 'Public engagement observed', value: `${channel.recentEngagementRate}%`, detail: 'Likes plus comments divided by views across the returned recent uploads; not a universal quality score.', tone: 'neutral' }
      : { label: 'Public engagement observed', value: 'Unavailable', detail: 'Not enough public likes, comments, or views were returned.', tone: 'neutral' });
    const dates = channel.recentVideos.map(video => video.publishedAt ? new Date(video.publishedAt).getTime() : NaN).filter(Number.isFinite).sort((x, y) => y - x);
    if (dates.length >= 2) {
      const gaps = dates.slice(0, -1).map((date, index) => (date - dates[index + 1]) / 86400000);
      const averageGap = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
      signals.push({ label: 'Recent publishing interval', value: `~${averageGap < 1 ? '<1' : Math.round(averageGap)} days`, detail: `Average interval across ${dates.length} dated uploads in the recent sample.`, tone: averageGap <= 14 ? 'positive' : 'neutral' });
    } else signals.push({ label: 'Recent publishing interval', value: 'Not enough data', detail: 'At least two recent uploads with publication dates are needed.', tone: 'neutral' });
    if (channelHistory.length >= 2) {
      const delta = channelHistory[channelHistory.length - 1].views - channelHistory[0].views;
      signals.push({ label: 'Views since first saved snapshot', value: `${delta >= 0 ? '+' : ''}${formatNumber(delta)}`, detail: `Change across ${channelHistory.length} browser-local snapshots, not a daily growth estimate.`, tone: delta > 0 ? 'positive' : delta < 0 ? 'caution' : 'neutral' });
    } else signals.push({ label: 'Saved history comparison', value: 'Building baseline', detail: 'Run another lookup later to compare against the first saved snapshot.', tone: 'neutral' });
    return signals;
  }, [channel, channelHistory]);

  const analyzeCompetitors = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const references = [...new Set(competitorReferences.split(/[\n,;]+/).map(value => value.trim()).filter(Boolean))];
    if (references.length < 2) {
      setCompareError('Enter at least two channel handles, IDs, or URLs to compare.');
      return;
    }
    if (references.length > 5) {
      setCompareError('Compare up to five channels at a time to help control API quota usage.');
      return;
    }
    setCompareLoading(true);
    setCompareError(null);
    setCompetitors([]);
    setComparisonFailures([]);
    const successful: ChannelAnalytics[] = [];
    const failed: string[] = [];
    for (const channelReference of references) {
      try {
        const response = await fetch('/api/youtube/channel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ apiKey: apiKey.trim(), reference: channelReference }),
          signal: AbortSignal.timeout(35000),
        });
        const payload = await readApiResponse(response);
        if (payload.channel) { successful.push(payload.channel); recordSnapshot(payload.channel); }
        setCompetitors([...successful]);
      } catch {
        failed.push(channelReference);
      }
      setComparisonFailures([...failed]);
    }
    setCompareLoading(false);
    if (!successful.length) setCompareError('No channels could be analyzed. Check the references and your API key, then try again.');
    else if (successful.length < 2) setCompareError('Only one channel was found. Add another valid channel to compare.');
  };

  const analyzeChannel = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true); setError(null); setChannel(null);
    try {
      const response = await fetch('/api/youtube/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim(), reference: reference.trim() }),
        signal: AbortSignal.timeout(35000),
      });
      const payload = await readApiResponse(response);
      setChannel(payload.channel!);
      recordSnapshot(payload.channel!);
    } catch (err) {
      const message = err instanceof Error
        ? (err.name === 'TimeoutError' ? 'The lookup took too long. Check your connection and try again.' : err.message)
        : 'Unable to analyze this channel. Please retry.';
      setError(message);
    } finally { setLoading(false); }
  };

  return <div className={`app-shell theme-${theme}`}>
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/><div className="ambient ambient-three"/>
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark"><Activity size={22}/></div>
        <div><div className="brand-name">CreatorIQ</div><div className="brand-caption">YOUTUBE INTELLIGENCE</div></div>
      </div>
      <div className="topbar-right">
        <span className="api-status"><span className="status-dot"/> OFFICIAL YOUTUBE DATA API V3</span>
        <button className="theme-toggle" type="button" onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')} aria-label="Toggle color theme">
          {theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}<span>{theme === 'dark' ? 'Light' : 'Dark'} mode</span>
        </button>
      </div>
    </header>

    <main className="workspace">
      <section className="hero glass-panel">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-pulse"/> CREATOR ANALYTICS WORKSPACE</div>
          <h1>See the signal.<br/><span>Understand the growth.</span></h1>
          <p>Explore public YouTube channel metrics and recent video performance in one clear, focused workspace.</p>
        </div>
        <div className="hero-orbit" aria-hidden="true"><div className="orbit-ring ring-a"/><div className="orbit-ring ring-b"/><div className="orbit-core"><BarChart3 size={35}/></div><span className="orbit-spark spark-a"/><span className="orbit-spark spark-b"/></div>
        <form onSubmit={analyzeChannel} className="lookup-panel">
          <div className="field">
            <label htmlFor="api-key">YOUR YOUTUBE API KEY</label>
            <div className="input-wrap"><KeyRound size={17}/><input id="api-key" type={showApiKey ? 'text' : 'password'} autoComplete="off" required value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="Paste your API key"/></div>
            <button type="button" className="reveal-key" onClick={() => setShowApiKey(v => !v)} aria-label={showApiKey ? 'Hide API key' : 'Show API key'}>{showApiKey ? <EyeOff size={16}/> : <Eye size={16}/>}</button>
          </div>
          <div className="field">
            <label htmlFor="channel-reference">CHANNEL NAME, @HANDLE, ID OR URL</label>
            <div className="input-wrap"><Search size={17}/><input id="channel-reference" required value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. @MrBeast or youtube.com/@MrBeast"/></div>
          </div>
          <button className="analyze-button" type="submit" disabled={loading || !apiKey.trim() || !reference.trim()}>
            {loading ? <LoaderCircle className="spin" size={18}/> : <Search size={18}/>}
            {loading ? 'Analyzing…' : 'Analyze channel'}
          </button>
        </form>
        <div className="privacy-note"><ShieldCheck size={15}/> Your key is used for this lookup only. It is not saved to storage or GitHub; refreshing clears it.</div>
      </section>

      <section className="glass-panel compare-panel">
        <div className="compare-intro">
          <div><span className="section-kicker">CREATORIQ / COMPETITIVE RESEARCH</span><h2>Competitor intelligence</h2><p>Compare public channel size and recent video performance side by side.</p></div>
          <div className="compare-icon"><Users size={22}/></div>
        </div>
        <form className="compare-form" onSubmit={analyzeCompetitors}>
          <div className="field compare-input-field">
            <label htmlFor="competitor-references">CHANNELS TO COMPARE · 2–5 CHANNELS</label>
            <div className="input-wrap compare-input-wrap"><Users size={17}/><input id="competitor-references" value={competitorReferences} onChange={e => setCompetitorReferences(e.target.value)} placeholder="@channelone, @channeltwo, @channelthree" /></div>
            <span className="compare-hint">Separate handles, channel IDs, or YouTube URLs with commas or new lines. Exact handles use less API quota than channel-name searches.</span>
          </div>
          <button className="analyze-button compare-button" type="submit" disabled={compareLoading || !apiKey.trim() || !competitorReferences.trim()}>
            {compareLoading ? <LoaderCircle className="spin" size={18}/> : <BarChart3 size={18}/>}
            {compareLoading ? 'Comparing…' : 'Compare channels'}
          </button>
        </form>
        {!apiKey.trim() && <p className="compare-hint compare-key-hint"><KeyRound size={14}/> Enter your YouTube API key above to enable competitor analysis.</p>}
        {compareError && <div className="compare-message" role="status">{compareError}</div>}
        {compareLoading && <div className="compare-progress">Analyzing channels one at a time to reduce request spikes… {competitors.length} completed.</div>}
        {comparisonFailures.length > 0 && <div className="compare-message">Could not find: {comparisonFailures.join(', ')}</div>}
        {competitors.length > 0 && <div className="comparison-results">
          <div className="comparison-summary">
            <div><span className="section-kicker">LIVE COMPARISON</span><strong>{competitors.length} channels analyzed</strong></div>
            <span className="count-chip">SORTED BY RECENT AVERAGE VIEWS</span>
          </div>
          <div className="table-scroll"><table className="comparison-table"><thead><tr><th>CHANNEL</th><th>SUBSCRIBERS</th><th>TOTAL VIEWS</th><th>VIDEOS</th><th>AVG. RECENT VIEWS</th><th>ENGAGEMENT</th><th>LATEST UPLOAD</th></tr></thead><tbody>
            {[...competitors].sort((a,b)=>(b.averageRecentViews ?? -1)-(a.averageRecentViews ?? -1)).map((item,index)=><tr key={item.channelId}>
              <td><a className="competitor-name" href={item.channelUrl} target="_blank" rel="noreferrer">{item.thumbnail && <img src={item.thumbnail} alt=""/>}<span>{item.title}{index===0 && <small>TOP RECENT REACH</small>}</span><ExternalLink size={12}/></a></td>
              <td>{item.subscribers == null ? 'Hidden' : formatNumber(item.subscribers)}</td><td>{formatNumber(item.views)}</td><td>{formatNumber(item.videos)}</td><td><strong>{formatNumber(item.averageRecentViews)}</strong></td><td>{item.recentEngagementRate == null ? '—' : item.recentEngagementRate + '%'}</td><td>{formatDate(item.latestUploadAt)}</td>
            </tr>)}
          </tbody></table></div>
          <p className="compare-disclaimer">This is a snapshot comparison, not a subscriber-growth ranking. YouTube Data API v3 provides current public totals, not historical daily channel totals. Recent average views are based on up to 25 latest uploads.</p>
        </div>}
      </section>

      {error && <div className="error-banner" role="alert"><AlertCircle size={19}/><div><strong>We couldn't complete that lookup</strong><span>{error}</span></div></div>}

      {loading && <section className="glass-panel loading-panel"><LoaderCircle className="spin" size={25}/><div><strong>Fetching channel analytics</strong><span>Contacting YouTube Data API v3 securely…</span></div></section>}

      {channel && <>
        <section className="glass-panel channel-panel">
          <div className="channel-avatar">{channel.thumbnail ? <img src={channel.thumbnail} alt=""/> : <Video size={30}/>}</div>
          <div className="channel-main">
            <div className="channel-heading"><h2>{channel.title}</h2>{channel.customUrl && <span className="handle-chip">{channel.customUrl}</span>}</div>
            <div className="channel-id">CHANNEL ID · {channel.channelId}</div>
            <p className="channel-description">{channel.description || 'This channel has no public description.'}</p>
            <div className="channel-meta"><span>{channel.country || 'Country not provided'}</span><span><CalendarDays size={14}/> Joined {formatDate(channel.publishedAt)}</span><a href={channel.channelUrl} target="_blank" rel="noreferrer">Open channel <ExternalLink size={13}/></a></div>
          </div>
          <div className="channel-actions">
            <div className="live-pill"><CheckCircle2 size={14}/> LIVE DATA</div>
            <div className="export-actions">
              <button type="button" className="export-button" onClick={() => exportChannelCsv(channel, channelHistory)}><Download size={15}/> Export CSV</button>
              <button type="button" className="export-button" onClick={() => exportChannelJson(channel, channelHistory)}><Download size={15}/> Export JSON</button>
            </div>
          </div>
        </section>

        <section className="section-block">
          <div className="section-heading"><div><span className="section-kicker">01 / CHANNEL</span><h3>Channel overview</h3></div><span className="section-note">CURRENT PUBLIC TOTALS</span></div>
          <div className="metrics-grid">
            <MetricCard label="Subscribers" value={channel.subscribers == null ? 'Hidden' : formatNumber(channel.subscribers)} detail={channel.subscribers == null ? 'Hidden by channel owner' : 'Public subscriber count'} icon={Users}/>
            <MetricCard label="Total views" value={formatNumber(channel.views)} detail="Lifetime channel views" icon={Eye}/>
            <MetricCard label="Videos published" value={formatNumber(channel.videos)} detail="Total public uploads" icon={Video}/>
            <MetricCard label="Average views / video" value={formatNumber(channel.averageViewsPerVideo)} detail="Lifetime views ÷ uploads" icon={TrendingUp}/>
          </div>
        </section>

        <section className="glass-panel profile-audit-panel">
          <div className="section-heading"><div><span className="section-kicker">02 / CHANNEL IDENTITY</span><h3>Channel Profile Checklist</h3><p className="muted-copy">A quick review of the public profile fields returned by YouTube.</p></div><span className="section-note">METADATA CHECK</span></div>
          <div className="profile-audit-score">
            <strong>{profileCheckCount}<span> / {profileChecks.length}</span></strong>
            <div><b>Profile fields available</b><small>This is a metadata checklist, not an SEO or channel-quality score.</small></div>
          </div>
          <div className="profile-audit-list">
            {profileChecks.map(check => <article className="profile-audit-item" key={check.label}>
              <span className={`profile-audit-status ${check.available ? 'is-present' : 'is-missing'}`}>{check.available ? <CheckCircle2 size={15}/> : <AlertCircle size={15}/>}</span>
              <span className="profile-audit-copy"><strong>{check.label}</strong><small>{check.detail}</small></span>
              <span className={`profile-audit-tag ${check.available ? 'is-present' : 'is-missing'}`}>{check.available ? 'Available' : 'Missing'}</span>
            </article>)}
          </div>
          <p className="compare-disclaimer">Only checks description, custom URL, thumbnail, and country fields in the public channel response. Missing metadata may be intentional or unavailable; this panel does not assess branding, SEO, or audience performance.</p>
        </section>

        <VideoTitleLab channelTitle={channel.title} />
        <VideoDescriptionLab />
        <ChannelMilestoneTracker key={channel.channelId} channel={channel} />
        <VideoGrowthPerformanceAnalyzer channel={channel} />
        <EngagementBreakdownAnalyzer channel={channel} />

        <section className="glass-panel signals-panel">
          <div className="section-heading"><div><span className="section-kicker">02 / PERFORMANCE DIAGNOSTICS</span><h3>Channel performance signals</h3></div><span className="section-note">DATA-DRIVEN OBSERVATIONS</span></div>
          <div className="signals-grid">{performanceSignals.map(signal => <article className={`signal-card signal-${signal.tone}`} key={signal.label}>
            <span className="signal-label">{signal.label}</span><strong>{signal.value}</strong><p>{signal.detail}</p>
          </article>)}</div>
          <p className="compare-disclaimer">Descriptive indicators calculated from public YouTube data. These are not predictions, industry benchmarks, or an official YouTube channel score.</p>
        </section>

        <section className="glass-panel topic-panel">
          <div className="section-heading"><div><span className="section-kicker">03 / CONTENT STRATEGY</span><h3>Topic patterns in recent titles</h3></div><span className="section-note">TITLE-BASED DISCOVERY</span></div>
          {topicPatterns.length ? <div className="topic-grid">{topicPatterns.map(topic => <article className="topic-card" key={topic.term}>
            <span className="topic-frequency">{topic.count} matching uploads</span><strong>{topic.term}</strong><span>Average views: {formatNumber(topic.averageViews)}</span>
          </article>)}</div> : <div className="history-empty"><Activity size={22}/><strong>No repeated title topics detected yet.</strong><span>Patterns appear when a word occurs in at least two of the recent video titles returned by YouTube.</span></div>}
          <p className="compare-disclaimer">Exploratory keyword patterns from video titles only. They do not analyze video transcripts, thumbnails, audience intent, or semantic topic meaning. A repeated word is not proof that a topic caused higher views.</p>
        </section>

        <ChannelHealthScore channel={channel} snapshots={channelHistory} />
        <DataCoveragePanel channel={channel} snapshots={channelHistory} />
        <ContentStrategyAnalyzer channel={channel} />
        <TitlePatternAnalyzer channel={channel} />
        <VideoIdeaGenerator channel={channel} />
        <SmartContentCalendar />

        <section className="glass-panel rhythm-panel">
          <div className="section-heading"><div><span className="section-kicker">04 / PUBLISHING ACTIVITY</span><h3>Publishing rhythm</h3></div><span className="section-note">RECENT UPLOAD SAMPLE</span></div>
          {publishingRhythm && publishingRhythm.datedVideos.length ? <>
            <div className="rhythm-summary">
              <article><span>Median gap between uploads</span><strong>{publishingRhythm.medianGap == null ? '—' : `${publishingRhythm.medianGap < 1 ? '<1' : Math.round(publishingRhythm.medianGap)} days`}</strong><small>Across consecutive dated uploads</small></article>
              <article><span>Days since latest upload</span><strong>{publishingRhythm.latestAge == null ? '—' : `${Math.floor(publishingRhythm.latestAge)} days`}</strong><small>Based on the latest returned date</small></article>
              <article><span>Dated uploads analyzed</span><strong>{publishingRhythm.datedVideos.length}</strong><small>From the recent YouTube sample</small></article>
            </div>
            <div className="rhythm-months" aria-label="Upload counts by month for the last six calendar months">
              {publishingRhythm.months.map(month => <div className="rhythm-month" key={month.key}>
                <div className="rhythm-month-track"><span style={{height: `${Math.max(5, month.count / publishingRhythm.maxMonthCount * 100)}%`}} /></div>
                <strong>{month.count}</strong><small>{month.label}</small>
              </div>)}
            </div>
            <div className="weekday-insights">
              <div className="weekday-heading"><div><span className="section-kicker">UPLOAD DAY BREAKDOWN</span><strong>Average views by weekday</strong></div>
                {publishingRhythm.strongestDay && <span className="weekday-highlight">Highest sampled average: {publishingRhythm.strongestDay.day}</span>}
              </div>
              <div className="weekday-grid">
                {publishingRhythm.weekdayStats.map(day => <article className={publishingRhythm.strongestDay?.day === day.day ? 'weekday-card weekday-best' : 'weekday-card'} key={day.day}>
                  <div className="weekday-bar-track"><span style={{height: `${Math.max(4, day.averageViews / publishingRhythm.maxWeekdayViews * 100)}%`}} /></div>
                  <strong>{day.day}</strong><span>{day.count} {day.count === 1 ? 'video' : 'videos'}</span>
                  <small>{day.count ? `${formatNumber(day.averageViews)} avg views` : 'No sample'}</small>
                </article>)}
              </div>
              <p className="compare-disclaimer">A weekday is highlighted only when at least two sampled uploads fall on that day. Averages from small samples can vary widely and do not establish the best time to publish.</p>
            </div>
            <div className="rhythm-recent">
              <span className="section-kicker">LATEST DATED UPLOADS</span>
              {publishingRhythm.datedVideos.slice(0, 5).map(video => <a href={video.url} target="_blank" rel="noreferrer" key={video.videoId}>
                <span>{formatDate(video.publishedAt)}</span><strong>{video.title}</strong><ExternalLink size={13}/>
              </a>)}
            </div>
          </> : <div className="history-empty"><CalendarDays size={22}/><strong>No dated uploads available.</strong><span>Publishing rhythm appears when YouTube returns publication dates for recent videos.</span></div>}
          <p className="compare-disclaimer">Monthly counts and upload intervals use only the recent videos returned by YouTube (up to 25), not the channel's complete publishing history. This view describes observed activity and does not prescribe an ideal schedule.</p>
        </section>

        <section className="glass-panel history-panel">
          <div className="section-heading">
            <div><span className="section-kicker">02 / HISTORICAL INTELLIGENCE</span><h3>Channel growth history</h3><p className="muted-copy">Review saved public totals and compare change across a selected period.</p></div>
            <span className="section-note">YOUR SAVED SNAPSHOTS</span>
          </div>
          <div className="history-toolbar">
            <div className="history-range-control" role="group" aria-label="History date range">
              {([{value:'7d',label:'7D'},{value:'30d',label:'30D'},{value:'90d',label:'90D'},{value:'all',label:'All'}] as const).map(option =>
                <button type="button" key={option.value} className={historyRange === option.value ? 'is-active' : ''} aria-pressed={historyRange === option.value} onClick={() => setHistoryRange(option.value)}>{option.label}</button>
              )}
            </div>
            <button type="button" className="export-button" onClick={() => {
              const rows = [
                ['capturedAt','subscribers','lifetimeViews','publishedVideos'],
                ...channelHistory.map(snapshot => [snapshot.capturedAt, snapshot.subscribers ?? '', snapshot.views, snapshot.videos]),
              ];
              const csv = rows.map(row => row.map(value => csvCell(value)).join(',')).join('\r\n');
              downloadFile(\`creatoriq-\${channel?.channelId ?? 'channel'}-history.csv\`, \`\uFEFF\${csv}\`, 'text/csv;charset=utf-8');
            }} disabled={!channelHistory.length}><Download size={13}/> Export history</button>
          </div>
          {visibleChannelHistory.length >= 2 ? <div className="history-content">
            <div className="history-stat-row">
              <div><span>First in period</span><strong>{formatDate(visibleChannelHistory[0].capturedAt)}</strong></div>
              <div><span>Latest in period</span><strong>{formatDate(visibleChannelHistory[visibleChannelHistory.length - 1].capturedAt)}</strong></div>
              <div><span>Snapshots in period</span><strong>{visibleChannelHistory.length}</strong></div>
            </div>
            <div className="history-change-grid">
              {([{key:'subscribers',label:'Subscriber change'},{key:'views',label:'View change'},{key:'videos',label:'Video change'}] as const).map(metric => {
                const value = historyChange?.[metric.key] ?? null;
                return <article key={metric.key}><span>{metric.label}</span><strong className={value != null && value > 0 ? 'is-positive' : ''}>{value == null ? '—' : `${value > 0 ? '+' : ''}${formatNumber(value)}`}</strong><small>First to latest saved snapshot</small></article>;
              })}
            </div>
            {visibleChannelHistory.some(snapshot => snapshot.subscribers != null) && <TrendLine title="Subscriber count" values={visibleChannelHistory.filter(snapshot => snapshot.subscribers != null).map(snapshot => snapshot.subscribers as number)} formatter={formatNumber}/>}
            <TrendLine title="Lifetime channel views" values={visibleChannelHistory.map(snapshot => snapshot.views)} formatter={formatNumber}/>
            <TrendLine title="Published videos" values={visibleChannelHistory.map(snapshot => snapshot.videos)} formatter={formatNumber}/>
          </div> : <div className="history-empty"><Activity size={22}/><strong>{visibleChannelHistory.length === 1 ? 'One snapshot in this period.' : channelHistory.length ? 'No snapshots in this period yet.' : 'Start building a channel timeline.'}</strong><span>{visibleChannelHistory.length === 1 ? 'Run another lookup later to compare changes.' : 'Each successful lookup saves public totals in this browser. Choose a wider period or run another lookup later. Your API key is never stored with these snapshots.'}</span></div>}
          <p className="compare-disclaimer">Changes compare the earliest and latest saved snapshots in the selected period; they are not daily growth rates. History is stored locally in this browser, begins with your first lookup, and cannot reconstruct earlier statistics. Export creates a CSV on your device.</p>
        </section>

        <section className="glass-panel video-insights-panel">
          <div className="section-heading"><div><span className="section-kicker">03 / CONTENT INTELLIGENCE</span><h3>Top-performing recent videos</h3></div><span className="section-note">TOP 5 BY PUBLIC VIEWS</span></div>
          {topVideos.length ? <div className="top-video-list">{topVideos.map((video,index)=><a className="top-video-row" key={video.videoId} href={video.url} target="_blank" rel="noreferrer">
            <span className="video-rank">{String(index+1).padStart(2,'0')}</span>
            {video.thumbnail && <img src={video.thumbnail} alt=""/>}
            <span className="top-video-title">{video.title}<small>{formatDate(video.publishedAt)}</small></span>
            <span className="top-video-views"><strong>{formatNumber(video.views)}</strong><small>VIEWS</small></span>
            <span className="top-video-engagement"><strong>{video.views > 0 && (video.likes != null || video.comments != null) ? (((video.likes ?? 0) + (video.comments ?? 0)) / video.views * 100).toFixed(2) + '%' : '—'}</strong><small>ENGAGEMENT</small></span>
            <ExternalLink size={14}/>
          </a>)}</div> : <div className="history-empty">No public recent video data was returned.</div>}
          <p className="compare-disclaimer">Ranked by public view count among the latest videos returned by YouTube. This is not an all-time ranking of every video on the channel.</p>
        </section>

        <section className="glass-panel outlier-panel">
          <div className="section-heading"><div><span className="section-kicker">04 / PERFORMANCE PATTERNS</span><h3>Video View Outlier Insights</h3><p className="muted-copy">Spot uploads that sit noticeably above or below the recent sample's typical view count.</p></div><span className="section-note">MEDIAN-BASED</span></div>
          {videoViewDistribution && videoViewDistribution.medianViews > 0 ? <>
            <div className="outlier-summary">
              <article><span>Typical recent views (median)</span><strong>{formatNumber(videoViewDistribution.medianViews)}</strong><small>Middle value in the returned sample</small></article>
              <article><span>At least 1.5× the median</span><strong>{videoViewDistribution.aboveTypical}</strong><small>Videos above the sample baseline</small></article>
              <article><span>At most 0.5× the median</span><strong>{videoViewDistribution.belowTypical}</strong><small>Videos below the sample baseline</small></article>
            </div>
            <div className="outlier-columns">
              <div className="outlier-list"><div className="outlier-list-heading"><strong>Highest relative reach</strong><span>vs. sample median</span></div>
                {videoViewDistribution.strongest.map(video => <a href={video.url} target="_blank" rel="noreferrer" className="outlier-row" key={video.videoId}>
                  {video.thumbnail ? <img src={video.thumbnail} alt="" /> : <span className="outlier-thumb-fallback"><Video size={17}/></span>}
                  <span className="outlier-video-copy"><strong>{video.title}</strong><small>{formatNumber(video.views)} views</small></span>
                  <span className="outlier-ratio positive">{video.ratio!.toFixed(1)}×</span>
                </a>)}
              </div>
              <div className="outlier-list"><div className="outlier-list-heading"><strong>Lowest relative reach</strong><span>vs. sample median</span></div>
                {videoViewDistribution.weakest.map(video => <a href={video.url} target="_blank" rel="noreferrer" className="outlier-row" key={video.videoId}>
                  {video.thumbnail ? <img src={video.thumbnail} alt="" /> : <span className="outlier-thumb-fallback"><Video size={17}/></span>}
                  <span className="outlier-video-copy"><strong>{video.title}</strong><small>{formatNumber(video.views)} views</small></span>
                  <span className="outlier-ratio">{video.ratio!.toFixed(1)}×</span>
                </a>)}
              </div>
            </div>
          </> : <div className="history-empty"><Activity size={22}/><strong>More recent video data is needed.</strong><span>At least three uploads with a non-zero median view count are needed to compare relative reach.</span></div>}
          <p className="compare-disclaimer">This is a descriptive comparison against the median of up to 25 recent uploads. It does not adjust for video age, topic, format, impressions, or promotion, and does not explain why a video received more or fewer views. A high or low position is not a quality judgment.</p>
        </section>

        <ObservedVideoGrowth channel={channel} history={videoSnapshotHistory[channel.channelId] ?? {}} />

        <section className="glass-panel video-compare-panel">
          <div className="section-heading"><div><span className="section-kicker">05 / VIDEO INTELLIGENCE</span><h3>Video Comparison Studio</h3><p className="muted-copy">Choose two to four uploads to compare their public metrics side by side.</p></div><span className="count-chip">{comparedVideos.length} / 4 SELECTED</span></div>
          <div className="video-compare-picker">
            {channel.recentVideos.map(video => {
              const isSelected = selectedVideoIds.includes(video.videoId);
              const locked = !isSelected && selectedVideoIds.length >= 4;
              return <button type="button" className={isSelected ? 'compare-pick compare-pick-active' : 'compare-pick'} key={video.videoId} onClick={() => toggleComparedVideo(video.videoId)} disabled={locked} aria-pressed={isSelected}>
                {video.thumbnail ? <img src={video.thumbnail} alt="" /> : <span className="compare-pick-placeholder"><Video size={18}/></span>}
                <span className="compare-pick-copy"><strong>{video.title}</strong><small>{formatDate(video.publishedAt)} · {formatNumber(video.views)} views</small></span>
                <span className="compare-pick-check">{isSelected ? '✓' : '+'}</span>
              </button>;
            })}
          </div>
          {comparedVideos.length >= 2 ? <>
            <div className="video-compare-summary">
              <article><span>Highest views in selection</span><strong>{bestComparedVideo ? formatNumber(bestComparedVideo.views) : '—'}</strong><small>{bestComparedVideo?.title ?? ''}</small></article>
              <article><span>Combined selected views</span><strong>{formatNumber(comparedViewsTotal)}</strong><small>Across {comparedVideos.length} selected videos</small></article>
              <article><span>Average views</span><strong>{formatNumber(Math.round(comparedViewsTotal / comparedVideos.length))}</strong><small>Selected videos only</small></article>
            </div>
            <div className="video-compare-cards">
              {comparedVideos.map(video => {
                const engagement = video.views > 0 && (video.likes != null || video.comments != null)
                  ? ((video.likes ?? 0) + (video.comments ?? 0)) / video.views * 100 : null;
                const viewShare = comparedViewsTotal > 0 ? video.views / comparedViewsTotal * 100 : 0;
                return <article className="video-compare-card" key={video.videoId}>
                  {video.thumbnail ? <img className="video-compare-thumb" src={video.thumbnail} alt="" /> : <div className="video-compare-thumb video-compare-no-thumb"><Video size={24}/></div>}
                  <div className="video-compare-card-body"><a href={video.url} target="_blank" rel="noreferrer">{video.title} <ExternalLink size={12}/></a><span className="video-compare-date">{formatDate(video.publishedAt)}</span>
                    <div className="video-compare-metrics"><div><span>Views</span><strong>{formatNumber(video.views)}</strong></div><div><span>Likes</span><strong>{formatNumber(video.likes)}</strong></div><div><span>Comments</span><strong>{formatNumber(video.comments)}</strong></div><div><span>Engagement</span><strong>{engagement == null ? '—' : engagement.toFixed(2) + '%'}</strong></div></div>
                    <div className="video-share-line"><div><span>Share of selected views</span><strong>{viewShare.toFixed(1)}%</strong></div><div className="video-share-track"><span style={{width: String(viewShare) + '%'}} /></div></div>
                  </div>
                </article>;
              })}
            </div>
          </> : <div className="history-empty"><BarChart3 size={22}/><strong>Select at least two videos to compare.</strong><span>Choose up to four uploads from the list above. You can change your selection at any time.</span></div>}
          <p className="compare-disclaimer">This comparison uses only the recent uploads currently returned by YouTube (up to 25). Views are current public lifetime counts, not age-adjusted performance. Likes and comments may be unavailable. View share is calculated only across the selected videos.</p>
        </section>

        <section className="section-block">
          <div className="section-heading"><div><span className="section-kicker">02 / PERFORMANCE</span><h3>Recent video performance</h3></div><span className="section-note">LATEST {channel.recentVideoCount} UPLOADS</span></div>
          <div className="metrics-grid">
            <MetricCard label="Average recent views" value={formatNumber(channel.averageRecentViews)} detail="Across latest videos" icon={BarChart3}/>
            <MetricCard label="Average likes" value={formatNumber(channel.averageRecentLikes)} detail="Where likes are public" icon={ThumbsUp}/>
            <MetricCard label="Average comments" value={formatNumber(channel.averageRecentComments)} detail="Where comments are public" icon={MessageCircle}/>
            <MetricCard label="Recent engagement" value={channel.recentEngagementRate == null ? '—' : `${channel.recentEngagementRate}%`} detail="(Likes + comments) ÷ views" icon={Activity}/>
          </div>
        </section>

        {bars.length > 0 && <section className="analysis-grid">
          <div className="glass-card chart-card"><div className="card-heading"><div><span className="section-kicker">VIDEO REACH</span><h3>Latest uploads · views</h3></div><BarChart3 size={19}/></div><p className="muted-copy">Relative comparison of recent videos returned by YouTube.</p>
            <div className="bar-list">{bars.map((video, i) => <div className="bar-row" key={video.videoId}><div className="bar-label"><span>{video.title}</span><strong>{formatNumber(video.views)}</strong></div><div className="bar-track"><div className="bar-fill" style={{width:`${video.width}%`, animationDelay:`${i*55}ms`}}/></div></div>)}</div>
          </div>
          <div className="glass-card activity-card"><div className="card-heading"><div><span className="section-kicker">PUBLISHING</span><h3>Channel activity</h3></div><CalendarDays size={19}/></div><p className="muted-copy">Latest upload found in the channel's uploads playlist.</p><div className="latest-date"><span>MOST RECENT UPLOAD</span><strong>{formatDate(channel.latestUploadAt)}</strong></div><div className="activity-line"><span>Videos analyzed</span><strong>{channel.recentVideoCount}</strong></div><div className="activity-line"><span>Recent views total</span><strong>{formatNumber(channel.recentVideos.reduce((s,v)=>s+v.views,0))}</strong></div><div className="activity-line"><span>Average recent views</span><strong>{formatNumber(channel.averageRecentViews)}</strong></div></div>
        </section>}

        <section className="glass-card table-card"><div className="table-heading"><div><span className="section-kicker">03 / VIDEO LIBRARY</span><h3>Latest videos</h3><p className="muted-copy">Public video-level statistics from YouTube Data API v3.</p></div><span className="count-chip">{channel.recentVideos.length} VIDEOS</span></div>
          {channel.recentVideos.length ? <div className="table-scroll"><table><thead><tr><th>VIDEO</th><th>PUBLISHED</th><th>VIEWS</th><th>LIKES</th><th>COMMENTS</th></tr></thead><tbody>{channel.recentVideos.map(v=><tr key={v.videoId}><td><a className="video-link" href={v.url} target="_blank" rel="noreferrer">{v.thumbnail && <img src={v.thumbnail} alt=""/>}<span>{v.title}</span><ExternalLink size={13}/></a></td><td>{formatDate(v.publishedAt)}</td><td>{formatNumber(v.views)}</td><td>{formatNumber(v.likes)}</td><td>{formatNumber(v.comments)}</td></tr>)}</tbody></table></div> : <div className="empty-table">YouTube did not return recent public video statistics for this channel.</div>}
        </section>
        <p className="data-footnote">Data source: official YouTube Data API v3. Recent metrics cover up to the latest 25 uploads, not the channel's full history. Like and comment counts may be unavailable. Historical daily subscriber totals are not provided by this API.</p>
      </>}

      {!channel && !loading && !error && <section className="glass-panel empty-state"><div className="empty-icon"><BarChart3 size={27}/></div><span className="section-kicker">READY WHEN YOU ARE</span><h3>Your channel intelligence starts here.</h3><p>Enter your own API key and a YouTube channel name, @handle, ID, or URL to load live public statistics and recent video performance.</p><div className="empty-tags"><span><CheckCircle2 size={13}/> Channel metrics</span><span><CheckCircle2 size={13}/> Recent video stats</span><span><CheckCircle2 size={13}/> Engagement insights</span></div></section>}
    </main>
    <footer className="footer"><span>CreatorIQ <i/> YOUTUBE ANALYTICS</span><span>POWERED BY YOUTUBE DATA API V3</span></footer>
  </div>;
}
