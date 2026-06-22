// Local storage for the web app: user-override tag map, metadata cache,
// and bookmarks-with-metadata. Uses localStorage for simplicity, with a
// single JSON blob per "namespace" so writes are atomic.

const NS = 'smart-bookmark.v1.';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(NS + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(NS + key, JSON.stringify(value));
  } catch (err) {
    console.warn('storage write failed', err);
  }
}

// ----- User overrides: { [url]: { tags: [...], categories: [...] } } -----
export const overrides = {
  get() {
    return read('overrides', {});
  },
  set(map) {
    write('overrides', map);
  },
  setOne(url, value) {
    const map = this.get();
    map[url] = value;
    this.set(map);
  },
  remove(url) {
    const map = this.get();
    delete map[url];
    this.set(map);
  },
};

// ----- Metadata cache: { [url]: { title, description, keywords, image, favicon, fetchedAt } } -----
export const metadataCache = {
  get() {
    return read('metadata', {});
  },
  set(map) {
    write('metadata', map);
  },
  setOne(url, value) {
    const map = this.get();
    map[url] = value;
    this.set(map);
  },
  getOne(url) {
    return this.get()[url] || null;
  },
};

// ----- Settings -----
export const settings = {
  get() {
    return read('settings', {
      searchMode: 'smart', // 'general' | 'smart'
      autoFetchMetadata: true,
    });
  },
  set(value) {
    write('settings', value);
  },
};
