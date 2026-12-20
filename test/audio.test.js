import test from 'node:test';
import assert from 'node:assert/strict';
import { bellFrequency, melodyVoices } from '../js/audio.js';
import { parseAbc } from '../js/abc.js';
import { easyVersion } from '../js/easy.js';

test('bellFrequency plays bells 1–8 as C5 to C6', () => {
  assert.ok(Math.abs(bellFrequency(1) - 523.25) < 0.01);
  assert.ok(Math.abs(bellFrequency(6) - 880) < 0.01);
  assert.ok(Math.abs(bellFrequency(8) - 1046.5) < 0.01);
  for (let b = 1; b < 8; b++) assert.ok(bellFrequency(b + 1) > bellFrequency(b));
});

test('melodyVoices plays the tune, the chord roots, or both', () => {
  const song = parseAbc('X:1\nT:T\nM:4/4\nL:1/4\nK:C\n"C" E D C D | "G" D2 "C" C2 |\n');
  const bells = (v) => v.notes.map((n) => n.bell);
  assert.deepEqual(melodyVoices(song, 'off'), []);
  assert.deepEqual(melodyVoices(song, 'tune').map(bells), [[3, 2, 1, 2, 2, 1]]);
  assert.deepEqual(melodyVoices(song, 'chords').map(bells), [[1, 1, 1, 1, 5, 1]]);
  const both = melodyVoices(song, 'both');
  assert.deepEqual(both.map((v) => v.octave), [0, -1]);
  // In easy mode the same settings still mean the same sounds.
  assert.deepEqual(melodyVoices(easyVersion(song), 'tune').map(bells), [[3, 2, 1, 2, 2, 1]]);
  assert.deepEqual(melodyVoices(easyVersion(song), 'chords').map(bells), [[1, 1, 1, 1, 5, 1]]);
});
