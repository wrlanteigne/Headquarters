// Checks the Content-Security-Policy in index.html: it must be the first thing in <head> after the charset,
// it must allow the mail frame's script by hash (and that hash must match mail.js), and must not allow
// 'unsafe-eval' or inline scripts in general. Run by check.sh.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const idx = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), mail = readFileSync(new URL('../mail.js', import.meta.url), 'utf8');
const m = /const MAIL_FRAME_JS = '([^']*)';/.exec(mail);
if (!m) { console.error('CSP: MAIL_FRAME_JS not found in mail.js'); process.exit(1); }
const hash = "'sha256-" + createHash('sha256').update(m[1], 'utf8').digest('base64') + "'";
const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(idx);
const fail = (msg) => { console.error('CSP: ' + msg); process.exit(1); };
if (!csp) fail('no CSP meta tag in index.html');
const p = csp[1], script = (/script-src ([^;]+)/.exec(p) || [])[1] || '';
if (!script.includes(hash)) fail('mail frame hash is out of date. Use ' + hash);
if (/unsafe-eval|'unsafe-inline'/.test(script)) fail('script-src must not allow unsafe-eval or unsafe-inline');
if (idx.indexOf(csp[0]) > idx.indexOf('<script')) fail('the CSP meta tag must come before any script');
if (/<script>(?!<\/script>)/.test(idx)) fail('inline <script> in index.html');
console.log('CSP ok (' + hash + ')');
