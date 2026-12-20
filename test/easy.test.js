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

test('easy mode rings the chord root on the beats where the melody rings', () => {
  // Not while the melody holds a note (E2, D-D), rests (z) or between beats (D/).
  const s = parseAbc(tune('"C" E D C D | E E E2 | "G" D2- D z | D/ D/ D "C" E2 |'));
  const e = easyVersion(s);
  assert.deepEqual(simple(e.notes), [
    [1, 0, 1], [1, 1, 1], [1, 2, 1], [1, 3, 1],
    [1, 4, 1], [1, 5, 1], [1, 6, 2],
    [5, 8, 4],
    [5, 12, 1], [5, 13, 1], [1, 14, 2],
  ]);
  assert.deepEqual(e.usedBells, [1, 5]);
  assert.equal(e.tune, s.notes, 'lyrics and the melody preview keep the tune');
});

test('easy mode skips a pickup before the first chord', () => {
  const s = parseAbc(tune('G | "C" C2 E2 | "F" F4 |'));
  assert.deepEqual(simple(easyVersion(s).notes), [[1, 1, 2], [1, 3, 2], [4, 5, 4]]);
});

test('in a rest the root waits for the melody', () => {
  // Bar 1 starts with a rest: the root comes with the melody on beat 2.
  // The G chord starts in a rest (z/) and waits for the off-beat D/; the C chord has only rests.
  const s = parseAbc(tune('"C" z E E E | E2 "G" z/ D/ D | "C" z4 | "F" F4 |'));
  assert.deepEqual(simple(easyVersion(s).notes), [[1, 1, 1], [1, 2, 1], [1, 3, 1], [1, 4, 2], [5, 6.5, 0.5], [5, 7, 1], [4, 12, 4]]);
});

test('a song without chords has no easy version', () => {
  assert.equal(easyVersion(parseAbc(tune('C D E F |'))), null);
});
