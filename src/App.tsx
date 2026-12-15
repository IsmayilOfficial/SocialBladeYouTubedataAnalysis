import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Code2,
  Download,
  FileCode,
  Globe,
  Link2,
  KeyRound,
  Play,
  Search,
  Table as TableIcon,
} from 'lucide-react';
import {
  ORIGINAL_CAPTURED_HTML,
  ORIGINAL_NOTEBOOK_CELLS,
  SAMPLE_YOUTUBE_RANKINGS_HTML,
} from './data/notebookPreset';
import type { FetchResponsePayload, ParsedAnalysis, ParsedTable } from './types';

type ActiveTab = 'tables' | 'inspector' | 'raw' | 'notebook';

const USER_AGENT_PRESETS = [
  {
    label: 'python-requests/2.23.0 (Original Notebook)',
    value: 'python-requests/2.23.0',
  },
  {
    label: 'Chrome Desktop Browser',
    value:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  },
];

function escapeCsvCell(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function downloadTableAsCsv(table: ParsedTable) {
  const lines = [
    table.headers.map(escapeCsvCell).join(','),
    ...table.rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `socialblade-table-${table.index}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export default function App() {
  const [url, setUrl] = useState('https://socialblade.com/youtube/');
  const [youtubeApiKey, setYoutubeApiKey] = useState('');
  const [channelReference, setChannelReference] = useState('');
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [youtubeChannel, setYoutubeChannel] = useState<{
    channelId: string; title: string; description: string; channelUrl: string;
    thumbnail: string | null; subscribers: number | null; views: number; videos: number;
    country: string | null; publishedAt: string | null;
  } | null>(null);
  const [userAgent, setUserAgent] = useState(USER_AGENT_PRESETS[0].value);
  const [htmlInput, setHtmlInput] = useState(ORIGINAL_CAPTURED_HTML);
  const [analysis, setAnalysis] = useState<ParsedAnalysis | null>(null);
  const [httpMeta, setHttpMeta] = useState<{
    status: number;
    statusText: string;
    finalUrl: string;
    elapsedMs: number;
    headers: Record<string, string>;
    sourceLabel: string;
  } | null>({
    status: 403,
    statusText: 'Forbidden (Captured Notebook Output)',
    finalUrl: 'https://socialblade.com/youtube/',
    elapsedMs: 0,
    headers: { server: 'cloudflare' },
    sourceLabel: 'Original Notebook Output (2020-04-26)',
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('inspector');
  const [loadingFetch, setLoadingFetch] = useState(false);
  const [loadingParse, setLoadingParse] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tableSearch, setTableSearch] = useState('');

  const runParse = async (
    htmlToParse: string,
    baseUrl?: string,
    switchToTab?: ActiveTab
  ) => {
    setLoadingParse(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: htmlToParse, baseUrl }),
      });
      const data = (await res.json()) as { analysis?: ParsedAnalysis; error?: string };
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Failed to parse HTML.');
      }
      setAnalysis(data.analysis);
      if (switchToTab) {
        setActiveTab(switchToTab);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to parse HTML.');
    } finally {
      setLoadingParse(false);
    }
  };

  useEffect(() => {
    void runParse(ORIGINAL_CAPTURED_HTML, 'https://socialblade.com/youtube/', 'inspector');
  }, []);

  const handleYoutubeLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setYoutubeLoading(true);
    setYoutubeError(null);
    setYoutubeChannel(null);
    try {
      const res = await fetch('/api/youtube/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: youtubeApiKey, reference: channelReference }),
      });
      const data = await res.json() as { channel?: typeof youtubeChannel; error?: string };
      if (!res.ok || !data.channel) {
        throw new Error(data.error || `YouTube lookup failed (HTTP ${res.status}).`);
      }
      setYoutubeChannel(data.channel);
    } catch (err) {
      setYoutubeError(err instanceof Error ? err.message : 'YouTube lookup failed.');
    } finally {
      setYoutubeLoading(false);
    }
  };

  const handleLiveFetch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingFetch(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, userAgent }),
      });
      const data = (await res.json()) as FetchResponsePayload & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Request failed with HTTP ${res.status}`);
      }
      setHtmlInput(data.html);
      setAnalysis(data.analysis);
      setHttpMeta({
        status: data.status,
        statusText: data.statusText,
        finalUrl: data.finalUrl,
        elapsedMs: data.elapsedMs,
        headers: data.headers,
        sourceLabel: 'Live HTTP GET',
      });
      if (data.analysis.tables.length > 0 && !data.analysis.cloudflare.detected) {
        setActiveTab('tables');
      } else {
        setActiveTab('inspector');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to fetch URL.');
    } finally {
      setLoadingFetch(false);
    }
  };

  const loadOriginalOutput = async () => {
    setUrl('https://socialblade.com/youtube/');
    setHtmlInput(ORIGINAL_CAPTURED_HTML);
    setHttpMeta({
      status: 403,
      statusText: 'Forbidden (Captured Notebook Output)',
      finalUrl: 'https://socialblade.com/youtube/',
      elapsedMs: 0,
      headers: { server: 'cloudflare' },
      sourceLabel: 'Original Notebook Output (2020-04-26)',
    });
    await runParse(ORIGINAL_CAPTURED_HTML, 'https://socialblade.com/youtube/', 'inspector');
  };

  const loadSampleRankings = async () => {
    setUrl('https://socialblade.com/youtube/');
    setHtmlInput(SAMPLE_YOUTUBE_RANKINGS_HTML);
    setHttpMeta({
      status: 200,
      statusText: 'OK (Sample Snapshot)',
      finalUrl: 'https://socialblade.com/youtube/',
      elapsedMs: 0,
      headers: { 'content-type': 'text/html; charset=UTF-8' },
      sourceLabel: 'Sample YouTube Rankings Snapshot',
    });
    await runParse(SAMPLE_YOUTUBE_RANKINGS_HTML, 'https://socialblade.com/youtube/', 'tables');
  };

  const filteredTables = useMemo(() => {
    if (!analysis) return [];
    const query = tableSearch.trim().toLowerCase();
    if (!query) return analysis.tables;
    return analysis.tables.map((table) => ({
      ...table,
      rows: table.rows.filter((row) =>
        row.some((cell) => cell.toLowerCase().includes(query))
      ),
    }));
  }, [analysis, tableSearch]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              SocialBlade YouTube Data Analysis
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Interactive web runner for{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-800">
                Analyszing of YouTube data.ipynb
              </code>{' '}
              — fetch pages, inspect bot protection responses, and extract HTML tables.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadOriginalOutput}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Load Original Error 1020
            </button>
            <button
              type="button"
              onClick={loadSampleRankings}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              Load Sample Rankings HTML
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <section className="rounded-xl border border-indigo-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-start gap-3">
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-700"><KeyRound className="h-5 w-5" /></div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Live YouTube channel analytics</h2>
              <p className="mt-1 text-sm text-slate-600">Each user can enter their own YouTube Data API v3 key and look up public channel statistics.</p>
            </div>
          </div>
          <form onSubmit={handleYoutubeLookup} className="grid gap-3 md:grid-cols-[1fr_1.2fr_auto]">
            <div>
              <label htmlFor="youtube-api-key" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Your YouTube API key</label>
              <input id="youtube-api-key" type="password" autoComplete="off" required value={youtubeApiKey}
                onChange={(e) => setYoutubeApiKey(e.target.value)}
                placeholder="Paste your API key"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none" />
            </div>
            <div>
              <label htmlFor="youtube-channel-reference" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Channel name, @handle, ID or URL</label>
              <input id="youtube-channel-reference" required value={channelReference}
                onChange={(e) => setChannelReference(e.target.value)}
                placeholder="e.g. @YouTube or youtube.com/@YouTube"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none" />
            </div>
            <div className="flex items-end">
              <button type="submit" disabled={youtubeLoading || !youtubeApiKey.trim() || !channelReference.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 md:w-auto">
                <Search className="h-4 w-4" />{youtubeLoading ? 'Checking...' : 'Analyze channel'}
              </button>
            </div>
          </form>
          <p className="mt-2 text-xs text-slate-500">The key is used only for this lookup, kept in this page's memory, and is not saved to this app or GitHub. Enable YouTube Data API v3 in Google Cloud and restrict the key to that API.</p>
          {youtubeError && <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{youtubeError}</div>}
          {youtubeChannel && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start gap-3">
                {youtubeChannel.thumbnail && <img src={youtubeChannel.thumbnail} alt="" className="h-14 w-14 rounded-full object-cover" />}
                <div className="min-w-0">
                  <a href={youtubeChannel.channelUrl} target="_blank" rel="noreferrer" className="font-semibold text-indigo-700 hover:underline">{youtubeChannel.title}</a>
                  <p className="mt-1 text-xs text-slate-500">Channel ID: {youtubeChannel.channelId}</p>
                  {youtubeChannel.description && <p className="mt-2 max-w-3xl text-sm text-slate-600">{youtubeChannel.description.slice(0, 360)}</p>}
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-white p-3"><div className="text-xs text-slate-500">Subscribers</div><div className="mt-1 text-xl font-semibold text-slate-900">{youtubeChannel.subscribers === null ? 'Hidden' : youtubeChannel.subscribers.toLocaleString()}</div></div>
                <div className="rounded-lg bg-white p-3"><div className="text-xs text-slate-500">Total views</div><div className="mt-1 text-xl font-semibold text-slate-900">{youtubeChannel.views.toLocaleString()}</div></div>
                <div className="rounded-lg bg-white p-3"><div className="text-xs text-slate-500">Videos</div><div className="mt-1 text-xl font-semibold text-slate-900">{youtubeChannel.videos.toLocaleString()}</div></div>
              </div>
              <p className="mt-3 text-xs text-slate-500">{youtubeChannel.country || 'Country not provided'}{youtubeChannel.publishedAt ? ` · Created ${new Date(youtubeChannel.publishedAt).toLocaleDateString()}` : ''}</p>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <form onSubmit={handleLiveFetch} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label
                  htmlFor="target-url"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Target URL (requests.get(url))
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                  <input
                    id="target-url"
                    type="url"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://socialblade.com/youtube/"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="ua-select"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  User-Agent Header
                </label>
                <select
                  id="ua-select"
                  value={userAgent}
                  onChange={(e) => setUserAgent(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  {USER_AGENT_PRESETS.map((preset) => (
                    <option key={preset.label} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Server-side fetch replicates <code className="text-slate-700">requests.get(url)</code>.
                If SocialBlade returns Cloudflare 403/1020, you can paste browser HTML below to extract tables.
              </p>
              <button
                type="submit"
                disabled={loadingFetch}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                {loadingFetch ? 'Fetching...' : 'Fetch & Analyze URL'}
              </button>
            </div>
          </form>

          {errorMessage && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage}
            </div>
          )}
        </section>

        {httpMeta && (
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">HTTP Status</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {httpMeta.status} {httpMeta.statusText}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{httpMeta.sourceLabel}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Parsed Tables</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {analysis?.stats.tableCount ?? 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {analysis?.stats.elementCount ?? 0} DOM elements
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Extracted Links</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {analysis?.stats.linkCount ?? 0}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {analysis?.stats.headingCount ?? 0} headings
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">Response Size</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">
                {((analysis?.stats.byteLength ?? 0) / 1024).toFixed(1)} KB
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {httpMeta.elapsedMs > 0 ? `${httpMeta.elapsedMs} ms` : 'Snapshot'}
              </div>
            </div>
          </section>
        )}

        {analysis?.cloudflare.detected && (
          <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-1 text-sm">
                <div className="font-semibold">
                  Cloudflare Protection Detected
                  {analysis.cloudflare.errorCode ? ` (Error ${analysis.cloudflare.errorCode})` : ''}
                  {analysis.cloudflare.headline ? ` — ${analysis.cloudflare.headline}` : ''}
                </div>
                <p className="text-amber-900">
                  {analysis.cloudflare.message ||
                    'SocialBlade uses Cloudflare to block automated HTTP clients like Python requests and Node fetch.'}
                </p>
                {analysis.cloudflare.rayId && (
                  <p className="text-xs text-amber-800">
                    Ray ID: <code className="font-mono">{analysis.cloudflare.rayId}</code>
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('tables')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                  activeTab === 'tables'
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TableIcon className="h-4 w-4" />
                Tables ({analysis?.tables.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('inspector')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                  activeTab === 'inspector'
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Link2 className="h-4 w-4" />
                DOM &amp; Links Inspector
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('raw')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                  activeTab === 'raw'
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Code2 className="h-4 w-4" />
                Raw HTML Input / Output
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('notebook')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                  activeTab === 'notebook'
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileCode className="h-4 w-4" />
                Original Notebook Cells
              </button>
            </div>
          </div>

          <div className="p-5">
            {activeTab === 'tables' && (
              <div className="space-y-5">
                {analysis && analysis.tables.length > 0 ? (
                  <>
                    <div className="relative max-w-sm">
                      <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        value={tableSearch}
                        onChange={(e) => setTableSearch(e.target.value)}
                        placeholder="Filter table rows..."
                        className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    {filteredTables.map((table) => (
                      <div
                        key={table.index}
                        className="overflow-hidden rounded-lg border border-slate-200"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                          <div className="text-sm font-semibold text-slate-800">
                            Table #{table.index}
                            {table.id ? ` (#${table.id})` : ''} — {table.rows.length} rows
                          </div>
                          <button
                            type="button"
                            onClick={() => downloadTableAsCsv(table)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Export CSV
                          </button>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                              <tr>
                                {table.headers.map((header, idx) => (
                                  <th key={idx} className="px-4 py-2.5 whitespace-nowrap">
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {table.rows.length > 0 ? (
                                table.rows.map((row, rowIdx) => (
                                  <tr key={rowIdx} className="hover:bg-slate-50">
                                    {row.map((cell, cellIdx) => (
                                      <td
                                        key={cellIdx}
                                        className="px-4 py-2.5 whitespace-nowrap text-slate-700"
                                      >
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td
                                    colSpan={Math.max(table.headers.length, 1)}
                                    className="px-4 py-6 text-center text-slate-500"
                                  >
                                    No matching rows found.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
                    <p className="text-sm font-medium text-slate-800">
                      No HTML &lt;table&gt; elements were found in the current document.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      When Cloudflare blocks the request with Error 1020, no channel data tables are returned. Try{' '}
                      <button
                        type="button"
                        onClick={loadSampleRankings}
                        className="font-medium text-indigo-600 underline hover:text-indigo-700"
                      >
                        loading the sample YouTube rankings HTML
                      </button>{' '}
                      or paste saved page HTML in the Raw HTML tab.
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'inspector' && analysis && (
              <div className="space-y-6">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Document Metadata
                  </div>
                  <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-slate-500">Page Title</dt>
                      <dd className="font-medium text-slate-900">{analysis.title}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Meta Description</dt>
                      <dd className="text-slate-700">
                        {analysis.metaDescription || 'None'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-slate-800">
                      Headings ({analysis.headings.length})
                    </h3>
                    <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                      {analysis.headings.length > 0 ? (
                        analysis.headings.map((h, i) => (
                          <div key={i} className="flex items-start gap-2.5 px-3 py-2 text-sm">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold uppercase text-slate-600">
                              {h.tag}
                            </span>
                            <span className="text-slate-800">{h.text}</span>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-xs text-slate-500">No h1–h3 headings found.</div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-slate-800">
                      Extracted Links ({analysis.links.length})
                    </h3>
                    <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                      {analysis.links.length > 0 ? (
                        analysis.links.map((l, i) => (
                          <div key={i} className="px-3 py-2 text-sm">
                            <div className="font-medium text-slate-800">{l.text}</div>
                            <div className="truncate font-mono text-xs text-slate-500">
                              {l.href}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-xs text-slate-500">No links found.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'raw' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">
                    Equivalent to <code className="font-mono text-slate-800">print(html.text)</code>.
                    You can edit or paste raw HTML below and re-parse it with Cheerio (BeautifulSoup equivalent).
                  </p>
                  <button
                    type="button"
                    disabled={loadingParse}
                    onClick={() => runParse(htmlInput, url, 'tables')}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {loadingParse ? 'Parsing...' : 'Parse HTML'}
                  </button>
                </div>
                <textarea
                  value={htmlInput}
                  onChange={(e) => setHtmlInput(e.target.value)}
                  rows={18}
                  spellCheck={false}
                  className="w-full rounded-lg border border-slate-300 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            {activeTab === 'notebook' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600">
                  Original cells from{' '}
                  <code className="font-mono text-slate-800">
                    Analyszing of YouTube data.ipynb
                  </code>{' '}
                  migrated into this Node.js &amp; React application:
                </p>
                {ORIGINAL_NOTEBOOK_CELLS.map((cell) => (
                  <div
                    key={cell.cellNumber}
                    className="overflow-hidden rounded-lg border border-slate-200"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
                      <span className="font-mono font-semibold text-slate-700">
                        In [{cell.executionCount ?? ' '}]:
                      </span>
                      <span className="text-slate-500">{cell.description}</span>
                    </div>
                    <pre className="overflow-x-auto bg-slate-950 p-4 font-mono text-xs text-slate-100">
                      {cell.source}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
