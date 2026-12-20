// Easy mode: instead of the melody, ring the root of the chord: at every bar line, at every
// chord change, and on every other beat where the melody starts a note (not while the melody
// holds a longer note). If the melody rests at a bar line or chord change, the root waits for
// the melody's next note. The lyrics and the melody preview still follow the tune.

const EPS = 1e-9;

/** The easy version of a song, or null if the song has no chord symbols. */
export function easyVersion(song) {
  const chords = song.chords ?? [];
  if (!chords.length) return null;

  // A new note at every bar line and every chord change, from the first chord on,
  // and on the beats where the melody rings a new note.
  const starts = new Set(chords.map((c) => c.startBeat));
  for (let b = song.barOffset; b < song.totalBeats - EPS; b += song.beatsPerBar) starts.add(b);
  for (const n of song.notes) {
    const fromBar = n.startBeat - song.barOffset;
    if (!n.hold && Math.abs(fromBar - Math.round(fromBar)) < EPS) starts.add(n.startBeat);
  }
  const times = [...starts].filter((t) => t >= chords[0].startBeat - EPS && t < song.totalBeats - EPS);
  times.sort((a, b) => a - b);

  const sounding = (t) => song.notes.some((n) => n.startBeat <= t + EPS && t < n.startBeat + n.beats - EPS);
  const notes = [];
  let c = 0;
  times.forEach((t, i) => {
    while (c + 1 < chords.length && chords[c + 1].startBeat <= t + EPS) c++;
    const end = i + 1 < times.length ? times[i + 1] : song.totalBeats;
    // In a rest: wait for the melody's next note before the next boundary, or stay silent.
    const start = sounding(t) ? t : song.notes.find((n) => n.startBeat > t + EPS && n.startBeat < end - EPS)?.startBeat;
    if (start === undefined || end - start < EPS) return;
    notes.push({ bell: chords[c].bell, startBeat: start, beats: end - start, syllable: null, hyphen: false, hold: false, line: chords[c].line });
  });

  return {
    ...song,
    notes,
    usedBells: [...new Set(notes.map((n) => n.bell))].sort((a, b) => a - b),
    tune: song.notes, // the melody: lyrics and the melody preview
    easy: true,
  };
}
