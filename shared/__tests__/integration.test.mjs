// Integration test: verify search works with REAL metadata fetched from server
// Run: node shared/__tests__/integration.test.mjs (requires server at :3000)
import { search } from '../search-engine.js';
import { categorize } from '../categorizer.js';

const SAMPLE_URLS = [
  'https://www.reactcomponents.com/',
  'https://react.dev/',
  'https://github.com/facebook/react',
  'https://vuejs.org/',
  'https://www.figma.com/',
  'https://heroicons.com/',
  'https://unsplash.com/',
];

async function fetchMetadata(url) {
  try {
    const res = await fetch(`http://localhost:3000/api/metadata?url=${encodeURIComponent(url)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Quick check: server up?
try {
  await fetch('http://localhost:3000/api/health');
} catch {
  console.error('❌ Server not running at http://localhost:3000');
  console.error('   Start it with: cd server && node server.js');
  process.exit(1);
}

console.log('Fetching real metadata for sample URLs...\n');
const bookmarks = [];
for (const url of SAMPLE_URLS) {
  const meta = await fetchMetadata(url);
  const cats = categorize({ url, title: meta.title, description: meta.description });
  bookmarks.push({
    url,
    title: meta.title,
    description: meta.description,
    tags: cats.tags,
    categories: cats.categories,
  });
}

console.log(`Loaded ${bookmarks.length} bookmarks with real metadata.\n`);

// These are the user's primary use cases
const queries = [
  { q: 'reactcompo', mode: 'general', desc: 'fuzzy typo → reactcomponents.com', expectTopIs: 'https://www.reactcomponents.com/' },
  { q: 'ready made react component', mode: 'smart', desc: 'semantic intent → reactcomponents.com', expectTopIs: 'https://www.reactcomponents.com/' },
  { q: 'figama', mode: 'general', desc: 'typo → figma', expectTopIs: 'https://www.figma.com/' },
  { q: 'free icons', mode: 'smart', desc: 'intent → heroicons', expectContains: 'heroicons.com' },
  { q: 'design tool', mode: 'smart', desc: 'intent → figma', expectTopIs: 'https://www.figma.com/' },
  { q: 'github react', mode: 'smart', desc: 'intent → react github repo', expectTopIs: 'https://github.com/facebook/react' },
];

let pass = 0, fail = 0;
for (const t of queries) {
  const results = search(bookmarks, t.q, { mode: t.mode });
  const topUrl = results[0]?.bookmark?.url || null;
  let ok = false;
  if (t.expectTopIs) ok = topUrl === t.expectTopIs;
  else if (t.expectContains) ok = results.some((r) => r.bookmark.url.includes(t.expectContains));

  const icon = ok ? '✓' : '✗';
  console.log(`${icon} "${t.q}" (${t.mode}) — ${t.desc}`);
  console.log(`    top: ${topUrl}  [${results.length} results, score: ${results[0]?.score?.toFixed(2) || '-'}]`);
  if (ok) pass++; else fail++;
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
