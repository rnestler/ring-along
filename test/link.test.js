import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPeerId, newPeerId, parseCommand, peerIdFromHash, remoteUrl, stateMessage } from '../js/link.js';

test('newPeerId makes valid, different ids', () => {
  const a = newPeerId();
  const b = newPeerId();
  assert.match(a, /^ringalong-[a-z2-9]{10}$/);
  assert.ok(isPeerId(a));
  assert.notEqual(a, b);
});

test('isPeerId rejects other strings', () => {
  for (const id of [null, '', 'ringalong-', 'ringalong-short', 'other-abcdefghij', 'ringalong-ABCDEFGHJK', 'ringalong-abcdefghjk-x']) {
    assert.equal(isPeerId(id), false, String(id));
  }
});

test('remoteUrl points to remote.html next to the TV page', () => {
  const id = 'ringalong-abcdefghjk';
  assert.equal(remoteUrl('https://ring-along.rnstlr.ch/', id), `https://ring-along.rnstlr.ch/remote.html#${id}`);
  assert.equal(remoteUrl('https://ring-along.rnstlr.ch/index.html?x=1#y', id), `https://ring-along.rnstlr.ch/remote.html#${id}`);
  assert.equal(remoteUrl('https://example.org/ring-along/', id), `https://example.org/ring-along/remote.html#${id}`);
  assert.equal(remoteUrl('http://localhost:8000/', id), `http://localhost:8000/remote.html#${id}`);
});

test('peerIdFromHash reads only valid ids', () => {
  assert.equal(peerIdFromHash('#ringalong-abcdefghjk'), 'ringalong-abcdefghjk');
  assert.equal(peerIdFromHash(''), null);
  assert.equal(peerIdFromHash('#nonsense'), null);
});

test('parseCommand accepts the known commands', () => {
  assert.deepEqual(parseCommand({ type: 'hello' }), { type: 'hello' });
  assert.deepEqual(parseCommand({ type: 'action', action: 'ok' }), { type: 'action', action: 'ok' });
  assert.deepEqual(parseCommand({ type: 'action', action: 'back' }), { type: 'action', action: 'back' });
  assert.deepEqual(parseCommand({ type: 'select', index: 2 }, 8), { type: 'select', index: 2 });
  assert.deepEqual(parseCommand({ type: 'speed', value: 'slow' }), { type: 'speed', value: 'slow' });
  assert.deepEqual(parseCommand({ type: 'metronome', value: false }), { type: 'metronome', value: false });
  assert.deepEqual(parseCommand({ type: 'melody', value: 'chords' }), { type: 'melody', value: 'chords' });
  assert.deepEqual(parseCommand({ type: 'easy', value: false }), { type: 'easy', value: false });
});

test('parseCommand drops extra fields', () => {
  assert.deepEqual(parseCommand({ type: 'action', action: 'ok', evil: 1 }), { type: 'action', action: 'ok' });
});

test('parseCommand rejects anything else', () => {
  const bad = [
    null, undefined, 'ok', 42, [], {},
    { type: 'unknown' },
    { type: 'action', action: 'next' },
    { type: 'select', index: -1 },
    { type: 'select', index: 8 },
    { type: 'select', index: 1.5 },
    { type: 'select', index: '1' },
    { type: 'speed', value: 'fast' },
    { type: 'metronome', value: 'yes' },
    { type: 'melody', value: true },
    { type: 'melody', value: 'loud' },
  ];
  for (const msg of bad) assert.equal(parseCommand(msg, 8), null, JSON.stringify(msg));
});

test('stateMessage sends only what the phone needs', () => {
  const song = { title: 'Twinkle', usedBells: [1, 4], notes: [{}] };
  const msg = stateMessage({
    screen: 'play', songs: [song, { title: 'bad.abc', error: 'oops' }], selected: 0, song,
    speed: 'slow', metronome: true, melody: 'both', easy: true, paused: undefined, audioReady: true, audioCtx: {},
  });
  assert.deepEqual(msg, {
    type: 'state',
    screen: 'play',
    songs: [{ title: 'Twinkle', usedBells: [1, 4], error: null }, { title: 'bad.abc', usedBells: [], error: 'oops' }],
    selected: 0,
    song: 'Twinkle',
    speed: 'slow',
    metronome: true,
    melody: 'both',
    easy: true,
    paused: false,
    audioReady: true,
  });
});
