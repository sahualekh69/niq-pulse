import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import multer from 'multer';
import { WebSocketServer, WebSocket } from 'ws';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId?: string;
}

const rootDir = process.cwd();
const uploadsDir = path.resolve(rootDir, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(rootDir, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = parsed.projectId;
    }
  }
} catch (err) {
  console.error('Failed to read firebase-applet-config.json:', err);
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;
const adminAuth = adminApp ? getAuth(adminApp) : null;

const ALLOWED_EXTENSIONS: Record<string, 'image' | 'video'> = {
  '.jpg': 'image',
  '.jpeg': 'image',
  '.png': 'image',
  '.webp': 'image',
  '.gif': 'image',
  '.mp4': 'video',
  '.webm': 'video',
  '.mov': 'video',
};

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const mappedExt = MIME_TO_EXT[file.mimetype] || (ALLOWED_EXTENSIONS[rawExt] ? rawExt : '');
    if (!mappedExt || !ALLOWED_EXTENSIONS[mappedExt]) {
      cb(new Error('Unsupported media file type'), '');
      return;
    }
    cb(null, `${crypto.randomUUID()}${mappedExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 40 * 1024 * 1024, // 40 MB
  },
  fileFilter: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const validMime = Boolean(MIME_TO_EXT[file.mimetype]);
    const validExt = Boolean(ALLOWED_EXTENSIONS[rawExt]);
    if (validMime || validExt) {
      cb(null, true);
    } else {
      cb(new Error('Only image (JPG, PNG, WEBP, GIF) and video (MP4, WEBM, MOV) files are allowed.'));
    }
  },
});

async function verifyBearerToken(authHeader: string | undefined): Promise<{ uid: string } | null> {
  if (!adminAuth || !authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'niq-backend' });
  });

  app.post('/api/media/upload', async (req, res) => {
    const caller = await verifyBearerToken(req.headers.authorization);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required to upload media.' });
      return;
    }

    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No media file received.' });
        return;
      }
      const ext = path.extname(req.file.filename).toLowerCase();
      const mediaType = ALLOWED_EXTENSIONS[ext] || 'image';
      res.status(201).json({
        url: `/api/media/${req.file.filename}`,
        mediaType,
        size: req.file.size,
      });
    });
  });

  app.get('/api/media/:filename', (req, res) => {
    const filename = req.params.filename || '';
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid media filename' });
      return;
    }
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(uploadsDir + path.sep)) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media not found' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // Live YouTube Shorts Feed & URL Resolver
  interface YouTubeShortItem {
    videoId: string;
    title: string;
    channelName: string;
    channelId: string;
    thumbnailUrl: string;
    shortsUrl: string;
    views: number;
    likes: number;
    publishedAt: string;
  }

  function decodeXmlEntities(input: string): string {
    return input
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function extractYtId(rawUrl: string): string | null {
    const trimmed = (rawUrl || '').trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.replace(/^www\./, '');
      if (host === 'youtu.be') {
        const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
      }
      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
        if (parsed.pathname.startsWith('/shorts/')) {
          const seg = parsed.pathname.split('/')[2] || '';
          return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
        }
        if (parsed.pathname.startsWith('/embed/')) {
          const seg = parsed.pathname.split('/')[2] || '';
          return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
        }
        const v = parsed.searchParams.get('v') || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
      }
    } catch {
      return null;
    }
    return null;
  }

  const DEFAULT_YT_CHANNELS = [
    'UCBR8-60-B28hp2BmDPdntcQ', // YouTube Official
    'UCK8sQmJBp8GCxrOtXWBpyEA', // Google
    'UCkRfArvrzheW2E7b6SVT7vQ', // YouTube Creators
    'UCuAXFkgsw1L7xaCfnd5JJOw', // Rick Astley
  ];

  async function fetchChannelShortsRss(channelId: string): Promise<YouTubeShortItem[]> {
    if (!/^UC[a-zA-Z0-9_-]{10,40}$/.test(channelId)) return [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'NIQ-Pulse/1.0' },
      });
      if (!resp.ok) return [];
      const xml = await resp.text();
      const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
      const shorts: YouTubeShortItem[] = [];
      for (const entry of entries) {
        const videoIdMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
        const linkMatch = entry.match(/<link\s+rel="alternate"\s+href="([^"]+)"/);
        const href = linkMatch?.[1] || '';
        if (!href.includes('/shorts/')) continue;
        const videoId = videoIdMatch?.[1]?.trim() || '';
        if (!videoId) continue;
        const title = decodeXmlEntities(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || 'YouTube Short');
        const channelName = decodeXmlEntities(entry.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1]?.trim() || 'YouTube Creator');
        const thumb = entry.match(/<media:thumbnail\s+url="([^"]+)"/)?.[1] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
        const views = Number(entry.match(/<media:statistics\s+views="(\d+)"/)?.[1] || 0);
        const likes = Number(entry.match(/<media:starRating\s+count="(\d+)"/)?.[1] || 0);
        const publishedAt = entry.match(/<published>([^<]+)<\/published>/)?.[1] || new Date().toISOString();
        shorts.push({
          videoId,
          title,
          channelName,
          channelId,
          thumbnailUrl: thumb,
          shortsUrl: `https://www.youtube.com/shorts/${videoId}`,
          views,
          likes,
          publishedAt,
        });
      }
      return shorts;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  app.get('/api/youtube/shorts', async (req, res) => {
    const queryText = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const customChannel = typeof req.query.channelId === 'string' ? req.query.channelId.trim() : '';

    // Optional YouTube Data API v3 when YOUTUBE_API_KEY is configured
    const ytApiKey = process.env.YOUTUBE_API_KEY;
    if (ytApiKey && queryText) {
      try {
        const apiUrl = new URL('https://www.googleapis.com/youtube/v3/search');
        apiUrl.searchParams.set('part', 'snippet');
        apiUrl.searchParams.set('type', 'video');
        apiUrl.searchParams.set('videoDuration', 'short');
        apiUrl.searchParams.set('maxResults', '15');
        apiUrl.searchParams.set('q', `${queryText} #shorts`);
        apiUrl.searchParams.set('key', ytApiKey);
        const apiResp = await fetch(apiUrl.toString());
        if (apiResp.ok) {
          const payload = (await apiResp.json()) as {
            items?: Array<{
              id?: { videoId?: string };
              snippet?: {
                title?: string;
                channelTitle?: string;
                channelId?: string;
                publishedAt?: string;
                thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
              };
            }>;
          };
          const mapped: YouTubeShortItem[] = (payload.items || [])
            .filter((item) => item.id?.videoId)
            .map((item) => ({
              videoId: item.id!.videoId!,
              title: item.snippet?.title || 'YouTube Short',
              channelName: item.snippet?.channelTitle || 'YouTube Creator',
              channelId: item.snippet?.channelId || '',
              thumbnailUrl:
                item.snippet?.thumbnails?.high?.url ||
                item.snippet?.thumbnails?.medium?.url ||
                `https://i.ytimg.com/vi/${item.id!.videoId!}/hqdefault.jpg`,
              shortsUrl: `https://www.youtube.com/shorts/${item.id!.videoId!}`,
              views: 0,
              likes: 0,
              publishedAt: item.snippet?.publishedAt || new Date().toISOString(),
            }));
          res.json({ items: mapped, source: 'youtube-api' });
          return;
        }
      } catch {
        // Fall through to public RSS feed
      }
    }

    const channels = customChannel ? [customChannel] : DEFAULT_YT_CHANNELS;
    const chunks = await Promise.all(channels.map((cid) => fetchChannelShortsRss(cid)));
    let items = chunks
      .flat()
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    if (queryText) {
      const needle = queryText.toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          item.channelName.toLowerCase().includes(needle)
      );
    }

    res.json({ items: items.slice(0, 20), source: 'youtube-rss' });
  });

  app.get('/api/youtube/resolve', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const videoId = extractYtId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Enter a valid YouTube or YouTube Shorts link.' });
      return;
    }
    const shortsUrl = `https://www.youtube.com/shorts/${videoId}`;
    try {
      const oembedResp = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`
      );
      if (oembedResp.ok) {
        const meta = (await oembedResp.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        res.json({
          videoId,
          shortsUrl,
          title: meta.title || 'YouTube Short',
          channelName: meta.author_name || 'YouTube Creator',
          thumbnailUrl: meta.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
        return;
      }
    } catch {
      // Fallback to direct thumbnail metadata when oEmbed is unavailable
    }
    res.json({
      videoId,
      shortsUrl,
      title: 'YouTube Short',
      channelName: 'YouTube Creator',
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    });
  });

  const server = http.createServer(app);

  // Real-time WebSocket server for chat typing & live presence
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clientsByUid = new Map<string, Set<WebSocket>>();

  function broadcastPresence() {
    const onlineUids = Array.from(clientsByUid.keys());
    const payload = JSON.stringify({ type: 'presence:list', onlineUids });
    for (const sockets of clientsByUid.values()) {
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(payload);
        }
      }
    }
  }

  wss.on('connection', (ws) => {
    let authedUid: string | null = null;

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          token?: string;
          conversationId?: string;
          recipientIds?: string[];
          isTyping?: boolean;
        };

        if (msg.type === 'auth' && typeof msg.token === 'string' && adminAuth) {
          const decoded = await adminAuth.verifyIdToken(msg.token);
          authedUid = decoded.uid;
          if (!clientsByUid.has(authedUid)) {
            clientsByUid.set(authedUid, new Set());
          }
          clientsByUid.get(authedUid)!.add(ws);
          ws.send(JSON.stringify({ type: 'auth:ok', uid: authedUid }));
          broadcastPresence();
          return;
        }

        if (!authedUid) return;

        if (
          msg.type === 'typing' &&
          typeof msg.conversationId === 'string' &&
          Array.isArray(msg.recipientIds)
        ) {
          const eventPayload = JSON.stringify({
            type: 'typing',
            conversationId: msg.conversationId,
            uid: authedUid,
            isTyping: Boolean(msg.isTyping),
          });
          for (const targetUid of msg.recipientIds) {
            if (typeof targetUid !== 'string' || targetUid === authedUid) continue;
            const targetSockets = clientsByUid.get(targetUid);
            if (!targetSockets) continue;
            for (const targetWs of targetSockets) {
              if (targetWs.readyState === WebSocket.OPEN) {
                targetWs.send(eventPayload);
              }
            }
          }
        }
      } catch {
        // Ignore malformed websocket frames
      }
    });

    ws.on('close', () => {
      if (authedUid && clientsByUid.has(authedUid)) {
        const set = clientsByUid.get(authedUid)!;
        set.delete(ws);
        if (set.size === 0) {
          clientsByUid.delete(authedUid);
        }
        broadcastPresence();
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`NIQ server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NIQ server:', err);
  process.exit(1);
});
