import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAbc, AbcError } from '../js/abc.js';
import { easyVersion } from '../js/easy.js';

const tune = (body, header = 'M:4/4\nL:1/4\nQ:1/4=100\nK:C') => `X:1\nT:Test\n${header}\n${body}\n`;
const simple = (notes) => notes.map((n) => [n.bell, n.startBeat, n.beats]);

test('chord symbols are read with their root bell', () => {
  const s = parseAbc(tune('"C" C D "G7" E F | "Am" G4 |'));
  assert.deepEqual(s.chords.map((c) => [c.name, c.bell, c.startBeat]), [['C', 1, 0], ['G7', 5, 2], ['Am', 6, 4]]);
});

test('a chord whose root has no bell is an error', () => {
  assert.throws(() => parseAbc(tune('"Bb" C D E F |')), AbcError);
  assert.throws(() => parseAbc(tune('"F#m" C D E F |')), AbcError);
});

test('easy mode rings the chord root every bar and at every chord change', () => {
  const s = parseAbc(tune('"C" E D C D | E E E2 | "G" D D "C" E2 |'));
  const e = easyVersion(s);
  assert.deepEqual(simple(e.notes), [[1, 0, 4], [1, 4, 4], [5, 8, 2], [1, 10, 2]]);
  assert.deepEqual(e.usedBells, [1, 5]);
  assert.equal(e.tune, s.notes, 'lyrics and the melody preview keep the tune');
});

test('easy mode skips a pickup before the first chord', () => {
  const s = parseAbc(tune('G | "C" C2 E2 | "F" F4 |'));
  assert.deepEqual(simple(easyVersion(s).notes), [[1, 1, 4], [4, 5, 4]]);
});

test('a song without chords has no easy version', () => {
  assert.equal(easyVersion(parseAbc(tune('C D E F |'))), null);
});
