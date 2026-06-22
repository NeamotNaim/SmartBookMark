// Search engine: the "smart" part of Smart Bookmark Search.
//
// Public API:
//   search(bookmarks, query, options) -> Array<{ bookmark, score, reasons }>
//
// Two modes:
//   - "general"  : pure fuzzy/text matching, no semantic understanding.
//                  Good for: "reactcompo", "github", "figma"
//   - "smart"    : parses natural-language intent from the query, then
//                  combines fuzzy match with category/tag overlap.
//                  Good for: "ready made react component", "video tutorials
//                  for python", "a place to find free icons"
//
// Both modes share the same scoring pipeline; smart just adds extra
// signals on top.
//
// Scoring (0..1, higher is better):
//   finalScore =
//       0.50 * textFuzzyScore     (title, url, description)
//     + 0.20 * tagScore           (user tags / rule-derived tags)
//     + 0.20 * categoryScore      (rule-derived category overlap)
//     + 0.10 * intentScore        (smart-mode only: parsed query intent)
//
// A score of 0.18 is a reasonable relevance threshold for results.

import { INTENT_KEYWORDS } from './data/rules.js';

// ----- Tokenization / fuzzy helpers -----

/**
 * Split a string into lowercase tokens, stripping punctuation.
 * Keeps alphanumerics and dashes, length >= 2.
 */
function tokenize(str) {
  if (!str) return [];
  return String(str)
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter((t) => t.length >= 2);
}

/**
 * Subsequence / substring match: returns true if all query tokens appear
 * as a contiguous-ish sequence in the haystack. Cheap and good enough for
 * this scale (hundreds, not millions, of bookmarks).
 *
 * For each query token, look for the smallest match in the haystack
 * starting at-or-after the previous match's end position. This rewards
 * tokens appearing in order.
 */
function subsequenceScore(queryTokens, haystackTokens) {
  if (queryTokens.length === 0) return 0;
  const haystackStr = haystackTokens.join(' ');
  let pos = 0;
  let matched = 0;
  let contiguousBonus = 0;
  let prevEnd = -2;

  for (const qt of queryTokens) {
    // Find any token in haystack that contains qt (or vice versa) at-or-after pos
    let found = -1;
    for (let i = pos; i < haystackTokens.length; i++) {
      const t = haystackTokens[i];
      if (t.includes(qt) || qt.includes(t)) {
        found = i;
        break;
      }
      // Also check bigram against adjacent pairs
      if (i < haystackTokens.length - 1) {
        const bigram = `${haystackTokens[i]} ${haystackTokens[i + 1]}`;
        if (bigram.includes(qt)) {
          found = i;
          // consume next token
          haystackTokens.splice(i + 1, 1);
          break;
        }
      }
    }
    if (found === -1) {
      // Substring search across the whole string as fallback
      const idx = haystackStr.indexOf(qt, pos);
      if (idx === -1) return matched / queryTokens.length * 0.5;
      pos = idx + qt.length;
    } else {
      pos = found + 1;
      if (found === prevEnd + 1) contiguousBonus += 0.1;
      prevEnd = found;
      matched += 1;
    }
  }
  const coverage = matched / queryTokens.length;
  return Math.min(1, coverage + contiguousBonus);
}

/**
 * Levenshtein distance, capped at maxDist for performance.
 */
function levenshtein(a, b, maxDist = 4) {
  if (a === b) return 0;
  if (!a.length || !b.length) return Math.max(a.length, b.length);
  const m = a.length;
  const n = b.length;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

/**
 * Fuzzy single-token score: returns 1.0 for exact, ~0.7 for close typo,
 * drops off with edit distance.
 */
function fuzzyTokenScore(queryToken, haystackToken) {
  if (queryToken === haystackToken) return 1.0;
  if (haystackToken.startsWith(queryToken)) return 0.9;
  if (haystackToken.includes(queryToken)) return 0.85;
  if (queryToken.includes(haystackToken)) return 0.7;
  const dist = levenshtein(queryToken, haystackToken, 3);
  if (dist > 3) return 0;
  return Math.max(0, 0.75 - dist * 0.2);
}

/**
 * Multi-token fuzzy match: best score per query token, then average.
 * Returns 0..1.
 */
function fuzzyMultiTokenScore(queryTokens, haystackTokens) {
  if (queryTokens.length === 0) return 0;
  const scored = queryTokens.map((qt) => {
    let best = 0;
    for (const ht of haystackTokens) {
      const s = fuzzyTokenScore(qt, ht);
      if (s > best) best = s;
      if (best === 1) break;
    }
    return best;
  });
  return scored.reduce((a, b) => a + b, 0) / scored.length;
}

// ----- Intent parsing -----

/**
 * Parse a natural-language query into a set of intent categories.
 * Example: "ready made react component" -> { components: 1.0, react: 1.0 }
 *
 * Each intent is scored by how confidently the query matches its keyword
 * list (longer keyword matches = higher confidence).
 */
export function parseIntent(query) {
  const q = query.toLowerCase();
  const intents = {};
  for (const [category, keywords] of Object.entries(INTENT_KEYWORDS)) {
    for (const kw of keywords) {
      if (q.includes(kw)) {
        // Longer keyword matches = stronger signal
        const confidence = Math.min(1, kw.length / 8);
        intents[category] = Math.max(intents[category] || 0, 0.5 + confidence * 0.5);
      }
    }
  }
  return intents;
}

// ----- Main search function -----

/**
 * Search bookmarks.
 *
 * @param {Array<object>} bookmarks - Each bookmark: { url, title, description, tags?, categories? }
 * @param {string} query - The search query
 * @param {object} [options]
 * @param {'general'|'smart'} [options.mode='general']
 * @param {number} [options.limit=20]
 * @param {number} [options.threshold=0.18] - Min score to include
 * @returns {Array<{ bookmark: object, score: number, reasons: string[] }>}
 */
export function search(bookmarks, query, options = {}) {
  const {
    mode = 'general',
    limit = 20,
    threshold = 0.18,
  } = options;

  const q = (query || '').trim();
  if (!q) return [];

  const queryTokens = tokenize(q);

  // Parse intent once for smart mode
  const intents = mode === 'smart' ? parseIntent(q) : {};

  const results = [];

  for (const b of bookmarks) {
    // Build searchable text fields
    const title = b.title || '';
    const description = b.description || '';
    const url = b.url || '';
    const hostname = (() => {
      try {
        return new URL(url).hostname.replace(/^www\./, '');
      } catch {
        return url;
      }
    })();

    const titleTokens = tokenize(title);
    const descTokens = tokenize(description);
    const hostTokens = tokenize(hostname.replace(/[.\-_]/g, ' '));
    const urlTokens = tokenize(url.replace(/[.\-_\/\?&=]/g, ' '));

    // Also include tags/categories as searchable text
    const tagTokens = (b.tags || []).flatMap((t) => tokenize(t));
    const categoryTokens = (b.categories || []).flatMap((t) => tokenize(t));

    // ---- Text fuzzy score (title weighted highest, then url/host, then desc) ----
    const titleScore = Math.max(
      fuzzyMultiTokenScore(queryTokens, titleTokens),
      subsequenceScore(queryTokens, titleTokens)
    );
    const urlScore = Math.max(
      fuzzyMultiTokenScore(queryTokens, urlTokens),
      fuzzyMultiTokenScore(queryTokens, hostTokens)
    );
    const descScore = Math.max(
      fuzzyMultiTokenScore(queryTokens, descTokens),
      subsequenceScore(queryTokens, descTokens)
    );
    const textScore = titleScore * 0.55 + urlScore * 0.30 + descScore * 0.15;

    // ---- Tag/category score ----
    const tagScore = fuzzyMultiTokenScore(queryTokens, [...tagTokens, ...categoryTokens]);

    // ---- Category overlap (smart mode) ----
    let categoryScore = 0;
    const reasons = [];
    if (Object.keys(intents).length > 0) {
      const bookmarkCategories = new Set(b.categories || []);
      const bookmarkTags = new Set(b.tags || []);
      let matchedIntents = 0;
      let totalIntentWeight = 0;
      for (const [intent, weight] of Object.entries(intents)) {
        totalIntentWeight += weight;
        if (bookmarkCategories.has(intent) || bookmarkTags.has(intent)) {
          matchedIntents += weight;
          reasons.push(intent);
        }
      }
      if (totalIntentWeight > 0) {
        categoryScore = matchedIntents / totalIntentWeight;
      }
    } else if (tagScore > 0) {
      // General mode: tag score doubles as the secondary signal
      categoryScore = tagScore * 0.5;
    }

    // ---- Intent score: bonus for query tokens that map directly to a bookmark's intent keywords ----
    let intentScore = 0;
    if (Object.keys(intents).length > 0) {
      // If the query has clear intent AND the bookmark matches a category,
      // give a strong boost (this is the "ready made react component"
      // finding reactcomponents.com case).
      const hasDirectCategory = (b.categories || []).some((c) => intents[c] !== undefined);
      if (hasDirectCategory) {
        intentScore = Math.min(1, Object.values(intents).reduce((a, b2) => a + b2, 0) / 2);
      }
    }

    const finalScore =
      0.50 * textScore +
      0.20 * tagScore +
      0.20 * categoryScore +
      0.10 * intentScore;

    if (finalScore >= threshold) {
      const reasonList = reasons.length > 0
        ? [`matched: ${reasons.join(', ')}`]
        : [];
      if (titleScore > 0.7) reasonList.push('strong title match');
      else if (titleScore > 0.4) reasonList.push('partial title match');
      if (urlScore > 0.7) reasonList.push('url match');

      results.push({
        bookmark: b,
        score: Number(finalScore.toFixed(4)),
        reasons: reasonList,
      });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}
