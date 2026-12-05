import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getRelatedYouTubeTracks,
  getYouTubeHomeFeed,
  getYouTubeSuggestions,
  inspectArtistChannel,
  isValidYouTubeId,
  searchCombinedYouTubeAndMusic,
  searchYouTubeTracks,
} from './server/youtube.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '64kb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Home YouTube Music curated feeds
  app.get('/api/youtube/home', async (_req, res) => {
    try {
      const feed = await getYouTubeHomeFeed();
      res.json(feed);
    } catch {
      res.status(502).json({
        error: 'تعذر تحميل مقاطع يوتيوب حالياً',
        trendingArabic: [],
        classics: [],
        raiAndPop: [],
        globalHits: [],
        focusBeats: [],
      });
    }
  });

  // Search all songs across YouTube & YouTube Music together
  app.get('/api/youtube/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
    const q = rawQ.trim().slice(0, 120);
    if (!q) {
      res.json({ tracks: [], musicTracks: [], videoTracks: [] });
      return;
    }

    try {
      const result = await searchCombinedYouTubeAndMusic(q);
      res.json(result);
    } catch {
      res.status(502).json({
        error: 'تعذر البحث في يوتيوب حالياً',
        tracks: [],
        musicTracks: [],
        videoTracks: [],
      });
    }
  });

  // Related / Up Next tracks for infinite YouTube radio
  app.get('/api/youtube/related', async (req, res) => {
    const videoId =
      typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
    const fallbackQ =
      typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    if (!isValidYouTubeId(videoId)) {
      res.status(400).json({ error: 'معرف الفيديو غير صالح', tracks: [] });
      return;
    }

    try {
      let tracks = await getRelatedYouTubeTracks(videoId, 12);
      if (tracks.length === 0 && fallbackQ) {
        const searched = await searchYouTubeTracks(fallbackQ, {
          limit: 14,
          mood: 'night',
          genre: 'راديو مشابه',
        });
        tracks = searched.filter((t) => t.youtubeId !== videoId).slice(0, 12);
      }
      res.json({ tracks });
    } catch {
      res.status(502).json({ tracks: [] });
    }
  });

  // Autocomplete search suggestions
  app.get('/api/youtube/suggest', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
    const q = rawQ.trim().slice(0, 100);
    if (!q) {
      res.json({ suggestions: [] });
      return;
    }

    try {
      const suggestions = await getYouTubeSuggestions(q);
      res.json({ suggestions });
    } catch {
      res.json({ suggestions: [] });
    }
  });

  // Inspect singer / artist YouTube channel
  app.get('/api/youtube/channel', async (req, res) => {
    const videoId =
      typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
    const artist =
      typeof req.query.artist === 'string'
        ? req.query.artist.trim().slice(0, 120)
        : '';
    const channelId =
      typeof req.query.channelId === 'string'
        ? req.query.channelId.trim().slice(0, 64)
        : '';

    if (!videoId && !artist && !channelId) {
      res.status(400).json({ error: 'يرجى تحديد اسم المغني أو معرف القناة' });
      return;
    }

    try {
      const result = await inspectArtistChannel({
        videoId: isValidYouTubeId(videoId) ? videoId : undefined,
        artist: artist || undefined,
        channelId: channelId || undefined,
      });
      if (!result) {
        res.status(404).json({ error: 'لم يتم العثور على قناة هذا المغني' });
        return;
      }
      res.json(result);
    } catch {
      res.status(502).json({ error: 'تعذر فحص قناة المغني حالياً' });
    }
  });

  // Ensure PWA manifest, service workers, and icons always serve directly without blocking or redirects
  app.use((req, res, next) => {
    if (req.path === '/manifest.webmanifest' || req.path === '/manifest.json') {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'no-cache');
    } else if (req.path === '/sw.js' || req.path === '/nagham-sw.js' || req.path === '/dev-sw.js') {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (
      req.path === '/pwa-192x192.png' ||
      req.path === '/pwa-512x512.png' ||
      req.path === '/pwa-maskable-512x512.png' ||
      req.path === '/apple-touch-icon.png' ||
      req.path === '/icon.svg'
    ) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/sw.js', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'public', 'nagham-sw.js'));
    });

    app.get('/manifest.json', (_req, res) => {
      res.json({
        id: '/',
        name: 'Nagham Music — نغم',
        short_name: 'Nagham',
        description:
          'Application musicale nocturne élégante, installable en application autonome avec YouTube et YouTube Music.',
        theme_color: '#030305',
        background_color: '#030305',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        dir: 'ltr',
        lang: 'fr',
        categories: ['music', 'entertainment'],
        prefer_related_applications: false,
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      });
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');

    app.get('/manifest.json', (_req, res) => {
      res.sendFile(path.join(distDir, 'manifest.webmanifest'));
    });

    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Nagham Music server listening on port ${port}`);
  });
}

startServer();
