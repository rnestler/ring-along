import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spreadLabels, minLaneGap } from '../js/render.js';
import { parseAbc } from '../js/abc.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('spreadLabels leaves labels with enough room where they are', () => {
  assert.deepEqual(spreadLabels([{ x: 0, w: 10 }, { x: 20, w: 10 }], 5), [0, 20]);
  assert.deepEqual(spreadLabels([], 5), []);
});

test('spreadLabels shares the shift between two overlapping labels', () => {
  const [a, b] = spreadLabels([{ x: 0, w: 10 }, { x: 4, w: 10 }], 2);
  close(b - a, 12);
  close((a + b) / 2, 2);
});

test('spreadLabels pushes a whole run of labels apart', () => {
  const items = [{ x: 0, w: 10 }, { x: 1, w: 30 }, { x: 2, w: 10 }, { x: 100, w: 10 }];
  const xs = spreadLabels(items, 4);
  close(xs[1] - xs[0], 20 + 4);
  close(xs[2] - xs[1], 20 + 4);
  close(xs[3], 100);
});

test('no two lyrics overlap in any bundled song', () => {
  const index = JSON.parse(readFileSync(new URL('../songs/index.json', import.meta.url), 'utf8'));
  for (const entry of index.songs ?? index) {
    const file = entry.file ?? entry;
    const song = parseAbc(readFileSync(new URL(`../songs/${file}`, import.meta.url), 'utf8'));
    const items = song.notes
      .filter((n) => n.syllable)
      .map((n) => ({ x: n.startBeat * 100, w: (n.syllable.length + (n.hyphen ? 1 : 0)) * 30 }));
    const xs = spreadLabels(items, 20);
    for (let i = 1; i < xs.length; i++) {
      assert.ok(xs[i] - xs[i - 1] >= (items[i].w + items[i - 1].w) / 2 + 20 - 1e-9, `${file} #${i}`);
    }
  }
});

test('minLaneGap only counts notes on the same bell', () => {
  const n = (bell, startBeat) => ({ bell, startBeat });
  // Two quick notes on different bells (6 then 5) do not count; 1 ... 1 is 0.5 apart.
  assert.equal(minLaneGap([n(1, 0), n(6, 0.25), n(5, 0.4), n(1, 0.5), n(1, 2)]), 0.5);
  assert.equal(minLaneGap([n(1, 0), n(2, 1)]), Infinity);
});
