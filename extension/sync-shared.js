// Sync shared/ files into extension/shared/ for Chrome extension loading.
// Chrome extensions are sandboxed and cannot import from outside the extension
// directory, so we keep an in-extension copy that mirrors the top-level shared/.
//
// Run: node extension/sync-shared.js
// (Or just `npm run icons` triggers the icon script; use this for shared sync.)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'shared');
const DST = path.join(__dirname, 'shared');

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  console.log(`  ${path.relative(ROOT, src)} → ${path.relative(ROOT, dst)}`);
}

const files = [
  ['search-engine.js', 'search-engine.js'],
  ['categorizer.js', 'categorizer.js'],
  ['data/rules.js', 'data/rules.js'],
];

console.log('Syncing shared/ → extension/shared/');
for (const [src, dst] of files) {
  copyFile(path.join(SRC, src), path.join(DST, dst));
}
console.log('Done.');
