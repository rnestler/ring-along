import test from 'node:test';
import assert from 'node:assert/strict';
import { bellFrequency } from '../js/audio.js';

test('bellFrequency plays bells 1–8 as C5 to C6', () => {
  assert.ok(Math.abs(bellFrequency(1) - 523.25) < 0.01);
  assert.ok(Math.abs(bellFrequency(6) - 880) < 0.01);
  assert.ok(Math.abs(bellFrequency(8) - 1046.5) < 0.01);
  for (let b = 1; b < 8; b++) assert.ok(bellFrequency(b + 1) > bellFrequency(b));
});
