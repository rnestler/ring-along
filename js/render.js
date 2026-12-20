// Canvas drawing for the play screen: lanes, notes with tails, hit line,
// bell icons with a soft glow, the lyric strip and the count-in number.
// Calm by design: the only motion is the scrolling and a gentle glow.

import { bellInfo } from './bells.js';
import { beatInBar } from './player.js';

const BACKGROUND = '#151a2e';
const FONT = 'ui-rounded, "Nunito", "Varela Round", "Trebuchet MS", system-ui, sans-serif';
const FADE_BEATS = 0.2;
const MAX_LYRIC_SHIFT_BEATS = 0.35; // how far a word may move away from its note

/**
 * Move labels apart so none overlap, each as close to where it wants to be as possible.
 * items: [{x, w}] sorted by x (x = wanted centre, w = width). Returns the new centres.
 * Touching labels form a group that is laid out side by side and centred on the
 * average of what its labels want, so the shift is shared and stays small.
 */
export function spreadLabels(items, gap) {
  const groups = []; // {first, n, width, sum}: sum of the left edges each label wants for the group
  items.forEach((item, i) => {
    let g = { first: i, n: 1, width: item.w, sum: item.x - item.w / 2 };
    while (groups.length) {
      const prev = groups[groups.length - 1];
      if (prev.sum / prev.n + prev.width + gap <= g.sum / g.n) break;
      groups.pop();
      const shift = prev.width + gap; // g's labels now start this far into the group
      g = { first: prev.first, n: prev.n + g.n, width: shift + g.width, sum: prev.sum + g.sum - g.n * shift };
    }
    groups.push(g);
  });
  const xs = [];
  for (const g of groups) {
    let left = g.sum / g.n;
    for (let i = g.first; i < g.first + g.n; i++) {
      xs.push(left + items[i].w / 2);
      left += items[i].w + gap;
    }
  }
  return xs;
}

/** Shortest time in beats between two notes on the same bell (Infinity if none repeat). */
export function minLaneGap(notes) {
  const last = new Map();
  let gap = Infinity;
  for (const n of notes) {
    if (last.has(n.bell)) gap = Math.min(gap, n.startBeat - last.get(n.bell));
    last.set(n.bell, n.startBeat);
  }
  return gap;
}

function withAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.song = null;
    window.addEventListener('resize', () => this.resize());
  }

  setSong(song) {
    this.song = song;
    // The next note on the same bell, which makes a note waiting at the hit line shrink.
    this.nextInLane = new Map();
    const last = new Map();
    for (const n of song.notes) {
      if (last.has(n.bell)) this.nextInLane.set(last.get(n.bell), n);
      last.set(n.bell, n);
    }
    // A held syllable (w: "_") stays visible and highlighted until the hold ends.
    this.lyrics = [];
    const tune = song.tune ?? song.notes; // in easy mode the lyrics still follow the tune
    tune.forEach((n, i) => {
      if (!n.syllable) return;
      let end = n.startBeat + n.beats;
      for (let j = i + 1; j < tune.length && tune[j].hold; j++) {
        end = tune[j].startBeat + tune[j].beats;
      }
      this.lyrics.push({ note: n, text: n.syllable + (n.hyphen ? '-' : ''), end });
    });
    // Hints such as 👏 for a clap sit in the lyric strip like a syllable.
    for (const h of song.hints ?? []) {
      this.lyrics.push({ note: { startBeat: h.startBeat }, text: h.text, end: h.startBeat + h.beats });
    }
    this.lyrics.sort((a, b) => a.note.startBeat - b.note.startBeat);
    this.resize();
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.song) this.layout();
  }

  layout() {
    const { w, h, song } = this;
    const bells = [...song.usedBells].sort((a, b) => b - a); // highest bell on top
    const areaTop = h * 0.04;
    const areaBottom = h * 0.78;
    const laneH = Math.min((areaBottom - areaTop) / bells.length, h * 0.16);
    const top = areaTop + (areaBottom - areaTop - laneH * bells.length) / 2;
    this.laneH = laneH;
    this.lanesTop = top;
    this.lanesBottom = top + laneH * bells.length;
    this.lanes = bells.map((bell, i) => ({ bell, info: bellInfo(bell), y: top + laneH * (i + 0.5) }));

    this.hitX = w * 0.18;
    this.iconX = w * 0.075;
    this.iconR = Math.min(laneH * 0.4, h * 0.055, w * 0.04);

    // Scroll speed: about two bars visible, but notes in the same lane must not overlap.
    // Quick notes on different bells may sit closer: they are in different lanes.
    const ahead = w - this.hitX;
    const minBeats = minLaneGap(song.notes);
    const rTarget = Math.min(laneH * 0.38, h * 0.05);
    const visibleBeats = Math.max(6, 2 * song.beatsPerBar);
    this.pxPerBeat = Math.min(ahead / 3, Math.max(ahead / visibleBeats, (2.3 * rTarget) / minBeats));
    this.r = Math.min(rTarget, this.pxPerBeat * minBeats * 0.45);

    this.lyricY = h * 0.89;
    this.fontPx = Math.round(Math.min(h * 0.06, w * 0.034));

    // Lyrics sit under their notes, nudged apart where a short note has a long word.
    // If that moves a word too far from its note, the font gets a bit smaller.
    const fullPx = this.fontPx;
    for (let scale = 1; scale >= 0.7; scale -= 0.1) {
      this.fontPx = Math.round(fullPx * scale);
      if (this.spreadLyrics() <= MAX_LYRIC_SHIFT_BEATS) break;
    }
  }

  /** Place the lyrics for the current font size. Returns the largest shift in beats. */
  spreadLyrics() {
    const { c, pxPerBeat } = this;
    c.font = `600 ${this.fontPx}px ${FONT}`;
    this.lyricGap = this.fontPx * 0.5;
    for (const l of this.lyrics) l.w = c.measureText(l.text).width;
    const xs = spreadLabels(this.lyrics.map((l) => ({ x: l.note.startBeat * pxPerBeat, w: l.w })), this.lyricGap);
    let most = 0;
    this.lyrics.forEach((l, i) => {
      l.pos = xs[i] / pxPerBeat;
      most = Math.max(most, Math.abs(l.pos - l.note.startBeat));
    });
    return most;
  }

  /** Draw the frame for a song position (in beats). countInFrom: first count-in beat. */
  draw(beat, countInFrom) {
    if (!this.song || !this.w) return;
    const { c, w, h, hitX, pxPerBeat, r } = this;

    c.fillStyle = BACKGROUND;
    c.fillRect(0, 0, w, h);

    // Lanes: a soft stripe and a guide line in the bell colour.
    for (const lane of this.lanes) {
      c.fillStyle = withAlpha(lane.info.colour, 0.06);
      c.fillRect(0, lane.y - this.laneH / 2 + 3, w, this.laneH - 6);
      c.strokeStyle = withAlpha(lane.info.colour, 0.22);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(hitX, lane.y);
      c.lineTo(w, lane.y);
      c.stroke();
    }

    // Hit line.
    c.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(hitX, this.lanesTop);
    c.lineTo(hitX, this.lanesBottom);
    c.stroke();

    // Glow per lane: 1 while a note sounds, then a short fade.
    const glow = new Map(this.lanes.map((l) => [l.bell, 0]));
    for (const n of this.song.notes) {
      const end = n.startBeat + n.beats;
      let g = 0;
      if (beat >= n.startBeat && beat < end) g = 1;
      else if (beat >= end && beat < end + FADE_BEATS) g = 1 - (beat - end) / FADE_BEATS;
      if (g > glow.get(n.bell)) glow.set(n.bell, g);
    }

    // Target rings on the hit line.
    for (const lane of this.lanes) {
      const g = glow.get(lane.bell);
      c.strokeStyle = withAlpha(lane.info.colour, 0.35 + 0.5 * g);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(hitX, lane.y, r + 5, 0, Math.PI * 2);
      c.stroke();
    }

    // Notes. A note stops at the hit line while it sounds; its tail shrinks into it.
    const laneY = new Map(this.lanes.map((l) => [l.bell, l.y]));
    for (const n of this.song.notes) {
      const end = n.startBeat + n.beats;
      if (beat >= end + FADE_BEATS) continue;
      const x = hitX + (n.startBeat - beat) * pxPerBeat;
      if (x - r > w) break; // notes are in time order
      const alpha = beat >= end ? 1 - (beat - end) / FADE_BEATS : 1;
      const hx = Math.max(x, hitX);
      // A note waiting at the hit line shrinks as the next note on its bell comes in.
      const next = this.nextInLane.get(n);
      const room = next ? hitX + (next.startBeat - beat) * pxPerBeat - hx - r * 1.1 : r;
      const nr = Math.max(0, Math.min(r, room));
      if (nr < r * 0.25) continue;
      const tailEnd = hitX + (end - beat) * pxPerBeat - r * 0.4;
      const info = bellInfo(n.bell);
      const y = laneY.get(n.bell);

      if (tailEnd - hx > r * 1.3) {
        const th = r * 0.8;
        c.fillStyle = withAlpha(info.colour, 0.35 * alpha);
        c.beginPath();
        c.roundRect(hx, y - th / 2, tailEnd - hx, th, th / 2);
        c.fill();
      }
      this.drawBell(hx, y, nr, info, alpha);
    }

    // Bell icons on the left, with a soft halo while their note sounds.
    for (const lane of this.lanes) {
      const g = glow.get(lane.bell);
      if (g > 0) {
        const halo = c.createRadialGradient(this.iconX, lane.y, this.iconR * 0.8, this.iconX, lane.y, this.iconR * 2.2);
        halo.addColorStop(0, withAlpha(lane.info.colour, 0.55 * g));
        halo.addColorStop(1, withAlpha(lane.info.colour, 0));
        c.fillStyle = halo;
        c.beginPath();
        c.arc(this.iconX, lane.y, this.iconR * 2.2, 0, Math.PI * 2);
        c.fill();
      }
      this.drawBell(this.iconX, lane.y, this.iconR, lane.info, 0.75 + 0.25 * g);
    }

    this.drawLyrics(beat);
    if (beat >= countInFrom && beat < 0) this.drawCountIn(beat);
    this.drawProgress(beat);
  }

  drawBell(x, y, radius, info, alpha) {
    const { c } = this;
    c.globalAlpha = alpha;
    c.fillStyle = info.colour;
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.fill();
    if (info.outline) {
      c.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      c.lineWidth = Math.max(2, radius * 0.07);
      c.stroke();
    }
    c.fillStyle = info.ink;
    c.font = `700 ${Math.round(radius * 1.1)}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(info.bell), x, y + radius * 0.05);
    c.globalAlpha = 1;
  }

  drawLyrics(beat) {
    const { c, w, hitX, pxPerBeat } = this;
    c.font = `600 ${this.fontPx}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const shown = [];
    for (const l of this.lyrics) {
      if (beat >= l.end + FADE_BEATS) continue;
      const x = hitX + (l.pos - beat) * pxPerBeat;
      if (x - l.w / 2 > w) break;
      shown.push({ l, x: Math.max(x, hitX) }); // a word waits at the hit line while it is sung
    }
    // A word waiting at the hit line is pushed left by the next one, never covered by it.
    for (let i = shown.length - 2; i >= 0; i--) {
      const a = shown[i];
      const b = shown[i + 1];
      a.x = Math.min(a.x, b.x - (a.l.w + b.l.w) / 2 - this.lyricGap);
    }
    for (const { l, x } of shown) {
      let colour;
      if (beat >= l.end) colour = `rgba(255, 255, 255, ${1 - (beat - l.end) / FADE_BEATS})`;
      else if (beat >= l.note.startBeat) colour = '#ffffff';
      else colour = 'rgba(255, 255, 255, 0.5)';
      c.fillStyle = colour;
      c.fillText(l.text, x, this.lyricY);
    }
  }

  drawCountIn(beat) {
    const { c, w, hitX } = this;
    const n = beatInBar(this.song, beat);
    c.font = `700 ${Math.round(this.h * 0.22)}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255, 255, 255, 0.7)';
    c.fillText(String(n), hitX + (w - hitX) / 2, (this.lanesTop + this.lanesBottom) / 2);
  }

  drawProgress(beat) {
    const { c, w, h } = this;
    const p = Math.min(1, Math.max(0, beat / this.song.totalBeats));
    c.fillStyle = 'rgba(255, 255, 255, 0.08)';
    c.fillRect(0, h - 6, w, 6);
    c.fillStyle = 'rgba(255, 255, 255, 0.3)';
    c.fillRect(0, h - 6, w * p, 6);
  }
}
