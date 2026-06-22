import React, { useRef, useEffect } from 'react';

export default function SearchBar({ query, onQuery, mode, onMode, resultCount }) {
  const inputRef = useRef(null);

  // Focus on `/` press, clear on `Esc`
  useEffect(() => {
    function onKey(e) {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === inputRef.current) {
        onQuery('');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onQuery]);

  const examples = {
    general: ['reactcompo', 'figama', 'youtube'],
    smart: ['ready made react component', 'video tutorials for python', 'a place to find free icons'],
  };

  return (
    <div className="searchbar">
      <div className="searchbar-row">
        <div className="searchbar-input-wrap">
          <span className="searchbar-icon" aria-hidden="true">🔍</span>
          <input
            ref={inputRef}
            type="search"
            className="searchbar-input"
            placeholder="Search bookmarks… or describe what you're looking for"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            autoFocus
            spellCheck={false}
            autoComplete="off"
          />
          {query && (
            <button
              className="searchbar-clear"
              onClick={() => onQuery('')}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="searchbar-mode">
          <button
            className={`mode-btn ${mode === 'general' ? 'mode-btn-active' : ''}`}
            onClick={() => onMode('general')}
            title="Fuzzy / typo-tolerant text search"
          >
            Search
          </button>
          <button
            className={`mode-btn ${mode === 'smart' ? 'mode-btn-active' : ''}`}
            onClick={() => onMode('smart')}
            title="Smart search: understands natural-language intent"
          >
            ✨ Smart Search
          </button>
        </div>
      </div>

      <div className="searchbar-hint">
        {query.trim() ? (
          resultCount === null ? null : (
            <span>
              {resultCount === 0
                ? 'No matches — try a different query.'
                : `${resultCount} result${resultCount === 1 ? '' : 's'}`}
            </span>
          )
        ) : (
          <span>
            Press <kbd>/</kbd> to focus. Try{' '}
            {examples[mode].map((ex, i) => (
              <button
                key={ex}
                className="example-chip"
                onClick={() => onQuery(ex)}
              >
                {ex}
                {i < examples[mode].length - 1 ? ' · ' : ''}
              </button>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}