// Keyboard and presenter-remote input, mapped to a few actions.
// Presenter remotes usually send PageDown/PageUp (or arrows) and a
// "blank screen" key ('.' or 'b'), sometimes F5 / Shift+F5.

const KEYS = {
  ' ': 'ok',
  Enter: 'ok',
  F5: 'ok',
  '.': 'ok',
  b: 'ok',
  B: 'ok',
  PageDown: 'next',
  ArrowRight: 'next',
  ArrowDown: 'next',
  PageUp: 'prev',
  ArrowLeft: 'prev',
  ArrowUp: 'prev',
  Escape: 'back',
  Backspace: 'back',
  s: 'speed',
  S: 'speed',
  m: 'metronome',
  M: 'metronome',
  e: 'easy',
  E: 'easy',
  p: 'melody',
  P: 'melody',
  r: 'remote',
  R: 'remote',
};

/** Call handler(action) for each mapped key press. */
export function onAction(handler) {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target.closest?.('input, textarea, form')) return; // typing a password, not playing
    const action = KEYS[e.key];
    if (!action) return;
    e.preventDefault();
    if (e.repeat) return;
    handler(action);
  });
}
