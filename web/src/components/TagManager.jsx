import React, { useState, useEffect, useMemo } from 'react';
import { overrides as overridesStore } from '../lib/storage.js';

export default function TagManager({ bookmarks, onClose, onChange }) {
  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState(new Set());
  const [bulkTagInput, setBulkTagInput] = useState('');

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Bookmarks matching the current search
  const visibleBookmarks = useMemo(() => {
    if (!search.trim()) return bookmarks;
    const q = search.toLowerCase();
    return bookmarks.filter(
      (b) =>
        (b.title || '').toLowerCase().includes(q) ||
        (b.url || '').toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q) ||
        (b.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [bookmarks, search]);

  function toggleBookmarkTag(url, tag) {
    const map = overridesStore.get();
    const existing = map[url] || { tags: [], categories: [] };
    const newTags = existing.tags.includes(tag)
      ? existing.tags.filter((t) => t !== tag)
      : [...existing.tags, tag];
    map[url] = { ...existing, tags: newTags };
    overridesStore.set(map);
    onChange();
  }

  function applyBulkTag() {
    const tag = bulkTagInput.trim().toLowerCase();
    if (!tag) return;
    const map = overridesStore.get();
    for (const b of visibleBookmarks) {
      const existing = map[b.url] || { tags: [], categories: [] };
      if (!existing.tags.includes(tag)) {
        map[b.url] = { ...existing, tags: [...existing.tags, tag] };
      }
    }
    overridesStore.set(map);
    setBulkTagInput('');
    onChange();
  }

  function exportTags() {
    const map = overridesStore.get();
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      overrides: map,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-bookmark-overrides-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importTags(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      try {
        const data = JSON.parse(text);
        if (data.overrides && typeof data.overrides === 'object') {
          const current = overridesStore.get();
          overridesStore.set({ ...current, ...data.overrides });
          onChange();
        }
      } catch (err) {
        alert('Invalid file: ' + err.message);
      }
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Manage tags</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="modal-body">
          <div className="tagmanager-toolbar">
            <input
              type="search"
              className="tagmanager-search"
              placeholder="Find bookmarks to tag…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="tagmanager-bulk">
              <input
                type="text"
                placeholder="Add tag to filtered…"
                value={bulkTagInput}
                onChange={(e) => setBulkTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyBulkTag();
                  }
                }}
              />
              <button className="btn btn-primary" onClick={applyBulkTag}>
                Apply to {visibleBookmarks.length}
              </button>
            </div>
          </div>

          <div className="tagmanager-actions">
            <button className="btn btn-ghost" onClick={exportTags}>
              ⬇ Export overrides
            </button>
            <label className="btn btn-ghost">
              ⬆ Import overrides
              <input
                type="file"
                accept="application/json"
                onChange={importTags}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          <div className="tagmanager-list">
            {visibleBookmarks.slice(0, 200).map((b) => (
              <div key={b.url} className="tagmanager-row">
                <div className="tagmanager-row-info">
                  <div className="tagmanager-row-title">{b.title || b.url}</div>
                  <div className="tagmanager-row-host">
                    {(() => {
                      try { return new URL(b.url).hostname; } catch { return b.url; }
                    })()}
                  </div>
                </div>
                <div className="tagmanager-row-tags">
                  {(b.tags || []).map((t) => (
                    <button
                      key={t}
                      className="badge badge-tag badge-removable"
                      onClick={() => toggleBookmarkTag(b.url, t)}
                      title="Click to remove"
                    >
                      {t} ×
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {visibleBookmarks.length > 200 && (
              <p className="empty-text">
                Showing 200 of {visibleBookmarks.length} — refine search to see more.
              </p>
            )}
            {visibleBookmarks.length === 0 && (
              <p className="empty-text">No bookmarks match.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}