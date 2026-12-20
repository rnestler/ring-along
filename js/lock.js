// Password-locked songs: songs that may not be published are stored encrypted in
// songs/locked.json (AES-GCM, key from the password with PBKDF2-SHA256). The browser
// decrypts them after the password is entered. Works in browsers and in Node.

const ITERATIONS = 600000;
const subtle = () => globalThis.crypto.subtle;

function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Derive the AES key for a password and a locked file's salt. */
export async function deriveKey(password, salt, iterations = ITERATIONS) {
  const base = await subtle().importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    true, // exportable, so "remember on this device" can keep the key instead of the password
    ['encrypt', 'decrypt'],
  );
}

/**
 * Encrypt songs [{file, text}] with a password. Returns the locked.json object.
 * files: other text files to carry along (e.g. NOTES.md), only for tools/unlock-songs.mjs.
 */
export async function lockSongs(password, songs, { iterations = ITERATIONS, files = [] } = {}) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const plain = new TextEncoder().encode(JSON.stringify({ songs, files }));
  const data = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, plain));
  return { version: 1, kdf: 'PBKDF2-SHA256', iterations, salt: toB64(salt), iv: toB64(iv), data: toB64(data) };
}

/** Key for a locked file: from a password, or from a key saved earlier (base64). */
export async function keyFor(locked, { password, savedKey }) {
  if (savedKey) {
    return subtle().importKey('raw', fromB64(savedKey), 'AES-GCM', true, ['encrypt', 'decrypt']);
  }
  return deriveKey(password, fromB64(locked.salt), locked.iterations);
}

/** Decrypt a locked file to {songs, files}. Throws a WrongPassword error if the key does not fit. */
export async function unlockBundle(locked, key) {
  let plain;
  try {
    plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(locked.iv) }, key, fromB64(locked.data));
  } catch {
    const e = new Error('Wrong password.');
    e.name = 'WrongPassword';
    throw e;
  }
  const { songs, files = [] } = JSON.parse(new TextDecoder().decode(plain));
  return { songs, files };
}

/** Decrypt a locked file's songs [{file, text}]. */
export async function unlockSongs(locked, key) {
  return (await unlockBundle(locked, key)).songs;
}

/** Base64 of a key, to remember it on this device. */
export async function exportKey(key) {
  return toB64(new Uint8Array(await subtle().exportKey('raw', key)));
}
