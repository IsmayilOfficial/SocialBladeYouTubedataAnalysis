import React, { useMemo } from 'react';
import { Activity, CalendarDays, ExternalLink } from 'lucide-react';
import type { ChannelAnalytics, ChannelSnapshot, RecentVideo } from '../types';
import { formatDate, formatNumber } from '../utils/formatters';

interface StrategyTabProps {
  channel: ChannelAnalytics;
  channelHistory: ChannelSnapshot[];
}

export function StrategyTab({ channel, channelHistory }: StrategyTabProps) {
  const performanceSignals = useMemo(() => {
    const signals: {
      label: string;
      value: string;
      detail: string;
      tone: 'positive' | 'neutral' | 'caution';
    }[] = [];
    const recent = channel.averageRecentViews;
    const lifetime = channel.averageViewsPerVideo;
    if (recent != null && lifetime != null && lifetime > 0) {
      const ratio = recent / lifetime;
      signals.push({
        label: 'Recent reach vs. lifetime average',
        value: `${Math.round(ratio * 100)}% of baseline`,
        detail:
          ratio >= 1.15
            ? 'Recent uploads average above the channel lifetime views-per-upload baseline.'
            : ratio <= 0.85
            ? 'Recent uploads average below the channel lifetime views-per-upload baseline.'
            : 'Recent uploads are broadly aligned with the lifetime views-per-upload baseline.',
        tone: ratio >= 1.15 ? 'positive' : ratio <= 0.85 ? 'caution' : 'neutral',
      });
    } else {
      signals.push({
        label: 'Recent reach vs. lifetime average',
        value: 'Not enough data',
        detail: 'Both recent views and a non-zero lifetime average are needed.',
        tone: 'neutral',
      });
    }
    signals.push(
      channel.recentEngagementRate != null
        ? {
            label: 'Public engagement observed',
            value: `${channel.recentEngagementRate}%`,
            detail:
              'Likes plus comments divided by views across the returned recent uploads; not a universal quality score.',
            tone: 'neutral',
          }
        : {
            label: 'Public engagement observed',
            value: 'Unavailable',
            detail: 'Not enough public likes, comments, or views were returned.',
            tone: 'neutral',
          },
    );
    const dates = channel.recentVideos
      .map((video) => (video.publishedAt ? new Date(video.publishedAt).getTime() : NaN))
      .filter(Number.isFinite)
      .sort((x, y) => y - x);
    if (dates.length >= 2) {
      const gaps = dates.slice(0, -1).map((date, index) => (date - dates[index + 1]) / 86400000);
      const averageGap = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
      signals.push({
        label: 'Recent publishing interval',
        value: `~${averageGap < 1 ? '<1' : Math.round(averageGap)} days`,
        detail: `Average interval across ${dates.length} dated uploads in the recent sample.`,
        tone: averageGap <= 14 ? 'positive' : 'neutral',
      });
    } else {
      signals.push({
        label: 'Recent publishing interval',
        value: 'Not enough data',
        detail: 'At least two recent uploads with publication dates are needed.',
        tone: 'neutral',
      });
    }
    if (channelHistory.length >= 2) {
      const delta = channelHistory[channelHistory.length - 1].views - channelHistory[0].views;
      signals.push({
        label: 'Views since first saved snapshot',
        value: `${delta >= 0 ? '+' : ''}${formatNumber(delta)}`,
        detail: `Change across ${channelHistory.length} browser-local snapshots, not a daily growth estimate.`,
        tone: delta > 0 ? 'positive' : delta < 0 ? 'caution' : 'neutral',
      });
    } else {
      signals.push({
        label: 'Saved history comparison',
        value: 'Building baseline',
        detail: 'Run another lookup later to compare against the first saved snapshot.',
        tone: 'neutral',
      });
    }
    return signals;
  }, [channel, channelHistory]);

  const publishingRhythm = useMemo(() => {
    const datedVideos = channel.recentVideos
      .filter((video) => video.publishedAt && Number.isFinite(new Date(video.publishedAt).getTime()))
      .sort(
        (left, right) =>
          new Date(right.publishedAt!).getTime() - new Date(left.publishedAt!).getTime(),
      );
    const monthCounts = new Map<string, number>();
    datedVideos.forEach((video) => {
      const date = new Date(video.publishedAt!);
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      monthCounts.set(key, (monthCounts.get(key) ?? 0) + 1);
    });
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth() - (5 - index));
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      return {
        key,
        label: date.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }),
        count: monthCounts.get(key) ?? 0,
      };
    });
    const gaps = datedVideos
      .slice(0, -1)
      .map(
        (video, index) =>
          (new Date(video.publishedAt!).getTime() -
            new Date(datedVideos[index + 1].publishedAt!).getTime()) /
          86400000,
      )
      .filter((gap) => gap >= 0);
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
      const videos = datedVideos.filter(
        (video) => new Date(video.publishedAt!).getUTCDay() === weekday,
      );
      return {
        day,
        count: videos.length,
        averageViews: videos.length
          ? Math.round(videos.reduce((sum, video) => sum + video.views, 0) / videos.length)
          : 0,
      };
    });
    const eligibleDays = weekdayStats.filter((day) => day.count >= 2);
    const strongestDay = eligibleDays.length
      ? [...eligibleDays].sort((left, right) => right.averageViews - left.averageViews)[0]
      : null;
    return {
      datedVideos,
      months,
      maxMonthCount: Math.max(...months.map((month) => month.count), 1),
      medianGap,
      latestAge,
      weekdayStats,
      strongestDay,
      maxWeekdayViews: Math.max(...weekdayStats.map((day) => day.averageViews), 1),
    };
  }, [channel]);

  const topicPatterns = useMemo(() => {
    const stopWords = new Set([
      'about', 'after', 'again', 'also', 'been', 'before', 'being', 'best', 'could', 'from',
      'have', 'here', 'into', 'just', 'more', 'most', 'over', 'some', 'than', 'that', 'their',
      'there', 'these', 'they', 'this', 'those', 'through', 'under', 'very', 'what', 'when',
      'where', 'which', 'while', 'with', 'would', 'your', 'you', 'the', 'and', 'for', 'are',
      'was', 'were', 'will', 'how', 'why', 'who', 'not', 'but', 'out', 'all', 'new', 'one',
      'our', 'its', 'get', 'has', 'his', 'her', 'she', 'him', 'can', 'day', 'video', 'videos',
    ]);
    const counts = new Map<string, { count: number; views: number }>();
    channel.recentVideos.forEach((video) => {
      const terms = new Set(video.title.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
      terms.forEach((term) => {
        if (stopWords.has(term) || /^\d+$/.test(term)) return;
        const item = counts.get(term) ?? { count: 0, views: 0 };
        item.count += 1;
        item.views += video.views;
        counts.set(term, item);
      });
    });
    return [...counts.entries()]
      .filter(([, item]) => item.count >= 2)
      .map(([term, item]) => ({
        term,
        count: item.count,
        averageViews: Math.round(item.views / item.count),
      }))
      .sort((x, y) => y.averageViews - x.averageViews || y.count - x.count)
      .slice(0, 6);
  }, [channel]);

  const phraseAnalysis = useMemo(() => {
    const stopWords = new Set([
      'about', 'after', 'again', 'also', 'been', 'before', 'being', 'best', 'could', 'from',
      'have', 'here', 'into', 'just', 'more', 'most', 'over', 'some', 'than', 'that', 'their',
      'there', 'these', 'they', 'this', 'those', 'through', 'under', 'very', 'what', 'when',
      'where', 'which', 'while', 'with', 'would', 'your', 'you', 'the', 'and', 'for', 'are',
      'was', 'were', 'will', 'how', 'why', 'who', 'not', 'but', 'out', 'all', 'new', 'one',
      'our', 'its', 'get', 'has', 'his', 'her', 'she', 'him', 'can', 'day', 'video', 'videos',
      'part', 'episode',
    ]);
    const groups = new Map<string, { videos: RecentVideo[] }>();
    channel.recentVideos.forEach((video) => {
      const words = video.title
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);
      const phrases = new Set<string>();
      for (const size of [2, 3]) {
        for (let index = 0; index <= words.length - size; index += 1) {
          const chunk = words.slice(index, index + size);
          if (chunk.some((word) => word.length < 3 || stopWords.has(word) || /^\d+$/.test(word))) {
            continue;
          }
          phrases.add(chunk.join(' '));
        }
      }
      phrases.forEach((phrase) => {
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
    const sampleMedian = median(channel.recentVideos.map((video) => video.views));
    const rows = [...groups.entries()]
      .filter(([, item]) => item.videos.length >= 2)
      .map(([phrase, item]) => {
        const views = item.videos.map((video) => video.views);
        const medianViews = median(views);
        const interactionVideos = item.videos.filter(
          (video) => video.views > 0 && video.likes != null && video.comments != null,
        );
        const interactionViews = interactionVideos.reduce((sum, video) => sum + video.views, 0);
        const interactions = interactionVideos.reduce(
          (sum, video) => sum + (video.likes ?? 0) + (video.comments ?? 0),
          0,
        );
        const interactionRate =
          interactionViews > 0 ? (interactions / interactionViews) * 1000 : null;
        const relative = sampleMedian > 0 ? medianViews / sampleMedian : null;
        return {
          phrase,
          count: item.videos.length,
          medianViews,
          relative,
          interactionRate,
          videos: item.videos,
        };
      })
      .sort((left, right) => right.medianViews - left.medianViews || right.count - left.count)
      .slice(0, 8);
    return { rows, sampleMedian, sampleSize: channel.recentVideos.length };
  }, [channel]);

  const titlePatterns = useMemo(() => {
    const groups = [
      {
        key: 'question',
        label: 'Question-led',
        detail: 'Titles that contain a question mark',
        test: (title: string) => /\?/.test(title),
      },
      {
        key: 'number',
        label: 'Number-led',
        detail: 'Titles that contain a number',
        test: (title: string) => /\d/.test(title),
      },
      {
        key: 'bracket',
        label: 'Bracketed',
        detail: 'Titles using brackets or parentheses',
        test: (title: string) => /[\[\]()]/.test(title),
      },
      {
        key: 'colon',
        label: 'Colon or dash',
        detail: 'Titles structured with a colon or dash',
        test: (title: string) => /[:—–-]/.test(title),
      },
      {
        key: 'plain',
        label: 'No marker detected',
        detail: 'Titles without the patterns above',
        test: (title: string) =>
          !(/[?]/.test(title) || /\d/.test(title) || /[\[\]()]/.test(title) || /[:—–-]/.test(title)),
      },
    ];
    const rows = groups.map((group) => {
      const videos = channel.recentVideos.filter((video) => group.test(video.title));
      const views = videos.map((video) => video.views).sort((a, b) => a - b);
      const middle = Math.floor(views.length / 2);
      const medianViews = views.length
        ? views.length % 2
          ? views[middle]
          : (views[middle - 1] + views[middle]) / 2
        : null;
      return { ...group, count: videos.length, medianViews };
    });
    const allViews = channel.recentVideos.map((video) => video.views).sort((a, b) => a - b);
    const middle = Math.floor(allViews.length / 2);
    const sampleMedian = allViews.length
      ? allViews.length % 2
        ? allViews[middle]
        : (allViews[middle - 1] + allViews[middle]) / 2
      : null;
    return { rows, sampleMedian, total: channel.recentVideos.length };
  }, [channel.recentVideos]);

  const phraseClassification = (relative: number | null) => {
    if (relative == null) {
      return { label: 'Not comparable', action: 'Collect more public view data' };
    }
    if (relative >= 1.2) {
      return { label: 'Above sample median', action: 'Explore a fresh follow-up angle' };
    }
    if (relative <= 0.8) {
      return { label: 'Below sample median', action: 'Retest the framing before repeating' };
    }
    return { label: 'Near sample median', action: 'Keep as a balanced content pillar' };
  };

  return (
    <div className="tab-stack">
      <section className="glass-panel signals-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">01 / PERFORMANCE DIAGNOSTICS</span>
            <h3>Channel performance signals</h3>
          </div>
          <span className="section-note">DATA-DRIVEN OBSERVATIONS</span>
        </div>
        <div className="signals-grid">
          {performanceSignals.map((signal) => (
            <article className={`signal-card signal-${signal.tone}`} key={signal.label}>
              <span className="signal-label">{signal.label}</span>
              <strong>{signal.value}</strong>
              <p>{signal.detail}</p>
            </article>
          ))}
        </div>
        <p className="compare-disclaimer">
          Descriptive indicators calculated from available channel data. These are not predictions,
          industry benchmarks, or an official YouTube channel score.
        </p>
      </section>

      <section className="glass-panel rhythm-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">02 / PUBLISHING ACTIVITY</span>
            <h3>Publishing rhythm</h3>
          </div>
          <span className="section-note">RECENT UPLOAD SAMPLE</span>
        </div>
        {publishingRhythm.datedVideos.length ? (
          <>
            <div className="rhythm-summary">
              <article>
                <span>Median gap between uploads</span>
                <strong>
                  {publishingRhythm.medianGap == null
                    ? '—'
                    : `${publishingRhythm.medianGap < 1 ? '<1' : Math.round(publishingRhythm.medianGap)} days`}
                </strong>
                <small>Across consecutive dated uploads</small>
              </article>
              <article>
                <span>Days since latest upload</span>
                <strong>
                  {publishingRhythm.latestAge == null
                    ? '—'
                    : `${Math.floor(publishingRhythm.latestAge)} days`}
                </strong>
                <small>Based on the latest returned date</small>
              </article>
              <article>
                <span>Dated uploads analyzed</span>
                <strong>{publishingRhythm.datedVideos.length}</strong>
                <small>From the recent video sample</small>
              </article>
            </div>
            <div
              className="rhythm-months"
              aria-label="Upload counts by month for the last six calendar months"
            >
              {publishingRhythm.months.map((month) => (
                <div className="rhythm-month" key={month.key}>
                  <div className="rhythm-month-track">
                    <span
                      style={{
                        height: `${Math.max(5, (month.count / publishingRhythm.maxMonthCount) * 100)}%`,
                      }}
                    />
                  </div>
                  <strong>{month.count}</strong>
                  <small>{month.label}</small>
                </div>
              ))}
            </div>
            <div className="weekday-insights">
              <div className="weekday-heading">
                <div>
                  <span className="section-kicker">UPLOAD DAY BREAKDOWN</span>
                  <strong>Average views by weekday</strong>
                </div>
                {publishingRhythm.strongestDay && (
                  <span className="weekday-highlight">
                    Highest sampled average: {publishingRhythm.strongestDay.day}
                  </span>
                )}
              </div>
              <div className="weekday-grid">
                {publishingRhythm.weekdayStats.map((day) => (
                  <article
                    className={
                      publishingRhythm.strongestDay?.day === day.day
                        ? 'weekday-card weekday-best'
                        : 'weekday-card'
                    }
                    key={day.day}
                  >
                    <div className="weekday-bar-track">
                      <span
                        style={{
                          height: `${Math.max(4, (day.averageViews / publishingRhythm.maxWeekdayViews) * 100)}%`,
                        }}
                      />
                    </div>
                    <strong>{day.day}</strong>
                    <span>
                      {day.count} {day.count === 1 ? 'video' : 'videos'}
                    </span>
                    <small>{day.count ? `${formatNumber(day.averageViews)} avg views` : 'No sample'}</small>
                  </article>
                ))}
              </div>
            </div>
            <div className="rhythm-recent">
              <span className="section-kicker">LATEST DATED UPLOADS</span>
              {publishingRhythm.datedVideos.slice(0, 5).map((video) => (
                <a href={video.url} target="_blank" rel="noreferrer" key={video.videoId}>
                  <span>{formatDate(video.publishedAt)}</span>
                  <strong>{video.title}</strong>
                  <ExternalLink size={13} />
                </a>
              ))}
            </div>
          </>
        ) : (
          <div className="history-empty">
            <CalendarDays size={22} />
            <strong>No dated uploads available.</strong>
            <span>
              Publishing rhythm appears when recent videos with publication dates are loaded.
            </span>
          </div>
        )}
      </section>

      <section className="glass-panel topic-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">03 / KEYWORD DISCOVERY</span>
            <h3>Topic patterns in recent titles</h3>
          </div>
          <span className="section-note">TITLE-BASED DISCOVERY</span>
        </div>
        {topicPatterns.length ? (
          <div className="topic-grid">
            {topicPatterns.map((topic) => (
              <article className="topic-card" key={topic.term}>
                <span className="topic-frequency">{topic.count} matching uploads</span>
                <strong>{topic.term}</strong>
                <span>Average views: {formatNumber(topic.averageViews)}</span>
              </article>
            ))}
          </div>
        ) : (
          <div className="history-empty">
            <Activity size={22} />
            <strong>No repeated title topics detected yet.</strong>
            <span>
              Patterns appear when a word occurs in at least two of the recent video titles.
            </span>
          </div>
        )}
      </section>

      <section className="glass-panel content-strategy-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">04 / PHRASE INTELLIGENCE</span>
            <h3>Content Strategy Analyzer</h3>
            <p className="muted-copy">
              Find recurring title phrases and compare their typical view counts.
            </p>
          </div>
          <span className="section-note">PHRASE PERFORMANCE</span>
        </div>
        <div className="content-strategy-summary">
          <article>
            <span>Recent uploads sampled</span>
            <strong>{phraseAnalysis.sampleSize}</strong>
            <small>Available in loaded sample</small>
          </article>
          <article>
            <span>Repeated phrases found</span>
            <strong>{phraseAnalysis.rows.length}</strong>
            <small>Two or more matching uploads</small>
          </article>
          <article>
            <span>Sample median views</span>
            <strong>{formatNumber(phraseAnalysis.sampleMedian)}</strong>
            <small>Baseline across sampled uploads</small>
          </article>
        </div>
        {phraseAnalysis.rows.length ? (
          <div className="content-strategy-list">
            {phraseAnalysis.rows.map((row) => {
              const signal = phraseClassification(row.relative);
              return (
                <article className="content-strategy-row" key={row.phrase}>
                  <div className="content-strategy-main">
                    <div>
                      <strong>{row.phrase}</strong>
                      <span>{row.count} matching uploads</span>
                    </div>
                    <div className="content-strategy-metrics">
                      <span>
                        <small>Median views</small>
                        <b>{formatNumber(row.medianViews)}</b>
                      </span>
                      <span>
                        <small>vs. sample median</small>
                        <b>{row.relative == null ? '—' : `${row.relative.toFixed(2)}×`}</b>
                      </span>
                      <span>
                        <small>Interactions / 1k views</small>
                        <b>{row.interactionRate == null ? '—' : row.interactionRate.toFixed(2)}</b>
                      </span>
                    </div>
                  </div>
                  <div className="content-strategy-signal">
                    <span>{signal.label}</span>
                    <small>{signal.action}</small>
                  </div>
                  <div className="content-strategy-sources">
                    {row.videos.slice(0, 3).map((video) => (
                      <a href={video.url} target="_blank" rel="noreferrer" key={video.videoId}>
                        {video.title}
                        <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="history-empty">
            <Activity size={22} />
            <strong>Not enough repeated phrases yet.</strong>
            <span>
              Phrase comparisons appear when at least two recent titles share a meaningful two- or
              three-word phrase.
            </span>
          </div>
        )}
      </section>

      <section className="glass-panel title-pattern-panel">
        <div className="section-heading">
          <div>
            <span className="section-kicker">05 / TITLE STRUCTURE</span>
            <h3>Title Pattern Analyzer</h3>
            <p className="muted-copy">
              Explore how common title structures compare within this channel's recent upload sample.
            </p>
          </div>
          <span className="section-note">{titlePatterns.total} VIDEOS SAMPLED</span>
        </div>
        {titlePatterns.total ? (
          <div className="title-pattern-grid">
            {titlePatterns.rows.map((row) => {
              const difference =
                row.count >= 2 &&
                row.medianViews != null &&
                titlePatterns.sampleMedian != null &&
                titlePatterns.sampleMedian > 0
                  ? (row.medianViews / titlePatterns.sampleMedian - 1) * 100
                  : null;
              return (
                <article className="title-pattern-card" key={row.key}>
                  <div className="title-pattern-card-top">
                    <strong>{row.label}</strong>
                    <span>
                      {row.count} {row.count === 1 ? 'video' : 'videos'}
                    </span>
                  </div>
                  <p>{row.detail}</p>
                  <div className="title-pattern-metric">
                    <span>Median views</span>
                    <strong>{row.medianViews == null ? '—' : formatNumber(row.medianViews)}</strong>
                  </div>
                  {difference == null ? (
                    <small className="title-pattern-note">
                      Need at least two videos and a non-zero sample median for comparison.
                    </small>
                  ) : (
                    <small
                      className={
                        difference >= 0
                          ? 'title-pattern-delta is-positive'
                          : 'title-pattern-delta is-negative'
                      }
                    >
                      {difference >= 0 ? '+' : ''}
                      {difference.toFixed(1)}% vs. recent sample median
                    </small>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="history-empty">
            <Activity size={22} />
            <strong>No recent titles are available.</strong>
            <span>Load a channel with recent uploads to analyze title structure.</span>
          </div>
        )}
      </section>
    </div>
  );
}
