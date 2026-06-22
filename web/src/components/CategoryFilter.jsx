import React from 'react';

const CATEGORY_LABELS = {
  react: '⚛️ React',
  vue: '💚 Vue',
  svelte: '🔥 Svelte',
  angular: '🅰️ Angular',
  components: '🧩 Components',
  docs: '📚 Docs',
  tutorial: '🎓 Tutorials',
  design: '🎨 Design',
  github: '🐙 GitHub',
  video: '🎬 Video',
  article: '📝 Articles',
  tool: '🛠 Tools',
  ai: '🤖 AI',
  icons: '⭐ Icons',
  fonts: '🔤 Fonts',
  images: '🖼 Images',
  colors: '🎨 Colors',
  css: '🎨 CSS Frameworks',
  node: '🟢 Node.js',
  python: '🐍 Python',
  database: '🗄 Databases',
};

export default function CategoryFilter({ categories, selected, onSelect }) {
  return (
    <div className="sidebar-section">
      <h3>Categories</h3>
      <div className="category-list">
        <button
          className={`category-btn ${selected === null ? 'category-btn-active' : ''}`}
          onClick={() => onSelect(null)}
        >
          All
        </button>
        {categories.map((c) => (
          <button
            key={c}
            className={`category-btn ${selected === c ? 'category-btn-active' : ''}`}
            onClick={() => onSelect(selected === c ? null : c)}
          >
            {CATEGORY_LABELS[c] || c}
          </button>
        ))}
      </div>
    </div>
  );
}