import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { getTree, flattenBookmarks, isChromeApiAvailable } from './lib/chrome-api.js';
import { fetchAllMetadata } from './lib/metadata-fetcher.js';
import { overrides as overridesStore, metadataCache as metaStore } from './lib/storage.js';
import { categorize, categorizeAll } from '@shared/categorizer.js';
import { search } from '@shared/search-engine.js';
import SearchBar from './components/SearchBar.jsx';
import BookmarkList from './components/BookmarkList.jsx';
import CategoryFilter from './components/CategoryFilter.jsx';
import TagManager from './components/TagManager.jsx';
import BookmarkEditModal from './components/BookmarkEditModal.jsx';
import './styles/app.css';

export default function App() {
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState({ done: 0, total: 0 });
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState('smart');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedTags, setSelectedTags] = useState(new Set());
  const [editing, setEditing] = useState(null);
  const [showTagManager, setShowTagManager] = useState(false);
  const [error, setError] = useState(null);

  // Load bookmarks and enrich with metadata + categories on mount
  useEffect(() => {
    loadBookmarks();
  }, []);

  async function loadBookmarks() {
    setLoading(true);
    setError(null);
    try {
      const tree = await getTree();
      const flat = flattenBookmarks(tree);

      // Pull cached metadata
      const cache = metaStore.get();

      // Apply user overrides + rule-based categorization
      const overrides = overridesStore.get();
      const enriched = flat.map((b) => {
        const meta = cache[b.url];
        const combined = {
          url: b.url,
          title: b.title,
          description: meta?.description || '',
          ...b,
        };
        const cats = categorize(combined, overrides[b.url]);
        return {
          ...combined,
          favicon: meta?.favicon,
          image: meta?.image,
          keywords: meta?.keywords || [],
          metadataFetched: !!meta,
          tags: cats.tags,
          categories: cats.categories,
        };
      });

      setBookmarks(enriched);
    } catch (err) {
      setError(err.message || 'Failed to load bookmarks');
    } finally {
      setLoading(false);
    }
  }

  // Re-fetch metadata for all bookmarks (or bookmarks missing metadata)
  async function importMetadata(onlyMissing = true) {
    setImporting(true);
    try {
      const targets = onlyMissing
        ? bookmarks.filter((b) => !b.metadataFetched).map((b) => b.url)
        : bookmarks.map((b) => b.url);
      if (targets.length === 0) {
        setImporting(false);
        return;
      }
      setImportProgress({ done: 0, total: targets.length });
      await fetchAllMetadata(targets, (done, total) => {
        setImportProgress({ done, total });
      });
      await loadBookmarks();
    } catch (err) {
      setError(err.message || 'Failed to fetch metadata');
    } finally {
      setImporting(false);
    }
  }

  // Compute search results
  const results = useMemo(() => {
    if (!query.trim()) return null;
    return search(bookmarks, query, { mode: searchMode, limit: 50 });
  }, [bookmarks, query, searchMode]);

  // Apply category/tag filter when no query
  const filteredBookmarks = useMemo(() => {
    if (results) return results.map((r) => r.bookmark);
    let list = bookmarks;
    if (selectedCategory) {
      list = list.filter((b) => (b.categories || []).includes(selectedCategory));
    }
    if (selectedTags.size > 0) {
      list = list.filter((b) => (b.tags || []).some((t) => selectedTags.has(t)));
    }
    return list;
  }, [bookmarks, results, selectedCategory, selectedTags]);

  // Derive available categories and tags
  const allCategories = useMemo(() => {
    const set = new Set();
    for (const b of bookmarks) (b.categories || []).forEach((c) => set.add(c));
    return Array.from(set).sort();
  }, [bookmarks]);

  const allTags = useMemo(() => {
    const counts = new Map();
    for (const b of bookmarks) {
      for (const t of b.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => ({ tag, count }));
  }, [bookmarks]);

  const toggleTag = (tag) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const handleSaveBookmark = useCallback((updated) => {
    const map = overridesStore.get();
    map[updated.url] = {
      tags: updated.tags,
      categories: updated.categories,
    };
    overridesStore.set(map);
    // Also update title/description cache if changed
    const cache = metaStore.get();
    if (cache[updated.url]) {
      cache[updated.url].title = updated.title;
      cache[updated.url].description = updated.description;
      metaStore.set(cache);
    }
    setBookmarks((prev) =>
      prev.map((b) =>
        b.url === updated.url
          ? { ...b, ...updated }
          : b
      )
    );
    setEditing(null);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <div className="brand-mark">SB</div>
          <div>
            <h1>Smart Bookmark Search</h1>
            <p className="brand-sub">
              {isChromeApiAvailable()
                ? 'Connected to your Chrome bookmarks'
                : 'Sample data (dev mode) — load the extension to use real bookmarks'}
            </p>
          </div>
        </div>
        <div className="header-actions">
          <button
            className="btn btn-ghost"
            onClick={() => importMetadata(true)}
            disabled={importing || loading}
          >
            {importing
              ? `Fetching metadata… ${importProgress.done}/${importProgress.total}`
              : 'Refresh metadata'}
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => importMetadata(false)}
            disabled={importing || loading}
          >
            Re-fetch all
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setShowTagManager(true)}
          >
            Manage tags
          </button>
        </div>
      </header>

      <SearchBar
        query={query}
        onQuery={setQuery}
        mode={searchMode}
        onMode={setSearchMode}
        resultCount={results ? results.length : null}
      />

      <div className="app-body">
        <aside className="sidebar">
          <CategoryFilter
            categories={allCategories}
            selected={selectedCategory}
            onSelect={setSelectedCategory}
          />
          <div className="sidebar-section">
            <h3>Tags</h3>
            <div className="tag-cloud">
              {allTags.map(({ tag, count }) => (
                <button
                  key={tag}
                  className={`tag-chip ${selectedTags.has(tag) ? 'tag-chip-active' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag} <span className="tag-count">{count}</span>
                </button>
              ))}
              {allTags.length === 0 && (
                <p className="empty-text">No tags yet — refresh metadata to auto-categorize.</p>
              )}
            </div>
          </div>
        </aside>

        <main className="main">
          {error && <div className="error-banner">{error}</div>}

          {loading ? (
            <div className="loading">Loading bookmarks…</div>
          ) : bookmarks.length === 0 ? (
            <div className="empty-state">
              <h2>No bookmarks yet</h2>
              <p>Bookmark some pages in Chrome and they&apos;ll show up here.</p>
            </div>
          ) : results ? (
            <BookmarkList
              bookmarks={filteredBookmarks}
              results={results}
              onEdit={setEditing}
              showScore
            />
          ) : (
            <BookmarkList
              bookmarks={filteredBookmarks}
              onEdit={setEditing}
            />
          )}
        </main>
      </div>

      {editing && (
        <BookmarkEditModal
          bookmark={editing}
          allCategories={allCategories}
          allTags={allTags.map((t) => t.tag)}
          onSave={handleSaveBookmark}
          onClose={() => setEditing(null)}
        />
      )}

      {showTagManager && (
        <TagManager
          bookmarks={bookmarks}
          onClose={() => setShowTagManager(false)}
          onChange={loadBookmarks}
        />
      )}
    </div>
  );
}