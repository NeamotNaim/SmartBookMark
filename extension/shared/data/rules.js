// Keyword rules: each rule has a regex matcher and a set of tags/categories
// it adds to a bookmark. Matchers run against (a) the bookmark's URL/host and
// (b) the page title + description. Each match contributes its tags.
//
// "categories" is a derived bucket (used by the smart search to group things
// semantically, e.g. "react component library" → category: components).
//
// To extend: add a new rule. To override: the user-edited tag map (in
// localStorage / chrome.storage) takes precedence over anything the rules
// suggest.

export const CATEGORY_RULES = [
  {
    id: 'react',
    match: /\b(react|reactjs|react\.js)\b/i,
    tags: ['react', 'frontend'],
    category: 'react',
  },
  {
    id: 'vue',
    match: /\b(vue|vuejs|nuxt)\b/i,
    tags: ['vue', 'frontend'],
    category: 'vue',
  },
  {
    id: 'svelte',
    match: /\bsvelte\b/i,
    tags: ['svelte', 'frontend'],
    category: 'svelte',
  },
  {
    id: 'angular',
    match: /\bangular\b/i,
    tags: ['angular', 'frontend'],
    category: 'angular',
  },
  {
    id: 'components',
    // "ready made", "prebuilt", "library", "ui kit" → component library.
    // Also matches compound hostnames like "reactcomponents" or "vuetify".
    match: /\b(component|library|prebuilt|ready[- ]?made|ui[- ]?kit|widget|components|component[- ]?lib)\b/i,
    tags: ['components'],
    category: 'components',
  },
  {
    id: 'docs',
    match: /\b(docs|documentation|reference|api)\b/i,
    tags: ['docs'],
    category: 'docs',
  },
  {
    id: 'tutorial',
    match: /\b(tutorial|course|learn|guide|how[- ]?to)\b/i,
    tags: ['tutorial', 'learning'],
    category: 'tutorial',
  },
  {
    id: 'design',
    match: /\b(figma|dribbble|behance|design|ui|ux|sketch|prototype)\b/i,
    tags: ['design'],
    category: 'design',
  },
  {
    id: 'github',
    match: /github\.com/i,
    tags: ['code', 'repo'],
    category: 'github',
  },
  {
    id: 'video',
    match: /\b(youtube|youtu\.be|vimeo|twitch)\b/i,
    tags: ['video'],
    category: 'video',
  },
  {
    id: 'article',
    match: /\b(blog|medium|dev\.to|hashnode|article|post)\b/i,
    tags: ['article'],
    category: 'article',
  },
  {
    id: 'tool',
    match: /\b(tool|generator|converter|formatter|minifier|linter)\b/i,
    tags: ['tool', 'utility'],
    category: 'tool',
  },
  {
    id: 'ai',
    match: /\b(ai|gpt|llm|claude|gemini|copilot|chatgpt|anthropic|openai)\b/i,
    tags: ['ai'],
    category: 'ai',
  },
  {
    id: 'icons',
    match: /\b(icon|iconset|iconify|heroicons|lucide)\b/i,
    tags: ['icons'],
    category: 'icons',
  },
  {
    id: 'fonts',
    match: /\b(font|typography|google[- ]?fonts|typeface)\b/i,
    tags: ['fonts'],
    category: 'fonts',
  },
  {
    id: 'images',
    match: /\b(unsplash|pexels|pixabay|stock photo|free images)\b/i,
    tags: ['images', 'free-assets'],
    category: 'images',
  },
  {
    id: 'colors',
    match: /\b(color[- ]?palette|color[- ]?scheme|coolors|khroma)\b/i,
    tags: ['colors', 'design'],
    category: 'colors',
  },
  {
    id: 'css',
    match: /\b(tailwind|bootstrap|bulma|materialize|chakra|mui|ant[- ]?design)\b/i,
    tags: ['css', 'framework'],
    category: 'css',
  },
  {
    id: 'node',
    match: /\b(node|nodejs|express|fastify|nestjs|deno)\b/i,
    tags: ['node', 'backend'],
    category: 'node',
  },
  {
    id: 'python',
    match: /\b(python|django|flask|fastapi|pandas|numpy)\b/i,
    tags: ['python', 'backend'],
    category: 'python',
  },
  {
    id: 'database',
    match: /\b(sql|postgres|mysql|mongodb|redis|supabase|firebase|prisma)\b/i,
    tags: ['database'],
    category: 'database',
  },
];

// Intent keywords the smart-search parses out of natural-language queries.
// Each intent maps to a category, so "ready made react component" →
// { componentIntent: true, reactIntent: true } → the search re-ranks
// bookmarks in the (components ∩ react) intersection.
export const INTENT_KEYWORDS = {
  components: ['component', 'components', 'library', 'prebuilt', 'ready made', 'ui kit', 'widget'],
  docs: ['doc', 'docs', 'documentation', 'reference', 'api'],
  tutorial: ['tutorial', 'learn', 'learning', 'course', 'guide', 'how to'],
  design: ['design', 'ui', 'ux', 'inspiration'],
  video: ['video', 'watch', 'youtube'],
  article: ['article', 'blog', 'post', 'read'],
  tool: ['tool', 'utility', 'generator', 'converter'],
  ai: ['ai', 'gpt', 'llm', 'chatbot', 'assistant'],
  icons: ['icon', 'icons', 'iconset'],
  fonts: ['font', 'fonts', 'typography'],
  images: ['image', 'images', 'photo', 'photos', 'stock'],
  colors: ['color', 'colors', 'palette', 'scheme'],
  css: ['css', 'tailwind', 'bootstrap', 'styling'],
  node: ['node', 'nodejs', 'backend', 'server'],
  python: ['python', 'django', 'flask'],
  database: ['database', 'db', 'sql', 'nosql'],
  react: ['react', 'reactjs'],
  vue: ['vue', 'vuejs'],
  svelte: ['svelte'],
  angular: ['angular'],
  github: ['github', 'repo', 'repository', 'source code'],
};
