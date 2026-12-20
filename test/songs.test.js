import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseAbc } from '../js/abc.js';

const dir = new URL('../songs/', import.meta.url);
const files = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));

// Git-ignored songs that may not be published; checked too when they are there.
const privateDir = new URL('private/', dir);
const privateFiles = existsSync(new URL('index.json', privateDir))
  ? JSON.parse(readFileSync(new URL('index.json', privateDir), 'utf8')).map((f) => `private/${f}`)
  : [];

test('the song list has all 9 songs', () => {
  assert.equal(files.length, 9);
});

for (const file of [...files, ...privateFiles]) {
  test(`${file} parses and is well-formed`, () => {
    const song = parseAbc(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(song.title && song.title !== 'Untitled', 'has a title');
    for (const n of song.notes) {
      assert.ok(n.bell >= 1 && n.bell <= 8, `bell ${n.bell} on line ${n.line}`);
      assert.ok(n.syllable || n.hold, `note on line ${n.line} has a syllable or a hold`);
    }
    // Every bar line falls on a downbeat, so no bar is too long or too short.
    for (const b of song.barLines) {
      const r = (((b - song.barOffset) % song.beatsPerBar) + song.beatsPerBar) % song.beatsPerBar;
      assert.ok(r < 1e-9 || song.beatsPerBar - r < 1e-9, `bar line at beat ${b} is not on a downbeat`);
    }
    assert.ok(song.tempoBpm >= 50 && song.tempoBpm <= 120, 'calm tempo');
    assert.ok(song.chords.length > 0 && song.chords[0].startBeat <= song.barOffset + song.beatsPerBar, 'has chords for easy mode from the first bar');
  });
}
