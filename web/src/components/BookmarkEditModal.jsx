import React, { useState, useEffect } from 'react';

export default function BookmarkEditModal({ bookmark, allCategories, allTags, onSave, onClose }) {
  const [title, setTitle] = useState(bookmark.title || '');
  const [description, setDescription] = useState(bookmark.description || '');
  const [tags, setTags] = useState((bookmark.tags || []).join(', '));
  const [categories, setCategories] = useState(bookmark.categories || []);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function toggleCategory(c) {
    setCategories((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    const tagList = tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    onSave({
      ...bookmark,
      title: title.trim() || bookmark.url,
      description: description.trim(),
      tags: tagList,
      categories,
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Edit bookmark</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <label className="field">
            <span className="field-label">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </label>

          <label className="field">
            <span className="field-label">Description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this site? Why did you save it?"
            />
          </label>

          <label className="field">
            <span className="field-label">URL</span>
            <input type="url" value={bookmark.url} disabled />
          </label>

          <div className="field">
            <span className="field-label">Tags (comma-separated)</span>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="react, components, ui"
            />
            <div className="tag-suggestions">
              {allTags.slice(0, 20).map((t) => (
                <button
                  key={t}
                  type="button"
                  className="tag-chip"
                  onClick={() => {
                    if (!tags.split(',').map((s) => s.trim().toLowerCase()).includes(t)) {
                      setTags((prev) => (prev.trim() ? `${prev.trim()}, ${t}` : t));
                    }
                  }}
                >
                  + {t}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Categories</span>
            <div className="category-list">
              {allCategories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`category-btn ${categories.includes(c) ? 'category-btn-active' : ''}`}
                  onClick={() => toggleCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}