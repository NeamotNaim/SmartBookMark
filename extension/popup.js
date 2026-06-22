// Popup logic for the Smart Bookmark Search extension.
//
// Loads all bookmarks from chrome.bookmarks, enriches each with stored
// metadata + auto-derived categories, and runs the search engine.

import { search } from './lib.js';

const $ = (sel) => document.querySelector(sel);

const els = {
  input: $('#search'),
  inputWrap: $('.popup-input-wrap'),
  results: $('#results'),
  count: $('#count'),
  hint: $('#hint'),
  clear: $('#clear'),
  modeGeneral: $('#mode-general'),
  modeSmart: $('#mode-smart'),
  openApp: $('#open-app'),
};

let state = {
  bookmarks: [],
  mode: 'smart',
};

// ----- Load and enrich bookmarks -----

async function loadBookmarks() {
  const tree = await chrome.bookmarks.getTree();
  const flat = flatten(tree);

  // Pull stored metadata + override tags from chrome.storage.local
  const stored = await chrome.storage.local.get(['metadata', 'overrides']);
  const metadata = stored.metadata || {};
  const overrides = stored.overrides || {};

  state.bookmarks = flat.map((b) => {
    const meta = metadata[b.url];
    const combined = {
      url: b.url,
      title: b.title || b.url,
      description: meta?.description || '',
    };
    // Re-derive categories using shared categorizer
    const cats = categorizeBookmark(combined, overrides[b.url]);
    return {
      ...b,
      description: combined.description,
      favicon: meta?.favicon,
      tags: cats.tags,
      categories: cats.categories,
    };
  });
}

function flatten(tree) {
  const out = [];
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.url) {
        out.push({
          id: node.id,
          url: node.url,
          title: node.title || node.url,
          parentId: node.parentId,
          dateAdded: node.dateAdded,
        });
      } else if (node.children) {
        walk(node.children);
      }
    }
  };
  walk(tree);
  return out;
}

// Re-derive categories (avoid bundling the categorizer separately for popup)
// Inline a minimal version that loads rules from the bundled lib.
async function categorizeBookmark(bookmark, override) {
  const { categorize } = await import(chrome.runtime.getURL('lib.js'));
  return categorize(bookmark, override);
}

// ----- Render -----

function render(query) {
  const q = (query || '').trim();
  if (!q) {
    els.results.innerHTML = `
      <div class="empty-state">
        Type to search your bookmarks.<br/>
        <span style="font-size: 11px; opacity: 0.7;">
          Fuzzy: <code>reactcompo</code> · Smart: <code>ready made react component</code>
        </span>
      </div>`;
    els.count.textContent = '—';
    return;
  }

  const results = search(state.bookmarks, q, { mode: state.mode, limit: 30 });

  if (results.length === 0) {
    els.results.innerHTML = `<div class="empty-state">No matches for "${escapeHtml(q)}"</div>`;
    els.count.textContent = '0 results';
    return;
  }

  els.results.innerHTML = results.map((r) => renderResult(r)).join('');
  els.count.textContent = `${results.length} result${results.length === 1 ? '' : 's'}`;
}

function renderResult({ bookmark, score }) {
  const favicon = bookmark.favicon || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname(bookmark.url))}&sz=32`;
  const tags = (bookmark.categories || []).slice(0, 2).concat((bookmark.tags || []).slice(0, 2));
  return `
    <a class="result" href="${escapeHtml(bookmark.url)}" target="_blank" rel="noopener noreferrer">
      <img class="result-favicon" src="${escapeHtml(favicon)}" alt="" onerror="this.style.visibility='hidden'" />
      <div class="result-info">
        <div class="result-title">${escapeHtml(bookmark.title)}</div>
        <div class="result-host">${escapeHtml(hostname(bookmark.url))}</div>
      </div>
      <div class="result-score">${(score * 100).toFixed(0)}%</div>
    </a>
  `;
}

function hostname(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// ----- Events -----

let timer = null;
els.input.addEventListener('input', (e) => {
  const q = e.target.value;
  els.inputWrap.classList.toggle('has-value', q.length > 0);
  clearTimeout(timer);
  timer = setTimeout(() => render(q), 80); // debounce
});

els.input.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    els.input.value = '';
    els.inputWrap.classList.remove('has-value');
    render('');
  }
});

els.clear.addEventListener('click', () => {
  els.input.value = '';
  els.inputWrap.classList.remove('has-value');
  render('');
  els.input.focus();
});

els.modeGeneral.addEventListener('click', () => {
  state.mode = 'general';
  els.modeGeneral.classList.add('mode-btn-active');
  els.modeSmart.classList.remove('mode-btn-active');
  render(els.input.value);
});

els.modeSmart.addEventListener('click', () => {
  state.mode = 'smart';
  els.modeSmart.classList.add('mode-btn-active');
  els.modeGeneral.classList.remove('mode-btn-active');
  render(els.input.value);
});

document.querySelectorAll('.example-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    els.input.value = btn.dataset.q;
    els.inputWrap.classList.add('has-value');
    render(els.input.value);
  });
});

els.openApp.addEventListener('click', (e) => {
  e.preventDefault();
  // Open the web app served by the local server. In production this
  // would be a deployed URL.
  chrome.tabs.create({ url: 'http://localhost:3000' });
});

// ----- Init -----

(async () => {
  await loadBookmarks();
  render('');
  els.input.focus();
})();