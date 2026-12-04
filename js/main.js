// Screen state machine: song list → get your bells → play → well done.

import { BELLS, bellInfo } from './bells.js';
import { loadSongs } from './song.js';
import { Player } from './player.js';
import { Clicker } from './audio.js';
import { Renderer } from './render.js';
import { onAction } from './input.js';

const $ = (id) => document.getElementById(id);

const state = {
  screen: 'list',
  songs: [],
  selected: 0,
  song: null,
  speed: 'normal',
  metronome: false,
  audioCtx: null,
  clicker: null,
  player: null,
  frame: 0,
};

const renderer = new Renderer($('stage'));

for (const b of BELLS) document.documentElement.style.setProperty(`--bell-${b.bell}`, b.colour);

function show(screen) {
  state.screen = screen;
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== `screen-${screen}`;
  if (screen === 'play') renderer.resize();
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

function renderReady() {
  const song = state.song;
  $('ready-title').textContent = song.title;
  const bells = $('ready-bells');
  bells.replaceChildren();
  for (const b of song.usedBells) {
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
}

// ---------- Play ----------

async function startPlay() {
  if (!state.audioCtx) {
    state.audioCtx = new AudioContext();
    state.clicker = new Clicker(state.audioCtx);
  }
  if (state.audioCtx.state === 'suspended') await state.audioCtx.resume();
  stopPlay();
  const player = new Player(state.audioCtx, state.song, state.speed);
  state.player = player;
  $('play-title').textContent = state.song.title;
  $('pause-overlay').hidden = true;
  renderer.setSong(state.song);
  show('play');
  player.start();
  state.clicker.start(player, { metronome: state.metronome });
  const loop = () => {
    if (state.player !== player) return;
    renderer.draw(player.beatAt(), player.startBeat);
    if (player.finished) {
      stopPlay();
      $('done-title').textContent = state.song.title;
      show('done');
      return;
    }
    state.frame = requestAnimationFrame(loop);
  };
  state.frame = requestAnimationFrame(loop);
}

function stopPlay() {
  cancelAnimationFrame(state.frame);
  state.clicker?.stop();
  if (state.player?.paused) state.audioCtx.resume();
  state.player = null;
}

async function togglePause() {
  const p = state.player;
  if (!p) return;
  if (p.paused) {
    $('pause-overlay').hidden = true;
    await p.resume();
  } else {
    $('pause-overlay').hidden = false;
    await p.pause();
  }
}

// ---------- Actions ----------

function act(action) {
  switch (state.screen) {
    case 'list':
      if (action === 'ok') openSong();
      else if (action === 'next') moveSelection(1);
      else if (action === 'prev') moveSelection(-1);
      break;
    case 'ready':
      if (action === 'ok' || action === 'next') startPlay();
      else if (action === 'prev' || action === 'back') show('list');
      else if (action === 'speed') { state.speed = state.speed === 'slow' ? 'normal' : 'slow'; updateToggles(); }
      else if (action === 'metronome') { state.metronome = !state.metronome; updateToggles(); }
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
click('start', () => startPlay());
click('ready-back', () => show('list'));
click('pause', () => togglePause());
click('play-back', () => { stopPlay(); show('ready'); });
click('again', () => startPlay());
click('choose', () => show('list'));
$('stage').addEventListener('click', () => togglePause());
$('pause-overlay').addEventListener('click', () => togglePause());

// ---------- Start ----------

loadSongs()
  .then((songs) => {
    state.songs = songs;
    renderList();
  })
  .catch((e) => {
    $('list-error').textContent = `${e.message} Open Ring Along through a web server (see README).`;
    $('list-error').hidden = false;
  });

show('list');
