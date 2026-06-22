// Service worker (Manifest V3, ES module).
// Responsibilities:
// 1. Listen for new bookmarks via chrome.bookmarks.onCreated
// 2. Auto-fetch metadata for new bookmarks and store in chrome.storage.local
// 3. Provide a /api/metadata-like helper using fetch() (service workers can
//    bypass CORS for many requests since they're not in a page context)
//
// In a production deployment, the web app's server URL would be configurable
// via chrome.storage.sync. For local dev, we hit the local server at :3000
// or fall back to direct fetch.

import { categorize } from './lib.js';

const API_BASE = 'http://localhost:3000';
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// ----- Listen for new bookmarks -----

chrome.bookmarks.onCreated.addListener(async (id, bookmark) => {
  if (!bookmark.url) return; // it's a folder
  console.log('[SmartBookmark] New bookmark:', bookmark.url);
  await enrichAndStore(bookmark);
});

chrome.bookmarks.onChanged.addListener(async (id, changeInfo) => {
  if (!changeInfo.url) return;
  // Re-fetch when URL changes
  const bm = await chrome.bookmarks.get(id);
  if (bm[0]) await enrichAndStore(bm[0]);
});

// ----- Enrich a bookmark with metadata + categories -----

async function enrichAndStore(bookmark) {
  try {
    const meta = await fetchMetadata(bookmark.url);
    const cats = categorize({
      url: bookmark.url,
      title: bookmark.title || '',
      description: meta.description || '',
    });

    const stored = await chrome.storage.local.get(['metadata', 'overrides']);
    const metadata = stored.metadata || {};
    const overrides = stored.overrides || {};

    metadata[bookmark.url] = meta;
    if (cats.tags.length > 0 || cats.categories.length > 0) {
      overrides[bookmark.url] = {
        tags: cats.tags,
        categories: cats.categories,
      };
    }

    await chrome.storage.local.set({ metadata, overrides });
  } catch (err) {
    console.warn('[SmartBookmark] enrichAndStore failed:', err);
  }
}

// ----- Metadata fetch: try server first, fall back to direct fetch -----

async function fetchMetadata(url) {
  // Try local server first (works for web app too)
  try {
    const res = await fetch(`${API_BASE}/api/metadata?url=${encodeURIComponent(url)}`);
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // Server unavailable; fall back to direct fetch + parse
  }
  return await fetchMetadataDirect(url);
}

async function fetchMetadataDirect(url) {
  let target;
  try {
    target = new URL(url);
  } catch {
    return { url, title: url, description: '', keywords: [], image: null, favicon: null };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(target.href, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      signal: controller.signal,
      redirect: 'follow',
    });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();

    // Tiny HTML parser — extract title + meta tags
    const title = extractTag(html, 'title') || target.hostname;
    const description =
      extractMeta(html, 'description') ||
      extractMeta(html, 'og:description', 'property') ||
      '';
    const keywordsRaw = extractMeta(html, 'keywords') || '';
    const keywords = keywordsRaw.split(/[,;]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
    const image = extractMeta(html, 'og:image', 'property') || null;
    const faviconMatch = html.match(/<link[^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]+href=["']([^"']+)["']/i);
    let favicon = faviconMatch ? new URL(faviconMatch[1], target.href).href : `${target.protocol}//${target.host}/favicon.ico`;

    return {
      url: target.href,
      title: title.slice(0, 200),
      description: description.slice(0, 500),
      keywords,
      image,
      favicon,
      fetchedAt: Date.now(),
    };
  } catch (err) {
    return {
      url: target.href,
      title: target.hostname,
      description: '',
      keywords: [],
      image: null,
      favicon: `${target.protocol}//${target.host}/favicon.ico`,
      fetchedAt: Date.now(),
      error: err.message,
    };
  }
}

function extractTag(html, tag) {
  const m = html.match(new RegExp(`<${tag}[^>]*>([^<]+)</${tag}>`, 'i'));
  return m ? m[1].trim() : null;
}

function extractMeta(html, name, attr = 'name') {
  const m = html.match(new RegExp(`<meta[^>]+${attr}=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i'));
  if (m) return m[1];
  // Try content first, then attr (different ordering in HTML)
  const m2 = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${name}["']`, 'i'));
  return m2 ? m2[1] : null;
}

// ----- Backfill on install: enrich all existing bookmarks that lack metadata -----

chrome.runtime.onInstalled.addListener(async () => {
  console.log('[SmartBookmark] Extension installed');
  const stored = await chrome.storage.local.get(['metadata']);
  const have = stored.metadata || {};
  const tree = await chrome.bookmarks.getTree();
  const all = flatten(tree);
  const missing = all.filter((b) => b.url && !have[b.url]);
  console.log(`[SmartBookmark] Backfilling ${missing.length} bookmarks`);

  // Process in small batches to avoid hammering the network
  const BATCH = 4;
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    await Promise.all(batch.map((b) => enrichAndStore(b)));
  }
});

function flatten(tree) {
  const out = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.url) out.push(node);
      else if (node.children) walk(node.children);
    }
  };
  walk(tree);
  return out;
}