// The 8 Rainbow Music Bells: one C-major octave, numbered and colour-coded.
// This is the only place where bell colours are defined.

export const BELLS = [
  { bell: 1, abc: 'C', note: 'C',  colourName: 'red',         colour: '#e5484d', ink: '#ffffff', outline: false },
  { bell: 2, abc: 'D', note: 'D',  colourName: 'orange',      colour: '#f2903a', ink: '#1b1b1b', outline: false },
  { bell: 3, abc: 'E', note: 'E',  colourName: 'yellow',      colour: '#f5d547', ink: '#1b1b1b', outline: true  },
  { bell: 4, abc: 'F', note: 'F',  colourName: 'light green', colour: '#a3dc5f', ink: '#1b1b1b', outline: true  },
  { bell: 5, abc: 'G', note: 'G',  colourName: 'dark green',  colour: '#2e9d5b', ink: '#ffffff', outline: false },
  { bell: 6, abc: 'A', note: 'A',  colourName: 'light blue',  colour: '#62c9f2', ink: '#1b1b1b', outline: false },
  { bell: 7, abc: 'B', note: 'B',  colourName: 'dark blue',   colour: '#3e62dc', ink: '#ffffff', outline: false },
  { bell: 8, abc: 'c', note: "C'", colourName: 'pink',        colour: '#ea5fb5', ink: '#1b1b1b', outline: false },
];

const BY_ABC = new Map(BELLS.map((b) => [b.abc, b.bell]));

/** ABC note letter (C D E F G A B c) → bell number 1–8, or null if no bell plays it. */
export function bellForAbcNote(letter) {
  return BY_ABC.get(letter) ?? null;
}

/** Bell number 1–8 → bell info. */
export function bellInfo(bell) {
  return BELLS[bell - 1];
}
