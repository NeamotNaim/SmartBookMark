// Fetches page metadata for a list of URLs. Uses the local server's
// /api/metadata proxy (proxied to localhost:3000 by Vite during dev).
// Falls back gracefully if the server is unreachable.

import { metadataCache } from './storage.js';

const API_BASE = '/api';

/**
 * Fetch metadata for a single URL with caching.
 * @param {string} url
 * @returns {Promise<{url, title, description, keywords, image, favicon, error?}>}
 */
export async function fetchMetadata(url) {
  // Cache hit (and not older than 24h) — return cached
  const cached = metadataCache.getOne(url);
  if (cached && Date.now() - (cached.fetchedAt || 0) < 86_400_000) {
    return cached;
  }

  try {
    const res = await fetch(`${API_BASE}/metadata?url=${encodeURIComponent(url)}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    metadataCache.setOne(url, data);
    return data;
  } catch (err) {
    // Return a degraded result — we'll just use the URL/title we already have
    return {
      url,
      title: url,
      description: '',
      keywords: [],
      image: null,
      favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url)}&sz=64`,
      error: err.message,
    };
  }
}

/**
 * Fetch metadata for a list of URLs in parallel (capped concurrency).
 * @param {Array<string>} urls
 * @param {function} onProgress - (doneCount, total) => void
 * @returns {Promise<Array<{url, ...metadata}>>}
 */
export async function fetchAllMetadata(urls, onProgress) {
  const results = [];
  const CONCURRENCY = 6;
  let i = 0;
  let done = 0;

  async function worker() {
    while (i < urls.length) {
      const idx = i++;
      const url = urls[idx];
      const meta = await fetchMetadata(url);
      results[idx] = meta;
      done += 1;
      if (onProgress) onProgress(done, urls.length);
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, urls.length) }, worker);
  await Promise.all(workers);
  return results;
}

/**
 * Get a favicon URL for any URL via Google's favicon service.
 * Used as a fallback when the server can't fetch a real favicon.
 */
export function getFaviconUrl(url) {
  try {
    const host = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${host}&sz=64`;
  } catch {
    return null;
  }
}
