import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { lockSongs, unlockSongs, unlockBundle, keyFor, exportKey } from '../js/lock.js';

const songs = [{ file: 'a.abc', text: 'X:1\nT:Ä song\nK:C\nC D E |\nw: Grüe-zi mit-enand\n' }];
const FAST = { iterations: 1000 }; // the real files use many more

test('locked songs unlock with the right password', async () => {
  const locked = await lockSongs('a long test password', songs, FAST);
  assert.equal(locked.iterations, 1000);
  assert.ok(!JSON.stringify(locked).includes('Grüe'), 'no plain text in the locked file');
  const key = await keyFor(locked, { password: 'a long test password' });
  assert.deepEqual(await unlockSongs(locked, key), songs);
});

test('a wrong password is rejected', async () => {
  const locked = await lockSongs('a long test password', songs, FAST);
  const key = await keyFor(locked, { password: 'not the password' });
  await assert.rejects(unlockSongs(locked, key), { name: 'WrongPassword' });
});

test('a remembered key unlocks without the password', async () => {
  const locked = await lockSongs('a long test password', songs, FAST);
  const saved = await exportKey(await keyFor(locked, { password: 'a long test password' }));
  assert.deepEqual(await unlockSongs(locked, await keyFor(locked, { savedKey: saved })), songs);
});

test('songs/locked.json, if there, is a well-formed locked file', () => {
  const url = new URL('../songs/locked.json', import.meta.url);
  if (!existsSync(url)) return;
  const locked = JSON.parse(readFileSync(url, 'utf8'));
  assert.equal(locked.version, 1);
  assert.ok(locked.iterations >= 600000);
  for (const k of ['salt', 'iv', 'data']) assert.equal(typeof locked[k], 'string');
});

test('extra files travel along in the locked bundle', async () => {
  const files = [{ file: 'NOTES.md', text: '# Notes\n' }];
  const locked = await lockSongs('a long test password', songs, { ...FAST, files });
  const key = await keyFor(locked, { password: 'a long test password' });
  assert.deepEqual(await unlockBundle(locked, key), { songs, files });
  assert.deepEqual(await unlockSongs(locked, key), songs);
});
