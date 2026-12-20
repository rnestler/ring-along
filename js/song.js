// Loads the song list and parses each .abc file.
// Songs in songs/private/ (git-ignored, for songs that may not be published) are
// added when that folder has an index.json, i.e. only when running locally.

import { parseAbc } from './abc.js';

async function loadList(base, required) {
  const res = await fetch(base + 'index.json');
  if (!res.ok) {
    if (!required) return [];
    throw new Error(`Could not load ${base}index.json (HTTP ${res.status}).`);
  }
  const files = await res.json();
  return Promise.all(
    files.map(async (file) => {
      try {
        const r = await fetch(base + file);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return { file, ...parseAbc(await r.text()) };
      } catch (e) {
        return { file, title: file, error: e.message };
      }
    }),
  );
}

export async function loadSongs(base = 'songs/') {
  const [songs, extra] = await Promise.all([
    loadList(base, true),
    loadList(base + 'private/', false).catch(() => []),
  ]);
  return [...songs, ...extra];
}
