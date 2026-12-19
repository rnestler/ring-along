// TV side of the phone remote: registers with the PeerJS pairing server,
// accepts phones, sends them the state and passes their commands on.
// If PeerJS is unreachable, the TV keeps working with keys as before.

import { isPeerId, newPeerId, parseCommand, remoteUrl, stateMessage } from './link.js';

const STORAGE_KEY = 'ringalong.peerId';
const FATAL_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id', 'ssl-unavailable']);

export class RemoteHost {
  /**
   * getState(): current app state (see stateMessage in link.js)
   * onCommand(cmd): a checked command from a phone (never 'hello')
   * onConnect(): a phone has connected
   */
  constructor({ getState, onCommand, onConnect }) {
    this.getState = getState;
    this.onCommand = onCommand;
    this.onConnect = onConnect;
    this.conns = new Set();
    this.failures = 0;
    this.restartTimer = null;
    this.url = null;
  }

  /** Returns false if PeerJS is not loaded (then there is no phone remote). */
  start() {
    if (typeof window.Peer !== 'function') return false;
    // The id is kept so a paired phone can reconnect after the TV page reloads.
    let id = localStorage.getItem(STORAGE_KEY);
    if (!isPeerId(id)) {
      id = newPeerId();
      localStorage.setItem(STORAGE_KEY, id);
    }
    this.id = id;
    this.url = remoteUrl(location.href, id);
    this.connect();
    return true;
  }

  connect() {
    const peer = new window.Peer(this.id, { debug: 0 });
    this.peer = peer;
    peer.on('open', () => {
      this.failures = 0;
    });
    peer.on('connection', (conn) => this.accept(conn));
    peer.on('disconnected', () => {
      // Lost the pairing server. Open phone connections keep working.
      if (!peer.destroyed) this.later(() => !peer.destroyed && peer.reconnect());
    });
    peer.on('error', (err) => {
      if (!FATAL_ERRORS.has(err.type)) return;
      // 'unavailable-id' happens right after a reload, until the server lets go of the old session.
      peer.destroy();
      this.later(() => this.connect());
    });
  }

  later(fn) {
    if (this.restartTimer) return;
    const delay = Math.min(30000, 1000 * 2 ** this.failures++);
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      fn();
    }, delay);
  }

  accept(conn) {
    conn.on('open', () => {
      this.conns.add(conn);
      this.sendState(conn);
      this.onConnect?.();
    });
    conn.on('data', (data) => {
      const cmd = parseCommand(data, this.getState().songs.length);
      if (!cmd) return;
      if (cmd.type === 'hello') this.sendState(conn);
      else this.onCommand(cmd);
    });
    const drop = () => this.conns.delete(conn);
    conn.on('close', drop);
    conn.on('error', drop);
  }

  sendState(conn) {
    if (conn.open) conn.send(stateMessage(this.getState()));
  }

  /** Call whenever the app state changes. */
  broadcast() {
    if (!this.conns.size) return;
    const msg = stateMessage(this.getState());
    for (const conn of this.conns) if (conn.open) conn.send(msg);
  }
}
