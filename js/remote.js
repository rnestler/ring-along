// Phone side of the remote: connects to the TV page and mirrors its state.
// The TV does all the work; this page only sends commands.

import { bellInfo } from './bells.js';
import { peerIdFromHash } from './link.js';

const $ = (id) => document.getElementById(id);
const OPEN_TIMEOUT_MS = 10000;
const FATAL_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'ssl-unavailable', 'browser-incompatible']);

const hostId = peerIdFromHash(location.hash);
let peer = null;
let conn = null;
let state = null;
let failures = 0;
let retryTimer = null;
let openTimer = null;
let songsKey = '';

function setConn(text) {
  $('r-conn').textContent = text;
}

function showError(text) {
  $('r-error').textContent = text;
  $('r-error').hidden = false;
  $('r-main').hidden = true;
  setConn('Not connected');
}

function retry(fn) {
  if (retryTimer) return;
  const delay = Math.min(15000, 1000 * 2 ** failures++);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    fn();
  }, delay);
}

function startPeer() {
  peer = new window.Peer({ debug: 0 });
  peer.on('open', connectToTv);
  peer.on('disconnected', () => {
    if (!peer.destroyed) retry(() => !peer.destroyed && peer.reconnect());
  });
  peer.on('error', (err) => {
    if (err.type === 'peer-unavailable') {
      setConn("Can't reach the TV — is Ring Along open there? Retrying…");
      retry(connectToTv);
    } else if (FATAL_ERRORS.has(err.type)) {
      setConn("Can't reach the pairing server — retrying…");
      peer.destroy();
      retry(startPeer);
    }
  });
}

function connectToTv() {
  if (!peer || peer.destroyed || peer.disconnected) return;
  conn?.close();
  clearTimeout(openTimer);
  const c = peer.connect(hostId, { serialization: 'json', reliable: true });
  conn = c;
  openTimer = setTimeout(() => {
    if (conn === c && !c.open) {
      setConn("Can't reach the TV — retrying…");
      c.close();
      retry(connectToTv);
    }
  }, OPEN_TIMEOUT_MS);
  c.on('open', () => {
    clearTimeout(openTimer);
    failures = 0;
    setConn('Connected to the TV');
    c.send({ type: 'hello' });
  });
  c.on('data', (data) => {
    if (data && data.type === 'state') {
      state = data;
      render();
    }
  });
  c.on('close', () => {
    if (conn !== c) return;
    setConn('Lost the TV — reconnecting…');
    setEnabled(false);
    retry(connectToTv);
  });
}

function send(msg) {
  if (conn?.open) conn.send(msg);
}

// ---------- Drawing ----------

const SCREEN_TEXT = {
  list: () => 'Choosing a song',
  ready: (s) => `${s.song}: get your bells`,
  play: (s) => `${s.song}: ${s.paused ? 'paused' : 'playing'}`,
  done: (s) => `${s.song}: well done!`,
};

function setEnabled(on) {
  for (const b of document.querySelectorAll('#r-main button')) b.disabled = !on || b.dataset.off === 'true';
}

function bellDot(bell) {
  const info = bellInfo(bell);
  const el = document.createElement('span');
  el.className = info.outline ? 'bell bell-outline' : 'bell';
  el.style.background = info.colour;
  el.style.color = info.ink;
  el.textContent = bell;
  return el;
}

function renderSongs(s) {
  const key = JSON.stringify(s.songs);
  if (key !== songsKey) {
    songsKey = key;
    const list = $('r-songs');
    list.replaceChildren();
    s.songs.forEach((song, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      const title = document.createElement('span');
      title.className = 'card-title';
      title.textContent = song.title;
      const dots = document.createElement('span');
      dots.className = 'card-bells';
      for (const bell of song.usedBells) dots.append(bellDot(bell));
      b.append(title, dots);
      b.dataset.off = String(!!song.error);
      b.addEventListener('click', () => send({ type: 'select', index: i }));
      list.append(b);
    });
  }
  [...$('r-songs').children].forEach((b, i) => {
    const current = s.screen !== 'list' && s.songs[i].title === s.song;
    b.classList.toggle('selected', s.screen === 'list' ? i === s.selected : current);
  });
}

function render() {
  const s = state;
  $('r-main').hidden = false;
  $('r-error').hidden = true;
  $('r-now').textContent = SCREEN_TEXT[s.screen]?.(s) ?? '';

  const needsSound = s.screen === 'ready' || s.screen === 'done';
  const ok = $('r-ok');
  const back = $('r-back');
  ok.textContent = {
    list: 'Open ▶',
    ready: 'Start ▶',
    play: s.paused ? 'Go on ▶' : 'Pause ❚❚',
    done: 'Play again ▶',
  }[s.screen];
  back.textContent = { list: '◀ Back', ready: '◀ Songs', play: '◀ Stop', done: '◀ Songs' }[s.screen];
  ok.dataset.off = String(needsSound && !s.audioReady);
  back.dataset.off = String(s.screen === 'list');
  $('r-audio').hidden = s.audioReady;

  $('r-slow').setAttribute('aria-pressed', s.speed === 'slow');
  $('r-normal').setAttribute('aria-pressed', s.speed === 'normal');
  $('r-metronome').setAttribute('aria-pressed', s.metronome);
  $('r-metronome').textContent = s.metronome ? 'Metronome: on' : 'Metronome: off';
  $('r-melody').setAttribute('aria-pressed', s.melody !== 'off');
  $('r-melody').textContent = `Melody: ${s.melody}`;
  $('r-easy').setAttribute('aria-pressed', s.easy);
  $('r-easy').textContent = s.easy ? 'Easy: on' : 'Easy: off';

  renderSongs(s);
  setEnabled(true);
}

// ---------- Buttons ----------

$('r-ok').addEventListener('click', () => send({ type: 'action', action: 'ok' }));
$('r-back').addEventListener('click', () => send({ type: 'action', action: 'back' }));
$('r-slow').addEventListener('click', () => send({ type: 'speed', value: 'slow' }));
$('r-normal').addEventListener('click', () => send({ type: 'speed', value: 'normal' }));
$('r-metronome').addEventListener('click', () => send({ type: 'metronome', value: !state?.metronome }));
const MELODY_MODES = ['off', 'tune', 'chords', 'both'];
$('r-melody').addEventListener('click', () => {
  const i = MELODY_MODES.indexOf(state?.melody);
  send({ type: 'melody', value: MELODY_MODES[(i + 1) % MELODY_MODES.length] });
});
$('r-easy').addEventListener('click', () => send({ type: 'easy', value: !state?.easy }));

// A phone that slept usually lost the connection: reconnect right away.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !peer || conn?.open) return;
  clearTimeout(retryTimer);
  retryTimer = null;
  failures = 0;
  if (peer.destroyed) startPeer();
  else if (peer.disconnected) peer.reconnect();
  else connectToTv();
});

// ---------- Start ----------

if (!hostId) showError('This link has no TV code. Scan the QR code on the TV again.');
else if (typeof window.Peer !== 'function') showError('The remote could not load. Check the internet connection and reload.');
else startPeer();
