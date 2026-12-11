// Checks the reminder encryption (supabase/functions/notify/webpush.ts) against an independent decoder.
// Run by hand when webpush.ts changes:
//   mkdir -p /tmp/wp && cd /tmp/wp && npm i http_ece@1.2.0 typescript@5
//   npx tsc --target es2022 --module es2022 --outDir out --skipLibCheck --lib es2022,dom <repo>/supabase/functions/notify/webpush.ts
//   cp <repo>/tests/webpush.check.mjs . && node webpush.check.mjs
import {encrypt, makeVapid, b64u, unb64u} from './out/webpush.js';
import ece from 'http_ece';
import crypto from 'node:crypto';
const ua = crypto.createECDH('prime256v1'); ua.generateKeys();
const auth = crypto.randomBytes(16);
const msg = JSON.stringify({title: 'Made-up reminder', body: 'Made-up text', url: './?tab=today'});
const body = await encrypt(b64u(new Uint8Array(ua.getPublicKey())), b64u(new Uint8Array(auth)), new TextEncoder().encode(msg));
const ok = (name, cond) => { console.log((cond ? 'ok   ' : 'FAIL ') + name); if (!cond) process.exitCode = 1; };
ok('round trip', ece.decrypt(Buffer.from(body), {version: 'aes128gcm', privateKey: ua, authSecret: auth}).toString() === msg);
const bad = Buffer.from(body); bad[bad.length - 5] ^= 1;
let threw = false; try { ece.decrypt(bad, {version: 'aes128gcm', privateKey: ua, authSecret: auth}); } catch (e) { threw = true; } ok('tampered message rejected', threw);
threw = false; try { ece.decrypt(Buffer.from(body), {version: 'aes128gcm', privateKey: ua, authSecret: crypto.randomBytes(16)}); } catch (e) { threw = true; } ok('wrong secret rejected', threw);
const v = await makeVapid(); ok('VAPID public key is 65 bytes on P-256', unb64u(v.publicKey).length === 65 && JSON.parse(v.privateJwk).crv === 'P-256');
