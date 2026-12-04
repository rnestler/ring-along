// TV side of the phone remote: registers with the PeerJS pairing server,
// accepts phones, sends them the state and passes their commands on.
// If PeerJS is unreachable, the TV keeps working with keys as before.

import qrcode from '../vendor/qrcode-generator-2.0.4.mjs';
import { isPeerId, newPeerId, parseCommand, remoteUrl, stateMessage } from './link.js';

const STORAGE_KEY = 'ringalong.peerId';
const FATAL_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id', 'ssl-unavailable']);

export class RemoteHost {
  /**
   * box: element on the song list for the QR code / status
   * getState(): current app state (see stateMessage in link.js)
   * onCommand(cmd): a checked command from a phone (never 'hello')
   */
  constructor({ box, getState, onCommand }) {
    this.box = box;
    this.getState = getState;
    this.onCommand = onCommand;
    this.conns = new Set();
    this.status = 'connecting'; // connecting | open | unavailable
    this.failures = 0;
    this.restartTimer = null;
  }

  start() {
    if (typeof window.Peer !== 'function') {
      this.status = 'unavailable';
      this.render();
      return;
    }
    let id = localStorage.getItem(STORAGE_KEY);
    if (!isPeerId(id)) {
      id = newPeerId();
      localStorage.setItem(STORAGE_KEY, id);
    }
    this.id = id;
    this.url = remoteUrl(location.href, id);
    this.connect();
  }

  connect() {
    const peer = new window.Peer(this.id, { debug: 0 });
    this.peer = peer;
    peer.on('open', () => {
      this.failures = 0;
      this.status = 'open';
      this.render();
    });
    peer.on('connection', (conn) => this.accept(conn));
    peer.on('disconnected', () => {
      // Lost the pairing server. Open phone connections keep working.
      if (!peer.destroyed) this.later(() => !peer.destroyed && peer.reconnect());
    });
    peer.on('error', (err) => {
      if (!FATAL_ERRORS.has(err.type)) return;
      // 'unavailable-id' happens right after a reload, until the server lets go of the old session.
      if (err.type !== 'unavailable-id') this.status = 'unavailable';
      this.render();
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
      this.render();
    });
    conn.on('data', (data) => {
      const cmd = parseCommand(data, this.getState().songs.length);
      if (!cmd) return;
      if (cmd.type === 'hello') this.sendState(conn);
      else this.onCommand(cmd);
    });
    const drop = () => {
      if (this.conns.delete(conn)) this.render();
    };
    conn.on('close', drop);
    conn.on('error', drop);
  }

  sendState(conn) {
    if (conn.open) conn.send(stateMessage(this.getState()));
  }

  /** Call whenever the app state changes. */
  broadcast() {
    if (!this.conns.size) {
      this.render();
      return;
    }
    const msg = stateMessage(this.getState());
    for (const conn of this.conns) if (conn.open) conn.send(msg);
    this.render();
  }

  render() {
    const box = this.box;
    const phones = this.conns.size;
    const audioReady = this.getState().audioReady;
    const key = `${this.status}|${phones}|${audioReady}`;
    if (key === this.rendered) return;
    this.rendered = key;
    box.replaceChildren();

    if (phones > 0) {
      box.append(text('p', phones === 1 ? '📱 Phone connected' : `📱 ${phones} phones connected`));
      if (!audioReady) box.append(text('p', 'Press any key on the TV once to enable sound', 'remote-hint'));
      return;
    }
    if (this.status === 'unavailable') {
      box.append(text('p', 'Phone remote unavailable', 'remote-hint'));
      return;
    }
    if (this.status === 'connecting') {
      box.append(text('p', 'Phone remote: connecting…', 'remote-hint'));
      return;
    }
    const qr = qrcode(0, 'M');
    qr.addData(this.url);
    qr.make();
    const link = document.createElement('a');
    link.href = this.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.className = 'remote-qr';
    link.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true, alt: 'QR code for the phone remote' });
    box.append(link, text('p', 'Phone remote: scan me'));
  }
}

function text(tag, content, className) {
  const el = document.createElement(tag);
  el.textContent = content;
  if (className) el.className = className;
  return el;
}
