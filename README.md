# Smart Bookmark Search

> Find any saved site by *what it does*, not just its title.

A full-stack bookmark search tool with two surfaces — a **Chrome extension** for instant search from your toolbar, and a **React web app** for full bookmark management — backed by a **smart search engine** that understands both typos and natural-language intent.

## The killer feature

Type **`reactcompo`** (typo) or **`ready made react component`** (intent) — both surface `https://www.reactcomponents.com/` at the top.

## What's in this repo

```
smart-bookmark/
├── shared/                Pure-JS search + categorize engines (zero deps)
│   ├── search-engine.js   Fuzzy + semantic scoring
│   ├── categorizer.js     Rule-based auto-tagging
│   └── data/rules.js      Keyword → category/tag map (easy to extend)
├── web/                   React + Vite web app
├── extension/             Chrome extension (Manifest V3)
└── server/                Tiny Node/Express server for metadata proxy
```

## How the search works

Two modes, one scoring pipeline:

**General (fuzzy)** — typo-tolerant token matching using:
- Subsequence matching (tokens in order)
- Levenshtein distance for typos
- Token containment for partial matches

**Smart (semantic)** — parses the query's intent and combines:
- Fuzzy score (text fields)
- Tag/category overlap
- Intent match: `ready made react component` → `{components, react}` intents → bookmark must be in both

```
finalScore = 0.50 × textScore + 0.20 × tagScore + 0.20 × categoryScore + 0.10 × intentScore
```

## Setup

```bash
# 1. Server (metadata proxy + static host for the web app)
cd server
npm install
node server.js          # → http://localhost:3000

# 2. Web app (dev mode)
cd ../web
npm install
npm run dev             # → http://localhost:5173

# 3. Chrome extension
# chrome://extensions → enable Developer mode → "Load unpacked"
#    → select the extension/ folder
```

The web app works without the server (it falls back to a sample dataset in dev mode).

The extension works without the server too — it falls back to direct `fetch()` + HTML parsing for metadata.

## Architecture

### Data flow

```
┌─────────────────────┐
│  chrome.bookmarks   │  ← Source of truth (synced via Google)
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐         ┌──────────────────────┐
│  background.js      │────────▶│ chrome.storage.local │
│  (service worker)   │ enrich  │   metadata cache     │
│                     │         │   user overrides     │
└─────────────────────┘         └──────────┬───────────┘
                                            │
                                            ▼
                                ┌──────────────────────┐
                                │   search engine      │
                                │  (fuzzy + smart)     │
                                └──────────┬───────────┘
                                           │
                       ┌───────────────────┴────────────────┐
                       ▼                                    ▼
              ┌─────────────────┐                  ┌─────────────────┐
              │  popup.js       │                  │  web app (React)│
              │  (extension)    │                  │  /manage tags   │
              └─────────────────┘                  └─────────────────┘
```

### Search algorithm — `shared/search-engine.js`

The `search()` function takes (bookmarks, query, options) and returns ranked results. Key insight: **smart search is just fuzzy search + intent parsing + re-weighting**. The same pipeline serves both modes.

```js
import { search } from './shared/search-engine.js';

const results = search(bookmarks, 'ready made react component', { mode: 'smart' });
// → [{ bookmark, score: 0.92, reasons: ['matched: components, react'] }, ...]
```

### Categorization — `shared/categorizer.js`

Each bookmark gets `{ categories: [...], tags: [...] }` derived from its URL + title + description by matching against rules in `data/rules.js`. User overrides merge on top.

To extend: add a new rule.

```js
// shared/data/rules.js
export const CATEGORY_RULES = [
  { id: 'rust', match: /\b(rust|cargo|rustlang)\b/i, tags: ['rust'], category: 'rust' },
  // ...
];
```

## Verification

```bash
# Run the unit tests
node shared/__tests__/search-engine.test.js

# Output:
# ✓ "reactcompo" (typo) finds React Components in top 3
# ✓ "ready made react component" ranks React Components as #1
# ✓ "video" surfaces youtube (intent match)
# ...
# 17 passed, 0 failed
```

## What works today

- ✅ Fuzzy text search (typo tolerance, subsequence matching)
- ✅ Smart semantic search (intent parsing from natural language)
- ✅ Hybrid rule-based auto-categorization with user override
- ✅ React web app with full bookmark management UI
- ✅ Chrome extension popup with dual-mode search
- ✅ Auto-fetch metadata on bookmark creation (extension)
- ✅ Bulk import + backfill
- ✅ Tag manager with bulk operations and export/import
- ✅ Self-contained: no LLM, no external APIs, fully offline-capable

## What's deferred (out of scope for v1)

- Cloud sync of user overrides (currently localStorage / chrome.storage)
- LLM-powered semantic search (rule-based is sufficient for v1)
- Firefox / Safari support (Chrome only — Manifest V3 makes port easy later)

## Adding new categories

Edit `shared/data/rules.js`:

```js
{ id: 'kubernetes', match: /\b(kubernetes|k8s|helm|argo)\b/i, tags: ['kubernetes', 'devops'], category: 'kubernetes' }
```

That's it. No code changes needed. The new rule applies to existing bookmarks on next load and to new bookmarks on next enrich.

## License

MIT