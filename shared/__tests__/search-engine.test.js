// Simple test runner — no test framework dependency.
// Run with: node shared/__tests__/search-engine.test.js

import { search, parseIntent } from '../search-engine.js';
import { categorize } from '../categorizer.js';

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    failures.push({ name, err });
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEq(actual, expected, message) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(`${message || 'assertEq failed'}\n      actual:   ${a}\n      expected: ${e}`);
  }
}

function assertInArray(arr, item, message) {
  if (!arr.includes(item)) {
    throw new Error(`${message || 'assertInArray failed'}: ${item} not in [${arr.join(', ')}]`);
  }
}

// ----- Sample bookmark dataset -----

const sampleBookmarks = [
  {
    url: 'https://www.reactcomponents.com/',
    title: 'React Components',
    description: 'Ready-made React component library with 100+ prebuilt UI widgets',
    ...categorize({
      url: 'https://www.reactcomponents.com/',
      title: 'React Components',
      description: 'Ready-made React component library with 100+ prebuilt UI widgets',
    }),
  },
  {
    url: 'https://reactjs.org/',
    title: 'React – A JavaScript library for building user interfaces',
    description: 'Official React documentation. Learn how to use React.',
    ...categorize({
      url: 'https://reactjs.org/',
      title: 'React – A JavaScript library for building user interfaces',
      description: 'Official React documentation. Learn how to use React.',
    }),
  },
  {
    url: 'https://github.com/facebook/react',
    title: 'facebook/react: The library for web and native user interfaces',
    description: 'React is a JavaScript library for building user interfaces.',
    ...categorize({
      url: 'https://github.com/facebook/react',
      title: 'facebook/react: The library for web and native user interfaces',
      description: 'React is a JavaScript library for building user interfaces.',
    }),
  },
  {
    url: 'https://www.figma.com/',
    title: 'Figma: the collaborative interface design tool',
    description: 'Design, prototype, and gather feedback all in one place.',
    ...categorize({
      url: 'https://www.figma.com/',
      title: 'Figma: the collaborative interface design tool',
      description: 'Design, prototype, and gather feedback all in one place.',
    }),
  },
  {
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    title: 'Never Gonna Give You Up',
    description: 'Rick Astley music video',
    ...categorize({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      title: 'Never Gonna Give You Up',
      description: 'Rick Astley music video',
    }),
  },
  {
    url: 'https://nodejs.org/',
    title: 'Node.js',
    description: 'Node.js is a JavaScript runtime built on Chrome\'s V8 JavaScript engine.',
    ...categorize({
      url: 'https://nodejs.org/',
      title: 'Node.js',
      description: 'Node.js is a JavaScript runtime built on Chrome\'s V8 JavaScript engine.',
    }),
  },
  {
    url: 'https://heroicons.com/',
    title: 'Heroicons',
    description: 'Beautiful hand-crafted SVG icons by the makers of Tailwind CSS.',
    ...categorize({
      url: 'https://heroicons.com/',
      title: 'Heroicons',
      description: 'Beautiful hand-crafted SVG icons by the makers of Tailwind CSS.',
    }),
  },
  {
    url: 'https://unsplash.com/',
    title: 'Beautiful Free Images & Pictures',
    description: 'Beautiful free images and photos you can download and use for any project.',
    ...categorize({
      url: 'https://unsplash.com/',
      title: 'Beautiful Free Images & Pictures',
      description: 'Beautiful free images and photos you can download and use for any project.',
    }),
  },
];

// ----- Tests -----

console.log('\n== parseIntent ==');

test('parses "ready made react component" as { components, react }', () => {
  const intents = parseIntent('ready made react component');
  assert(intents.components !== undefined, 'should detect components intent');
  assert(intents.react !== undefined, 'should detect react intent');
});

test('parses "video" as { video }', () => {
  const intents = parseIntent('video');
  assert(intents.video !== undefined, 'should detect video intent');
});

test('returns empty intents for gibberish', () => {
  const intents = parseIntent('xqzpk');
  assertEq(Object.keys(intents).length, 0, 'no intents for gibberish');
});

console.log('\n== Categorizer ==');

test('github.com/facebook/react gets github + react categories', () => {
  const result = categorize({
    url: 'https://github.com/facebook/react',
    title: 'facebook/react',
    description: 'A declarative, efficient, and flexible JavaScript library',
  });
  assertInArray(result.categories, 'github');
  assertInArray(result.categories, 'react');
  assertInArray(result.tags, 'code');
  assertInArray(result.tags, 'react');
});

test('reactcomponents.com gets react + components categories', () => {
  const result = categorize({
    url: 'https://www.reactcomponents.com/',
    title: 'React Components',
    description: 'Ready-made React component library',
  });
  assertInArray(result.categories, 'react');
  assertInArray(result.categories, 'components');
});

test('figma gets design category', () => {
  const result = categorize({
    url: 'https://www.figma.com/',
    title: 'Figma',
    description: 'Design tool',
  });
  assertInArray(result.categories, 'design');
});

console.log('\n== Search engine: general mode (typo tolerance) ==');

test('"reactcompo" (typo) finds React Components in top 3', () => {
  const results = search(sampleBookmarks, 'reactcompo', { mode: 'general' });
  assert(results.length > 0, 'should return at least one result');
  const top3 = results.slice(0, 3).map((r) => r.bookmark.url);
  assert(
    top3.includes('https://www.reactcomponents.com/'),
    `expected reactcomponents.com in top 3, got [${top3.join(', ')}]`
  );
});

test('"figama" (typo) finds Figma', () => {
  const results = search(sampleBookmarks, 'figama', { mode: 'general' });
  assert(results.length > 0, 'should return at least one result');
  assertEq(results[0].bookmark.url, 'https://www.figma.com/');
});

test('"youtube" finds the youtube video', () => {
  const results = search(sampleBookmarks, 'youtube', { mode: 'general' });
  assert(results.length > 0, 'should return at least one result');
  assertEq(results[0].bookmark.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

console.log('\n== Search engine: smart mode (semantic) ==');

test('"ready made react component" ranks React Components as #1', () => {
  const results = search(sampleBookmarks, 'ready made react component', { mode: 'smart' });
  assert(results.length > 0, 'should return at least one result');
  assertEq(
    results[0].bookmark.url,
    'https://www.reactcomponents.com/',
    'reactcomponents.com should be top result'
  );
});

test('"free icons" surfaces heroicons', () => {
  const results = search(sampleBookmarks, 'free icons', { mode: 'smart' });
  assert(results.length > 0, 'should return at least one result');
  const urls = results.map((r) => r.bookmark.url);
  assert(urls.includes('https://heroicons.com/'), 'heroicons should be in results');
});

test('"video" surfaces youtube (intent match)', () => {
  const results = search(sampleBookmarks, 'video', { mode: 'smart' });
  assert(results.length > 0, 'should return at least one result');
  assertEq(results[0].bookmark.url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

test('"design tool" surfaces figma', () => {
  const results = search(sampleBookmarks, 'design tool', { mode: 'smart' });
  assert(results.length > 0, 'should return at least one result');
  assertEq(results[0].bookmark.url, 'https://www.figma.com/');
});

console.log('\n== Search engine: edge cases ==');

test('empty query returns []', () => {
  assertEq(search(sampleBookmarks, '', { mode: 'smart' }), []);
  assertEq(search(sampleBookmarks, '   ', { mode: 'general' }), []);
});

test('no matches returns []', () => {
  const results = search(sampleBookmarks, 'xyzpqrstuvw', { mode: 'smart', threshold: 0.18 });
  assertEq(results, []);
});

test('results are sorted by score descending', () => {
  const results = search(sampleBookmarks, 'react', { mode: 'smart' });
  for (let i = 1; i < results.length; i++) {
    assert(
      results[i - 1].score >= results[i].score,
      `results not sorted: [${i-1}]=${results[i-1].score} < [${i}]=${results[i].score}`
    );
  }
});

test('threshold filters low-score results', () => {
  const lowThreshold = search(sampleBookmarks, 'react', { mode: 'smart', threshold: 0.1 });
  const highThreshold = search(sampleBookmarks, 'react', { mode: 'smart', threshold: 0.6 });
  assert(lowThreshold.length >= highThreshold.length, 'higher threshold returns fewer results');
});

console.log(`\n${passed} passed, ${failed} failed`);

if (failed > 0) {
  console.log('\nFailures:');
  for (const f of failures) {
    console.log(`  - ${f.name}: ${f.err.message}`);
  }
  process.exit(1);
}
