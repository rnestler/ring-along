// Soft count-in and metronome clicks, plus the optional melody, scheduled ahead with
// Web Audio. The melody is off by default: the kids ring the real bells.

import { beatInBar } from './player.js';
import { easyVersion } from './easy.js';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.1;
const COUNT_IN_VOLUME = 0.3;
const METRONOME_VOLUME = 0.1;

// Melody loudness (0–1). Change this to make the tune louder or softer than the bells.
const MELODY_VOLUME = 0.2;
// How long a struck bell rings before it has faded out, in seconds.
const MELODY_RING_S = 1.6;
// Bell-like partials: [frequency ratio, relative level, ring time factor].
const PARTIALS = [
  [1, 1, 1],
  [2, 0.25, 0.6],
  [3, 0.1, 0.4],
  [4.2, 0.05, 0.25],
];

// Bells 1–8 = C5 D5 E5 F5 G5 A5 B5 C6 (MIDI note numbers).
const BELL_MIDI = [72, 74, 76, 77, 79, 81, 83, 84];

/** Melody settings, cycled by the Melody toggle. */
export const MELODY_MODES = ['off', 'tune', 'chords', 'both'];

/**
 * What the melody preview plays: 'tune' the melody, 'chords' the chord roots (what easy
 * mode rings), 'both' the tune with the roots an octave lower, so the two stay apart.
 */
export function melodyVoices(song, mode) {
  const tune = song.tune ?? song.notes;
  const roots = (song.easy ? song.notes : easyVersion(song)?.notes) ?? [];
  const voices = [];
  if (mode === 'tune' || mode === 'both') voices.push({ notes: tune, octave: 0, next: 0 });
  if (mode === 'chords') voices.push({ notes: roots, octave: 0, next: 0 });
  if (mode === 'both') voices.push({ notes: roots, octave: -1, next: 0 });
  return voices;
}

/** Frequency in Hz of the melody tone for a bell number (1–8). */
export function bellFrequency(bell) {
  return 440 * 2 ** ((BELL_MIDI[bell - 1] - 69) / 12);
}

export class Clicker {
  constructor(audioCtx) {
    this.ctx = audioCtx;
    this.timer = null;
    this.sources = new Set();
  }

  start(player, { metronome, melody = 'off' }) {
    this.stop();
    this.player = player;
    this.metronome = metronome;
    this.voices = melodyVoices(player.song, melody);
    this.nextBeat = player.startBeat;
    this.timer = setInterval(() => this.schedule(), LOOKAHEAD_MS);
    this.schedule();
  }

  schedule() {
    const p = this.player;
    const horizon = this.ctx.currentTime + SCHEDULE_AHEAD_S;
    for (const v of this.voices) {
      while (v.next < v.notes.length && p.timeOfBeat(v.notes[v.next].startBeat) < horizon) {
        const note = v.notes[v.next];
        this.strike(p.timeOfBeat(note.startBeat), note.bell, v.octave);
        v.next += 1;
      }
    }
    while (p.timeOfBeat(this.nextBeat) < horizon) {
      const beat = this.nextBeat;
      if (beat >= p.song.totalBeats) {
        clearInterval(this.timer);
        this.timer = null;
        return;
      }
      const countIn = beat < 0;
      if (countIn || this.metronome) {
        const accent = beatInBar(p.song, beat) === 1;
        this.click(p.timeOfBeat(beat), accent, countIn ? COUNT_IN_VOLUME : METRONOME_VOLUME);
      }
      this.nextBeat += 1;
    }
  }

  click(time, accent, volume) {
    if (time < this.ctx.currentTime) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = accent ? 1046.5 : 784; // C6 / G5: soft, not shrill
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.1);
    this.sources.add(osc);
    osc.onended = () => {
      this.sources.delete(osc);
      gain.disconnect();
    };
  }

  /** One soft bell strike: a quick attack, then each partial fades on its own. */
  strike(time, bell, octave = 0) {
    if (time < this.ctx.currentTime) return;
    const out = this.ctx.createGain();
    out.gain.value = MELODY_VOLUME / PARTIALS.length;
    out.connect(this.ctx.destination);
    const base = bellFrequency(bell) * 2 ** octave;
    const end = time + MELODY_RING_S;
    let left = PARTIALS.length;
    for (const [ratio, level, ring] of PARTIALS) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = base * ratio;
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(level, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + MELODY_RING_S * ring);
      osc.connect(gain).connect(out);
      osc.start(time);
      osc.stop(end);
      osc.fadeOut = out; // fade the whole strike when playback stops
      this.sources.add(osc);
      osc.onended = () => {
        this.sources.delete(osc);
        gain.disconnect();
        if (--left === 0) out.disconnect();
      };
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const now = this.ctx.currentTime;
    for (const osc of this.sources) {
      // A ringing bell is faded out quickly instead of cut off, which would crackle.
      if (osc.fadeOut) {
        osc.fadeOut.gain.cancelScheduledValues(now);
        osc.fadeOut.gain.setTargetAtTime(0, now, 0.02);
      }
      try { osc.stop(osc.fadeOut ? now + 0.15 : 0); } catch { /* already stopped */ }
    }
    this.sources.clear();
  }
}
