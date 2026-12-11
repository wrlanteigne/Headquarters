// Encryption for the private area (v148). Web Crypto only, in the browser: the passphrase never leaves the device and
// is never stored. Key: PBKDF2-SHA-256 (600,000 rounds, random 16-byte salt) → AES-GCM 256, not extractable.
// Every entry gets its own random 12-byte IV; AES-GCM also detects any change to the stored data.
// The server only ever holds {iv, ct} (base64) and, in settings.vault, the salt and an encrypted check value.
// v2 (v149): each ciphertext is bound to its slot with additional data ("hq-vault:2:<id>"), so the server can't swap,
// copy or move entries undetected, and unlock refuses a weakened meta (fewer rounds, short salt, other version).
// Tested in tests/vault.check.mjs (round trip, wrong passphrase, tampering, swapped entries, weak meta, unique IVs).
(function (root) {
  'use strict';
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = (u8) => { let s = ''; u8.forEach((c) => { s += String.fromCharCode(c); }); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const ROUNDS = 600000, CHECK = 'hq-private-ok', V = 2;
  const aad = (id) => te.encode('hq-vault:' + V + ':' + id);
  const subtle = () => (root.crypto || globalThis.crypto).subtle;
  const rand = (n) => (root.crypto || globalThis.crypto).getRandomValues(new Uint8Array(n));

  async function deriveKey(pass, saltB64, rounds) {
    const base = await subtle().importKey('raw', te.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({name: 'PBKDF2', salt: unb64(saltB64), iterations: rounds || ROUNDS, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  }
  async function seal(key, obj, id) {
    const iv = rand(12);
    const ct = new Uint8Array(await subtle().encrypt({name: 'AES-GCM', iv, additionalData: aad(id)}, key, te.encode(JSON.stringify(obj))));
    return {iv: b64(iv), ct: b64(ct)};
  }
  async function open(key, box, id) {
    const iv = unb64(box.iv); if (iv.length !== 12) throw new Error('bad iv');
    const pt = await subtle().decrypt({name: 'AES-GCM', iv, additionalData: aad(id)}, key, unb64(box.ct)); // throws if the key is wrong or the data changed
    return JSON.parse(td.decode(pt));
  }
  // A new vault: salt + an encrypted check value, so a wrong passphrase is recognised without touching any entry
  async function create(pass) {
    const salt = b64(rand(16)), key = await deriveKey(pass, salt, ROUNDS);
    return {meta: {v: V, salt, rounds: ROUNDS, check: await seal(key, CHECK, 'check')}, key};
  }
  const sound = (m) => !!m && m.v === V && m.rounds >= ROUNDS && unb64(m.salt).length === 16 && !!m.check;
  async function unlock(pass, meta) {
    if (!sound(meta)) return null;
    const key = await deriveKey(pass, meta.salt, meta.rounds);
    try { if ((await open(key, meta.check, 'check')) !== CHECK) return null; } catch (e) { return null; }
    return key;
  }
  root.HQ_VAULTCRYPTO = {create, unlock, seal, open, sound, ROUNDS};
})(typeof window !== 'undefined' ? window : globalThis);
