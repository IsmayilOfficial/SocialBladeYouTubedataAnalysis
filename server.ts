import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cheerio from 'cheerio';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

interface ParsedTable {
  index: number;
  id: string | null;
  headers: string[];
  rows: string[][];
}

interface ParsedLink {
  text: string;
  href: string;
}

interface ParsedHeading {
  tag: string;
  text: string;
}

interface CloudflareDiagnostic {
  detected: boolean;
  errorCode: string | null;
  rayId: string | null;
  headline: string | null;
  message: string | null;
}

interface ParsedAnalysis {
  title: string;
  metaDescription: string | null;
  headings: ParsedHeading[];
  tables: ParsedTable[];
  links: ParsedLink[];
  cloudflare: CloudflareDiagnostic;
  stats: {
    byteLength: number;
    elementCount: number;
    tableCount: number;
    linkCount: number;
    headingCount: number;
  };
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  // Block private IPv4 ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      return true;
    }
  }

  return false;
}

function parseHtmlWithCheerio(html: string, baseUrl?: string): ParsedAnalysis {
  const $ = cheerio.load(html);
  const title = $('title').first().text().trim() || '(No <title>)';
  const metaDescription =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    null;

  const headings: ParsedHeading[] = [];
  $('h1, h2, h3').each((_, el) => {
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (text && headings.length < 50) {
      headings.push({
        tag: el.tagName.toLowerCase(),
        text,
      });
    }
  });

  const tables: ParsedTable[] = [];
  $('table').each((tableIdx, tableEl) => {
    const headers: string[] = [];
    const rows: string[][] = [];

    const theadCells = $(tableEl).find('thead tr').first().find('th, td');
    if (theadCells.length > 0) {
      theadCells.each((_, cell) => {
        headers.push($(cell).text().replace(/\s+/g, ' ').trim());
      });
    }

    const bodyRows = $(tableEl).find('tbody tr').length > 0
      ? $(tableEl).find('tbody tr')
      : $(tableEl).find('tr');

    bodyRows.each((rowIdx, tr) => {
      const cells: string[] = [];
      const isHeaderRow =
        headers.length === 0 &&
        rowIdx === 0 &&
        $(tr).find('th').length > 0;

      $(tr)
        .find('th, td')
        .each((_, cell) => {
          cells.push($(cell).text().replace(/\s+/g, ' ').trim());
        });

      if (cells.length === 0) return;

      if (isHeaderRow) {
        headers.push(...cells);
      } else {
        rows.push(cells);
      }
    });

    if (headers.length === 0 && rows.length > 0) {
      for (let i = 0; i < rows[0].length; i++) {
        headers.push(`Column ${i + 1}`);
      }
    }

    tables.push({
      index: tableIdx + 1,
      id: $(tableEl).attr('id') || null,
      headers,
      rows: rows.slice(0, 200),
    });
  });

  const links: ParsedLink[] = [];
  $('a[href]').each((_, el) => {
    if (links.length >= 100) return;
    const rawHref = $(el).attr('href')?.trim() || '';
    const text = $(el).text().replace(/\s+/g, ' ').trim() || rawHref;
    if (!rawHref) return;
    let resolvedHref = rawHref;
    if (baseUrl) {
      try {
        resolvedHref = new URL(rawHref, baseUrl).toString();
      } catch {
        resolvedHref = rawHref;
      }
    }
    links.push({ text, href: resolvedHref });
  });

  const cfErrorCode = $('.cf-error-code').first().text().trim() || null;
  const cfSubheadline = $('.cf-subheadline').first().text().trim() || null;
  const cfRayText =
    $('.cf-error-footer strong').first().text().trim() ||
    $('.heading-ray-id').first().text().trim() ||
    null;
  const cfMessage = $('#cf-error-details p').first().text().replace(/\s+/g, ' ').trim() || null;
  const cfDetected =
    Boolean(cfErrorCode) ||
    $('#cf-wrapper').length > 0 ||
    title.toLowerCase().includes('cloudflare') ||
    title.toLowerCase().includes('access denied');

  return {
    title,
    metaDescription,
    headings,
    tables,
    links,
    cloudflare: {
      detected: cfDetected,
      errorCode: cfErrorCode,
      rayId: cfRayText,
      headline: cfSubheadline,
      message: cfMessage,
    },
    stats: {
      byteLength: Buffer.byteLength(html, 'utf8'),
      elementCount: $('*').length,
      tableCount: tables.length,
      linkCount: $('a[href]').length,
      headingCount: $('h1, h2, h3').length,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/parse', (req, res) => {
    const { html, baseUrl } = req.body as { html?: unknown; baseUrl?: unknown };
    if (typeof html !== 'string' || html.trim().length === 0) {
      return res.status(400).json({ error: 'Please provide non-empty HTML to parse.' });
    }
    const safeBaseUrl = typeof baseUrl === 'string' && baseUrl.trim() ? baseUrl.trim() : undefined;
    const analysis = parseHtmlWithCheerio(html, safeBaseUrl);
    return res.json({ analysis });
  });

  app.post('/api/fetch', async (req, res) => {
    const { url, userAgent } = req.body as { url?: unknown; userAgent?: unknown };
    if (typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({ error: 'Target URL is required.' });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url.trim());
    } catch {
      return res.status(400).json({ error: 'Invalid URL format. Include http:// or https://.' });
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return res.status(400).json({ error: 'Only http:// and https:// URLs are supported.' });
    }

    if (isBlockedHostname(parsedUrl.hostname)) {
      return res.status(400).json({ error: 'Requests to local or private network addresses are blocked.' });
    }

    const startedAt = Date.now();
    try {
      const response = await fetch(parsedUrl.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(12000),
        headers: {
          'User-Agent':
            typeof userAgent === 'string' && userAgent.trim()
              ? userAgent.trim()
              : 'python-requests/2.23.0 (compatible; SocialBladeAnalysisWeb/1.0)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      const elapsedMs = Date.now() - startedAt;
      const rawText = await response.text();
      const maxLen = 1_500_000;
      const html = rawText.length > maxLen ? rawText.slice(0, maxLen) : rawText;

      const selectedHeaders: Record<string, string> = {};
      for (const key of ['content-type', 'server', 'cf-ray', 'cache-control']) {
        const val = response.headers.get(key);
        if (val) selectedHeaders[key] = val;
      }

      const analysis = parseHtmlWithCheerio(html, response.url || parsedUrl.toString());

      return res.json({
        status: response.status,
        statusText: response.statusText,
        finalUrl: response.url || parsedUrl.toString(),
        elapsedMs,
        headers: selectedHeaders,
        html,
        truncated: rawText.length > maxLen,
        analysis,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network request failed';
      return res.status(502).json({
        error: `Failed to fetch ${parsedUrl.toString()}: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
