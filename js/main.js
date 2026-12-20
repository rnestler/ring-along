// Screen state machine: song list → get your bells → play → well done.

import { BELLS, bellInfo } from './bells.js';
import { loadSongs, loadLocked, songsFromLocked } from './song.js';
import { keyFor, unlockSongs, exportKey } from './lock.js';
import { Player } from './player.js';
import { easyVersion } from './easy.js';
import { Clicker, MELODY_MODES } from './audio.js';
import { Renderer } from './render.js';
import { onAction } from './input.js';
import { RemoteHost } from './remote-host.js';
import qrcode from '../vendor/qrcode-generator-2.0.4.mjs';

const $ = (id) => document.getElementById(id);

const state = {
  screen: 'list',
  songs: [],
  selected: 0,
  song: null,
  speed: 'normal',
  metronome: false,
  melody: 'off', // play along: off, tune, chords (the roots easy mode rings) or both
  easy: false, // ring only the chord roots (songs with chord symbols)
  audioCtx: null,
  audioReady: false, // browsers allow sound only after a key press or click on the page
  clicker: null,
  player: null,
  frame: 0,
};

const renderer = new Renderer($('stage'));
let remote = null;

function notifyRemote() {
  remote?.broadcast();
}

for (const b of BELLS) document.documentElement.style.setProperty(`--bell-${b.bell}`, b.colour);

function show(screen) {
  state.screen = screen;
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== `screen-${screen}`;
  if (screen === 'play') renderer.resize();
  notifyRemote();
}

function bellDot(bell, big = false) {
  const info = bellInfo(bell);
  const el = document.createElement('span');
  el.className = big ? 'bell bell-big' : 'bell';
  el.style.background = info.colour;
  el.style.color = info.ink;
  if (info.outline) el.classList.add('bell-outline');
  el.textContent = bell;
  el.title = `Bell ${bell} (${info.colourName})`;
  return el;
}

// ---------- Song list ----------

function renderList() {
  const list = $('song-list');
  list.replaceChildren();
  state.songs.forEach((song, i) => {
    const card = document.createElement('button');
    card.className = 'card';
    card.type = 'button';
    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = song.title;
    card.append(title);
    if (song.error) {
      card.disabled = true;
      const err = document.createElement('span');
      err.className = 'card-error';
      err.textContent = `${song.file}: ${song.error}`;
      card.append(err);
    } else {
      const dots = document.createElement('span');
      dots.className = 'card-bells';
      for (const b of song.usedBells) dots.append(bellDot(b));
      card.append(dots);
    }
    card.addEventListener('click', () => {
      state.selected = i;
      openSong();
    });
    list.append(card);
  });
  updateSelection();
}

function updateSelection() {
  [...$('song-list').children].forEach((el, i) => {
    el.classList.toggle('selected', i === state.selected);
    if (i === state.selected) el.scrollIntoView({ block: 'nearest' });
  });
  notifyRemote();
}

function moveSelection(delta) {
  const n = state.songs.length;
  if (!n) return;
  state.selected = (state.selected + delta + n) % n;
  updateSelection();
}

function openSong() {
  const song = state.songs[state.selected];
  if (!song || song.error) return;
  state.song = song;
  renderReady();
  show('ready');
}

// ---------- Get your bells ----------

/** The song as it will be played: its easy version if easy mode is on and it has chords. */
function playedSong() {
  return (state.easy && easyVersion(state.song)) || state.song;
}

function renderReady() {
  const song = state.song;
  $('ready-title').textContent = song.title;
  const bells = $('ready-bells');
  bells.replaceChildren();
  for (const b of playedSong().usedBells) {
    const item = document.createElement('div');
    item.className = 'ready-bell';
    const label = document.createElement('span');
    label.textContent = bellInfo(b).colourName;
    item.append(bellDot(b, true), label);
    bells.append(item);
  }
  updateToggles();
}

function updateToggles() {
  $('speed-slow').setAttribute('aria-pressed', state.speed === 'slow');
  $('speed-normal').setAttribute('aria-pressed', state.speed === 'normal');
  $('metronome').setAttribute('aria-pressed', state.metronome);
  $('metronome').textContent = state.metronome ? 'Metronome: on' : 'Metronome: off';
  $('melody').setAttribute('aria-pressed', state.melody !== 'off');
  $('melody').textContent = `Melody: ${state.melody}`;
  const canEasy = !!state.song?.chords?.length;
  $('easy').disabled = !canEasy;
  $('easy').title = canEasy ? '' : 'This song has no chords yet';
  $('easy').setAttribute('aria-pressed', state.easy && canEasy);
  $('easy').textContent = state.easy && canEasy ? 'Easy: on' : 'Easy: off';
  notifyRemote();
}

// ---------- Audio unlock ----------

/** Create or wake the AudioContext. Only works during a key press or click. */
function unlockAudio() {
  if (!state.audioCtx) {
    state.audioCtx = new AudioContext();
    state.clicker = new Clicker(state.audioCtx);
  }
  if (state.audioReady || state.player?.paused) return;
  const ready = () => {
    if (state.audioCtx.state !== 'running' || state.audioReady) return;
    state.audioReady = true;
    notifyRemote();
  };
  if (state.audioCtx.state === 'running') ready();
  else state.audioCtx.resume().then(ready, () => {});
}

window.addEventListener('keydown', unlockAudio, { capture: true });
window.addEventListener('pointerdown', unlockAudio, { capture: true });

// ---------- Play ----------

async function startPlay() {
  unlockAudio();
  if (state.audioCtx.state === 'suspended') await state.audioCtx.resume();
  stopPlay();
  const song = playedSong();
  const player = new Player(state.audioCtx, song, state.speed);
  state.player = player;
  $('play-title').textContent = state.song.title;
  $('pause-overlay').hidden = true;
  renderer.setSong(song);
  show('play');
  player.start();
  state.clicker.start(player, { metronome: state.metronome, melody: state.melody });
  const loop = () => {
    if (state.player !== player) return;
    renderer.draw(player.beatAt(), player.startBeat);
    if (player.finished) {
      stopPlay({ letRing: true });
      $('done-title').textContent = state.song.title;
      show('done');
      return;
    }
    state.frame = requestAnimationFrame(loop);
  };
  state.frame = requestAnimationFrame(loop);
}

function stopPlay({ letRing = false } = {}) {
  cancelAnimationFrame(state.frame);
  if (!letRing) state.clicker?.stop(); // at the natural end, the last bell may ring out
  if (state.player?.paused) state.audioCtx.resume();
  state.player = null;
}

async function togglePause() {
  const p = state.player;
  if (!p) return;
  const resuming = p.paused;
  $('pause-overlay').hidden = resuming;
  const done = resuming ? p.resume() : p.pause();
  notifyRemote();
  await done;
}

// ---------- Actions ----------

function act(action) {
  if (!$('lock-overlay').hidden) return; // the password form handles its own keys
  // Any key closes the QR code overlay.
  if (!$('qr-overlay').hidden) {
    hideQr();
    return;
  }
  switch (state.screen) {
    case 'list':
      if (action === 'remote') showQr();
      else if (action === 'ok') openSong();
      else if (action === 'next') moveSelection(1);
      else if (action === 'prev') moveSelection(-1);
      break;
    case 'ready':
      if (action === 'ok' || action === 'next') startPlay();
      else if (action === 'prev' || action === 'back') show('list');
      else if (action === 'speed') { state.speed = state.speed === 'slow' ? 'normal' : 'slow'; updateToggles(); }
      else if (action === 'metronome') { state.metronome = !state.metronome; updateToggles(); }
      else if (action === 'melody') nextMelody();
      else if (action === 'easy') toggleEasy(!state.easy);
      break;
    case 'play':
      if (action === 'ok' || action === 'next') togglePause();
      else if (action === 'prev' || action === 'back') { stopPlay(); show('ready'); }
      break;
    case 'done':
      if (action === 'ok' || action === 'next') startPlay();
      else if (action === 'prev' || action === 'back') show('list');
      break;
  }
}

onAction(act);

const click = (id, fn) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); fn(); });
click('speed-slow', () => { state.speed = 'slow'; updateToggles(); });
click('speed-normal', () => { state.speed = 'normal'; updateToggles(); });
click('metronome', () => { state.metronome = !state.metronome; updateToggles(); });
click('melody', nextMelody);

function nextMelody() {
  state.melody = MELODY_MODES[(MELODY_MODES.indexOf(state.melody) + 1) % MELODY_MODES.length];
  updateToggles();
}
click('easy', () => toggleEasy(!state.easy));

function toggleEasy(on) {
  state.easy = on;
  if (state.screen === 'ready') renderReady(); // the bells to get change
  else updateToggles();
}
click('start', () => startPlay());
click('ready-back', () => show('list'));
click('pause', () => togglePause());
click('play-back', () => { stopPlay(); show('ready'); });
click('again', () => startPlay());
click('choose', () => show('list'));
$('stage').addEventListener('click', () => togglePause());
$('pause-overlay').addEventListener('click', () => togglePause());

// ---------- Phone remote ----------

function remoteCommand(cmd) {
  switch (cmd.type) {
    case 'select':
      if (state.screen === 'play') stopPlay();
      state.selected = cmd.index;
      updateSelection();
      openSong();
      break;
    case 'speed':
      state.speed = cmd.value;
      updateToggles();
      break;
    case 'metronome':
      state.metronome = cmd.value;
      updateToggles();
      break;
    case 'melody':
      state.melody = cmd.value;
      updateToggles();
      break;
    case 'easy':
      toggleEasy(cmd.value);
      break;
    case 'action': {
      // Starting needs sound, which only a key press or click on the TV can allow.
      const starts = cmd.action === 'ok' && (state.screen === 'ready' || state.screen === 'done');
      if (starts && !state.audioReady) return;
      act(cmd.action);
      break;
    }
  }
}

remote = new RemoteHost({
  getState: () => ({ ...state, paused: state.player?.paused }),
  onCommand: remoteCommand,
  onConnect: hideQr,
});
const hasRemote = remote.start();
$('remote-button').hidden = !hasRemote;

// The QR code is only shown on request, large enough to scan from the sofa.
function showQr() {
  if (!hasRemote) return;
  const box = $('qr-code');
  if (!box.firstChild) {
    const qr = qrcode(0, 'M');
    qr.addData(remote.url);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true, alt: 'QR code for the phone remote' });
  }
  $('qr-overlay').hidden = false;
}

function hideQr() {
  $('qr-overlay').hidden = true;
}

click('remote-button', showQr);
$('qr-overlay').addEventListener('click', hideQr);

// ---------- Password-locked songs ----------

const KEY_STORE = 'ringalong.songKey';
let locked = null; // songs/locked.json, if the site has one

function addUnlocked(texts) {
  const titles = new Set(state.songs.map((s) => s.title));
  const extra = songsFromLocked(texts).filter((s) => !titles.has(s.title)); // skip local copies
  state.songs = [...state.songs, ...extra];
  locked = null;
  $('lock-button').hidden = true;
  renderList();
}

async function tryRememberedKey() {
  const savedKey = localStorage.getItem(KEY_STORE);
  if (!savedKey) return;
  try {
    addUnlocked(await unlockSongs(locked, await keyFor(locked, { savedKey })));
  } catch {
    localStorage.removeItem(KEY_STORE); // the songs were locked again with a new password
  }
}

function showLock() {
  $('lock-error').hidden = true;
  $('lock-password').value = '';
  $('lock-overlay').hidden = false;
  $('lock-password').focus();
}

function hideLock() {
  $('lock-overlay').hidden = true;
}

$('lock-overlay').addEventListener('submit', async (e) => {
  e.preventDefault();
  const password = $('lock-password').value;
  if (!password || !locked) return;
  $('lock-ok').disabled = true;
  $('lock-ok').textContent = 'Unlocking…';
  try {
    const key = await keyFor(locked, { password });
    const texts = await unlockSongs(locked, key);
    if ($('lock-remember').checked) localStorage.setItem(KEY_STORE, await exportKey(key));
    hideLock();
    addUnlocked(texts);
  } catch (err) {
    $('lock-error').textContent = err.name === 'WrongPassword' ? 'That password is not right.' : err.message;
    $('lock-error').hidden = false;
    $('lock-password').select();
  } finally {
    $('lock-ok').disabled = false;
    $('lock-ok').textContent = 'Unlock';
  }
});
$('lock-overlay').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hideLock();
});
click('lock-cancel', hideLock);
click('lock-button', showLock);

// ---------- Start ----------

loadSongs()
  .then(async (songs) => {
    state.songs = songs;
    renderList();
    locked = await loadLocked();
    if (!locked) return;
    $('lock-button').hidden = false;
    await tryRememberedKey();
  })
  .catch((e) => {
    $('list-error').textContent = `${e.message} Open Ring Along through a web server (see README).`;
    $('list-error').hidden = false;
  });

show('list');
