// Phone remote protocol: messages between the TV page and the phone page.
// Pure functions, no DOM, so Node can test them.

export const PEER_PREFIX = 'ringalong-';
const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'; // no look-alikes (l, o, 0, 1)
const ID_LENGTH = 10;
const MELODY_MODES = ['off', 'tune', 'chords', 'both'];

/** A new random peer id for the TV, e.g. "ringalong-k3f9x2qamh". */
export function newPeerId(random = crypto.getRandomValues.bind(crypto)) {
  const bytes = random(new Uint8Array(ID_LENGTH));
  let id = '';
  for (const b of bytes) id += ID_ALPHABET[b % ID_ALPHABET.length];
  return PEER_PREFIX + id;
}

export function isPeerId(id) {
  return typeof id === 'string' && new RegExp(`^${PEER_PREFIX}[${ID_ALPHABET}]{${ID_LENGTH}}$`).test(id);
}

/** URL of the remote page for a TV page URL and peer id. */
export function remoteUrl(pageUrl, id) {
  const url = new URL('remote.html', pageUrl);
  url.search = '';
  url.hash = id;
  return url.href;
}

/** Peer id from a remote page URL hash ("#ringalong-…"), or null. */
export function peerIdFromHash(hash) {
  const id = decodeURIComponent((hash || '').replace(/^#/, ''));
  return isPeerId(id) ? id : null;
}

/**
 * Check a message from a phone. Returns a clean command or null.
 * {type:'action', action:'ok'|'back'} | {type:'select', index} |
 * {type:'speed', value:'slow'|'normal'} | {type:'metronome', value:boolean} |
 * {type:'melody', value:'off'|'tune'|'chords'|'both'} | {type:'easy', value:boolean} | {type:'hello'}
 */
export function parseCommand(msg, songCount = Infinity) {
  if (!msg || typeof msg !== 'object') return null;
  switch (msg.type) {
    case 'hello':
      return { type: 'hello' };
    case 'action':
      return msg.action === 'ok' || msg.action === 'back' ? { type: 'action', action: msg.action } : null;
    case 'select':
      return Number.isInteger(msg.index) && msg.index >= 0 && msg.index < songCount
        ? { type: 'select', index: msg.index }
        : null;
    case 'speed':
      return msg.value === 'slow' || msg.value === 'normal' ? { type: 'speed', value: msg.value } : null;
    case 'melody':
      return MELODY_MODES.includes(msg.value) ? { type: 'melody', value: msg.value } : null;
    case 'metronome':
    case 'easy':
      return typeof msg.value === 'boolean' ? { type: msg.type, value: msg.value } : null;
    default:
      return null;
  }
}

/** The state message the TV sends to phones. */
export function stateMessage({ screen, songs, selected, song, speed, metronome, melody, easy, paused, audioReady }) {
  return {
    type: 'state',
    screen,
    songs: songs.map((s) => ({ title: s.title, usedBells: s.usedBells ?? [], error: s.error ?? null })),
    selected,
    song: song ? song.title : null,
    speed,
    metronome,
    melody: MELODY_MODES.includes(melody) ? melody : 'off',
    easy: !!easy,
    paused: !!paused,
    audioReady: !!audioReady,
  };
}
