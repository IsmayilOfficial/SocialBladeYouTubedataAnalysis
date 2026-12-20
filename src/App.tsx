import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderUp,
  HardDriveDownload,
  KeyRound,
  LayoutGrid,
  LoaderCircle,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  Video,
  Wrench,
} from 'lucide-react';
import { LabTab } from './components/LabTab';
import { OverviewTab } from './components/OverviewTab';
import { StrategyTab } from './components/StrategyTab';
import { VideosTab } from './components/VideosTab';
import { SAMPLE_CHANNELS, SAMPLE_SNAPSHOTS } from './data/sampleChannels';
import type {
  ChannelAnalytics,
  ChannelDataSource,
  SnapshotHistory,
  WorkspaceTab,
} from './types';
import { formatDate, readApiResponse } from './utils/formatters';
import {
  CALENDAR_STORAGE_KEY,
  DESCRIPTION_DRAFT_STORAGE_KEY,
  GOALS_STORAGE_PREFIX,
  SNAPSHOTS_STORAGE_KEY,
  exportChannelCsv,
  exportChannelJson,
  exportWorkspaceBackup,
  parseImportedChannelFile,
  parseWorkspaceBackup,
} from './utils/importExport';

const WORKSPACE_TABS: Array<{ id: WorkspaceTab; label: string; icon: React.ElementType }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'videos', label: 'Videos', icon: Video },
  { id: 'strategy', label: 'Strategy', icon: Compass },
  { id: 'lab', label: 'Lab', icon: Wrench },
];

export default function App() {
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [channel, setChannel] = useState<ChannelAnalytics | null>(null);
  const [channelDeck, setChannelDeck] = useState<ChannelAnalytics[]>([]);
  const [dataSource, setDataSource] = useState<ChannelDataSource | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const [competitorReferences, setCompetitorReferences] = useState('');
  const [competitors, setCompetitors] = useState<ChannelAnalytics[]>([]);
  const [comparisonFailures, setComparisonFailures] = useState<string[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  const [snapshotHistory, setSnapshotHistory] = useState<SnapshotHistory>({});
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [historyRange, setHistoryRange] = useState<'7d' | '30d' | '90d' | 'all'>('all');

  const [noticeBanner, setNoticeBanner] = useState<{
    tone: 'info' | 'error';
    text: string;
  } | null>(null);
  const [backupVersion, setBackupVersion] = useState(0);

  const importFileRef = useRef<HTMLInputElement>(null);
  const backupFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
      if (saved) setSnapshotHistory(JSON.parse(saved) as SnapshotHistory);
    } catch {
      // Browser storage may be unavailable; live analytics still work.
    } finally {
      setHistoryLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!historyLoaded) return;
    try {
      window.localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshotHistory));
    } catch {
      // Storage quota or privacy settings must not block channel lookups.
    }
  }, [snapshotHistory, historyLoaded]);

  useEffect(() => {
    setSelectedVideoIds(
      channel ? channel.recentVideos.slice(0, 2).map((video) => video.videoId) : [],
    );
  }, [channel?.channelId]);

  const toggleComparedVideo = (videoId: string) => {
    setSelectedVideoIds((previous) =>
      previous.includes(videoId)
        ? previous.filter((id) => id !== videoId)
        : previous.length < 4
        ? [...previous, videoId]
        : previous,
    );
  };

  const recordSnapshot = (item: ChannelAnalytics) => {
    setSnapshotHistory((previous) => {
      const next = [
        ...(previous[item.channelId] ?? []),
        {
          capturedAt: new Date().toISOString(),
          subscribers: item.subscribers,
          views: item.views,
          videos: item.videos,
        },
      ];
      return { ...previous, [item.channelId]: next.slice(-180) };
    });
  };

  const loadSampleWorkspace = () => {
    setError(null);
    setNoticeBanner({
      tone: 'info',
      text: 'Loaded sample dataset (3 illustrative creator channels). Enter an API key anytime to fetch live YouTube data.',
    });
    setChannelDeck(SAMPLE_CHANNELS);
    setChannel(SAMPLE_CHANNELS[0]);
    setDataSource('sample');
    setCompetitors(SAMPLE_CHANNELS);
    setSnapshotHistory((previous) => ({
      ...SAMPLE_SNAPSHOTS,
      ...previous,
    }));
  };

  const handleCompareSamples = () => {
    setCompareError(null);
    setComparisonFailures([]);
    setCompetitors(SAMPLE_CHANNELS);
    setNoticeBanner({
      tone: 'info',
      text: 'Showing sample competitor comparison across 3 illustrative channels.',
    });
  };

  const handleChannelFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);
    setNoticeBanner(null);
    try {
      const result = await parseImportedChannelFile(file);
      setChannelDeck(result.channels);
      setChannel(result.channels[0]);
      setDataSource('imported');
      setSnapshotHistory((previous) => {
        const merged = { ...previous };
        for (const [chId, snaps] of Object.entries(result.snapshots)) {
          const existing = merged[chId] ?? [];
          const seen = new Set(existing.map((s) => s.capturedAt));
          const combined = [...existing, ...snaps.filter((s) => !seen.has(s.capturedAt))]
            .sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime())
            .slice(-180);
          merged[chId] = combined;
        }
        return merged;
      });
      setActiveTab('overview');
      const warnSuffix = result.warnings.length ? ` (${result.warnings.join(' ')})` : '';
      setNoticeBanner({
        tone: 'info',
        text: `Imported ${result.channels.length} channel${result.channels.length === 1 ? '' : 's'} from ${file.name}.${warnSuffix}`,
      });
    } catch (err) {
      setNoticeBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to import file.',
      });
    }
  };

  const handleWorkspaceBackupImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const backup = parseWorkspaceBackup(text);

      // Merge snapshots
      setSnapshotHistory((previous) => {
        const merged: SnapshotHistory = { ...previous };
        for (const [chId, snaps] of Object.entries(backup.snapshots)) {
          if (!Array.isArray(snaps)) continue;
          const existing = merged[chId] ?? [];
          const seen = new Set(existing.map((s) => s.capturedAt));
          merged[chId] = [...existing, ...snaps.filter((s) => !seen.has(s.capturedAt))]
            .sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime())
            .slice(-180);
        }
        return merged;
      });

      // Merge calendar entries
      try {
        const rawCal = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
        const existingCal = rawCal ? (JSON.parse(rawCal) as Array<{ id: string }>) : [];
        const existingIds = new Set(existingCal.map((item) => item.id));
        const mergedCal = [
          ...existingCal,
          ...backup.calendar.filter((item) => item && item.id && !existingIds.has(item.id)),
        ];
        window.localStorage.setItem(CALENDAR_STORAGE_KEY, JSON.stringify(mergedCal));
      } catch {
        // Ignore storage error
      }

      // Restore goals per channel
      try {
        for (const [chId, goals] of Object.entries(backup.goalsByChannel)) {
          window.localStorage.setItem(`${GOALS_STORAGE_PREFIX}${chId}`, JSON.stringify(goals));
        }
      } catch {
        // Ignore storage error
      }

      // Restore description draft if local draft is empty
      try {
        const currentDraft = window.localStorage.getItem(DESCRIPTION_DRAFT_STORAGE_KEY) ?? '';
        if (!currentDraft.trim() && backup.descriptionDraft) {
          window.localStorage.setItem(DESCRIPTION_DRAFT_STORAGE_KEY, backup.descriptionDraft);
        }
      } catch {
        // Ignore storage error
      }

      setBackupVersion((v) => v + 1);
      window.dispatchEvent(new Event('creatoriq-calendar-update'));
      setNoticeBanner({
        tone: 'info',
        text: `Restored workspace backup from ${file.name} (${Object.keys(backup.snapshots).length} channel timelines, ${backup.calendar.length} calendar items).`,
      });
    } catch (err) {
      setNoticeBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to restore workspace backup.',
      });
    }
  };

  const analyzeCompetitors = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const references = [
      ...new Set(
        competitorReferences
          .split(/[\n,;]+/)
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    ];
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
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ apiKey: apiKey.trim(), reference: channelReference }),
          signal: AbortSignal.timeout(35000),
        });
        const payload = await readApiResponse(response);
        if (payload.channel) {
          successful.push(payload.channel);
          recordSnapshot(payload.channel);
        }
        setCompetitors([...successful]);
      } catch {
        failed.push(channelReference);
      }
      setComparisonFailures([...failed]);
    }
    setCompareLoading(false);
    if (!successful.length) {
      setCompareError(
        'No channels could be analyzed. Check the references and your API key, then try again.',
      );
    } else if (successful.length < 2) {
      setCompareError('Only one channel was found. Add another valid channel to compare.');
    }
  };

  const analyzeChannel = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setNoticeBanner(null);
    setChannel(null);
    setChannelDeck([]);
    try {
      const response = await fetch('/api/youtube/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim(), reference: reference.trim() }),
        signal: AbortSignal.timeout(35000),
      });
      const payload = await readApiResponse(response);
      setChannel(payload.channel!);
      setChannelDeck([payload.channel!]);
      setDataSource('live');
      recordSnapshot(payload.channel!);
      setActiveTab('overview');
    } catch (err) {
      const message =
        err instanceof Error
          ? err.name === 'TimeoutError'
            ? 'The lookup took too long. Check your connection and try again.'
            : err.message
          : 'Unable to analyze this channel. Please retry.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const channelHistory = channel ? snapshotHistory[channel.channelId] ?? [] : [];

  return (
    <div className={`app-shell theme-${theme}`}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="ambient ambient-three" />

      <input
        ref={importFileRef}
        type="file"
        accept=".csv,.xlsx,.xls,.json"
        className="sr-only-input"
        onChange={handleChannelFileUpload}
      />
      <input
        ref={backupFileRef}
        type="file"
        accept=".json"
        className="sr-only-input"
        onChange={handleWorkspaceBackupImport}
      />

      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Activity size={22} />
          </div>
          <div>
            <div className="brand-name">CreatorIQ</div>
            <div className="brand-caption">YOUTUBE INTELLIGENCE</div>
          </div>
        </div>
        <div className="topbar-right">
          <button
            type="button"
            className="topbar-action"
            onClick={exportWorkspaceBackup}
            title="Export snapshots, calendar, goals, and drafts as JSON"
          >
            <HardDriveDownload size={15} />
            <span>Export backup</span>
          </button>
          <button
            type="button"
            className="topbar-action"
            onClick={() => backupFileRef.current?.click()}
            title="Restore snapshots, calendar, goals, and drafts from JSON backup"
          >
            <FolderUp size={15} />
            <span>Import backup</span>
          </button>
          <button
            className="theme-toggle"
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'} mode</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <section className="hero glass-panel">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-pulse" /> CREATOR ANALYTICS WORKSPACE
            </div>
            <h1>
              See the signal.
              <br />
              <span>Understand the growth.</span>
            </h1>
            <p>
              Analyze live YouTube channels with your API key, explore sample creator channels
              instantly, or import your own CSV/Excel channel history.
            </p>
          </div>
          <div className="hero-orbit" aria-hidden="true">
            <div className="orbit-ring ring-a" />
            <div className="orbit-ring ring-b" />
            <div className="orbit-core">
              <BarChart3 size={35} />
            </div>
            <span className="orbit-spark spark-a" />
            <span className="orbit-spark spark-b" />
          </div>
          <form onSubmit={analyzeChannel} className="lookup-panel">
            <div className="field">
              <label htmlFor="api-key">YOUR YOUTUBE API KEY</label>
              <div className="input-wrap">
                <KeyRound size={17} />
                <input
                  id="api-key"
                  type={showApiKey ? 'text' : 'password'}
                  autoComplete="off"
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Paste your API key"
                />
              </div>
              <button
                type="button"
                className="reveal-key"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
              >
                {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <div className="field">
              <label htmlFor="channel-reference">CHANNEL NAME, @HANDLE, ID OR URL</label>
              <div className="input-wrap">
                <Search size={17} />
                <input
                  id="channel-reference"
                  required
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. @MrBeast or youtube.com/@MrBeast"
                />
              </div>
            </div>
            <button
              className="analyze-button"
              type="submit"
              disabled={loading || !apiKey.trim() || !reference.trim()}
            >
              {loading ? <LoaderCircle className="spin" size={18} /> : <Search size={18} />}
              {loading ? 'Analyzing…' : 'Analyze channel'}
            </button>
          </form>

          <div className="quick-actions-bar">
            <div className="quick-actions-buttons">
              <button
                type="button"
                className="quick-action-btn is-primary"
                onClick={loadSampleWorkspace}
              >
                <Sparkles size={14} /> Load sample channel
              </button>
              <button
                type="button"
                className="quick-action-btn"
                onClick={() => importFileRef.current?.click()}
              >
                <Upload size={14} /> Import CSV / Excel / JSON
              </button>
            </div>
            <span className="privacy-note-inline">
              <ShieldCheck size={14} /> API key stays in memory only; never saved to storage.
            </span>
          </div>
        </section>

        {noticeBanner && (
          <div
            className={noticeBanner.tone === 'error' ? 'error-banner' : 'notice-banner'}
            role="status"
          >
            {noticeBanner.tone === 'error' ? (
              <AlertCircle size={18} />
            ) : (
              <FileSpreadsheet size={18} />
            )}
            <div>
              <span>{noticeBanner.text}</span>
            </div>
          </div>
        )}

        {error && (
          <div className="error-banner" role="alert">
            <AlertCircle size={19} />
            <div>
              <strong>We couldn't complete that lookup</strong>
              <span>{error}</span>
            </div>
          </div>
        )}

        {loading && (
          <section className="glass-panel loading-panel">
            <LoaderCircle className="spin" size={25} />
            <div>
              <strong>Fetching channel analytics</strong>
              <span>Contacting YouTube Data API v3 securely…</span>
            </div>
          </section>
        )}

        {channel && (
          <section className="glass-panel channel-panel">
            <div className="channel-avatar">
              {channel.thumbnail ? <img src={channel.thumbnail} alt="" /> : <Video size={30} />}
            </div>
            <div className="channel-main">
              <div className="channel-heading">
                <h2>{channel.title}</h2>
                {channel.customUrl && <span className="handle-chip">{channel.customUrl}</span>}
              </div>
              <div className="channel-id">CHANNEL ID · {channel.channelId}</div>
              <p className="channel-description">
                {channel.description || 'This channel has no public description.'}
              </p>
              <div className="channel-meta">
                <span>{channel.country || 'Country not provided'}</span>
                <span>
                  <CalendarDays size={14} /> Joined {formatDate(channel.publishedAt)}
                </span>
                <a href={channel.channelUrl} target="_blank" rel="noreferrer">
                  Open channel <ExternalLink size={13} />
                </a>
              </div>
              {channelDeck.length > 1 && (
                <div className="channel-switcher" role="group" aria-label="Switch loaded channel">
                  <span>Switch channel:</span>
                  {channelDeck.map((item) => (
                    <button
                      type="button"
                      key={item.channelId}
                      className={item.channelId === channel.channelId ? 'is-active' : ''}
                      onClick={() => setChannel(item)}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="channel-actions">
              <div
                className={
                  dataSource === 'sample'
                    ? 'live-pill is-sample'
                    : dataSource === 'imported'
                    ? 'live-pill is-imported'
                    : 'live-pill'
                }
              >
                <CheckCircle2 size={14} />
                {dataSource === 'sample'
                  ? 'SAMPLE DATA'
                  : dataSource === 'imported'
                  ? 'IMPORTED FILE'
                  : 'LIVE DATA'}
              </div>
              <div className="export-actions">
                <button
                  type="button"
                  className="export-button"
                  onClick={() => exportChannelCsv(channel, channelHistory)}
                >
                  <Download size={15} /> Export CSV
                </button>
                <button
                  type="button"
                  className="export-button"
                  onClick={() => exportChannelJson(channel, channelHistory)}
                >
                  <Download size={15} /> Export JSON
                </button>
              </div>
            </div>
          </section>
        )}

        <nav className="workspace-tabs glass-panel" role="tablist" aria-label="Analytics workspaces">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={isActive ? 'workspace-tab is-active' : 'workspace-tab'}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {activeTab === 'overview' && (
          <>
            {!channel && !loading && !error && (
              <section className="glass-panel empty-state">
                <div className="empty-icon">
                  <BarChart3 size={27} />
                </div>
                <span className="section-kicker">READY WHEN YOU ARE</span>
                <h3>Your channel intelligence starts here.</h3>
                <p>
                  Enter your API key for a live lookup, click <strong>Load sample channel</strong>{' '}
                  to explore immediately, or import a CSV/Excel spreadsheet.
                </p>
                <div className="empty-tags">
                  <span>
                    <CheckCircle2 size={13} /> Sample exploration mode
                  </span>
                  <span>
                    <CheckCircle2 size={13} /> CSV / Excel import
                  </span>
                  <span>
                    <CheckCircle2 size={13} /> Workspace backup
                  </span>
                </div>
              </section>
            )}
            <OverviewTab
              channel={channel}
              dataSource={dataSource}
              channelHistory={channelHistory}
              historyRange={historyRange}
              setHistoryRange={setHistoryRange}
              apiKey={apiKey}
              competitorReferences={competitorReferences}
              setCompetitorReferences={setCompetitorReferences}
              competitors={competitors}
              comparisonFailures={comparisonFailures}
              compareLoading={compareLoading}
              compareError={compareError}
              analyzeCompetitors={analyzeCompetitors}
              onCompareSamples={handleCompareSamples}
            />
          </>
        )}

        {activeTab === 'videos' &&
          (channel ? (
            <VideosTab
              channel={channel}
              selectedVideoIds={selectedVideoIds}
              toggleComparedVideo={toggleComparedVideo}
            />
          ) : (
            <section className="glass-panel empty-state">
              <div className="empty-icon">
                <Video size={27} />
              </div>
              <span className="section-kicker">VIDEOS WORKSPACE</span>
              <h3>Load a channel to inspect video performance.</h3>
              <p>
                Analyze a channel with your API key or click <strong>Load sample channel</strong>{' '}
                above to view outlier detection, lifecycle views/day, engagement rates, and
                side-by-side comparisons.
              </p>
            </section>
          ))}

        {activeTab === 'strategy' &&
          (channel ? (
            <StrategyTab channel={channel} channelHistory={channelHistory} />
          ) : (
            <section className="glass-panel empty-state">
              <div className="empty-icon">
                <Compass size={27} />
              </div>
              <span className="section-kicker">STRATEGY WORKSPACE</span>
              <h3>Load a channel to inspect publishing &amp; title strategy.</h3>
              <p>
                Explore publishing cadence, weekday performance, keyword patterns, phrase
                comparison, and title structure diagnostics once a channel is loaded.
              </p>
            </section>
          ))}

        {activeTab === 'lab' && <LabTab channel={channel} backupVersion={backupVersion} />}
      </main>

      <footer className="footer">
        <span>
          CreatorIQ <i /> YOUTUBE ANALYTICS
        </span>
        <span>POWERED BY YOUTUBE DATA API V3</span>
      </footer>
    </div>
  );
}
