import React, { useMemo } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  LoaderCircle,
  ShieldCheck,
  TrendingUp,
  Users,
  Video,
} from 'lucide-react';
import type { ChannelAnalytics, ChannelDataSource, ChannelSnapshot } from '../types';
import { formatDate, formatNumber } from '../utils/formatters';
import { exportHistoryCsv } from '../utils/importExport';

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
}) {
  return (
    <article className="glass-card metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">
          <Icon size={18} />
        </span>
      </div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-detail">{detail}</span>
    </article>
  );
}

function TrendLine({
  title,
  values,
  formatter,
}: {
  title: string;
  values: number[];
  formatter: (value: number) => string;
}) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);
  const x = (index: number) =>
    values.length === 1 ? 300 : 18 + index * (564 / (values.length - 1));
  const y = (value: number) => 128 - ((value - min) / range) * 108;
  const points = values.map((value, index) => `${x(index)},${y(value)}`).join(' ');

  return (
    <div className="trend-chart">
      <div className="trend-chart-heading">
        <span>{title}</span>
        <strong>{formatter(values[values.length - 1] ?? 0)}</strong>
      </div>
      <svg viewBox="0 0 600 150" role="img" aria-label={`${title} history trend`}>
        <line x1="12" y1="20" x2="588" y2="20" />
        <line x1="12" y1="74" x2="588" y2="74" />
        <line x1="12" y1="128" x2="588" y2="128" />
        <polyline points={points} />
        {values.map((value, index) => (
          <circle key={index} cx={x(index)} cy={y(value)} r="3.5" />
        ))}
      </svg>
      <div className="trend-chart-foot">
        <span>{values.length} saved snapshots</span>
        <span>Latest: {formatter(values[values.length - 1] ?? 0)}</span>
      </div>
    </div>
  );
}

interface OverviewTabProps {
  channel: ChannelAnalytics | null;
  dataSource: ChannelDataSource | null;
  channelHistory: ChannelSnapshot[];
  historyRange: '7d' | '30d' | '90d' | 'all';
  setHistoryRange: (range: '7d' | '30d' | '90d' | 'all') => void;
  apiKey: string;
  competitorReferences: string;
  setCompetitorReferences: (val: string) => void;
  competitors: ChannelAnalytics[];
  comparisonFailures: string[];
  compareLoading: boolean;
  compareError: string | null;
  analyzeCompetitors: (event: React.FormEvent<HTMLFormElement>) => void;
  onCompareSamples: () => void;
}

export function OverviewTab({
  channel,
  dataSource,
  channelHistory,
  historyRange,
  setHistoryRange,
  apiKey,
  competitorReferences,
  setCompetitorReferences,
  competitors,
  comparisonFailures,
  compareLoading,
  compareError,
  analyzeCompetitors,
  onCompareSamples,
}: OverviewTabProps) {
  const visibleChannelHistory = useMemo(() => {
    if (historyRange === 'all') return channelHistory;
    const days = historyRange === '7d' ? 7 : historyRange === '30d' ? 30 : 90;
    const cutoff = Date.now() - days * 86400000;
    return channelHistory.filter((snapshot) => {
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

  const profileChecks = channel
    ? [
        {
          label: 'Channel description',
          available: Boolean(channel.description.trim()),
          detail: channel.description.trim()
            ? `${channel.description.trim().length.toLocaleString()} characters published`
            : 'No public description returned',
        },
        {
          label: 'Custom channel URL',
          available: Boolean(channel.customUrl?.trim()),
          detail: channel.customUrl?.trim() || 'No custom URL returned',
        },
        {
          label: 'Channel thumbnail',
          available: Boolean(channel.thumbnail),
          detail: channel.thumbnail ? 'Public channel image available' : 'No thumbnail returned',
        },
        {
          label: 'Country metadata',
          available: Boolean(channel.country?.trim()),
          detail: channel.country?.trim() || 'Country not provided',
        },
      ]
    : [];
  const profileCheckCount = profileChecks.filter((check) => check.available).length;

  const healthScorecard = useMemo(() => {
    if (!channel) return null;
    const dated = channel.recentVideos
      .filter((video) => video.publishedAt && Number.isFinite(new Date(video.publishedAt).getTime()))
      .map((video) => new Date(video.publishedAt!).getTime())
      .sort((a, b) => b - a);
    const now = Date.now();
    const ageDays = dated.length ? Math.max(0, (now - dated[0]) / 86400000) : null;
    const activityScore =
      ageDays == null ? 0 : ageDays <= 30 ? 25 : ageDays <= 90 ? 19 : ageDays <= 180 ? 12 : 5;
    const gaps = dated
      .slice(0, -1)
      .map((date, index) => (date - dated[index + 1]) / 86400000)
      .filter((gap) => gap >= 0);
    let consistencyScore = 0;
    let consistencyDetail = 'Need at least two dated uploads to assess cadence.';
    if (gaps.length >= 3) {
      const sorted = [...gaps].sort((a, b) => a - b);
      const medianGap =
        sorted.length % 2
          ? sorted[Math.floor(sorted.length / 2)]
          : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      const deviations = gaps.map((gap) => Math.abs(gap - medianGap)).sort((a, b) => a - b);
      const mad =
        deviations.length % 2
          ? deviations[Math.floor(deviations.length / 2)]
          : (deviations[deviations.length / 2 - 1] + deviations[deviations.length / 2]) / 2;
      const variability = medianGap > 0 ? mad / medianGap : mad === 0 ? 0 : 1;
      consistencyScore =
        variability <= 0.35 ? 25 : variability <= 0.7 ? 20 : variability <= 1.2 ? 14 : 8;
      consistencyDetail = `Median gap ${Math.round(medianGap)} days; cadence variation ${Math.round(variability * 100)}%.`;
    } else if (gaps.length) {
      consistencyScore = 10;
      consistencyDetail = `Only ${gaps.length} interval available; more dated uploads will improve this estimate.`;
    }
    const profileFields = [
      Boolean(channel.description.trim()),
      Boolean(channel.customUrl?.trim()),
      Boolean(channel.thumbnail),
      Boolean(channel.country?.trim()),
    ];
    const profileScore = profileFields.filter(Boolean).length * 5;
    const interactionVisible = channel.recentVideos.filter(
      (video) => video.likes != null || video.comments != null,
    ).length;
    const interactionCoverage = channel.recentVideos.length
      ? interactionVisible / channel.recentVideos.length
      : 0;
    const engagementScore =
      interactionCoverage >= 0.8
        ? 15
        : interactionCoverage >= 0.5
        ? 11
        : interactionCoverage > 0
        ? 6
        : 0;
    const historyScore =
      channelHistory.length >= 6
        ? 15
        : channelHistory.length >= 3
        ? 10
        : channelHistory.length >= 2
        ? 6
        : channelHistory.length === 1
        ? 3
        : 0;
    const items = [
      {
        label: 'Recent channel activity',
        score: activityScore,
        max: 25,
        detail:
          ageDays == null
            ? 'No recent upload dates available.'
            : ageDays < 1
            ? 'Latest dated upload is less than a day old.'
            : `Latest dated upload was ${Math.floor(ageDays)} days ago.`,
      },
      {
        label: 'Publishing consistency',
        score: consistencyScore,
        max: 25,
        detail: consistencyDetail,
      },
      {
        label: 'Public profile completeness',
        score: profileScore,
        max: 20,
        detail: `${profileFields.filter(Boolean).length} of 4 public profile fields are available.`,
      },
      {
        label: 'Engagement data visibility',
        score: engagementScore,
        max: 15,
        detail: `${interactionVisible} of ${channel.recentVideos.length} sampled videos expose likes or comments.`,
      },
      {
        label: 'Historical tracking',
        score: historyScore,
        max: 15,
        detail: `${channelHistory.length} saved channel snapshots recorded in this browser.`,
      },
    ];
    const total = items.reduce((sum, item) => sum + item.score, 0);
    const label =
      total >= 80
        ? 'Strong data readiness'
        : total >= 60
        ? 'Good foundation'
        : total >= 40
        ? 'Room to improve'
        : 'Limited public signals';
    const nextStep = [...items].sort((a, b) => b.max - b.score - (a.max - a.score))[0];
    return { total, label, items, nextStep };
  }, [channel, channelHistory]);

  const coverage = useMemo(() => {
    if (!channel) return null;
    const videos = channel.recentVideos;
    const total = videos.length;
    const dated = videos.filter(
      (video) => video.publishedAt && Number.isFinite(new Date(video.publishedAt).getTime()),
    ).length;
    const likes = videos.filter((video) => video.likes != null).length;
    const comments = videos.filter((video) => video.comments != null).length;
    const profileFieldsCount = [
      Boolean(channel.description.trim()),
      Boolean(channel.customUrl?.trim()),
      Boolean(channel.thumbnail),
      Boolean(channel.country?.trim()),
    ].filter(Boolean).length;
    return {
      total,
      hiddenSubscribers: channel.subscribers == null,
      snapshots: channelHistory.length,
      rows: [
        {
          label: 'Upload dates',
          count: dated,
          total,
          detail: 'Used for publishing rhythm and video age calculations.',
        },
        {
          label: 'Public likes',
          count: likes,
          total,
          detail: 'Used only where YouTube returns a visible like count.',
        },
        {
          label: 'Public comments',
          count: comments,
          total,
          detail: 'Used only where YouTube returns a visible comment count.',
        },
        {
          label: 'Channel profile fields',
          count: profileFieldsCount,
          total: 4,
          detail: 'Description, custom URL, thumbnail, and country.',
        },
      ],
    };
  }, [channel, channelHistory]);

  return (
    <div className="tab-stack">
      {channel && (
        <>
          <section className="section-block">
            <div className="section-heading">
              <div>
                <span className="section-kicker">01 / CHANNEL</span>
                <h3>Channel overview</h3>
              </div>
              <span className="section-note">
                {dataSource === 'sample'
                  ? 'SAMPLE TOTALS'
                  : dataSource === 'imported'
                  ? 'IMPORTED TOTALS'
                  : 'CURRENT PUBLIC TOTALS'}
              </span>
            </div>
            <div className="metrics-grid">
              <MetricCard
                label="Subscribers"
                value={channel.subscribers == null ? 'Hidden' : formatNumber(channel.subscribers)}
                detail={
                  channel.subscribers == null
                    ? 'Hidden by channel owner'
                    : 'Public subscriber count'
                }
                icon={Users}
              />
              <MetricCard
                label="Total views"
                value={formatNumber(channel.views)}
                detail="Lifetime channel views"
                icon={Eye}
              />
              <MetricCard
                label="Videos published"
                value={formatNumber(channel.videos)}
                detail="Total public uploads"
                icon={Video}
              />
              <MetricCard
                label="Average views / video"
                value={formatNumber(channel.averageViewsPerVideo)}
                detail="Lifetime views ÷ uploads"
                icon={TrendingUp}
              />
            </div>
          </section>

          <section className="glass-panel history-panel">
            <div className="section-heading">
              <div>
                <span className="section-kicker">02 / HISTORICAL INTELLIGENCE</span>
                <h3>Channel growth history</h3>
                <p className="muted-copy">
                  Review saved totals and compare change across a selected period.
                </p>
              </div>
              <span className="section-note">SAVED SNAPSHOTS</span>
            </div>
            <div className="history-toolbar">
              <div className="history-range-control" role="group" aria-label="History date range">
                {(
                  [
                    { value: '7d', label: '7D' },
                    { value: '30d', label: '30D' },
                    { value: '90d', label: '90D' },
                    { value: 'all', label: 'All' },
                  ] as const
                ).map((option) => (
                  <button
                    type="button"
                    key={option.value}
                    className={historyRange === option.value ? 'is-active' : ''}
                    aria-pressed={historyRange === option.value}
                    onClick={() => setHistoryRange(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="export-button"
                onClick={() => exportHistoryCsv(channel.channelId, channelHistory)}
                disabled={!channelHistory.length}
              >
                <Download size={13} /> Export history
              </button>
            </div>
            {visibleChannelHistory.length >= 2 ? (
              <div className="history-content">
                <div className="history-stat-row">
                  <div>
                    <span>First in period</span>
                    <strong>{formatDate(visibleChannelHistory[0].capturedAt)}</strong>
                  </div>
                  <div>
                    <span>Latest in period</span>
                    <strong>
                      {formatDate(visibleChannelHistory[visibleChannelHistory.length - 1].capturedAt)}
                    </strong>
                  </div>
                  <div>
                    <span>Snapshots in period</span>
                    <strong>{visibleChannelHistory.length}</strong>
                  </div>
                </div>
                <div className="history-change-grid">
                  {(
                    [
                      { key: 'subscribers', label: 'Subscriber change' },
                      { key: 'views', label: 'View change' },
                      { key: 'videos', label: 'Video change' },
                    ] as const
                  ).map((metric) => {
                    const value = historyChange?.[metric.key] ?? null;
                    return (
                      <article key={metric.key}>
                        <span>{metric.label}</span>
                        <strong className={value != null && value > 0 ? 'is-positive' : ''}>
                          {value == null ? '—' : `${value > 0 ? '+' : ''}${formatNumber(value)}`}
                        </strong>
                        <small>First to latest saved snapshot</small>
                      </article>
                    );
                  })}
                </div>
                {visibleChannelHistory.some((snapshot) => snapshot.subscribers != null) && (
                  <TrendLine
                    title="Subscriber count"
                    values={visibleChannelHistory
                      .filter((snapshot) => snapshot.subscribers != null)
                      .map((snapshot) => snapshot.subscribers as number)}
                    formatter={formatNumber}
                  />
                )}
                <TrendLine
                  title="Lifetime channel views"
                  values={visibleChannelHistory.map((snapshot) => snapshot.views)}
                  formatter={formatNumber}
                />
                <TrendLine
                  title="Published videos"
                  values={visibleChannelHistory.map((snapshot) => snapshot.videos)}
                  formatter={formatNumber}
                />
              </div>
            ) : (
              <div className="history-empty">
                <Activity size={22} />
                <strong>
                  {visibleChannelHistory.length === 1
                    ? 'One snapshot in this period.'
                    : channelHistory.length
                    ? 'No snapshots in this period yet.'
                    : 'Start building a channel timeline.'}
                </strong>
                <span>
                  {visibleChannelHistory.length === 1
                    ? 'Run another lookup later or import a CSV/Excel timeline to compare changes.'
                    : 'Each successful lookup saves public totals in this browser. Choose a wider period, import a spreadsheet, or load a sample channel.'}
                </span>
              </div>
            )}
            <p className="compare-disclaimer">
              Changes compare the earliest and latest saved snapshots in the selected period; they
              are not daily growth rates. History is stored locally in this browser unless exported
              via Workspace Backup.
            </p>
          </section>

          {healthScorecard && (
            <section className="glass-panel health-score-panel">
              <div className="section-heading">
                <div>
                  <span className="section-kicker">03 / DATA READINESS</span>
                  <h3>Channel Health Score</h3>
                  <p className="muted-copy">
                    A transparent readiness snapshot from channel data and locally saved history.
                  </p>
                </div>
                <span className="section-note">CREATORIQ INDICATOR</span>
              </div>
              <div className="health-score-layout">
                <div
                  className="health-score-orb"
                  style={
                    {
                      '--health-progress': `${healthScorecard.total * 3.6}deg`,
                    } as React.CSSProperties
                  }
                >
                  <div>
                    <strong>{healthScorecard.total}</strong>
                    <span>out of 100</span>
                  </div>
                </div>
                <div className="health-score-overview">
                  <span className="health-score-label">{healthScorecard.label}</span>
                  <h4>Channel data readiness</h4>
                  <p>
                    This score measures how complete and analyzable the available signals are. It is
                    not a rating of creator quality, audience satisfaction, or future growth.
                  </p>
                  <div className="health-score-next">
                    <span>Biggest improvement opportunity</span>
                    <strong>{healthScorecard.nextStep.label}</strong>
                    <small>
                      {healthScorecard.nextStep.max - healthScorecard.nextStep.score} possible
                      points from this category
                    </small>
                  </div>
                </div>
              </div>
              <div className="health-score-breakdown">
                {healthScorecard.items.map((item) => (
                  <article key={item.label}>
                    <div className="health-score-item-heading">
                      <strong>{item.label}</strong>
                      <b>
                        {item.score}
                        <span> / {item.max}</span>
                      </b>
                    </div>
                    <div className="health-score-track">
                      <span style={{ width: `${(item.score / item.max) * 100}%` }} />
                    </div>
                    <p>{item.detail}</p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {coverage && (
            <section className="glass-panel data-coverage-panel">
              <div className="section-heading">
                <div>
                  <span className="section-kicker">04 / DATA TRANSPARENCY</span>
                  <h3>Data coverage &amp; availability</h3>
                  <p className="muted-copy">
                    See exactly which fields are available to power CreatorIQ insights.
                  </p>
                </div>
                <span className="section-note">
                  <ShieldCheck size={12} /> SOURCE-AWARE ANALYSIS
                </span>
              </div>
              <div className="coverage-summary-grid">
                <article>
                  <span>Recent videos sampled</span>
                  <strong>{coverage.total}</strong>
                  <small>Available for video &amp; strategy analysis</small>
                </article>
                <article>
                  <span>Saved history snapshots</span>
                  <strong>{coverage.snapshots}</strong>
                  <small>Stored locally in this browser</small>
                </article>
                <article>
                  <span>Subscriber count</span>
                  <strong>
                    {coverage.hiddenSubscribers ? 'Hidden' : formatNumber(channel.subscribers)}
                  </strong>
                  <small>
                    {coverage.hiddenSubscribers ? 'Not publicly available' : 'Channel total'}
                  </small>
                </article>
              </div>
              <div className="coverage-list">
                {coverage.rows.map((row) => {
                  const percent = row.total ? Math.round((row.count / row.total) * 100) : 0;
                  return (
                    <article key={row.label}>
                      <div className="coverage-row-heading">
                        <strong>{row.label}</strong>
                        <b>
                          {row.count} <span>/ {row.total}</span>
                        </b>
                      </div>
                      <div
                        className="coverage-track"
                        role="progressbar"
                        aria-label={row.label}
                        aria-valuemin={0}
                        aria-valuemax={row.total}
                        aria-valuenow={row.count}
                      >
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <p>{row.detail}</p>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          <section className="glass-panel profile-audit-panel">
            <div className="section-heading">
              <div>
                <span className="section-kicker">05 / CHANNEL IDENTITY</span>
                <h3>Channel Profile Checklist</h3>
                <p className="muted-copy">
                  A quick review of the public profile fields returned for this channel.
                </p>
              </div>
              <span className="section-note">METADATA CHECK</span>
            </div>
            <div className="profile-audit-score">
              <strong>
                {profileCheckCount}
                <span> / {profileChecks.length}</span>
              </strong>
              <div>
                <b>Profile fields available</b>
                <small>This is a metadata checklist, not an SEO or channel-quality score.</small>
              </div>
            </div>
            <div className="profile-audit-list">
              {profileChecks.map((check) => (
                <article className="profile-audit-item" key={check.label}>
                  <span
                    className={`profile-audit-status ${check.available ? 'is-present' : 'is-missing'}`}
                  >
                    {check.available ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                  </span>
                  <span className="profile-audit-copy">
                    <strong>{check.label}</strong>
                    <small>{check.detail}</small>
                  </span>
                  <span
                    className={`profile-audit-tag ${check.available ? 'is-present' : 'is-missing'}`}
                  >
                    {check.available ? 'Available' : 'Missing'}
                  </span>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      <section className="glass-panel compare-panel">
        <div className="compare-intro">
          <div>
            <span className="section-kicker">06 / COMPETITIVE RESEARCH</span>
            <h2>Competitor intelligence</h2>
            <p>Compare public channel size and recent video performance side by side.</p>
          </div>
          <div className="compare-icon">
            <Users size={22} />
          </div>
        </div>
        <form className="compare-form" onSubmit={analyzeCompetitors}>
          <div className="field compare-input-field">
            <label htmlFor="competitor-references">CHANNELS TO COMPARE · 2–5 CHANNELS</label>
            <div className="input-wrap compare-input-wrap">
              <Users size={17} />
              <input
                id="competitor-references"
                value={competitorReferences}
                onChange={(e) => setCompetitorReferences(e.target.value)}
                placeholder="@channelone, @channeltwo, @channelthree"
              />
            </div>
            <span className="compare-hint">
              Separate handles, channel IDs, or YouTube URLs with commas or new lines.
            </span>
          </div>
          <div className="compare-actions-row">
            <button
              className="analyze-button compare-button"
              type="submit"
              disabled={compareLoading || !apiKey.trim() || !competitorReferences.trim()}
            >
              {compareLoading ? <LoaderCircle className="spin" size={18} /> : <BarChart3 size={18} />}
              {compareLoading ? 'Comparing…' : 'Compare channels'}
            </button>
            <button
              type="button"
              className="export-button compare-sample-button"
              onClick={onCompareSamples}
            >
              Compare sample channels
            </button>
          </div>
        </form>
        {!apiKey.trim() && (
          <p className="compare-hint compare-key-hint">
            <KeyRound size={14} /> Enter your YouTube API key above for live comparisons, or click
            Compare sample channels.
          </p>
        )}
        {compareError && (
          <div className="compare-message" role="status">
            {compareError}
          </div>
        )}
        {compareLoading && (
          <div className="compare-progress">
            Analyzing channels one at a time to reduce request spikes… {competitors.length} completed.
          </div>
        )}
        {comparisonFailures.length > 0 && (
          <div className="compare-message">Could not find: {comparisonFailures.join(', ')}</div>
        )}
        {competitors.length > 0 && (
          <div className="comparison-results">
            <div className="comparison-summary">
              <div>
                <span className="section-kicker">CHANNEL COMPARISON</span>
                <strong>{competitors.length} channels analyzed</strong>
              </div>
              <span className="count-chip">SORTED BY RECENT AVERAGE VIEWS</span>
            </div>
            <div className="table-scroll">
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>CHANNEL</th>
                    <th>SUBSCRIBERS</th>
                    <th>TOTAL VIEWS</th>
                    <th>VIDEOS</th>
                    <th>AVG. RECENT VIEWS</th>
                    <th>ENGAGEMENT</th>
                    <th>LATEST UPLOAD</th>
                  </tr>
                </thead>
                <tbody>
                  {[...competitors]
                    .sort((a, b) => (b.averageRecentViews ?? -1) - (a.averageRecentViews ?? -1))
                    .map((item, index) => (
                      <tr key={item.channelId}>
                        <td>
                          <a
                            className="competitor-name"
                            href={item.channelUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {item.thumbnail && <img src={item.thumbnail} alt="" />}
                            <span>
                              {item.title}
                              {index === 0 && <small>TOP RECENT REACH</small>}
                            </span>
                            <ExternalLink size={12} />
                          </a>
                        </td>
                        <td>{item.subscribers == null ? 'Hidden' : formatNumber(item.subscribers)}</td>
                        <td>{formatNumber(item.views)}</td>
                        <td>{formatNumber(item.videos)}</td>
                        <td>
                          <strong>{formatNumber(item.averageRecentViews)}</strong>
                        </td>
                        <td>
                          {item.recentEngagementRate == null ? '—' : `${item.recentEngagementRate}%`}
                        </td>
                        <td>{formatDate(item.latestUploadAt)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p className="compare-disclaimer">
              This is a snapshot comparison, not a subscriber-growth ranking. Recent average views
              are based on up to 25 latest uploads.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
