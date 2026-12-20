import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Lightbulb,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  CalendarEntry,
  CalendarFormat,
  CalendarStatus,
  ChannelAnalytics,
  ChannelGoals,
} from '../types';
import { formatNumber, localDateKey } from '../utils/formatters';
import {
  CALENDAR_STORAGE_KEY,
  DESCRIPTION_DRAFT_STORAGE_KEY,
  GOALS_STORAGE_PREFIX,
} from '../utils/importExport';

function VideoTitleLab({ channelTitle }: { channelTitle: string }) {
  const [draft, setDraft] = useState('');
  const title = draft.trim();
  const characterCount = Array.from(draft).length;
  const words = title ? title.split(/\s+/).filter(Boolean) : [];
  const hashtags = (draft.match(/#[^\s#]+/g) ?? []).length;
  const repeatedPunctuation = /[!?]{2,}|\.{3,}/.test(draft);
  const checks = [
    {
      label: 'YouTube title length',
      detail:
        characterCount <= 100
          ? `${characterCount} of 100 characters`
          : `${characterCount - 100} characters over the limit`,
      pass: characterCount > 0 && characterCount <= 100,
    },
    {
      label: 'Readable word count',
      detail: `${words.length} ${words.length === 1 ? 'word' : 'words'}`,
      pass: words.length > 0,
    },
    {
      label: 'Hashtag density',
      detail:
        hashtags === 0 ? 'No hashtags' : `${hashtags} ${hashtags === 1 ? 'hashtag' : 'hashtags'}`,
      pass: hashtags <= 3,
    },
    {
      label: 'Punctuation',
      detail: repeatedPunctuation
        ? 'Repeated punctuation detected'
        : 'No repeated punctuation pattern',
      pass: !repeatedPunctuation,
    },
  ];

  return (
    <section className="glass-panel title-lab-panel">
      <div className="section-heading">
        <div>
          <span className="section-kicker">01 / CREATOR WORKSPACE</span>
          <h3>Video Title Lab</h3>
          <p className="muted-copy">Draft a title and preview how it fits before publishing.</p>
        </div>
        <span className="section-note">LIVE TITLE CHECK</span>
      </div>
      <label className="title-lab-label" htmlFor="video-title-draft">
        Your video title
      </label>
      <input
        id="video-title-draft"
        className="title-lab-input"
        type="text"
        value={draft}
        maxLength={140}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Write or paste a YouTube video title…"
      />
      <div className="title-lab-meter">
        <div className="title-lab-track">
          <span
            className={characterCount > 100 ? 'is-over-limit' : ''}
            style={{ width: `${Math.min(characterCount, 100)}%` }}
          />
        </div>
        <strong className={characterCount > 100 ? 'is-over-limit' : ''}>
          {characterCount} / 100
        </strong>
      </div>
      <div className="title-lab-grid">
        <div className="title-lab-preview">
          <span className="section-kicker">PREVIEW</span>
          <div className="title-lab-video-card">
            <div className="title-lab-thumb">
              {channelTitle ? channelTitle.slice(0, 1).toUpperCase() : '▶'}
            </div>
            <div className="title-lab-preview-copy">
              <strong>{title || 'Your video title will appear here'}</strong>
              <small>{channelTitle || 'Your Channel'} · Just now</small>
            </div>
          </div>
          <p className="title-lab-hint">
            Text preview only. Actual appearance can vary across YouTube devices and surfaces.
          </p>
        </div>
        <div className="title-lab-checks">
          <span className="section-kicker">QUICK CHECKS</span>
          {checks.map((check) => (
            <div className="title-lab-check" key={check.label}>
              <span className={check.pass ? 'check-pass' : 'check-note'}>
                {check.pass ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
              </span>
              <span>
                <strong>{check.label}</strong>
                <small>{check.detail}</small>
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function VideoDescriptionLab({ backupVersion }: { backupVersion: number }) {
  const [draft, setDraft] = useState(() => {
    try {
      return window.localStorage.getItem(DESCRIPTION_DRAFT_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [copyMessage, setCopyMessage] = useState('');

  useEffect(() => {
    if (backupVersion === 0) return;
    try {
      setDraft(window.localStorage.getItem(DESCRIPTION_DRAFT_STORAGE_KEY) ?? '');
    } catch {
      // Ignore storage error
    }
  }, [backupVersion]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DESCRIPTION_DRAFT_STORAGE_KEY, draft);
    } catch {
      // Storage may be disabled; editing still works for this session.
    }
  }, [draft]);

  const trimmed = draft.trim();
  const characterCount = Array.from(draft).length;
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(Boolean).length : 0;
  const links = draft.match(/https?:\/\/[^\s]+/gi) ?? [];
  const hashtags = draft.match(/#[^\s#]+/g) ?? [];
  const hasCallToAction = /\b(subscribe|comment|share|follow|watch|visit|download|join)\b/i.test(
    draft,
  );

  async function copyDraft() {
    if (!trimmed) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopyMessage('Copied to clipboard');
    } catch {
      setCopyMessage('Clipboard access is unavailable in this browser');
    }
  }

  return (
    <section className="glass-panel description-lab-panel">
      <div className="section-heading">
        <div>
          <span className="section-kicker">02 / CREATOR WORKSPACE</span>
          <h3>Video Description Lab</h3>
          <p className="muted-copy">Write, structure, and review a description before you publish.</p>
        </div>
        <span className="section-note">LOCAL DRAFT</span>
      </div>
      <label className="description-lab-label" htmlFor="video-description-draft">
        Your video description
      </label>
      <textarea
        id="video-description-draft"
        className="description-lab-input"
        value={draft}
        maxLength={5000}
        onChange={(event) => {
          setDraft(event.target.value);
          setCopyMessage('');
        }}
        placeholder={
          'Start with a clear summary of your video…\n\nAdd useful links, chapters, credits, and a call to action where relevant.'
        }
      />
      <div className="description-lab-toolbar">
        <div className="description-lab-meter">
          <div className="description-lab-track">
            <span style={{ width: `${Math.min((characterCount / 5000) * 100, 100)}%` }} />
          </div>
          <strong>{characterCount.toLocaleString()} / 5,000</strong>
        </div>
        <div className="description-lab-actions">
          <button
            type="button"
            className="export-button"
            onClick={() => {
              setDraft('');
              setCopyMessage('Draft cleared');
            }}
            disabled={!draft}
          >
            <Trash2 size={13} /> Clear
          </button>
          <button
            type="button"
            className="export-button"
            onClick={() => void copyDraft()}
            disabled={!trimmed}
          >
            <Copy size={13} /> Copy description
          </button>
        </div>
      </div>
      {copyMessage && (
        <p className="description-lab-feedback" role="status">
          {copyMessage}
        </p>
      )}
      <div className="description-lab-stats">
        <article>
          <span>Words</span>
          <strong>{words.toLocaleString()}</strong>
        </article>
        <article>
          <span>Paragraphs</span>
          <strong>{paragraphs}</strong>
        </article>
        <article>
          <span>Links</span>
          <strong>{links.length}</strong>
        </article>
        <article>
          <span>Hashtags</span>
          <strong>{hashtags.length}</strong>
        </article>
      </div>
      <div className="description-lab-review">
        <span className="section-kicker">STRUCTURE REVIEW</span>
        <div className="description-lab-review-grid">
          <div>
            <span className={paragraphs >= 2 ? 'check-pass' : 'check-note'}>
              {paragraphs >= 2 ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            </span>
            <span>
              <strong>Paragraph structure</strong>
              <small>
                {paragraphs === 0
                  ? 'Add a description to begin'
                  : paragraphs === 1
                  ? 'One paragraph detected'
                  : `${paragraphs} paragraphs detected`}
              </small>
            </span>
          </div>
          <div>
            <span className={hasCallToAction ? 'check-pass' : 'check-note'}>
              {hasCallToAction ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            </span>
            <span>
              <strong>Call to action</strong>
              <small>
                {hasCallToAction
                  ? 'A common action phrase was found'
                  : 'Consider whether a next step is useful'}
              </small>
            </span>
          </div>
          <div>
            <span className="check-pass">
              <CheckCircle2 size={15} />
            </span>
            <span>
              <strong>Links and hashtags</strong>
              <small>
                {links.length} links · {hashtags.length} hashtags detected
              </small>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function VideoIdeaGenerator({ channel }: { channel: ChannelAnalytics | null }) {
  const [format, setFormat] = useState<CalendarFormat>('Long-form');
  const [angle, setAngle] = useState('Educational');
  const [topic, setTopic] = useState('auto');
  const [refresh, setRefresh] = useState(0);
  const [savedId, setSavedId] = useState<string | null>(null);

  const channelTitle = channel?.title ?? 'Your Channel';
  const recentVideos = channel?.recentVideos ?? [];

  const topics = useMemo(() => {
    const stop = new Set([
      'about', 'after', 'again', 'also', 'been', 'before', 'being', 'best', 'better',
      'between', 'could', 'does', 'dont', 'from', 'have', 'here', 'into', 'just', 'more',
      'most', 'myself', 'never', 'only', 'other', 'over', 'really', 'should', 'some', 'than',
      'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'through', 'tips',
      'very', 'what', 'when', 'where', 'which', 'while', 'with', 'would', 'your', 'youtube',
      'video', 'videos', 'channel', 'shorts', 'how', 'why', 'the', 'and', 'for', 'you',
      'are', 'was', 'will', 'can', 'not', 'all', 'new', 'one', 'get', 'make', 'made',
      'day', 'days', 'part',
    ]);
    const counts = new Map<string, number>();
    recentVideos.forEach((video) => {
      const words = video.title
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 3 && !stop.has(word));
      words.forEach((word) => counts.set(word, (counts.get(word) ?? 0) + 1));
    });
    const repeated = [...counts.entries()]
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .map(([word]) => word);
    const unique = [
      ...new Set([...repeated, ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([word]) => word)]),
    ];
    return unique.slice(0, 8).map((word) => word.charAt(0).toUpperCase() + word.slice(1));
  }, [recentVideos]);

  const selectedTopic =
    topic === 'auto' ? topics[refresh % Math.max(1, topics.length)] ?? channelTitle : topic;

  const ideas = useMemo(() => {
    const subject = selectedTopic || channelTitle;
    const templates =
      angle === 'Story'
        ? [
            `The story behind ${subject} — what really happened`,
            `I almost gave up on ${subject} until this happened`,
            `What ${subject} taught me about starting over`,
            `The biggest lesson I learned from ${subject}`,
          ]
        : angle === 'Challenge'
        ? [
            `I tried ${subject} for 7 days — here are the results`,
            `Can I improve ${subject} in one week?`,
            `I tested 3 ways to approach ${subject}`,
            `The 30-day ${subject} challenge: honest results`,
          ]
        : angle === 'Curiosity'
        ? [
            `The truth about ${subject} nobody explains`,
            `5 surprising things about ${subject}`,
            `What most people get wrong about ${subject}`,
            `I wish I knew this before ${subject}`,
          ]
        : [
            `A beginner’s guide to ${subject}`,
            `5 practical ways to improve ${subject}`,
            `${subject}: 7 mistakes to avoid`,
            `What actually works for ${subject} in 2027`,
          ];
    const shortTemplates = [
      `Stop doing this with ${subject}`,
      `One ${subject} tip you can use today`,
      `The biggest ${subject} mistake`,
      `Try this before you give up on ${subject}`,
      `Nobody tells beginners this about ${subject}`,
    ];
    const titles =
      format === 'Shorts'
        ? shortTemplates
        : format === 'Live'
        ? [
            `Let’s talk about ${subject} — live Q&A`,
            `Answering your biggest questions about ${subject}`,
            `Behind the scenes: ${subject}`,
          ]
        : templates;
    return titles.map((title, index) => ({
      title,
      hook:
        format === 'Shorts'
          ? 'Open with the key insight in the first 2 seconds, then show one example.'
          : angle === 'Story'
          ? 'Start with a specific moment, explain the turning point, and end with the lesson.'
          : angle === 'Challenge'
          ? 'Set a clear goal, show the process, and share an honest result.'
          : 'Lead with the viewer problem, give concrete steps, and support each point with an example.',
      index,
    }));
  }, [selectedTopic, angle, format, channelTitle]);

  const saveToCalendar = (title: string, id: string) => {
    try {
      const saved = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
      const entries = saved ? (JSON.parse(saved) as CalendarEntry[]) : [];
      const duplicate = entries.some(
        (entry) => entry.title.toLowerCase() === title.toLowerCase() && entry.status !== 'published',
      );
      if (duplicate) {
        setSavedId(`duplicate-${id}`);
        return;
      }
      const date = new Date();
      date.setDate(date.getDate() + 7);
      entries.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        title,
        date: localDateKey(date),
        status: 'idea',
        format,
        notes: 'Generated from channel title patterns. Refine the hook and outline before production.',
      });
      window.localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(entries));
      window.dispatchEvent(new Event('creatoriq-calendar-update'));
      setSavedId(id);
    } catch {
      setSavedId('storage-error');
    }
  };

  return (
    <section className="glass-panel idea-generator-panel">
      <div className="section-heading">
        <div>
          <span className="section-kicker">03 / CREATOR WORKSPACE</span>
          <h3>Video Idea Generator</h3>
          <p className="muted-copy">
            Turn your channel’s recurring title topics into fresh video concepts.
          </p>
        </div>
        <span className="idea-generator-icon">
          <Sparkles size={19} />
        </span>
      </div>
      <div className="idea-generator-controls">
        <label>
          Topic
          <select
            value={topic}
            onChange={(event) => {
              setTopic(event.target.value);
              setSavedId(null);
            }}
          >
            <option value="auto">Use channel topics automatically</option>
            {topics.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          Content format
          <select
            value={format}
            onChange={(event) => {
              setFormat(event.target.value as CalendarFormat);
              setSavedId(null);
            }}
          >
            <option>Long-form</option>
            <option>Shorts</option>
            <option>Live</option>
          </select>
        </label>
        <label>
          Creative angle
          <select
            value={angle}
            onChange={(event) => {
              setAngle(event.target.value);
              setSavedId(null);
            }}
          >
            <option>Educational</option>
            <option>Story</option>
            <option>Challenge</option>
            <option>Curiosity</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            setRefresh((value) => value + 1);
            setSavedId(null);
          }}
        >
          <Sparkles size={14} /> Refresh ideas
        </button>
      </div>
      <div className="idea-source-note">
        <Lightbulb size={14} />
        <span>
          {topics.length
            ? `Topic suggestions are derived from words in ${recentVideos.length} recent video titles.`
            : 'No repeated topics loaded yet; suggestions use the channel name as a starting point.'}
        </span>
      </div>
      <div className="idea-generator-grid">
        {ideas.map((idea) => (
          <article className="generated-idea-card" key={`${idea.index}-${idea.title}`}>
            <span className="idea-number">IDEA 0{idea.index + 1}</span>
            <strong>{idea.title}</strong>
            <p>{idea.hook}</p>
            <div className="generated-idea-actions">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(idea.title);
                  setSavedId(`copied-${idea.index}`);
                }}
              >
                <Copy size={12} /> {savedId === `copied-${idea.index}` ? 'Copied' : 'Copy title'}
              </button>
              <button type="button" onClick={() => saveToCalendar(idea.title, String(idea.index))}>
                <Plus size={12} /> {savedId === String(idea.index) ? 'Saved to calendar' : 'Save idea'}
              </button>
            </div>
            {savedId === `duplicate-${idea.index}` && (
              <small className="idea-feedback">This idea is already in your calendar.</small>
            )}
          </article>
        ))}
      </div>
      {savedId === 'storage-error' && (
        <p className="idea-feedback">
          Browser storage is unavailable. Please check your browser privacy settings.
        </p>
      )}
    </section>
  );
}

function ChannelMilestoneTracker({
  channel,
  backupVersion,
}: {
  channel: ChannelAnalytics;
  backupVersion: number;
}) {
  const storageKey = `${GOALS_STORAGE_PREFIX}${channel.channelId}`;
  const [goals, setGoals] = useState<ChannelGoals>(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        return {
          subscribers: '',
          views: '',
          videos: '',
          ...(JSON.parse(saved) as Partial<ChannelGoals>),
        };
      }
    } catch {
      // Ignore storage restriction
    }
    return { subscribers: '', views: '', videos: '' };
  });

  useEffect(() => {
    if (backupVersion === 0) return;
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        setGoals({
          subscribers: '',
          views: '',
          videos: '',
          ...(JSON.parse(saved) as Partial<ChannelGoals>),
        });
      }
    } catch {
      // Ignore storage restriction
    }
  }, [backupVersion, storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(goals));
    } catch {
      // Ignore storage restriction
    }
  }, [storageKey, goals]);

  const metrics = [
    {
      key: 'subscribers' as const,
      label: 'Subscribers',
      current: channel.subscribers,
      icon: Users,
      available: channel.subscribers != null,
    },
    {
      key: 'views' as const,
      label: 'Total channel views',
      current: channel.views,
      icon: Eye,
      available: true,
    },
    {
      key: 'videos' as const,
      label: 'Published videos',
      current: channel.videos,
      icon: Video,
      available: true,
    },
  ];

  function updateGoal(key: keyof ChannelGoals, value: string) {
    setGoals((previous) => ({ ...previous, [key]: value.replace(/[^0-9]/g, '').slice(0, 16) }));
  }

  return (
    <section className="glass-panel milestone-panel">
      <div className="section-heading">
        <div>
          <span className="section-kicker">04 / CHANNEL GROWTH</span>
          <h3>Channel Milestone Tracker</h3>
          <p className="muted-copy">
            Set your own targets and track progress against the latest channel totals.
          </p>
        </div>
        <span className="section-note">PERSONAL GOALS</span>
      </div>
      <div className="milestone-grid">
        {metrics.map((metric) => {
          const target = Number(goals[metric.key]);
          const hasGoal =
            goals[metric.key].trim() !== '' && Number.isSafeInteger(target) && target > 0;
          const current = metric.current ?? 0;
          const progress = hasGoal && metric.available ? Math.min(100, (current / target) * 100) : 0;
          const remaining = hasGoal && metric.available ? Math.max(0, target - current) : null;
          const achieved = hasGoal && metric.available && current >= target;
          const Icon = metric.icon;
          return (
            <article className="milestone-card" key={metric.key}>
              <div className="milestone-card-heading">
                <span className="milestone-icon">
                  <Icon size={16} />
                </span>
                <strong>{metric.label}</strong>
              </div>
              <div className="milestone-current">
                <span>Current</span>
                <strong>{metric.available ? formatNumber(metric.current) : 'Hidden by channel'}</strong>
              </div>
              <label className="milestone-input-label" htmlFor={`milestone-${metric.key}`}>
                Your target
              </label>
              <input
                id={`milestone-${metric.key}`}
                className="milestone-input"
                type="number"
                min="1"
                max="9007199254740991"
                step="1"
                inputMode="numeric"
                value={goals[metric.key]}
                onChange={(event) => updateGoal(metric.key, event.target.value)}
                placeholder="Enter a goal"
              />
              {hasGoal && metric.available ? (
                <>
                  <div className="milestone-progress-meta">
                    <span>
                      {formatNumber(current)} of {formatNumber(target)}
                    </span>
                    <strong>{progress.toFixed(1)}%</strong>
                  </div>
                  <div className="milestone-progress-track">
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <p className={achieved ? 'milestone-status is-achieved' : 'milestone-status'}>
                    {achieved ? 'Milestone reached!' : `${formatNumber(remaining)} to go`}
                  </p>
                </>
              ) : (
                <p className="milestone-status">
                  {!metric.available
                    ? 'Subscriber count is not public for this channel.'
                    : 'Add a target to see your progress.'}
                </p>
              )}
            </article>
          );
        })}
      </div>
      <div className="milestone-footer">
        <p className="compare-disclaimer">
          Goals are private to this browser and saved separately for each channel. Export a Workspace
          Backup in the header to transfer them between devices.
        </p>
        <button
          type="button"
          className="export-button"
          onClick={() => setGoals({ subscribers: '', views: '', videos: '' })}
          disabled={!goals.subscribers && !goals.views && !goals.videos}
        >
          <Trash2 size={13} /> Clear goals
        </button>
      </div>
    </section>
  );
}

function SmartContentCalendar({ backupVersion }: { backupVersion: number }) {
  const [entries, setEntries] = useState<CalendarEntry[]>(() => {
    try {
      const saved = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CalendarEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()));
  const [draft, setDraft] = useState({
    title: '',
    date: localDateKey(new Date()),
    status: 'planned' as CalendarStatus,
    format: 'Long-form' as CalendarFormat,
    notes: '',
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    if (backupVersion === 0) return;
    try {
      const saved = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
      setEntries(saved ? (JSON.parse(saved) as CalendarEntry[]) : []);
    } catch {
      // Ignore storage error
    }
  }, [backupVersion]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage error
    }
  }, [entries]);

  useEffect(() => {
    const syncCalendar = () => {
      try {
        const saved = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
        if (saved) setEntries(JSON.parse(saved) as CalendarEntry[]);
      } catch {
        // Ignore storage error
      }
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

  const selectedEntries = entries
    .filter((entry) => entry.date === selectedDate)
    .sort((a, b) => a.title.localeCompare(b.title));
  const monthEntries = entries.filter(
    (entry) => entry.date.slice(0, 7) === localDateKey(month).slice(0, 7),
  );
  const upcoming = entries
    .filter((entry) => entry.date >= localDateKey(new Date()) && entry.status !== 'published')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const openNew = () => {
    setEditingId(null);
    setDraft({
      title: '',
      date: selectedDate,
      status: 'planned',
      format: 'Long-form',
      notes: '',
    });
    setFormOpen(true);
  };
  const editEntry = (entry: CalendarEntry) => {
    setEditingId(entry.id);
    setDraft({
      title: entry.title,
      date: entry.date,
      status: entry.status,
      format: entry.format,
      notes: entry.notes,
    });
    setFormOpen(true);
  };
  const saveEntry = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title || !draft.date) return;
    if (editingId) {
      setEntries((previous) =>
        previous.map((entry) => (entry.id === editingId ? { ...entry, ...draft, title } : entry)),
      );
    } else {
      setEntries((previous) => [
        ...previous,
        {
          ...draft,
          title,
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        },
      ]);
    }
    setSelectedDate(draft.date);
    const parsed = new Date(`${draft.date}T12:00:00`);
    setMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    setFormOpen(false);
    setEditingId(null);
  };
  const deleteEntry = (id: string) =>
    setEntries((previous) => previous.filter((entry) => entry.id !== id));
  const statusLabel = (status: CalendarStatus) =>
    status === 'idea' ? 'Idea' : status === 'planned' ? 'Planned' : 'Published';

  return (
    <section className="glass-panel smart-calendar-panel">
      <div className="section-heading">
        <div>
          <span className="section-kicker">05 / CREATOR WORKSPACE</span>
          <h3>Smart Content Calendar</h3>
          <p className="muted-copy">
            Plan ideas, schedule uploads, and track what has been published.
          </p>
        </div>
        <button type="button" className="calendar-add-button" onClick={openNew}>
          <Plus size={15} /> Add content
        </button>
      </div>
      <div className="calendar-summary">
        <article>
          <span>This month</span>
          <strong>{monthEntries.length}</strong>
          <small>content items</small>
        </article>
        <article>
          <span>Ideas</span>
          <strong>{monthEntries.filter((item) => item.status === 'idea').length}</strong>
          <small>to develop</small>
        </article>
        <article>
          <span>Planned</span>
          <strong>{monthEntries.filter((item) => item.status === 'planned').length}</strong>
          <small>scheduled uploads</small>
        </article>
        <article>
          <span>Published</span>
          <strong>{monthEntries.filter((item) => item.status === 'published').length}</strong>
          <small>completed</small>
        </article>
      </div>
      <div className="calendar-workspace">
        <div className="calendar-main">
          <div className="calendar-month-heading">
            <div>
              <strong>
                {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </strong>
              <span>Choose a day to view or add content</span>
            </div>
            <div className="calendar-nav">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(localDateKey(now));
                }}
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
          <div className="calendar-grid" role="grid" aria-label="Content calendar">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
              <div className="calendar-weekday" role="columnheader" key={day}>
                {day}
              </div>
            ))}
            {calendarDays.map((day) => {
              const key = localDateKey(day);
              const dayItems = entries.filter((entry) => entry.date === key);
              const inMonth = day.getMonth() === month.getMonth();
              return (
                <button
                  type="button"
                  role="gridcell"
                  aria-label={`${day.toLocaleDateString()}, ${dayItems.length} content items`}
                  aria-selected={selectedDate === key}
                  className={
                    'calendar-day' +
                    (inMonth ? '' : ' is-outside') +
                    (selectedDate === key ? ' is-selected' : '') +
                    (key === localDateKey(new Date()) ? ' is-today' : '')
                  }
                  key={key}
                  onClick={() => {
                    setSelectedDate(key);
                    setFormOpen(false);
                  }}
                >
                  <span>{day.getDate()}</span>
                  {dayItems.length > 0 && (
                    <div className="calendar-dots">
                      {dayItems.slice(0, 3).map((item) => (
                        <i key={item.id} className={`calendar-dot status-${item.status}`} />
                      ))}
                    </div>
                  )}
                  {dayItems.length > 0 && <small>{dayItems.length}</small>}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span>
              <i className="calendar-dot status-idea" /> Idea
            </span>
            <span>
              <i className="calendar-dot status-planned" /> Planned
            </span>
            <span>
              <i className="calendar-dot status-published" /> Published
            </span>
          </div>
        </div>
        <aside className="calendar-day-panel">
          <div className="calendar-day-title">
            <span className="section-kicker">SELECTED DAY</span>
            <strong>
              {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </strong>
          </div>
          {selectedEntries.length ? (
            <div className="calendar-entry-list">
              {selectedEntries.map((entry) => (
                <article className="calendar-entry" key={entry.id}>
                  <div className="calendar-entry-top">
                    <span className={`calendar-status status-${entry.status}`}>
                      {statusLabel(entry.status)}
                    </span>
                    <span>{entry.format}</span>
                  </div>
                  <strong>{entry.title}</strong>
                  {entry.notes && <p>{entry.notes}</p>}
                  <div className="calendar-entry-actions">
                    <button type="button" onClick={() => editEntry(entry)}>
                      <Pencil size={12} /> Edit
                    </button>
                    <button type="button" onClick={() => deleteEntry(entry.id)}>
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="calendar-empty">
              <CalendarDays size={20} />
              <strong>No content planned</strong>
              <span>Add an idea or schedule an upload for this day.</span>
            </div>
          )}
          <button type="button" className="calendar-add-day" onClick={openNew}>
            <Plus size={14} /> Add to this day
          </button>
        </aside>
      </div>
      {formOpen && (
        <form className="calendar-editor" onSubmit={saveEntry}>
          <div className="calendar-editor-heading">
            <div>
              <span className="section-kicker">{editingId ? 'UPDATE CONTENT' : 'NEW CONTENT'}</span>
              <strong>{editingId ? 'Edit calendar item' : 'Plan your next upload'}</strong>
            </div>
            <button type="button" aria-label="Close editor" onClick={() => setFormOpen(false)}>
              <X size={17} />
            </button>
          </div>
          <label>
            Content title
            <input
              autoFocus
              required
              maxLength={120}
              value={draft.title}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, title: event.target.value }))
              }
              placeholder="e.g. 5 lessons I learned this month"
            />
          </label>
          <div className="calendar-form-grid">
            <label>
              Publish date
              <input
                required
                type="date"
                value={draft.date}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, date: event.target.value }))
                }
              />
            </label>
            <label>
              Format
              <select
                value={draft.format}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    format: event.target.value as CalendarFormat,
                  }))
                }
              >
                <option>Long-form</option>
                <option>Shorts</option>
                <option>Live</option>
              </select>
            </label>
            <label>
              Status
              <select
                value={draft.status}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    status: event.target.value as CalendarStatus,
                  }))
                }
              >
                <option value="idea">Idea</option>
                <option value="planned">Planned</option>
                <option value="published">Published</option>
              </select>
            </label>
          </div>
          <label>
            Notes (optional)
            <textarea
              rows={2}
              maxLength={500}
              value={draft.notes}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, notes: event.target.value }))
              }
              placeholder="Outline, links, reminders, or production notes…"
            />
          </label>
          <div className="calendar-editor-actions">
            <button type="button" className="calendar-cancel" onClick={() => setFormOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="calendar-save">
              <Save size={14} /> {editingId ? 'Save changes' : 'Save content'}
            </button>
          </div>
        </form>
      )}
      <div className="calendar-upcoming">
        <div>
          <span className="section-kicker">COMING UP</span>
          <strong>Next planned content</strong>
        </div>
        {upcoming.length ? (
          upcoming.map((entry) => (
            <button
              type="button"
              key={entry.id}
              onClick={() => {
                setSelectedDate(entry.date);
                const d = new Date(`${entry.date}T12:00:00`);
                setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
              }}
            >
              <span>
                {new Date(`${entry.date}T12:00:00`).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
              <strong>{entry.title}</strong>
              <small>
                {entry.format} · {statusLabel(entry.status)}
              </small>
            </button>
          ))
        ) : (
          <p>No upcoming ideas or planned uploads yet.</p>
        )}
      </div>
    </section>
  );
}

interface LabTabProps {
  channel: ChannelAnalytics | null;
  backupVersion: number;
}

export function LabTab({ channel, backupVersion }: LabTabProps) {
  return (
    <div className="tab-stack">
      <VideoTitleLab channelTitle={channel?.title ?? 'Your Channel'} />
      <VideoDescriptionLab backupVersion={backupVersion} />
      <VideoIdeaGenerator channel={channel} />
      {channel && (
        <ChannelMilestoneTracker
          key={channel.channelId}
          channel={channel}
          backupVersion={backupVersion}
        />
      )}
      <SmartContentCalendar backupVersion={backupVersion} />
    </div>
  );
}
