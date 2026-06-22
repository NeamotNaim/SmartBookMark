// Chrome API wrapper.
//
// In production (running inside a Chrome extension or as a Chrome app):
//   uses the real chrome.bookmarks API
//
// In local dev (running at http://localhost:5173 in a normal browser):
//   uses a sample dataset so you can develop the UI without needing to
//   load the extension.
//
// We detect the environment by checking for `window.chrome.bookmarks`.

const SAMPLE_BOOKMARKS = [
  {
    id: 'sample-1',
    url: 'https://www.reactcomponents.com/',
    title: 'React Components',
    description: 'Ready-made React component library with 100+ prebuilt UI widgets',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 3,
  },
  {
    id: 'sample-2',
    url: 'https://react.dev/',
    title: 'React – The library for web and native user interfaces',
    description: 'Official React documentation. Learn how to use React.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 5,
  },
  {
    id: 'sample-3',
    url: 'https://github.com/facebook/react',
    title: 'facebook/react: The library for web and native user interfaces',
    description: 'React is a JavaScript library for building user interfaces.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 7,
  },
  {
    id: 'sample-4',
    url: 'https://vuejs.org/',
    title: 'Vue.js – The Progressive JavaScript Framework',
    description: 'Vue is a progressive framework for building user interfaces.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 10,
  },
  {
    id: 'sample-5',
    url: 'https://www.figma.com/',
    title: 'Figma: the collaborative interface design tool',
    description: 'Design, prototype, and gather feedback all in one place.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 14,
  },
  {
    id: 'sample-6',
    url: 'https://heroicons.com/',
    title: 'Heroicons',
    description: 'Beautiful hand-crafted SVG icons by the makers of Tailwind CSS.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 20,
  },
  {
    id: 'sample-7',
    url: 'https://unsplash.com/',
    title: 'Beautiful Free Images & Pictures',
    description: 'Beautiful free images and photos you can download and use for any project.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 25,
  },
  {
    id: 'sample-8',
    url: 'https://nodejs.org/',
    title: 'Node.js',
    description: "Node.js is a JavaScript runtime built on Chrome's V8 JavaScript engine.",
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 30,
  },
  {
    id: 'sample-9',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'Never Gonna Give You Up - YouTube',
    description: 'Rick Astley - Never Gonna Give You Up (Official Music Video)',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 60,
  },
  {
    id: 'sample-10',
    url: 'https://www.freecodecamp.org/',
    title: 'freeCodeCamp.org',
    description: 'Learn to code for free with millions of other people. Build projects, earn certifications.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 90,
  },
  {
    id: 'sample-11',
    url: 'https://tailwindcss.com/',
    title: 'Tailwind CSS',
    description: 'A utility-first CSS framework for rapid UI development.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 45,
  },
  {
    id: 'sample-12',
    url: 'https://coolors.co/',
    title: 'Coolors - The super fast color palettes generator',
    description: 'Generate perfect color combinations for your designs.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 50,
  },
  {
    id: 'sample-13',
    url: 'https://stackoverflow.com/',
    title: 'Stack Overflow - Where Developers Learn, Share, & Build Careers',
    description: 'Stack Overflow is the largest, most trusted online community for developers.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 100,
  },
  {
    id: 'sample-14',
    url: 'https://www.behance.net/',
    title: 'Behance',
    description: 'Behance is the world\'s largest creative network for showcasing and discovering creative work.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 110,
  },
  {
    id: 'sample-15',
    url: 'https://material-ui.com/',
    title: 'MUI: The React component library you always wanted',
    description: 'MUI provides a simple, customizable, and accessible library of React components.',
    parentId: '1',
    dateAdded: Date.now() - 86400000 * 40,
  },
];

const SAMPLE_TREE = [
  {
    id: '0',
    title: '',
    children: [
      { id: '1', title: 'Bookmarks bar', children: SAMPLE_BOOKMARKS },
      { id: '2', title: 'Other bookmarks', children: [] },
    ],
  },
];

export function isChromeApiAvailable() {
  return typeof window !== 'undefined' && window.chrome && window.chrome.bookmarks;
}

/**
 * Get the full bookmarks tree.
 * @returns {Promise<Array>}
 */
export async function getTree() {
  if (isChromeApiAvailable()) {
    return new Promise((resolve) => {
      window.chrome.bookmarks.getTree((tree) => resolve(tree || []));
    });
  }
  return SAMPLE_TREE;
}

/**
 * Flatten the bookmark tree into a list of bookmark leaves.
 * @param {Array} tree
 * @returns {Array<{id, url, title, parentId, dateAdded, path}>}
 */
export function flattenBookmarks(tree) {
  const out = [];
  const walk = (nodes, pathParts) => {
    for (const node of nodes) {
      if (node.url) {
        out.push({
          id: node.id,
          url: node.url,
          title: node.title || node.url,
          parentId: node.parentId,
          dateAdded: node.dateAdded,
          path: pathParts.join(' / '),
        });
      } else if (node.children) {
        walk(node.children, [...pathParts, node.title || 'Untitled']);
      }
    }
  };
  walk(tree, []);
  return out;
}

/**
 * Create a new bookmark.
 */
export async function createBookmark(parentId, title, url) {
  if (isChromeApiAvailable()) {
    return new Promise((resolve) => {
      window.chrome.bookmarks.create({ parentId, title, url }, (bm) => resolve(bm));
    });
  }
  // Sample mode: push to in-memory list and resolve
  SAMPLE_BOOKMARKS.push({
    id: `sample-${SAMPLE_BOOKMARKS.length + 1}`,
    url,
    title,
    parentId,
    dateAdded: Date.now(),
  });
  return { id: `sample-${SAMPLE_BOOKMARKS.length}`, title, url, parentId };
}

/**
 * Update a bookmark's title or url.
 */
export async function updateBookmark(id, changes) {
  if (isChromeApiAvailable()) {
    return new Promise((resolve) => {
      window.chrome.bookmarks.update(id, changes, (bm) => resolve(bm));
    });
  }
  const bm = SAMPLE_BOOKMARKS.find((b) => b.id === id);
  if (bm) Object.assign(bm, changes);
  return bm;
}

/**
 * Delete a bookmark.
 */
export async function deleteBookmark(id) {
  if (isChromeApiAvailable()) {
    return new Promise((resolve) => {
      window.chrome.bookmarks.remove(id, () => resolve(true));
    });
  }
  const idx = SAMPLE_BOOKMARKS.findIndex((b) => b.id === id);
  if (idx >= 0) SAMPLE_BOOKMARKS.splice(idx, 1);
  return true;
}
