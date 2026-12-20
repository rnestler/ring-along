// Decrypt songs/locked.json back into songs/private/ (the songs, index.json and NOTES.md),
// e.g. to edit the private songs on another machine.
// Usage: node tools/unlock-songs.mjs [--force]   (asks for the password; or set RINGALONG_PASSWORD)
// Without --force it stops instead of overwriting a file that differs.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { keyFor, unlockBundle } from '../js/lock.js';

const force = process.argv.includes('--force');
const locked = JSON.parse(readFileSync(new URL('../songs/locked.json', import.meta.url), 'utf8'));

let password = process.env.RINGALONG_PASSWORD;
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question('Password: ');
  rl.close();
}

let bundle;
try {
  bundle = await unlockBundle(locked, await keyFor(locked, { password }));
} catch (e) {
  console.error(e.name === 'WrongPassword' ? 'Wrong password.' : e.message);
  process.exit(1);
}

const dir = new URL('../songs/private/', import.meta.url);
const out = [...bundle.songs, ...bundle.files];
if (!out.some((f) => f.file === 'index.json')) {
  out.push({ file: 'index.json', text: JSON.stringify(bundle.songs.map((s) => s.file), null, 2) + '\n' });
}
const changed = out.filter(({ file, text }) => existsSync(new URL(file, dir)) && readFileSync(new URL(file, dir), 'utf8') !== text);
if (changed.length && !force) {
  console.error(`These files in songs/private/ differ from the locked ones:\n  ${changed.map((f) => f.file).join('\n  ')}`);
  console.error('Run again with --force to overwrite them.');
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
for (const { file, text } of out) writeFileSync(new URL(file, dir), text);
console.log(`Unlocked ${bundle.songs.length} songs into songs/private/`);
