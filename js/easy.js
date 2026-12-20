// Easy mode: instead of the melody, ring the root of the chord, once per bar and again
// at every chord change. The lyrics and the melody preview still follow the tune.

const EPS = 1e-9;

/** The easy version of a song, or null if the song has no chord symbols. */
export function easyVersion(song) {
  const chords = song.chords ?? [];
  if (!chords.length) return null;

  // A new note at every bar line and every chord change, from the first chord on.
  const starts = new Set(chords.map((c) => c.startBeat));
  for (let b = song.barOffset; b < song.totalBeats - EPS; b += song.beatsPerBar) starts.add(b);
  const times = [...starts].filter((t) => t >= chords[0].startBeat - EPS && t < song.totalBeats - EPS);
  times.sort((a, b) => a - b);

  const notes = [];
  let c = 0;
  times.forEach((t, i) => {
    while (c + 1 < chords.length && chords[c + 1].startBeat <= t + EPS) c++;
    const end = i + 1 < times.length ? times[i + 1] : song.totalBeats;
    if (end - t < EPS) return;
    notes.push({ bell: chords[c].bell, startBeat: t, beats: end - t, syllable: null, hyphen: false, hold: false, line: chords[c].line });
  });

  return {
    ...song,
    notes,
    usedBells: [...new Set(notes.map((n) => n.bell))].sort((a, b) => a - b),
    tune: song.notes, // the melody: lyrics and the melody preview
    easy: true,
  };
}
