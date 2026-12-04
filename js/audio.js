// Soft count-in and metronome clicks, scheduled ahead with Web Audio.
// The app never plays the melody: the kids ring the real bells.

import { beatInBar } from './player.js';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_S = 0.1;
const COUNT_IN_VOLUME = 0.3;
const METRONOME_VOLUME = 0.1;

export class Clicker {
  constructor(audioCtx) {
    this.ctx = audioCtx;
    this.timer = null;
    this.sources = new Set();
  }

  start(player, { metronome }) {
    this.stop();
    this.player = player;
    this.metronome = metronome;
    this.nextBeat = player.startBeat;
    this.timer = setInterval(() => this.schedule(), LOOKAHEAD_MS);
    this.schedule();
  }

  schedule() {
    const p = this.player;
    const horizon = this.ctx.currentTime + SCHEDULE_AHEAD_S;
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

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const osc of this.sources) {
      try { osc.stop(); } catch { /* already stopped */ }
    }
    this.sources.clear();
  }
}
