import React, { useMemo } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  ExternalLink,
  MessageCircle,
  ThumbsUp,
  Video,
} from 'lucide-react';
import type { ChannelAnalytics } from '../types';
import { formatDate, formatNumber } from '../utils/formatters';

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

interface VideosTabProps {
  channel: ChannelAnalytics;
  selectedVideoIds: string[];
  toggleComparedVideo: (videoId: string) => void;
}

export function VideosTab({
  channel,
  selectedVideoIds,
  toggleComparedVideo,
}: VideosTabProps) {
  const bars = useMemo(() => {
    if (!channel.recentVideos.length) return [];
    const max = Math.max(...channel.recentVideos.map((v) => v.views), 1);
    return channel.recentVideos
      .slice(0, 8)
      .map((v) => ({ ...v, width: Math.max(3, (v.views / max) * 100) }));
  }, [channel]);

  const topVideos = useMemo(
    () => [...channel.recentVideos].sort((a, b) => b.views - a.views).slice(0, 5),
    [channel],
  );

  const videoViewDistribution = useMemo(() => {
    if (channel.recentVideos.length < 3) return null;
    const sortedViews = channel.recentVideos.map((video) => video.views).sort((a, b) => a - b);
    const middle = Math.floor(sortedViews.length / 2);
    const medianViews =
      sortedViews.length % 2
        ? sortedViews[middle]
        : (sortedViews[middle - 1] + sortedViews[middle]) / 2;
    const ranked = channel.recentVideos.map((video) => ({
      ...video,
      ratio: medianViews > 0 ? video.views / medianViews : null,
    }));
    return {
      medianViews,
      sampleSize: ranked.length,
      aboveTypical:
        medianViews > 0 ? ranked.filter((video) => video.ratio != null && video.ratio >= 1.5).length : 0,
      belowTypical:
        medianViews > 0 ? ranked.filter((video) => video.ratio != null && video.ratio <= 0.5).length : 0,
      strongest:
        medianViews > 0
          ? [...ranked].sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0)).slice(0, 3)
          : [],
      weakest:
        medianViews > 0
          ? [...ranked].sort((a, b) => (a.ratio ?? 0) - (b.ratio ?? 0)).slice(0, 3)
          : [],
    };
  }, [channel]);

  const growthAnalyzed = useMemo(() => {
    const analyzed = channel.recentVideos.flatMap((video) => {
      if (!video.publishedAt) return [];
      const published = new Date(video.publishedAt).getTime();
      if (!Number.isFinite(published) || published > Date.now()) return [];
      const ageDays = Math.max(1, (Date.now() - published) / 86400000);
      return [{ ...video, ageDays, viewsPerDay: video.views / ageDays }];
    });
    const rates = analyzed.map((video) => video.viewsPerDay).sort((a, b) => a - b);
    const middle = Math.floor(rates.length / 2);
    const medianRate = rates.length
      ? rates.length % 2
        ? rates[middle]
        : (rates[middle - 1] + rates[middle]) / 2
      : 0;
    const ranked = [...analyzed].sort((a, b) => b.viewsPerDay - a.viewsPerDay);
    const averageRate = analyzed.length
      ? analyzed.reduce((sum, video) => sum + video.viewsPerDay, 0) / analyzed.length
      : 0;
    return { analyzed, medianRate, averageRate, ranked };
  }, [channel]);

  const engagementData = useMemo(() => {
    const eligible = channel.recentVideos.filter(
      (video) => video.views > 0 && (video.likes != null || video.comments != null),
    );
    const likeSample = eligible.filter((video) => video.likes != null);
    const commentSample = eligible.filter((video) => video.comments != null);
    const completeSample = eligible.filter(
      (video) => video.likes != null && video.comments != null,
    );
    const likeViews = likeSample.reduce((sum, video) => sum + video.views, 0);
    const commentViews = commentSample.reduce((sum, video) => sum + video.views, 0);
    const completeViews = completeSample.reduce((sum, video) => sum + video.views, 0);
    const totalLikes = likeSample.reduce((sum, video) => sum + (video.likes ?? 0), 0);
    const totalComments = commentSample.reduce((sum, video) => sum + (video.comments ?? 0), 0);
    const likeRate = likeViews > 0 ? (totalLikes / likeViews) * 1000 : null;
    const commentRate = commentViews > 0 ? (totalComments / commentViews) * 1000 : null;
    const combinedRate =
      completeViews > 0
        ? (completeSample.reduce(
            (sum, video) => sum + (video.likes ?? 0) + (video.comments ?? 0),
            0,
          ) /
            completeViews) *
          1000
        : null;
    const ranked = [...completeSample]
      .map((video) => ({
        ...video,
        likeRate: ((video.likes ?? 0) / video.views) * 1000,
        commentRate: ((video.comments ?? 0) / video.views) * 1000,
        interactionRate: (((video.likes ?? 0) + (video.comments ?? 0)) / video.views) * 1000,
      }))
      .sort((a, b) => b.interactionRate - a.interactionRate)
      .slice(0, 5);
    return {
      eligible,
      likeSample,
      commentSample,
      completeSample,
      likeRate,
      commentRate,
      combinedRate,
      ranked,
    };
  }, [channel]);

  const comparedVideos = channel.recentVideos.filter((video) =>
    selectedVideoIds.includes(video.videoId),
  );
  const comparedViewsTotal = comparedVideos.reduce((sum, video) => sum + video.views, 0);
  const bestComparedVideo = comparedVideos.length
    ? [...comparedVideos].sort((a, b) => b.views - a.views)[0]
    : null;

  const fmtRate = (value: number) =>
    new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);
  const fmtPer1k = (value: number | null) => (value == null ? '—' : value.toFixed(2));

  return (
    <div className="tab-stack">
      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="section-kicker">01 / PERFORMANCE</span>
            <h3>Recent video performance</h3>
          </div>
          <span className="section-note">LATEST {channel.recentVideoCount} UPLOADS</span>
        </div>
        <div className="metrics-grid">
          <MetricCard
            label="Average recent views"
            value={formatNumber(channel.averageRecentViews)}
            detail="Across latest videos"
            icon={BarChart3}
          />
          <MetricCard
            label="Average likes"
            value={formatNumber(channel.averageRecentLikes)}
            detail="Where likes are public"
            icon={ThumbsUp}
          />
          <MetricCard
            label="Average comments"
            value={formatNumber(channel.averageRecentComments)}
            detail="Where comments are public"
            icon={MessageCircle}
          />
          <MetricCard
            label="Recent engagement"
            value={channel.recentEngagementRate == null ? '—' : `${channel.recentEngagementRate}%`}
            detail="(Likes + comments) ÷ views"
            icon={Activity}
          />
        </div>
      </section>

      {bars.length > 0 && (
        <section className="analysis-grid">
          <div className="glass-card chart-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">02 / VIDEO REACH</span>
                <h3>Latest uploads · views</h3>
              </div>
              <BarChart3 size={19} />
            </div>
            <p className="muted-copy">Relative comparison of recent videos in this sample.</p>
            <div className="bar-list">
              {bars.map((video, i) => (
                <div className="bar-row" key={video.videoId}>
                  <div className="bar-label">
                    <span>{video.title}</span>
                    <strong>{formatNumber(video.views)}</strong>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${video.width}%`, animationDelay: `${i * 55}ms` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="glass-card activity-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">PUBLISHING</span>
                <h3>Channel activity</h3>
              </div>
              <CalendarDays size={19} />
            </div>
            <p className="muted-copy">Latest upload found in the channel's recent sample.</p>
            <div className="latest-date">
              <span>MOST RECENT UPLOAD</span>
              <strong>{formatDate(channel.latestUploadAt)}</strong>
            </div>
            <div className="activity-line">
              <span>Videos analyzed</span>
              <strong>{channel.recentVideoCount}</strong>
            </div>
            <div className="activity-line">
              <span>Recent views total</span>
              <strong>{formatNumber(channel.recentVideos.reduce((s, v) => s + v.views, 0))}</strong>
            </div>
            <div className="activity-line">
              <span>Average recent views</span>
              <strong>{formatNumber(channel.averageRecentViews)}</strong>
            </div>
          </div>
        </section>
      )}

      <section className="glass-panel video-insights-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">03 / TOP UPLOADS</span>
            <h3>Top-performing recent videos</h3>
          </div>
          <span className="section-note">TOP 5 BY VIEWS</span>
        </div>
        {topVideos.length ? (
          <div className="top-video-list">
            {topVideos.map((video, index) => (
              <a
                className="top-video-row"
                key={video.videoId}
                href={video.url}
                target="_blank"
                rel="noreferrer"
              >
                <span className="video-rank">{String(index + 1).padStart(2, '0')}</span>
                {video.thumbnail && <img src={video.thumbnail} alt="" />}
                <span className="top-video-title">
                  {video.title}
                  <small>{formatDate(video.publishedAt)}</small>
                </span>
                <span className="top-video-views">
                  <strong>{formatNumber(video.views)}</strong>
                  <small>VIEWS</small>
                </span>
                <span className="top-video-engagement">
                  <strong>
                    {video.views > 0 && (video.likes != null || video.comments != null)
                      ? `${(((video.likes ?? 0) + (video.comments ?? 0)) / video.views * 100).toFixed(2)}%`
                      : '—'}
                  </strong>
                  <small>ENGAGEMENT</small>
                </span>
                <ExternalLink size={14} />
              </a>
            ))}
          </div>
        ) : (
          <div className="history-empty">
            No per-video records are available for this dataset (for example, CSV/Excel channel
            history files only contain channel-level snapshots).
          </div>
        )}
      </section>

      <section className="glass-panel outlier-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">04 / PERFORMANCE PATTERNS</span>
            <h3>Video View Outlier Insights</h3>
            <p className="muted-copy">
              Spot uploads that sit noticeably above or below the recent sample's typical view count.
            </p>
          </div>
          <span className="section-note">MEDIAN-BASED</span>
        </div>
        {videoViewDistribution && videoViewDistribution.medianViews > 0 ? (
          <>
            <div className="outlier-summary">
              <article>
                <span>Typical recent views (median)</span>
                <strong>{formatNumber(videoViewDistribution.medianViews)}</strong>
                <small>Middle value in the returned sample</small>
              </article>
              <article>
                <span>At least 1.5× the median</span>
                <strong>{videoViewDistribution.aboveTypical}</strong>
                <small>Videos above the sample baseline</small>
              </article>
              <article>
                <span>At most 0.5× the median</span>
                <strong>{videoViewDistribution.belowTypical}</strong>
                <small>Videos below the sample baseline</small>
              </article>
            </div>
            <div className="outlier-columns">
              <div className="outlier-list">
                <div className="outlier-list-heading">
                  <strong>Highest relative reach</strong>
                  <span>vs. sample median</span>
                </div>
                {videoViewDistribution.strongest.map((video) => (
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noreferrer"
                    className="outlier-row"
                    key={video.videoId}
                  >
                    {video.thumbnail ? (
                      <img src={video.thumbnail} alt="" />
                    ) : (
                      <span className="outlier-thumb-fallback">
                        <Video size={17} />
                      </span>
                    )}
                    <span className="outlier-video-copy">
                      <strong>{video.title}</strong>
                      <small>{formatNumber(video.views)} views</small>
                    </span>
                    <span className="outlier-ratio positive">{video.ratio!.toFixed(1)}×</span>
                  </a>
                ))}
              </div>
              <div className="outlier-list">
                <div className="outlier-list-heading">
                  <strong>Lowest relative reach</strong>
                  <span>vs. sample median</span>
                </div>
                {videoViewDistribution.weakest.map((video) => (
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noreferrer"
                    className="outlier-row"
                    key={video.videoId}
                  >
                    {video.thumbnail ? (
                      <img src={video.thumbnail} alt="" />
                    ) : (
                      <span className="outlier-thumb-fallback">
                        <Video size={17} />
                      </span>
                    )}
                    <span className="outlier-video-copy">
                      <strong>{video.title}</strong>
                      <small>{formatNumber(video.views)} views</small>
                    </span>
                    <span className="outlier-ratio">{video.ratio!.toFixed(1)}×</span>
                  </a>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="history-empty">
            <Activity size={22} />
            <strong>More recent video data is needed.</strong>
            <span>
              At least three uploads with a non-zero median view count are needed to compare
              relative reach.
            </span>
          </div>
        )}
      </section>

      <section className="glass-panel video-growth-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">05 / VIDEO LIFECYCLE ANALYSIS</span>
            <h3>Video Growth &amp; Performance Analyzer</h3>
            <p className="muted-copy">
              Compare lifetime views against upload age to reduce bias toward older videos.
            </p>
          </div>
          <span className="section-note">AGE-ADJUSTED SAMPLE</span>
        </div>
        {growthAnalyzed.analyzed.length ? (
          <>
            <div className="video-growth-summary">
              <article>
                <span>Analyzed uploads</span>
                <strong>{growthAnalyzed.analyzed.length}</strong>
                <small>With a valid published date</small>
              </article>
              <article>
                <span>Median lifetime views / day</span>
                <strong>{fmtRate(growthAnalyzed.medianRate)}</strong>
                <small>Middle rate in this returned sample</small>
              </article>
              <article>
                <span>Average lifetime views / day</span>
                <strong>{fmtRate(growthAnalyzed.averageRate)}</strong>
                <small>Mean across analyzed uploads</small>
              </article>
            </div>
            <div className="video-growth-columns">
              {(
                [
                  { videos: growthAnalyzed.ranked.slice(0, 5), label: 'Highest age-adjusted rate' },
                  {
                    videos: [...growthAnalyzed.ranked].reverse().slice(0, 5),
                    label: 'Lowest age-adjusted rate',
                  },
                ] as const
              ).map((group) => (
                <div className="video-growth-list" key={group.label}>
                  <div className="video-growth-list-heading">
                    <strong>{group.label}</strong>
                    <span>Lifetime views divided by elapsed days</span>
                  </div>
                  {group.videos.map((video) => (
                    <a
                      className="video-growth-row"
                      href={video.url}
                      target="_blank"
                      rel="noreferrer"
                      key={video.videoId}
                    >
                      {video.thumbnail ? (
                        <img src={video.thumbnail} alt="" />
                      ) : (
                        <span className="video-growth-thumb">
                          <Video size={16} />
                        </span>
                      )}
                      <span className="video-growth-copy">
                        <strong>{video.title}</strong>
                        <small>
                          {formatNumber(video.views)} views · {Math.floor(video.ageDays)} days
                          since upload
                        </small>
                      </span>
                      <span className="video-growth-rate">
                        <strong>{fmtRate(video.viewsPerDay)}</strong>
                        <small>views/day</small>
                      </span>
                      <span className="video-growth-relative">
                        {growthAnalyzed.medianRate > 0
                          ? `${(video.viewsPerDay / growthAnalyzed.medianRate).toFixed(1)}× median`
                          : '—'}
                      </span>
                    </a>
                  ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="history-empty">
            <Activity size={22} />
            <strong>No videos with usable upload dates are available.</strong>
            <span>Load a live or sample channel with recent uploads to view lifecycle rates.</span>
          </div>
        )}
      </section>

      <section className="glass-panel engagement-breakdown-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">06 / AUDIENCE RESPONSE</span>
            <h3>Engagement Breakdown Analyzer</h3>
            <p className="muted-copy">
              Compare likes and comments relative to views across the latest uploads.
            </p>
          </div>
          <span className="section-note">PER 1,000 VIEWS</span>
        </div>
        {engagementData.eligible.length ? (
          <>
            <div className="engagement-breakdown-summary">
              <article>
                <span>Likes per 1,000 views</span>
                <strong>{fmtPer1k(engagementData.likeRate)}</strong>
                <small>{engagementData.likeSample.length} videos with visible like counts</small>
              </article>
              <article>
                <span>Comments per 1,000 views</span>
                <strong>{fmtPer1k(engagementData.commentRate)}</strong>
                <small>
                  {engagementData.commentSample.length} videos with visible comment counts
                </small>
              </article>
              <article>
                <span>Combined interactions / 1,000</span>
                <strong>{fmtPer1k(engagementData.combinedRate)}</strong>
                <small>{engagementData.completeSample.length} videos with both metrics</small>
              </article>
            </div>
            <div className="engagement-breakdown-table-wrap">
              <div className="engagement-breakdown-table-heading">
                <strong>Highest observed interaction rates</strong>
                <span>Ranked only where both counts are available</span>
              </div>
              {engagementData.ranked.length ? (
                <div className="engagement-breakdown-table">
                  <div className="engagement-breakdown-row is-header">
                    <span>Video</span>
                    <span>Views</span>
                    <span>Likes / 1k</span>
                    <span>Comments / 1k</span>
                    <span>Total / 1k</span>
                  </div>
                  {engagementData.ranked.map((video) => (
                    <a
                      className="engagement-breakdown-row"
                      href={video.url}
                      target="_blank"
                      rel="noreferrer"
                      key={video.videoId}
                    >
                      <span className="engagement-breakdown-video">
                        {video.thumbnail ? (
                          <img src={video.thumbnail} alt="" />
                        ) : (
                          <span className="engagement-breakdown-thumb">
                            <Video size={15} />
                          </span>
                        )}
                        <strong>{video.title}</strong>
                      </span>
                      <span>{formatNumber(video.views)}</span>
                      <span>{video.likeRate.toFixed(2)}</span>
                      <span>{video.commentRate.toFixed(2)}</span>
                      <strong>{video.interactionRate.toFixed(2)}</strong>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="history-empty">
                  <Activity size={20} />
                  <strong>Not enough complete engagement data to rank videos.</strong>
                  <span>Likes and comments must both be publicly available.</span>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="history-empty">
            <Activity size={22} />
            <strong>Engagement data is not available for this sample.</strong>
            <span>Videos need at least one visible interaction count and non-zero views.</span>
          </div>
        )}
      </section>

      <section className="glass-panel video-compare-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">07 / VIDEO INTELLIGENCE</span>
            <h3>Video Comparison Studio</h3>
            <p className="muted-copy">
              Choose two to four uploads to compare their metrics side by side.
            </p>
          </div>
          <span className="count-chip">{comparedVideos.length} / 4 SELECTED</span>
        </div>
        <div className="video-compare-picker">
          {channel.recentVideos.map((video) => {
            const isSelected = selectedVideoIds.includes(video.videoId);
            const locked = !isSelected && selectedVideoIds.length >= 4;
            return (
              <button
                type="button"
                className={isSelected ? 'compare-pick compare-pick-active' : 'compare-pick'}
                key={video.videoId}
                onClick={() => toggleComparedVideo(video.videoId)}
                disabled={locked}
                aria-pressed={isSelected}
              >
                {video.thumbnail ? (
                  <img src={video.thumbnail} alt="" />
                ) : (
                  <span className="compare-pick-placeholder">
                    <Video size={18} />
                  </span>
                )}
                <span className="compare-pick-copy">
                  <strong>{video.title}</strong>
                  <small>
                    {formatDate(video.publishedAt)} · {formatNumber(video.views)} views
                  </small>
                </span>
                <span className="compare-pick-check">{isSelected ? '✓' : '+'}</span>
              </button>
            );
          })}
        </div>
        {comparedVideos.length >= 2 ? (
          <>
            <div className="video-compare-summary">
              <article>
                <span>Highest views in selection</span>
                <strong>{bestComparedVideo ? formatNumber(bestComparedVideo.views) : '—'}</strong>
                <small>{bestComparedVideo?.title ?? ''}</small>
              </article>
              <article>
                <span>Combined selected views</span>
                <strong>{formatNumber(comparedViewsTotal)}</strong>
                <small>Across {comparedVideos.length} selected videos</small>
              </article>
              <article>
                <span>Average views</span>
                <strong>{formatNumber(Math.round(comparedViewsTotal / comparedVideos.length))}</strong>
                <small>Selected videos only</small>
              </article>
            </div>
            <div className="video-compare-cards">
              {comparedVideos.map((video) => {
                const engagement =
                  video.views > 0 && (video.likes != null || video.comments != null)
                    ? (((video.likes ?? 0) + (video.comments ?? 0)) / video.views) * 100
                    : null;
                const viewShare =
                  comparedViewsTotal > 0 ? (video.views / comparedViewsTotal) * 100 : 0;
                return (
                  <article className="video-compare-card" key={video.videoId}>
                    {video.thumbnail ? (
                      <img className="video-compare-thumb" src={video.thumbnail} alt="" />
                    ) : (
                      <div className="video-compare-thumb video-compare-no-thumb">
                        <Video size={24} />
                      </div>
                    )}
                    <div className="video-compare-card-body">
                      <a href={video.url} target="_blank" rel="noreferrer">
                        {video.title} <ExternalLink size={12} />
                      </a>
                      <span className="video-compare-date">{formatDate(video.publishedAt)}</span>
                      <div className="video-compare-metrics">
                        <div>
                          <span>Views</span>
                          <strong>{formatNumber(video.views)}</strong>
                        </div>
                        <div>
                          <span>Likes</span>
                          <strong>{formatNumber(video.likes)}</strong>
                        </div>
                        <div>
                          <span>Comments</span>
                          <strong>{formatNumber(video.comments)}</strong>
                        </div>
                        <div>
                          <span>Engagement</span>
                          <strong>{engagement == null ? '—' : `${engagement.toFixed(2)}%`}</strong>
                        </div>
                      </div>
                      <div className="video-share-line">
                        <div>
                          <span>Share of selected views</span>
                          <strong>{viewShare.toFixed(1)}%</strong>
                        </div>
                        <div className="video-share-track">
                          <span style={{ width: `${viewShare}%` }} />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="history-empty">
            <BarChart3 size={22} />
            <strong>Select at least two videos to compare.</strong>
            <span>Choose up to four uploads from the list above.</span>
          </div>
        )}
      </section>

      <section className="glass-card table-card">
        <div className="table-heading">
          <div>
            <span className="section-kicker">08 / VIDEO LIBRARY</span>
            <h3>Latest videos</h3>
            <p className="muted-copy">Video-level statistics in this channel sample.</p>
          </div>
          <span className="count-chip">{channel.recentVideos.length} VIDEOS</span>
        </div>
        {channel.recentVideos.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>VIDEO</th>
                  <th>PUBLISHED</th>
                  <th>VIEWS</th>
                  <th>LIKES</th>
                  <th>COMMENTS</th>
                </tr>
              </thead>
              <tbody>
                {channel.recentVideos.map((v) => (
                  <tr key={v.videoId}>
                    <td>
                      <a className="video-link" href={v.url} target="_blank" rel="noreferrer">
                        {v.thumbnail && <img src={v.thumbnail} alt="" />}
                        <span>{v.title}</span>
                        <ExternalLink size={13} />
                      </a>
                    </td>
                    <td>{formatDate(v.publishedAt)}</td>
                    <td>{formatNumber(v.views)}</td>
                    <td>{formatNumber(v.likes)}</td>
                    <td>{formatNumber(v.comments)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-table">No recent video records were loaded for this channel.</div>
        )}
      </section>
    </div>
  );
}
