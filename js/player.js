// Playback clock. All timing comes from AudioContext.currentTime so the
// picture and the clicks never drift apart. No DOM access.

export const SPEEDS = { slow: 0.6, normal: 1 };

const MIN_COUNT_IN = 3;

/**
 * Beat (negative) at which the count-in starts: a downbeat, at least one bar
 * and at least 3 beats before the music, so pickups land on the right beat.
 */
export function countInStart(song) {
  const bpb = song.beatsPerBar;
  const need = Math.max(bpb, MIN_COUNT_IN) + song.barOffset;
  return song.barOffset - bpb * Math.ceil(need / bpb - 1e-9);
}

/** Position in the bar, 1-based, for a beat. */
export function beatInBar(song, beat) {
  const bpb = song.beatsPerBar;
  return ((Math.floor(beat - song.barOffset + 1e-9) % bpb) + bpb) % bpb + 1;
}

/** Notes sounding at a beat (useful for the glow, and later for pitch detection). */
export function activeNotesAt(song, beat) {
  return song.notes.filter((n) => beat >= n.startBeat && beat < n.startBeat + n.beats);
}

export class Player {
  constructor(audioCtx, song, speed = 'normal') {
    this.ctx = audioCtx;
    this.song = song;
    this.secPerBeat = 60 / (song.tempoBpm * SPEEDS[speed]);
    this.startBeat = countInStart(song);
    this.endBeat = song.totalBeats + 1; // one quiet beat after the last note
    this.t0 = null;
    this.paused = false;
  }

  start(lead = 0.3) {
    this.t0 = this.ctx.currentTime + lead;
  }

  timeOfBeat(beat) {
    return this.t0 + (beat - this.startBeat) * this.secPerBeat;
  }

  beatAt(time = this.ctx.currentTime) {
    return this.startBeat + (time - this.t0) / this.secPerBeat;
  }

  get finished() {
    return this.beatAt() >= this.endBeat;
  }

  async pause() {
    if (this.paused) return;
    this.paused = true;
    await this.ctx.suspend();
  }

  async resume() {
    if (!this.paused) return;
    this.paused = false;
    await this.ctx.resume();
  }

  activeNotes() {
    return activeNotesAt(this.song, this.beatAt());
  }
}
