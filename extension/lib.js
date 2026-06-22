// Shared logic for the Chrome extension.
// Chrome extensions can only load files from within the extension directory,
// so this file imports from ./shared/* (a copy of the top-level shared/ files).
// Keep these in sync when you update the source shared/ files.

export { search, parseIntent } from './shared/search-engine.js';
export { categorize, categorizeAll } from './shared/categorizer.js';
export { CATEGORY_RULES, INTENT_KEYWORDS } from './shared/data/rules.js';
