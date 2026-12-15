import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

type YouTubeApiError = {
  error?: {
    message?: string;
    errors?: Array<{ reason?: string }>;
  };
};

async function youtubeRequest<T>(
  endpoint: string,
  params: Record<string, string>,
  apiKey: string,
): Promise<T> {
  const query = new URLSearchParams({ ...params, key: apiKey });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/${endpoint}?${query}`, {
    signal: AbortSignal.timeout(15000),
  });
  const responseText = await response.text();
  let payload: (T & YouTubeApiError) | null = null;
  if (responseText.trim()) {
    try {
      payload = JSON.parse(responseText) as T & YouTubeApiError;
    } catch {
      throw new Error(
        response.ok
          ? 'YouTube returned an unreadable response. Please try again.'
          : `YouTube returned a non-JSON response (HTTP ${response.status}). Check the API key, API restrictions, and quota.`,
      );
    }
  } else if (!response.ok) {
    throw new Error(`YouTube returned an empty error response (HTTP ${response.status}). Check the API key, API restrictions, and quota.`);
  } else {
    throw new Error('YouTube returned an empty response. Please retry the lookup.');
  }

  if (!response.ok) {
    const reason = payload?.error?.errors?.[0]?.reason ?? '';
    const friendlyErrors: Record<string, string> = {
      keyInvalid: 'The API key is invalid. Check it in Google Cloud.',
      keyExpired: 'The API key has expired. Create a new key.',
      quotaExceeded: 'YouTube API daily quota reached. Try again after the quota resets.',
      dailyLimitExceeded: 'YouTube API daily quota reached. Try again after the quota resets.',
      accessNotConfigured: 'Enable YouTube Data API v3 in the Google Cloud project for this key.',
      ipRefererBlocked: 'This API key is restricted to a different IP address or website. Review its restrictions.',
      API_KEY_SERVICE_BLOCKED: 'This key is not allowed to use YouTube Data API v3. Review API restrictions.',
    };
    throw new Error(
      friendlyErrors[reason] ??
      `YouTube API error (HTTP ${response.status}): ${payload?.error?.message ?? 'Request denied.'}`,
    );
  }

  return payload;
}

function parseChannelReference(reference: string):
  | { kind: 'id' | 'handle' | 'search'; value: string }
  | { error: string } {
  const input = reference.trim();
  const channelIdPattern = /^UC[\w-]{22}$/;

  if (!input) return { error: 'Enter a channel name, @handle, channel ID, or YouTube URL.' };
  if (input.startsWith('@')) return { kind: 'handle', value: input.slice(1) };
  if (channelIdPattern.test(input)) return { kind: 'id', value: input };

  // Treat URL-shaped input as a URL and reject spoofed hosts/schemes instead of
  // silently falling back to a YouTube channel-name search.
  const looksLikeUrl = input.includes('://')
    || /^(?:www\\.|m\\.)?youtube\\.com\\//i.test(input)
    || /^[a-z0-9.-]+\\.[a-z]{2,}\\//i.test(input);
  if (looksLikeUrl) {
    try {
      const parsed = new URL(input.includes('://') ? input : `https://${input}`);
      const allowedHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com'];
      if (!['http:', 'https:'].includes(parsed.protocol)
        || !allowedHosts.includes(parsed.hostname.toLowerCase())
        || parsed.username || parsed.password) {
        return { error: 'Use a valid youtube.com channel URL.' };
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'channel' && parts[1] && channelIdPattern.test(parts[1])) {
        return { kind: 'id', value: parts[1] };
      }
      if (parts[0]?.startsWith('@') && parts[0].length > 1) {
        return { kind: 'handle', value: parts[0].slice(1) };
      }
      if ((parts[0] === 'c' || parts[0] === 'user') && parts[1]) {
        return { kind: 'search', value: parts[1] };
      }
      return { error: 'Use a channel URL such as youtube.com/@handle or youtube.com/channel/UC…' };
    } catch {
      return { error: 'Invalid YouTube channel URL.' };
    }
  }

  return { kind: 'search', value: input };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'youtube-data-api' }));

  app.post('/api/youtube/channel', async (req, res) => {
    const { apiKey, reference } = req.body as { apiKey?: unknown; reference?: unknown };
    if (typeof apiKey !== 'string' || !apiKey.trim()) {
      return res.status(400).json({ error: 'Paste your YouTube Data API key first.' });
    }
    if (typeof reference !== 'string') {
      return res.status(400).json({ error: 'Enter a channel name, @handle, channel ID, or YouTube URL.' });
    }

    const lookup = parseChannelReference(reference);
    if ('error' in lookup) return res.status(400).json({ error: lookup.error });

    try {
      const key = apiKey.trim();
      let channelId = lookup.value;

      if (lookup.kind === 'search') {
        const search = await youtubeRequest<{
          items?: Array<{ id?: { channelId?: string } }>;
        }>('search', {
          part: 'snippet',
          type: 'channel',
          q: lookup.value,
          maxResults: '1',
        }, key);
        channelId = search.items?.[0]?.id?.channelId ?? '';
        if (!channelId) {
          return res.status(404).json({ error: `No channel found for "${lookup.value}". Try its exact @handle or URL.` });
        }
      }

      const channelParams: Record<string, string> = {
        part: 'snippet,statistics,contentDetails',
      };
      if (lookup.kind === 'handle') channelParams.forHandle = lookup.value;
      else channelParams.id = channelId;

      const channelResult = await youtubeRequest<{
        items?: Array<{
          id: string;
          snippet?: {
            title?: string;
            description?: string;
            customUrl?: string;
            country?: string;
            publishedAt?: string;
            thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
          };
          statistics?: {
            viewCount?: string;
            subscriberCount?: string;
            hiddenSubscriberCount?: boolean;
            videoCount?: string;
          };
          contentDetails?: { relatedPlaylists?: { uploads?: string } };
        }>;
      }>('channels', channelParams, key);

      const channel = channelResult.items?.[0];
      if (!channel) return res.status(404).json({ error: 'Channel not found or public channel details are unavailable.' });

      const uploadsPlaylistId = channel.contentDetails?.relatedPlaylists?.uploads;
      let recentVideos: Array<{
        videoId: string;
        title: string;
        thumbnail: string | null;
        publishedAt: string | null;
        views: number;
        likes: number | null;
        comments: number | null;
        url: string;
      }> = [];

      if (uploadsPlaylistId) {
        const playlist = await youtubeRequest<{
          items?: Array<{
            snippet?: { title?: string; publishedAt?: string; thumbnails?: { medium?: { url?: string }; default?: { url?: string } } };
            contentDetails?: { videoId?: string };
          }>;
        }>('playlistItems', {
          part: 'snippet,contentDetails',
          playlistId: uploadsPlaylistId,
          maxResults: '10',
        }, key);

        const videoItems = (playlist.items ?? [])
          .map((item) => ({
            videoId: item.contentDetails?.videoId ?? '',
            title: item.snippet?.title ?? 'Untitled video',
            thumbnail: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url ?? null,
            publishedAt: item.contentDetails?.videoId ? item.snippet?.publishedAt ?? null : null,
          }))
          .filter((item) => item.videoId);

        if (videoItems.length) {
          const videos = await youtubeRequest<{
            items?: Array<{
              id: string;
              statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
            }>;
          }>('videos', {
            part: 'statistics',
            id: videoItems.map((video) => video.videoId).join(','),
          }, key);

          const statsById = new Map((videos.items ?? []).map((video) => [video.id, video.statistics ?? {}]));
          recentVideos = videoItems.map((video) => {
            const stats = statsById.get(video.videoId) ?? {};
            return {
              ...video,
              views: Number(stats.viewCount ?? 0),
              likes: stats.likeCount == null ? null : Number(stats.likeCount),
              comments: stats.commentCount == null ? null : Number(stats.commentCount),
              url: `https://www.youtube.com/watch?v=${video.videoId}`,
            };
          });
        }
      }

      const recentViews = recentVideos.map((video) => video.views);
      const recentLikes = recentVideos.flatMap((video) => video.likes == null ? [] : [video.likes]);
      const recentComments = recentVideos.flatMap((video) => video.comments == null ? [] : [video.comments]);
      const totalRecentViews = recentViews.reduce((sum, value) => sum + value, 0);
      const totalRecentEngagements = recentVideos.reduce(
        (sum, video) => sum + (video.likes ?? 0) + (video.comments ?? 0), 0,
      );
      const viewCount = Number(channel.statistics?.viewCount ?? 0);

      return res.json({
        channel: {
          channelId: channel.id,
          title: channel.snippet?.title ?? 'Unknown channel',
          description: channel.snippet?.description ?? '',
          customUrl: channel.snippet?.customUrl ?? null,
          channelUrl: `https://www.youtube.com/channel/${channel.id}`,
          thumbnail: channel.snippet?.thumbnails?.high?.url
            ?? channel.snippet?.thumbnails?.medium?.url
            ?? channel.snippet?.thumbnails?.default?.url
            ?? null,
          subscribers: channel.statistics?.hiddenSubscriberCount || channel.statistics?.subscriberCount == null
            ? null
            : Number(channel.statistics.subscriberCount),
          views: viewCount,
          videos: Number(channel.statistics?.videoCount ?? 0),
          country: channel.snippet?.country ?? null,
          publishedAt: channel.snippet?.publishedAt ?? null,
          recentVideos,
          recentVideoCount: recentVideos.length,
          averageRecentViews: recentViews.length ? Math.round(totalRecentViews / recentViews.length) : null,
          averageRecentLikes: recentLikes.length ? Math.round(recentLikes.reduce((sum, value) => sum + value, 0) / recentLikes.length) : null,
          averageRecentComments: recentComments.length ? Math.round(recentComments.reduce((sum, value) => sum + value, 0) / recentComments.length) : null,
          recentEngagementRate: totalRecentViews ? Number(((totalRecentEngagements / totalRecentViews) * 100).toFixed(2)) : null,
          latestUploadAt: recentVideos[0]?.publishedAt ?? null,
          averageViewsPerVideo: Number(channel.statistics?.videoCount) > 0
            ? Math.round(viewCount / Number(channel.statistics?.videoCount))
            : null,
        },
      });
    } catch (err) {
      const message = err instanceof Error && err.name === 'TimeoutError'
        ? 'YouTube did not respond in time. Check your connection and try again.'
        : err instanceof Error ? err.message : 'YouTube lookup failed.';
      return res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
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
