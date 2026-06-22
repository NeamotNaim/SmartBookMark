// Smart Bookmark server.
// 1. Serves the built web app from /web/dist (production)
// 2. Provides /api/metadata?url=... to fetch page metadata (bypasses CORS)
// 3. Provides /api/health for sanity checks
//
// Run: node server/server.js
// Then open http://localhost:3000

import express from 'express';
import * as cheerio from 'cheerio';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.json());

// Tiny in-memory cache for metadata responses, keyed by URL.
// Production: swap for Redis or a TTL cache. For dev, 60s is plenty.
const cache = new Map();
const CACHE_TTL_MS = 60_000;

// Common browser User-Agent — some sites block default fetch UA
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

/**
 * GET /api/health
 * Returns { ok: true, uptime, version }
 */
app.get('/api/health', (req, res) => {
  res.json({ ok: true, uptime: process.uptime(), version: '1.0.0' });
});

/**
 * GET /api/metadata?url=<encoded-url>
 * Fetches the page and returns parsed metadata.
 * Returns: { url, title, description, keywords, image, favicon, fetchedAt, error? }
 */
app.get('/api/metadata', async (req, res) => {
  const url = req.query.url;
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Missing ?url= query param' });
  }

  let target;
  try {
    target = new URL(url);
    if (!['http:', 'https:'].includes(target.protocol)) {
      throw new Error('Only http/https allowed');
    }
  } catch (e) {
    return res.status(400).json({ error: 'Invalid URL', detail: e.message });
  }

  // Cache check
  const cached = cache.get(target.href);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return res.json({ ...cached, cached: true });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const response = await fetch(target.href, {
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
      redirect: 'follow',
    });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Upstream returned ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      // Not HTML — return basic info
      const result = {
        url: target.href,
        title: target.hostname,
        description: '',
        keywords: [],
        image: null,
        favicon: null,
        fetchedAt: Date.now(),
      };
      cache.set(target.href, result);
      return res.json(result);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const getMeta = (selector) => {
      const el = $(selector).first();
      return el.attr('content') || el.attr('value') || null;
    };

    const title =
      $('title').first().text().trim() ||
      getMeta('meta[property="og:title"]') ||
      getMeta('meta[name="twitter:title"]') ||
      target.hostname;

    const description =
      getMeta('meta[name="description"]') ||
      getMeta('meta[property="og:description"]') ||
      getMeta('meta[name="twitter:description"]') ||
      '';

    const keywordsRaw =
      getMeta('meta[name="keywords"]') ||
      getMeta('meta[property="article:tag"]') ||
      '';
    const keywords = keywordsRaw
      .split(/[,;]/)
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length > 0 && k.length < 40);

    const image =
      getMeta('meta[property="og:image"]') ||
      getMeta('meta[name="twitter:image"]') ||
      null;

    // Favicon: try common paths
    let favicon =
      $('link[rel="icon"]').attr('href') ||
      $('link[rel="shortcut icon"]').attr('href') ||
      $('link[rel="apple-touch-icon"]').attr('href') ||
      null;
    if (favicon) {
      try {
        favicon = new URL(favicon, target.href).href;
      } catch {
        favicon = null;
      }
    }
    if (!favicon) {
      favicon = `${target.protocol}//${target.host}/favicon.ico`;
    }

    const result = {
      url: target.href,
      title: title.slice(0, 200),
      description: description.slice(0, 500),
      keywords,
      image,
      favicon,
      fetchedAt: Date.now(),
    };
    cache.set(target.href, result);
    res.json(result);
  } catch (err) {
    const result = {
      url: target.href,
      title: target.hostname,
      description: '',
      keywords: [],
      image: null,
      favicon: `${target.protocol}//${target.host}/favicon.ico`,
      fetchedAt: Date.now(),
      error: err.name === 'AbortError' ? 'Request timed out' : err.message,
    };
    // Don't cache errors as long
    res.json(result);
  }
});

// Serve built web app if it exists (production)
const webDist = path.join(__dirname, '..', 'web', 'dist');
app.use(express.static(webDist));

// SPA fallback: any non-API route serves index.html
app.get(/^(?!\/api\/).*/, (req, res, next) => {
  const indexPath = path.join(webDist, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) next();
  });
});

app.listen(PORT, () => {
  console.log(`Smart Bookmark server running at http://localhost:${PORT}`);
  console.log(`  Health:  http://localhost:${PORT}/api/health`);
  console.log(`  Metadata: http://localhost:${PORT}/api/metadata?url=https://reactjs.org`);
});
