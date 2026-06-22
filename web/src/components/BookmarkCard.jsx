import React from 'react';
import { getFaviconUrl } from '../lib/metadata-fetcher.js';

function hostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export default function BookmarkCard({ bookmark, score, reasons, onEdit }) {
  const favicon = bookmark.favicon || getFaviconUrl(bookmark.url);

  return (
    <article className="bookmark-card">
      <a
        className="bookmark-card-link"
        href={bookmark.url}
        target="_blank"
        rel="noopener noreferrer"
        title={bookmark.url}
      >
        <div className="bookmark-card-header">
          {favicon ? (
            <img
              className="bookmark-favicon"
              src={favicon}
              alt=""
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <div className="bookmark-favicon bookmark-favicon-fallback">
              {hostname(bookmark.url)[0]?.toUpperCase() || '?'}
            </div>
          )}
          <div className="bookmark-card-title-wrap">
            <h3 className="bookmark-card-title">{bookmark.title || bookmark.url}</h3>
            <div className="bookmark-card-host">{hostname(bookmark.url)}</div>
          </div>
          {score !== undefined && (
            <div className="bookmark-score" title={`Match score: ${(score * 100).toFixed(0)}%`}>
              {(score * 100).toFixed(0)}%
            </div>
          )}
        </div>

        {bookmark.description && (
          <p className="bookmark-card-desc">{bookmark.description}</p>
        )}

        {(bookmark.tags?.length > 0 || bookmark.categories?.length > 0) && (
          <div className="bookmark-card-tags">
            {bookmark.categories?.map((c) => (
              <span key={c} className="badge badge-category">{c}</span>
            ))}
            {bookmark.tags?.slice(0, 5).map((t) => (
              <span key={t} className="badge badge-tag">{t}</span>
            ))}
            {bookmark.tags?.length > 5 && (
              <span className="badge badge-more">+{bookmark.tags.length - 5}</span>
            )}
          </div>
        )}

        {reasons && reasons.length > 0 && (
          <div className="bookmark-card-reasons">
            {reasons.map((r, i) => (
              <span key={i} className="reason-chip">{r}</span>
            ))}
          </div>
        )}
      </a>

      {onEdit && (
        <button
          className="bookmark-edit-btn"
          onClick={() => onEdit(bookmark)}
          title="Edit tags, title, description"
        >
          Edit
        </button>
      )}
    </article>
  );
}