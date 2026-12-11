// Checks the private area's encryption (vaultcrypto.js). Run: node tests/vault.check.mjs
import {readFileSync} from 'node:fs';
globalThis.btoa ||= (s) => Buffer.from(s, 'binary').toString('base64');
globalThis.atob ||= (s) => Buffer.from(s, 'base64').toString('binary');
new Function(readFileSync(new URL('../vaultcrypto.js', import.meta.url), 'utf8'))();
const V = globalThis.HQ_VAULTCRYPTO;
const ok = (name, cond) => { console.log((cond ? 'ok   ' : 'FAIL ') + name); if (!cond) process.exitCode = 1; };
const {meta, key} = await V.create('made-up passphrase 1');
ok('600,000 rounds, 16-byte salt', meta.rounds === 600000 && Buffer.from(meta.salt, 'base64').length === 16);
const box = await V.seal(key, {t: 'made-up entry', n: 3});
ok('round trip', JSON.stringify(await V.open(key, box)) === JSON.stringify({t: 'made-up entry', n: 3}));
ok('stored text is not readable', !Buffer.from(box.ct, 'base64').toString('utf8').includes('made-up'));
ok('right passphrase unlocks', !!(await V.unlock('made-up passphrase 1', meta)));
ok('wrong passphrase refused', (await V.unlock('made-up passphrase 2', meta)) === null);
const k2 = await V.unlock('made-up passphrase 1', meta);
ok('unlocked key opens old entries', (await V.open(k2, box)).n === 3);
const bad = Buffer.from(box.ct, 'base64'); bad[3] ^= 1;
let threw = false; try { await V.open(key, {iv: box.iv, ct: bad.toString('base64')}); } catch (e) { threw = true; } ok('tampered entry refused', threw);
const b2 = await V.seal(key, {t: 'made-up entry', n: 3}); ok('same entry, new IV each time', b2.iv !== box.iv && b2.ct !== box.ct);
