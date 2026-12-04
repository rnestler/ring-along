// Canvas drawing for the play screen: lanes, notes with tails, hit line,
// bell icons with a soft glow, the lyric strip and the count-in number.
// Calm by design: the only motion is the scrolling and a gentle glow.

import { bellInfo } from './bells.js';
import { beatInBar } from './player.js';

const BACKGROUND = '#151a2e';
const FONT = 'ui-rounded, "Nunito", "Varela Round", "Trebuchet MS", system-ui, sans-serif';
const FADE_BEATS = 0.2;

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
    // A held syllable (w: "_") stays visible and highlighted until the hold ends.
    this.lyrics = [];
    song.notes.forEach((n, i) => {
      if (!n.syllable) return;
      let end = n.startBeat + n.beats;
      for (let j = i + 1; j < song.notes.length && song.notes[j].hold; j++) {
        end = song.notes[j].startBeat + song.notes[j].beats;
      }
      this.lyrics.push({ note: n, text: n.syllable + (n.hyphen ? '-' : ''), end });
    });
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

    // Scroll speed: about two bars visible, but short notes must not overlap.
    const ahead = w - this.hitX;
    const minBeats = Math.min(...song.notes.map((n) => n.beats));
    const rTarget = Math.min(laneH * 0.38, h * 0.05);
    const visibleBeats = Math.max(6, 2 * song.beatsPerBar);
    this.pxPerBeat = Math.min(ahead / 3, Math.max(ahead / visibleBeats, (2.3 * rTarget) / minBeats));
    this.r = Math.min(rTarget, this.pxPerBeat * minBeats * 0.45);

    this.lyricY = h * 0.89;
    this.fontPx = Math.round(Math.min(h * 0.06, w * 0.034));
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
      this.drawBell(hx, y, r, info, alpha);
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
    for (const l of this.lyrics) {
      if (beat >= l.end + FADE_BEATS) continue;
      const x = Math.max(hitX + (l.note.startBeat - beat) * pxPerBeat, hitX);
      if (x - this.fontPx * 3 > w) break;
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
