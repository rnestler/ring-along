// Encrypt the songs in songs/private/ (listed in its index.json) into songs/locked.json.
// Usage: node tools/lock-songs.mjs   (asks for the password; or set RINGALONG_PASSWORD)
// The reverse, e.g. on another machine: node tools/unlock-songs.mjs
// Commit only songs/locked.json, never the password or songs/private/.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { parseAbc } from '../js/abc.js';
import { lockSongs } from '../js/lock.js';

const dir = new URL('../songs/private/', import.meta.url);
const names = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));
const songs = names.map((file) => {
  const text = readFileSync(new URL(file, dir), 'utf8');
  parseAbc(text); // stop on a broken song before locking it
  return { file, text };
});

let password = process.env.RINGALONG_PASSWORD;
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question('Password: ');
  rl.close();
}
if (password.length < 12) {
  console.error('Use a password of at least 12 characters (a short sentence is best).');
  process.exit(1);
}

// Carry the list and the notes along, so tools/unlock-songs.mjs can restore the whole folder.
const files = ['index.json', 'NOTES.md']
  .filter((file) => existsSync(new URL(file, dir)))
  .map((file) => ({ file, text: readFileSync(new URL(file, dir), 'utf8') }));

const locked = await lockSongs(password, songs, { files });
writeFileSync(new URL('../songs/locked.json', import.meta.url), JSON.stringify(locked) + '\n');
console.log(`Locked ${songs.length} songs and ${files.map((f) => f.file).join(', ')} into songs/locked.json`);
