// Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID) with Web Crypto only: no third-party package.
// Tested against an independent decoder (tests/webpush.check.mjs).
const te = new TextEncoder();
export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (s: string) => { const t = s.replace(/-/g, '+').replace(/_/g, '/'); const p = t + '='.repeat((4 - (t.length % 4)) % 4); return Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); };
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', key, {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

// A new VAPID key pair: the public key as 65 raw bytes (base64url), the private key as a JWK
export async function makeVapid() {
  const kp = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  return {publicKey: b64u(pub), privateJwk: JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey))};
}

async function vapidHeader(endpoint: string, publicKey: string, privateJwk: string, subject: string) {
  const aud = new URL(endpoint).origin;
  const h = b64u(te.encode(JSON.stringify({typ: 'JWT', alg: 'ES256'})));
  const p = b64u(te.encode(JSON.stringify({aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject})));
  const key = await crypto.subtle.importKey('jwk', JSON.parse(privateJwk), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, key, te.encode(h + '.' + p)));
  return 'vapid t=' + h + '.' + p + '.' + b64u(sig) + ', k=' + publicKey;
}

// Encrypt one message for one subscription (RFC 8291)
export async function encrypt(p256dh: string, auth: string, payload: Uint8Array, salt?: Uint8Array, local?: CryptoKeyPair) {
  const ua = unb64u(p256dh), secret = unb64u(auth);
  const as = local || await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, {name: 'ECDH', namedCurve: 'P-256'}, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: uaKey}, as.privateKey, 256));
  const prkKey = await hmac(secret, shared);
  const ikm = (await hmac(prkKey, cat(te.encode('WebPush: info\0'), ua, asPub, new Uint8Array([1])))).slice(0, 32);
  const s = salt || crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(s, ikm);
  const cek = (await hmac(prk, cat(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, key, cat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return cat(s, rs, new Uint8Array([asPub.length]), asPub, ct);
}

// Send one message. Returns the push service's status: 201 = accepted; 404/410 = this phone unsubscribed.
export async function send(sub: {endpoint: string; p256dh: string; auth: string}, message: unknown, vapid: {publicKey: string; privateJwk: string}, opts: {ttl?: number; topic?: string} = {}) {
  const body = await encrypt(sub.p256dh, sub.auth, te.encode(JSON.stringify(message)));
  const headers: Record<string, string> = {
    'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(opts.ttl ?? 1800), Urgency: 'normal',
    Authorization: await vapidHeader(sub.endpoint, vapid.publicKey, vapid.privateJwk, 'https://wrlanteigne.github.io/Headquarters/')
  };
  if (opts.topic) headers.Topic = opts.topic.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  const r = await fetch(sub.endpoint, {method: 'POST', headers, body});
  const text = r.status >= 300 ? (await r.text()).slice(0, 200) : '';
  return {status: r.status, text};
}
