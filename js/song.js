// Loads the song list and parses each .abc file.

import { parseAbc } from './abc.js';

export async function loadSongs(base = 'songs/') {
  const res = await fetch(base + 'index.json');
  if (!res.ok) throw new Error(`Could not load ${base}index.json (HTTP ${res.status}).`);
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
