import React from 'react';
import BookmarkCard from './BookmarkCard.jsx';

export default function BookmarkList({ bookmarks, results, onEdit, showScore }) {
  if (bookmarks.length === 0) {
    return <div className="empty-state"><p>No bookmarks match.</p></div>;
  }

  // If we have search results with scores, sort by score (already sorted).
  // Otherwise just use the provided order.
  const items = results
    ? results.map((r) => ({ bookmark: r.bookmark, score: r.score, reasons: r.reasons }))
    : bookmarks.map((b) => ({ bookmark: b }));

  return (
    <div className="bookmark-list">
      {items.map(({ bookmark, score, reasons }) => (
        <BookmarkCard
          key={bookmark.id || bookmark.url}
          bookmark={bookmark}
          score={showScore ? score : undefined}
          reasons={reasons}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
}