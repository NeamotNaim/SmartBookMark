// Categorizer: given a bookmark, derive categories + tags from its URL,
// title, and description by running the rules in data/rules.js.
//
// Input shape:
//   bookmark = {
//     url: 'https://www.reactcomponents.com/',
//     title: 'React Components',
//     description: 'Ready-made React component library'
//   }
//
// Output:
//   { categories: ['react', 'components'], tags: ['react', 'frontend', 'components'] }
//
// User-override map (optional): { [url]: { tags: [...], categories: [...] } }
//   If provided for a URL, the override is used INSTEAD of the rule-based
//   output, and merged with the rule output by default. We choose "merge"
//   for safety: overrides add to, but never remove, rule suggestions — the
//   user can manually un-tag in the UI.

import { CATEGORY_RULES } from './data/rules.js';

const URL_FIELDS = ['url'];
const TEXT_FIELDS = ['title', 'description'];

/**
 * Normalize a URL/hostname for matching: lowercase, strip www., and split
 * the hostname by dots/dashes so token-level rules can match subdomains
 * and compound names like "reactcomponents" or "react-icons".
 */
function normalizeUrlTokens(url) {
  try {
    const u = new URL(url);
    return [
      u.hostname.replace(/^www\./, '').toLowerCase(),
      u.pathname.toLowerCase(),
    ].join(' ');
  } catch {
    return String(url || '').toLowerCase();
  }
}

/**
 * Run all category rules against the bookmark and return tags + categories.
 * @param {object} bookmark
 * @param {object} [override] - Optional user override { tags?, categories? }
 * @returns {{ categories: string[], tags: string[] }}
 */
export function categorize(bookmark, override) {
  const urlHaystack = [
    ...URL_FIELDS.map((f) => bookmark[f] || ''),
    normalizeUrlTokens(bookmark.url),
  ].join(' ');
  const textHaystack = TEXT_FIELDS.map((f) => bookmark[f] || '').join(' ');

  const tags = new Set();
  const categories = new Set();

  for (const rule of CATEGORY_RULES) {
    // URL rules match only the URL; text rules match title+description too
    const urlHit = rule.match.test(urlHaystack);
    const textHit = rule.match.test(textHaystack);
    if (urlHit || textHit) {
      rule.tags.forEach((t) => tags.add(t));
      if (rule.category) categories.add(rule.category);
    }
  }

  // Apply user overrides (additive)
  if (override) {
    if (Array.isArray(override.tags)) {
      override.tags.forEach((t) => tags.add(t));
    }
    if (Array.isArray(override.categories)) {
      override.categories.forEach((c) => categories.add(c));
    }
  }

  return {
    categories: Array.from(categories).sort(),
    tags: Array.from(tags).sort(),
  };
}

/**
 * Categorize a batch of bookmarks. Returns a map keyed by URL.
 * @param {Array<object>} bookmarks
 * @param {object} [overrides] - Map of { url: { tags, categories } }
 */
export function categorizeAll(bookmarks, overrides = {}) {
  const out = {};
  for (const b of bookmarks) {
    out[b.url] = categorize(b, overrides[b.url]);
  }
  return out;
}
