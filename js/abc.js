// Parser for the subset of ABC notation used by Ring Along songs.
// Pure functions without DOM access, so Node can import it for tests.
// See docs/song-format.md for the supported subset.

import { bellForAbcNote } from './bells.js';

export class AbcError extends Error {
  constructor(message, line, col) {
    const where = line ? `Line ${line}${col ? `, column ${col}` : ''}: ` : '';
    super(where + message);
    this.name = 'AbcError';
    this.line = line;
    this.col = col;
  }
}

// Header fields that are allowed but carry nothing we need.
const IGNORED_FIELDS = new Set('ABCDFGHINORSWZ'.split(''));
const EPS = 1e-9;

function parseFraction(value, field, lineNo) {
  const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(value);
  if (!m || +m[1] === 0 || +m[2] === 0) {
    throw new AbcError(`${field}: expects a fraction like 1/4, got "${value.trim()}".`, lineNo);
  }
  return +m[1] / +m[2];
}

function parseMeter(value, lineNo) {
  const v = value.trim();
  if (v === 'C') return { num: 4, den: 4 };
  if (v === 'C|') return { num: 2, den: 2 };
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(v);
  if (!m) throw new AbcError(`M: expects a metre like 4/4 or 3/4, got "${v}".`, lineNo);
  return { num: +m[1], den: +m[2] };
}

function parseTempo(value, lineNo) {
  const withUnit = /(\d+\s*\/\s*\d+)\s*=\s*(\d+(?:\.\d+)?)/.exec(value);
  if (withUnit) return { beatUnit: parseFraction(withUnit[1], 'Q', lineNo), bpm: +withUnit[2] };
  const bare = /^\s*(\d+(?:\.\d+)?)\s*$/.exec(value);
  if (bare) return { beatUnit: null, bpm: +bare[1] };
  throw new AbcError(`Q: expects a tempo like 1/4=90, got "${value.trim()}".`, lineNo);
}

function parseKey(value, lineNo) {
  const v = value.trim().split(/\s+/)[0] ?? '';
  if (!/^(C|Cmaj|Cmajor|Am|Amin|Aminor)?$/i.test(v) || /^c$/.test(v)) {
    throw new AbcError(`K: must be C (the bells have no sharps or flats), got "${v}".`, lineNo);
  }
}

/**
 * Split a w: line into lyric items, one per note:
 *   {type:'syl', text, hyphen} | {type:'hold'} | {type:'skip'}
 */
export function parseLyricLine(text, lineNo) {
  const items = [];
  let cur = '';
  const flush = (hyphen) => {
    if (cur !== '') {
      items.push({ type: 'syl', text: cur, hyphen });
      cur = '';
    }
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) flush(false);
    else if (ch === '-') flush(true);
    else if (ch === '_') { flush(false); items.push({ type: 'hold' }); }
    else if (ch === '*') { flush(false); items.push({ type: 'skip' }); }
    else if (ch === '~') cur += ' ';
    else if (ch === '\\' && text[i + 1] === '-') { cur += '-'; i++; }
    else if (ch === '|') throw new AbcError('Bar lines (|) in w: lines are not supported.', lineNo, i + 1);
    else cur += ch;
  }
  flush(false);
  return items;
}

function parseMusicLine(str, lineNo, colOffset, st) {
  const events = [];
  const err = (msg, i) => { throw new AbcError(msg, lineNo, colOffset + i + 1); };
  let i = 0;
  while (i < str.length) {
    const ch = str[i];
    if (/\s/.test(ch)) { i++; continue; }

    if (ch === '|' || (ch === '[' && str[i + 1] === '|')) {
      st.barLines.push(st.pos);
      i += ch === '[' ? 2 : 1;
      while (str[i] === '|' || str[i] === ']') i++;
      if (str[i] === ':') err('Repeat signs are not supported: write the repeat out.', i);
      continue;
    }
    if (ch === ':') err('Repeat signs are not supported: write the repeat out.', i);
    if (ch === '"') {
      // Chord symbols ("Am") give easy mode its notes. Annotations ("^text" or "_text") are
      // hints shown in the lyric strip at the next note or rest, e.g. "_👏"z for a clap.
      const end = str.indexOf('"', i + 1);
      if (end < 0) err('Missing closing " quote.', i);
      const text = str.slice(i + 1, end);
      if (/^[\^_<>@]/.test(text) && text.length > 1) st.hint = text.slice(1).trim();
      else if (/^[A-G]/.test(text)) {
        // Chord symbol: its root is the bell for easy mode (see js/easy.js).
        if (/^[A-G][#b]/.test(text)) err(`Chord "${text}": its root has no bell (only C D E F G A B).`, i);
        st.chords.push({ pos: st.pos, bell: bellForAbcNote(text[0]), name: text, line: lineNo });
      }
      i = end + 1;
      continue;
    }
    if ('^_='.includes(ch)) err('Sharps, flats and naturals are not supported: the bells only play C D E F G A B c.', i);
    if (ch === '>' || ch === '<') err('Broken rhythm (> and <) is not supported: write the lengths out, e.g. C3/2 D/.', i);
    if (ch === '(' || ch === ')') err('Slurs and tuplets are not supported.', i);
    if (ch === '[') err('Chords and inline fields are not supported.', i);

    const isRest = ch === 'z' || ch === 'x';
    if (!isRest && !/[A-Ga-g]/.test(ch)) err(`Unexpected character "${ch}".`, i);

    const startCol = i;
    i++;
    let bell = null;
    if (!isRest) {
      if (str[i] === "'" || str[i] === ',') err(`Octave marks are not supported: the bells only play C D E F G A B c.`, i);
      bell = bellForAbcNote(ch);
      if (!bell) err(`Note "${ch}" is outside the bells: use C D E F G A B c.`, startCol);
    }

    const m = /^(\d*)(\/*)(\d*)/.exec(str.slice(i));
    i += m[0].length;
    const num = m[1] ? +m[1] : 1;
    let len;
    if (!m[2]) len = num;
    else if (m[3]) {
      if (m[2].length > 1) err('Invalid note length.', startCol);
      len = num / +m[3];
    } else len = num / 2 ** m[2].length;
    if (!(len > 0)) err('A note length must be greater than zero.', startCol);
    const dur = len * st.unit;
    if (st.hint) {
      st.hints.push({ pos: st.pos, len: dur, text: st.hint });
      st.hint = null;
    }

    let tie = false;
    if (str[i] === '-') { tie = true; i++; }

    if (isRest) {
      if (st.tie) err('A tie (-) must connect two notes of the same pitch.', startCol);
      if (tie) err('A rest cannot be tied.', startCol);
      st.pos += dur;
      continue;
    }
    if (st.tie) {
      if (st.tie.bell !== bell) err('A tie (-) must connect two notes of the same pitch.', startCol);
      st.tie.len += dur;
      // Rings as part of the first note, but takes its own syllable (ABC standard: _ or *).
      events.push({ tied: true, line: lineNo, col: colOffset + startCol + 1 });
      st.pos += dur;
      if (!tie) st.tie = null;
      continue;
    }
    const note = { bell, pos: st.pos, len: dur, line: lineNo, col: colOffset + startCol + 1 };
    events.push(note);
    st.pos += dur;
    st.tie = tie ? note : null;
  }
  return events;
}

function assignLyrics(notes, items, lineNo, musicLineNo) {
  const sylCount = items.length;
  if (sylCount !== notes.length) {
    throw new AbcError(
      `The w: line has ${sylCount} syllables (counting _ and *), but the music on line ${musicLineNo} has ${notes.length} notes (counting tied notes).`,
      lineNo,
    );
  }
  items.forEach((item, k) => {
    if (notes[k].tied) {
      if (item.type === 'syl') {
        throw new AbcError(`"${item.text}" falls on a tied note (line ${musicLineNo}, column ${notes[k].col}); give the tied note _ instead.`, lineNo);
      }
    } else if (item.type === 'syl') {
      notes[k].syllable = item.text;
      notes[k].hyphen = item.hyphen;
    } else if (item.type === 'hold') {
      notes[k].hold = true;
    }
  });
}

/**
 * Parse an ABC tune into a song:
 * {title, tempoBpm, beatUnit, meter, beatsPerBar, barOffset, notes, usedBells, totalBeats, barLines, hints, chords}
 * Note positions and lengths are in beats (the Q: unit).
 */
export function parseAbc(text) {
  const lines = text.split(/\r?\n/);
  let title = '';
  let meter = null;
  let unit = null;
  let tempo = null;
  let keySeen = false;

  const st = { pos: 0, unit: 0, tie: null, barLines: [], hints: [], hint: null, chords: [] };
  const allNotes = [];
  let lastMusic = null; // { notes, lineNo, hasLyrics }

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNo = idx + 1;
    let raw = lines[idx];
    const pct = raw.indexOf('%');
    if (pct >= 0) raw = raw.slice(0, pct);
    if (raw.trim() === '') continue;

    const field = /^\s*([A-Za-z]):(.*)$/.exec(raw);
    if (field && field[1] === 'w') {
      if (!lastMusic) throw new AbcError('A w: line must come after a music line.', lineNo);
      if (lastMusic.hasLyrics) throw new AbcError('Only one w: line per music line is supported (no extra verses).', lineNo);
      assignLyrics(lastMusic.notes, parseLyricLine(field[2], lineNo), lineNo, lastMusic.lineNo);
      lastMusic.hasLyrics = true;
      continue;
    }
    if (field) {
      const [, key, value] = field;
      if (IGNORED_FIELDS.has(key) || key === 'X') continue;
      if (keySeen) throw new AbcError(`${key}: fields are only allowed in the header, before K:.`, lineNo);
      if (key === 'T') { if (!title) title = value.trim(); }
      else if (key === 'M') meter = parseMeter(value, lineNo);
      else if (key === 'L') unit = parseFraction(value, 'L', lineNo);
      else if (key === 'Q') tempo = parseTempo(value, lineNo);
      else if (key === 'K') {
        parseKey(value, lineNo);
        keySeen = true;
        meter ??= { num: 4, den: 4 };
        unit ??= meter.num / meter.den < 0.75 ? 1 / 16 : 1 / 8;
        st.unit = unit;
      } else throw new AbcError(`The ${key}: field is not supported.`, lineNo);
      continue;
    }

    if (!keySeen) throw new AbcError('Music must come after the K: line.', lineNo);
    const indent = raw.length - raw.trimStart().length;
    const notes = parseMusicLine(raw.trimStart(), lineNo, indent, st);
    allNotes.push(...notes.filter((n) => !n.tied));
    lastMusic = { notes, lineNo, hasLyrics: false };
  }

  if (!keySeen) throw new AbcError('Missing K: line (it ends the header and must come before the music).');
  if (st.tie) throw new AbcError('The last note has a tie (-) to nothing.', st.tie.line, st.tie.col);
  if (allNotes.length === 0) throw new AbcError('The song has no notes.');

  const beatUnit = tempo?.beatUnit ?? (tempo ? unit : 1 / 4);
  const tempoBpm = tempo?.bpm ?? 100;
  const beatsPerBar = meter.num / meter.den / beatUnit;
  if (Math.abs(beatsPerBar - Math.round(beatsPerBar)) > EPS) {
    throw new AbcError(`M:${meter.num}/${meter.den} is not a whole number of Q: beats per bar.`);
  }

  const toBeats = (x) => x / beatUnit;
  const notes = allNotes.map((n) => ({
    bell: n.bell,
    startBeat: toBeats(n.pos),
    beats: toBeats(n.len),
    syllable: n.syllable ?? null,
    hyphen: n.hyphen ?? false,
    hold: n.hold ?? false,
    line: n.line,
  }));
  const barLines = st.barLines.map(toBeats);
  const bpb = Math.round(beatsPerBar);
  const barOffset = barLines.length ? ((barLines[0] % bpb) + bpb) % bpb : 0;

  return {
    title: title || 'Untitled',
    tempoBpm,
    beatUnit,
    meter,
    beatsPerBar: bpb,
    barOffset,
    notes,
    usedBells: [...new Set(notes.map((n) => n.bell))].sort((a, b) => a - b),
    totalBeats: toBeats(st.pos),
    barLines,
    hints: st.hints.map((h) => ({ startBeat: toBeats(h.pos), beats: toBeats(h.len), text: h.text })),
    chords: st.chords.map((c) => ({ startBeat: toBeats(c.pos), bell: c.bell, name: c.name, line: c.line })),
  };
}
