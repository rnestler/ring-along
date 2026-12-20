import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAbc, parseLyricLine, AbcError } from '../js/abc.js';
import { countInStart, beatInBar, activeNotesAt } from '../js/player.js';

const tune = (body, header = 'M:4/4\nL:1/4\nQ:1/4=100\nK:C') => `X:1\nT:Test\n${header}\n${body}\n`;
const simple = (notes) => notes.map((n) => [n.bell, n.startBeat, n.beats]);

test('header fields are read', () => {
  const s = parseAbc(tune('C D E F |', 'M:3/4\nL:1/8\nQ:1/4=72\nK:C'));
  assert.equal(s.title, 'Test');
  assert.equal(s.tempoBpm, 72);
  assert.equal(s.beatUnit, 1 / 4);
  assert.deepEqual(s.meter, { num: 3, den: 4 });
  assert.equal(s.beatsPerBar, 3);
});

test('note letters map to bells 1–8', () => {
  const s = parseAbc(tune('C D E F G A B c'));
  assert.deepEqual(s.notes.map((n) => n.bell), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(s.usedBells, [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('lengths: multipliers, fractions, slash shorthand', () => {
  const s = parseAbc(tune('C2 D/2 E/ F3/2 G// A'));
  assert.deepEqual(simple(s.notes), [
    [1, 0, 2],
    [2, 2, 0.5],
    [3, 2.5, 0.5],
    [4, 3, 1.5],
    [5, 4.5, 0.25],
    [6, 4.75, 1],
  ]);
  assert.equal(s.totalBeats, 5.75);
});

test('L: and Q: units combine into beats', () => {
  const s = parseAbc(tune('C3 C3 | c c c', 'M:6/8\nL:1/8\nQ:3/8=60\nK:C'));
  assert.equal(s.beatsPerBar, 2);
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
  const expected = [[0, 1], [1, 1], [2, 1 / 3], [2 + 1 / 3, 1 / 3], [2 + 2 / 3, 1 / 3]];
  s.notes.forEach((n, i) => {
    close(n.startBeat, expected[i][0]);
    close(n.beats, expected[i][1]);
  });
  close(s.totalBeats, 3);
});

test('rests advance time without notes', () => {
  const s = parseAbc(tune('C z2 D'));
  assert.deepEqual(simple(s.notes), [[1, 0, 1], [2, 3, 1]]);
});

test('ties join notes of the same pitch, even across lines', () => {
  const s = parseAbc(tune('C2-C D-\nD E'));
  assert.deepEqual(simple(s.notes), [[1, 0, 3], [2, 3, 2], [3, 5, 1]]);
});

test('bar lines and chord symbols do not affect timing', () => {
  const s = parseAbc(tune('"C" C D | E F || G A |] '));
  assert.equal(s.notes.length, 6);
  assert.deepEqual(s.barLines, [2, 4, 6]);
});

test('annotations become hints at the next note or rest', () => {
  const s = parseAbc(tune('C "_👏"z/ "^clap"z/ "G7" D2 |'));
  assert.deepEqual(s.hints, [
    { startBeat: 1, beats: 0.5, text: '👏' },
    { startBeat: 1.5, beats: 0.5, text: 'clap' },
  ]);
  assert.equal(s.notes.length, 2);
});

test('pickup bar sets barOffset', () => {
  const s = parseAbc(tune('E E | G4 E E |', 'M:3/4\nL:1/8\nQ:1/4=60\nK:C'));
  assert.equal(s.barOffset, 1);
});

test('lyrics: hyphens, holds, skips and joined words', () => {
  assert.deepEqual(parseLyricLine('Twin-kle star_ * a~b'), [
    { type: 'syl', text: 'Twin', hyphen: true },
    { type: 'syl', text: 'kle', hyphen: false },
    { type: 'syl', text: 'star', hyphen: false },
    { type: 'hold' },
    { type: 'skip' },
    { type: 'syl', text: 'a b', hyphen: false },
  ]);
});

test('lyrics are aligned to the notes of the line above', () => {
  const s = parseAbc(tune('C D E F G\nw: Twin-kle lit_ *\nA B\nw: a b'));
  assert.deepEqual(
    s.notes.map((n) => [n.syllable, n.hyphen, n.hold]),
    [['Twin', true, false], ['kle', false, false], ['lit', false, false], [null, false, true], [null, false, false], ['a', false, false], ['b', false, false]],
  );
});

test('a tied note takes _ in the lyrics, as in standard ABC', () => {
  const s = parseAbc(tune('C2-C D\nw: one _ two'));
  assert.deepEqual(s.notes.map((n) => n.syllable), ['one', 'two']);
  assert.throws(() => parseAbc(tune('C2-C D\nw: one two three')), /falls on a tied note/);
  assert.throws(() => parseAbc(tune('C2-C D\nw: one two')), /2 syllables.*3 notes/);
});

test('syllable count must match note count', () => {
  assert.throws(() => parseAbc(tune('C D E\nw: one two')), /2 syllables.*3 notes/);
});

const errors = [
  ['sharps', '^C D', /Sharps/],
  ['flats', '_B', /Sharps/],
  ['octave marks', "c'", /Octave/],
  ['low octave', 'C,', /Octave/],
  ['notes outside the bells', 'd', /outside the bells/],
  ['repeats', '|: C D :|', /Repeat/],
  ['broken rhythm', 'C>D', /Broken rhythm/],
  ['tuplets', '(3CDE', /tuplets/],
  ['chords', '[CE]', /Chords/],
  ['tie to another pitch', 'C-D', /same pitch/],
  ['dangling tie', 'C D-', /tie/],
  ['unknown characters', 'C # D', /Unexpected character/],
];
for (const [name, body, re] of errors) {
  test(`error: ${name}`, () => {
    assert.throws(() => parseAbc(tune(body)), (e) => e instanceof AbcError && re.test(e.message));
  });
}

test('errors name the line and column', () => {
  assert.throws(() => parseAbc(tune('C D\nE ^F')), /Line 8, column 3/);
});

test('key other than C is rejected', () => {
  assert.throws(() => parseAbc(tune('C', 'K:G')), /K: must be C/);
});

test('music before K: is rejected', () => {
  assert.throws(() => parseAbc('X:1\nT:x\nC D E\nK:C\n'), /after the K: line/);
});

test('count-in starts on a downbeat at least one bar and 3 beats early', () => {
  const four = parseAbc(tune('C D E F |'));
  assert.equal(countInStart(four), -4);
  const lullaby = parseAbc(tune('E E | G4 E E |', 'M:3/4\nL:1/8\nQ:1/4=60\nK:C'));
  assert.equal(countInStart(lullaby), -5);
  assert.equal(beatInBar(lullaby, -5), 1);
  assert.equal(beatInBar(lullaby, -1), 2);
  assert.equal(beatInBar(lullaby, 0), 3); // the pickup note
  assert.equal(beatInBar(lullaby, 1), 1);
  const sixEight = parseAbc(tune('C3 C3 |', 'M:6/8\nL:1/8\nQ:3/8=60\nK:C'));
  assert.equal(countInStart(sixEight), -4);
});

test('activeNotesAt finds sounding notes', () => {
  const s = parseAbc(tune('C2 D'));
  assert.deepEqual(activeNotesAt(s, 1.5).map((n) => n.bell), [1]);
  assert.deepEqual(activeNotesAt(s, 2).map((n) => n.bell), [2]);
  assert.deepEqual(activeNotesAt(s, 3), []);
});
