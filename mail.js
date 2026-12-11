// Mail tab: live Gmail inside HQ. Sorts mail by priority, reads threads,
// replies, writes new mail, and shows the drafts Claude writes each morning.
// Gmail is reached straight from this page with a Google sign-in; nothing
// about your mail is stored in HQ's database.
(function () {
  'use strict';
  const U = window.HQ_UI, el = U.el, btn = U.btn;
  const $ = (id) => document.getElementById(id);
  const C = window.HQ_CONFIG;
  const API = 'https://gmail.googleapis.com/gmail/v1/users/me/';
  const SCOPE = 'https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly';

  let ctx = null, client = null, gisLoading = null;
  const M = {status: 'idle', list: [], drafts: [], err: '', q: '', view: (window.HQ_PREFS && window.HQ_PREFS.get('mailView')) || 'important', folder: 'inbox', me: null, loadedAt: 0, sel: new Set(), dsel: new Set(), openId: null};
  const FOLDERS = {inbox: ['Received', 'in:inbox newer_than:30d'], drafts: ['Drafts', ''], starred: ['Starred', 'is:starred'], sent: ['Sent', 'in:sent newer_than:30d']};
  const wide = () => window.matchMedia('(min-width: 900px)').matches;

  // ---------- Token (lasts about an hour, kept on this device only) ----------
  const tok = {
    get() { try { const t = JSON.parse(localStorage.getItem('hq_gtoken')); return t && t.exp > Date.now() ? t.t : null; } catch (e) { return null; } },
    set(t, secs) { try { localStorage.setItem('hq_gtoken', JSON.stringify({t, exp: Date.now() + (secs - 60) * 1000})); } catch (e) { /* storage unavailable */ } },
    clear() { try { localStorage.removeItem('hq_gtoken'); } catch (e) { /* storage unavailable */ } }
  };
  const setting = (k) => { const r = ctx && (ctx.D.settings || []).find((s) => s.key === k); return r ? r.value : null; };
  const clientId = () => setting('google_client_id') || C.googleClientId || '';

  function loadGis() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    // v159: no outside script is loaded while the private area is open (see vault.js)
    if (window.HQ_PRIVATE_MODE) return Promise.reject(new Error('Google is paused while Private is open. Lock it, then try again.'));
    if (gisLoading) return gisLoading;
    gisLoading = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = res; s.onerror = () => { gisLoading = null; rej(new Error('Could not load Google sign-in.')); };
      document.head.append(s);
    });
    return gisLoading;
  }
  async function connect(silent) {
    await loadGis();
    return new Promise((res, rej) => {
      client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId(), scope: SCOPE, login_hint: C.ownerEmail, prompt: silent ? 'none' : '',
        callback: (r) => { if (r.error) return rej(new Error(r.error_description || r.error)); tok.set(r.access_token, +r.expires_in || 3600); res(); },
        error_callback: (e) => rej(new Error(e && e.type === 'popup_closed' ? 'Sign-in window was closed.' : (e && e.message) || 'Sign-in failed.'))
      });
      client.requestAccessToken();
    });
  }

  const api = (path, opts) => gfetch(API + path, opts);
  async function gfetch(url, opts) {
    const t = tok.get();
    if (!t) { M.status = 'signin'; throw new Error('signin'); }
    const r = await fetch(url, Object.assign({}, opts, {headers: Object.assign({Authorization: 'Bearer ' + t}, opts && opts.body ? {'Content-Type': 'application/json'} : {})}));
    if (r.status === 401) { tok.clear(); M.status = 'signin'; throw new Error('signin'); }
    if (!r.ok) { let m = r.status + ''; try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e) { /* not json */ } throw new Error(m); }
    return r.status === 204 ? null : r.json();
  }
  async function pool(items, n, fn) {
    const out = new Array(items.length); let i = 0;
    await Promise.all(Array.from({length: Math.min(n, items.length)}, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { if (e.message === 'signin') throw e; out[k] = null; } } }));
    return out;
  }

  // ---------- Decoding ----------
  const b64d = (s) => { const bin = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder('utf-8').decode(u); };
  const b64e = (s) => { const u = new TextEncoder().encode(s); let bin = ''; u.forEach((c) => { bin += String.fromCharCode(c); }); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const hdr = (p, name) => { const h = ((p && p.headers) || []).find((x) => x.name.toLowerCase() === name.toLowerCase()); return h ? h.value : ''; };
  function who(from) {
    const m = String(from).match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>/);
    const email = (m ? m[2] : from).trim().toLowerCase();
    const name = (m && m[1].trim()) || email.split('@')[0];
    return {name, email, domain: email.split('@')[1] || ''};
  }
  function bodyOf(payload) {
    let html = '', text = '';
    (function walk(p) {
      if (!p) return;
      if (p.mimeType === 'text/html' && p.body && p.body.data && !html) html = b64d(p.body.data);
      else if (p.mimeType === 'text/plain' && p.body && p.body.data && !text) text = b64d(p.body.data);
      (p.parts || []).forEach(walk);
    })(payload);
    return {html, text};
  }
  const encWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + btoa(String.fromCharCode(...new TextEncoder().encode(s))) + '?=');

  // ---------- Translate to English ----------
  // Uses the browser's built-in translator, which runs on this device, so mail is never sent anywhere new.
  // shortcut: only Chrome on a computer has it (138+); Safari and phones show the original. Add a server translator if that's needed.
  const canTranslate = () => 'Translator' in window && 'LanguageDetector' in window;
  let detector = null; const translators = {};
  // Started from the click that opens an email: Chrome needs that tap to download the detector the first time.
  const detect = () => (detector = detector || window.LanguageDetector.availability()
    .then((a) => { if (a === 'unavailable') throw new Error('unavailable'); return window.LanguageDetector.create(); })
    .catch((e) => { detector = null; throw e; }));
  async function langOf(text) {
    if (!canTranslate() || !String(text).trim()) return 'en';
    const top = (await (await detect()).detect(String(text).slice(0, 1500)))[0];
    return top && top.confidence > 0.6 ? top.detectedLanguage.split('-')[0] : 'en';
  }
  function translator(lang) {
    if (!translators[lang]) translators[lang] = window.Translator.create({sourceLanguage: lang, targetLanguage: 'en'}).catch((e) => { delete translators[lang]; throw e; });
    return translators[lang];
  }
  // Plain text is translated whole; HTML is translated text node by text node so the layout stays.
  async function toEnglish(b, lang) {
    const t = await translator(lang);
    if (!b.html) return {text: await t.translate(b.text)};
    const doc = new DOMParser().parseFromString(b.html, 'text/html');
    const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {acceptNode: (n) => (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) || !/\p{L}{2}/u.test(n.nodeValue) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)});
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) { const v = n.nodeValue; n.nodeValue = v.match(/^\s*/)[0] + await t.translate(v.trim()) + v.match(/\s*$/)[0]; }
    return {html: doc.documentElement.outerHTML};
  }
  // If a message isn't in English, show it in English with a button back to the original.
  async function autoTranslate(x, b, d, paint) {
    let lang; try { lang = await langOf(x.snippet || b.text); } catch (e) { return; }
    if (lang === 'en') return;
    let name = lang; try { name = new Intl.DisplayNames(['en'], {type: 'language'}).of(lang); } catch (e) { /* keep the code */ }
    const note = el('span'), tog = el('button', 'link'); tog.type = 'button';
    const bar = el('p', 'muted small translate-bar'); bar.append(note, ' ', tog);
    d.querySelector('summary').after(bar);
    let en = null, showing = 'orig';
    const set = (which) => { showing = which; paint(which === 'en' ? en : b); note.textContent = which === 'en' ? 'Translated from ' + name + '.' : 'Original (' + name + ').'; tog.textContent = which === 'en' ? 'Show original' : 'Show English'; };
    const go = async () => {
      tog.hidden = true; note.textContent = 'Translating from ' + name + '…';
      try { en = en || await toEnglish(b, lang); set('en'); } catch (e) { note.textContent = 'This email is in ' + name + '.'; tog.textContent = 'Translate to English'; }
      tog.hidden = false;
    };
    // The first time a language is used, Chrome downloads it and may want a tap, so a failure leaves a button.
    tog.addEventListener('click', () => (showing === 'en' ? set('orig') : go()));
    go();
  }

  // ---------- Priority ----------
  // High: clients, leads, the auto shops, school, work, money and account problems.
  // Low: promotions, social, newsletters and no-reply senders.
  const MONEY = /\b(invoice|payment|paid|payout|e-?transfer|interac|deposit|refund|receipt|you made a sale|new order|order #|charge)\b/i;
  const URGENT = /\b(urgent|asap|today|deadline|overdue|failed|declined|suspend|security alert|sign-?in attempt|verify|action required|interview|contract|sign|quote|estimate|question)\b/i;
  const SCHOOL = ['bcit.ca', 'sd48.bc.ca', 'learn.bcit.ca'];
  const WORK = ['whistler.ca'];
  const MONEY_SENDERS = ['etsy.com', 'stripe.com', 'interac.ca', 'payments.interac.ca', 'questrade.com', 'paypal.com'];
  function score(m) {
    const D = ctx.D, f = m.who, s = m.subject + ' ' + m.snippet;
    const vip = setting('mail_vip') || [], mute = setting('mail_mute') || [];
    const hit = (list) => list.some((x) => x && (f.email === x || f.domain === x || f.domain.endsWith('.' + x)));
    const tags = [];
    const leadMail = (D.leads || []).map((l) => (l.email || '').toLowerCase()).filter(Boolean);
    const leadDom = leadMail.map((e) => e.split('@')[1]).filter((d) => d && !/gmail|outlook|hotmail|yahoo|icloud|shaw|telus/.test(d));
    if (leadMail.includes(f.email) || leadDom.includes(f.domain)) tags.push('Lead');
    if (hit(setting('shop_domains') || [])) tags.push('Shop');
    if (hit(SCHOOL)) tags.push('School');
    if (hit(WORK)) tags.push('Work');
    if (hit(MONEY_SENDERS) || MONEY.test(s)) tags.push('Money');
    const noreply = /no-?reply|do-?not-?reply|notifications?@|mailer|news(letter)?@|info@|marketing/.test(f.email);
    const promo = m.labels.some((l) => /CATEGORY_(PROMOTIONS|SOCIAL|FORUMS)/.test(l));
    let p = 'normal';
    if (hit(mute)) p = 'low';
    else if (hit(vip) || tags.some((t) => t !== 'Money')) p = 'high';
    else if (tags.includes('Money') && !promo) p = 'high';
    else if (URGENT.test(m.subject) && !promo && !(m.unsub && noreply)) p = 'high';
    else if (promo || (m.unsub && !m.labels.includes('IMPORTANT')) || (noreply && !m.labels.includes('IMPORTANT'))) p = 'low';
    else if (m.labels.includes('IMPORTANT') && !noreply) p = 'high';
    if (hit(vip)) tags.unshift('VIP');
    return {p, tags};
  }

  // ---------- Loading ----------
  async function load() {
    if (M.busy) return; M.busy = true; M.err = '';
    draw();
    try {
      if (!M.me) M.me = (await api('profile')).emailAddress.toLowerCase();
      const isDrafts = M.folder === 'drafts' && !M.q;
      const q = M.q ? M.q : FOLDERS[M.folder][1];
      const list = isDrafts ? {messages: []} : await api('messages?maxResults=60&q=' + encodeURIComponent(q));
      const ids = (list.messages || []).map((x) => x.id);
      const meta = await pool(ids, 8, (id) => api('messages/' + id + '?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=List-Unsubscribe'));
      if (!isDrafts) M.list = meta.filter(Boolean).map((r) => {
        const m = {id: r.id, threadId: r.threadId, labels: r.labelIds || [], snippet: (r.snippet || '').replace(/&#39;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&'),
          subject: hdr(r.payload, 'Subject') || '(no subject)', from: hdr(r.payload, 'From'), date: +r.internalDate, unsub: !!hdr(r.payload, 'List-Unsubscribe')};
        m.who = who(m.from); m.unread = m.labels.includes('UNREAD'); m.starred = m.labels.includes('STARRED');
        if (M.folder === 'sent') { m.to = who(hdr(r.payload, 'To') || ''); }
        Object.assign(m, score(m));
        return m;
      });
      const dr = await api('drafts?maxResults=30');
      const dm = await pool((dr.drafts || []).map((d) => d.id), 6, (id) => api('drafts/' + id + '?format=metadata'));
      M.drafts = dm.filter(Boolean).map((d) => ({id: d.id, threadId: d.message.threadId, to: hdr(d.message.payload, 'To'), subject: hdr(d.message.payload, 'Subject') || '(no subject)', snippet: d.message.snippet || '', date: +d.message.internalDate}));
      M.status = 'ok';
      // Pop-up for new important mail (if turned on in Settings)
      const imp = M.list.filter((x) => x.p === 'high' && x.unread);
      if (M.loadedAt && window.HQ_PREFS && window.HQ_PREFS.get('mailNotify') && 'Notification' in window && Notification.permission === 'granted') {
        imp.filter((x) => !(M.seen || new Set()).has(x.id)).slice(0, 3).forEach((x) => { try { const n = new Notification(x.who.name, {body: x.subject, icon: 'icons/icon-192.png', tag: x.id}); n.onclick = () => { window.focus(); openMsg(x); }; } catch (e) { /* ignore */ } });
      }
      M.seen = new Set(imp.map((x) => x.id));
      M.loadedAt = Date.now();
    } catch (e) {
      if (e.message !== 'signin') { M.err = e.message; M.status = M.status === 'ok' ? 'ok' : 'error'; }
    } finally { M.busy = false; draw(); if (ctx) refreshBadges(); }
  }
  async function modify(id, add, remove) {
    await api('messages/' + id + '/modify', {method: 'POST', body: JSON.stringify({addLabelIds: add || [], removeLabelIds: remove || []})});
  }

  // ---------- Reader ----------
  // HTML mail sits in a sandboxed frame. Only HQ's own tiny script may run in it (CSP nonce): it scales wide
  // newsletters to fit and reports the height so the frame grows to the whole email instead of scrolling inside.
  // The mail frame's only script. Its SHA-256 is allowed in index.html's CSP; scripts/csp.mjs (run by check.sh) checks they match.
  const MAIL_FRAME_JS = '(function(){var post=function(){parent.postMessage({hqMailH:document.documentElement.scrollHeight},"*")};var fit=function(){var b=document.body;if(!b)return;b.style.zoom="";var w=document.documentElement.scrollWidth,v=window.innerWidth;if(w>v+4)b.style.zoom=(v/w).toFixed(3);post()};document.addEventListener("DOMContentLoaded",function(){fit();new ResizeObserver(post).observe(document.body)});addEventListener("load",fit)})()';
  // Remote images per message (this session) or per sender (remembered on this device only)
  const IMG_ONCE = new Set();
  const imgList = () => { try { return JSON.parse(localStorage.getItem('hq_mail_img') || '[]'); } catch (e) { return []; } };
  const imgOk = (from, id) => IMG_ONCE.has(id) || imgList().includes(String(from || '').toLowerCase());
  const imgTrust = (from) => { try { const l = imgList(); const f = String(from || '').toLowerCase(); if (f && !l.includes(f)) localStorage.setItem('hq_mail_img', JSON.stringify(l.concat([f]).slice(-200))); } catch (e) { /* storage off */ } };
  const FRAME_HEAD = '<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
    + '<meta http-equiv="Content-Security-Policy" content="script-src \'nonce-hqmail\'; connect-src \'none\'; form-action \'none\'">'
    + '<base target="_blank"><style>html{-webkit-text-size-adjust:100%}body{font:16px/1.6 -apple-system,system-ui,sans-serif;margin:0;padding:16px;color:#1a1a1a;background:#fff;word-wrap:break-word}'
    + 'img{max-width:100%;height:auto}a{color:#0b62c4}pre{white-space:pre-wrap}blockquote{margin:8px 0;padding-left:12px;border-left:3px solid #ddd;color:#555}</style>'
    + '<script nonce="hqmail">' + MAIL_FRAME_JS + '<\/script>';
  window.addEventListener('message', (e) => {
    if (!e.data || typeof e.data.hqMailH !== 'number') return;
    const f = [...document.querySelectorAll('iframe.mail-frame')].find((x) => x.contentWindow === e.source);
    if (f) f.style.height = Math.ceil(e.data.hqMailH) + 2 + 'px';
  });
  // Plain-text mail: clickable links, and older quoted replies folded away
  function textView(t) {
    const box = el('div', 'mail-text');
    const lines = String(t || '').replace(/\r/g, '').split('\n');
    const q = lines.findIndex((l, i) => /^On .+wrote:\s*$/.test(l) || /^-{2,}\s*Original Message/i.test(l) || (/^>/.test(l) && i > 0 && /^>/.test(lines[i + 1] || '')));
    const linkify = (node, txt) => String(txt).split(/(https?:\/\/[^\s<>()]+|[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b)/g).forEach((part, i) => {
      if (i % 2) { const a = el('a', '', part); a.href = /^https?:/.test(part) ? part : part.includes('@') ? 'mailto:' + part : 'tel:' + part.replace(/[^\d+]/g, ''); a.target = '_blank'; a.rel = 'noopener'; node.append(a); } else node.append(part);
    });
    linkify(box, (q > 0 ? lines.slice(0, q) : lines).join('\n').replace(/\s+$/, ''));
    if (q > 0) { const d = el('details', 'quoted'); d.append(el('summary', '', '··· Show earlier messages')); const qb = el('div', 'mail-text'); linkify(qb, lines.slice(q).join('\n')); d.append(qb); box.append(d); }
    return box;
  }
  async function openMsg(m) {
    if (canTranslate()) detect().catch(() => {});
    const wrap = el('div', 'reader');
    wrap.append(el('p', 'muted', 'Opening…'));
    const pane = wide() && $('mail-pane');
    M.openId = m.id;
    let sh;
    if (pane) {
      const t = el('h3', 'pane-t', m.subject);
      pane.replaceChildren(t, wrap); M.paneNodes = {id: m.id, nodes: [t, wrap]};
      sh = {close: () => { M.openId = null; M.paneNodes = null; draw(); }};
      document.querySelectorAll('.mrow.open').forEach((x) => x.classList.remove('open'));
      const r = document.querySelector('.mrow[data-id="' + m.id + '"]'); if (r) r.classList.add('open');
    } else {
      // Phone: full-screen reader. A big Back button sits below the status bar, and the phone's own back (swipe or button) closes it too.
      let viaPop = false;
      const onPop = () => { viaPop = true; sh.close(); };
      sh = U.sheet(m.subject, wrap, {wide: true, noFocus: true, onClose: () => {
        M.openId = null; window.removeEventListener('popstate', onPop);
        if (!viaPop && history.state && history.state.hqReader) history.back();
      }});
      sh.box.classList.add('reader-sheet');
      const bk = el('button', 'reader-back', '‹ Back'); bk.type = 'button'; bk.setAttribute('aria-label', 'Back to mail');
      bk.addEventListener('click', () => sh.close());
      sh.box.querySelector('.sheet-h').prepend(bk);
      try { history.pushState({hqReader: 1}, ''); window.addEventListener('popstate', onPop); } catch (e) { /* history unavailable: Back button still works */ }
    }
    try {
      const th = await api('threads/' + m.threadId + '?format=full');
      const msgs = th.messages || [];
      if (m.unread && (!window.HQ_PREFS || window.HQ_PREFS.get('mailMarkRead'))) { modify(m.id, [], ['UNREAD']).catch(() => {}); m.unread = false; draw(); refreshBadges(); }
      wrap.replaceChildren();
      msgs.forEach((x, i) => {
        const w = who(hdr(x.payload, 'From'));
        const last = i === msgs.length - 1;
        const d = el('details', 'msg'); d.open = last;
        const s = el('summary');
        const av = el('span', 'mav', (w.email === M.me ? 'Y' : (w.name || '?').replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || '?').toUpperCase());
        const nm = el('div', 'mwho'); nm.append(el('b', '', w.email === M.me ? 'You' : w.name), el('span', 'muted small', w.email === M.me ? '' : w.email));
        s.append(av, nm, el('span', 'muted small mwhen', new Date(+x.internalDate).toLocaleString('en-CA', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'})));
        if (!last) s.append(el('div', 'muted small snip', x.snippet || ''));
        s.classList.add('mhead');
        d.append(s);
        const b = bodyOf(x.payload), view = el('div');
        const paint = (v) => {
          if (v.html) {
            const f = el('iframe', 'mail-frame'); f.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox'); f.setAttribute('title', 'Email from ' + w.name);
            // v159: remote images (and CSS backgrounds, web fonts) are blocked until asked for: they can tell the sender
            // when and where an email was opened. The frame's own CSP adds the block; the page's CSP still applies too.
            const remote = /<img[^>]+src\s*=\s*["']?https?:|url\(\s*["']?https?:|<link[^>]+href\s*=\s*["']?https?:/i.test(v.html);
            const allow = !remote || imgOk(w.email, x.id);
            f.srcdoc = (allow ? FRAME_HEAD : FRAME_HEAD.replace("form-action 'none'", "form-action 'none'; img-src data: cid:; font-src data:")) + v.html;
            if (!allow) {
              const bar = el('div', 'mail-imgbar'); bar.append(el('span', 'muted small', 'Images are hidden: they can tell the sender you opened this.'));
              bar.append(btn('Show images', 'mini', () => { IMG_ONCE.add(x.id); paint(v); }), btn('Always from this sender', 'mini ghost', () => { imgTrust(w.email); paint(v); }));
              view.replaceChildren(bar, f);
            } else view.replaceChildren(f);
          } else view.replaceChildren(textView(v.text || x.snippet || ''));
        };
        paint(b);
        d.append(view);
        wrap.append(d);
        autoTranslate(x, b, d, paint);
      });
      const lastMsg = msgs[msgs.length - 1] || {};
      const lw = who(hdr(lastMsg.payload, 'From'));
      const replyTo = hdr(lastMsg.payload, 'Reply-To') || (lw.email === M.me ? hdr(lastMsg.payload, 'To') : hdr(lastMsg.payload, 'From'));
      const acts = el('div', 'reader-acts'), main = el('div', 'reader-main'), extra = el('div', 'reader-extra'); extra.hidden = true;
      acts.append(main, extra);
      const all = [
        btn('Reply', 'primary', () => { sh.close(); compose({to: replyTo, subject: /^re:/i.test(m.subject) ? m.subject : 'Re: ' + m.subject, threadId: m.threadId, inReplyTo: hdr(lastMsg.payload, 'Message-ID'), refs: (hdr(lastMsg.payload, 'References') + ' ' + hdr(lastMsg.payload, 'Message-ID')).trim(), quote: {who: lw.name, when: new Date(+lastMsg.internalDate), text: bodyOf(lastMsg.payload).text || lastMsg.snippet || ''}}); }),
        btn('Archive', '', async () => { try { await modify(m.id, [], ['INBOX']); const idx = M.list.indexOf(m); M.list = M.list.filter((x) => x.threadId !== m.threadId); sh.close(); draw(); refreshBadges(); window.HQ_UI.undoable('Archived “' + m.subject.slice(0, 40) + '”.', async () => { await modify(m.id, ['INBOX'], []); M.list.splice(Math.max(0, idx), 0, m); draw(); refreshBadges(); }); } catch (e) { ctx.toast('Couldn’t archive: ' + e.message); } }),
        btn('🗑 Delete', 'danger', async () => { const ok = await trashThreads([m], 'Deleted “' + m.subject.slice(0, 40) + '” (in Gmail’s Trash).'); if (ok) sh.close(); }),
        btn(m.starred ? '★ Starred' : '☆ Star', 'ghost', async () => { try { await modify(m.id, m.starred ? [] : ['STARRED'], m.starred ? ['STARRED'] : []); m.starred = !m.starred; openMsg(m); } catch (e) { ctx.toast(e.message); } }),
        btn('Mark unread', 'ghost', async () => { try { await modify(m.id, ['UNREAD'], []); m.unread = true; sh.close(); draw(); refreshBadges(); window.HQ_UI.undoable('Marked unread.', async () => { await modify(m.id, [], ['UNREAD']); m.unread = false; draw(); refreshBadges(); }); } catch (e) { ctx.toast(e.message); } }),
        btn(m.tags.includes('VIP') ? 'Always important ✓' : 'Always important', 'ghost', () => { senderRule('mail_vip', m.who.email); sh.close(); }),
        btn('Mute sender', 'ghost', () => { senderRule('mail_mute', m.who.email); sh.close(); }),
        btn('Add as lead', 'ghost', () => { sh.close(); if (window.HQ_EXTRAS) window.HQ_EXTRAS.leadForm({business: m.who.name, contact: m.who.name, email: m.who.email, stage: 'replied', next_step: 'Reply to their email'}); })
      ];
      const more = btn('⋯', 'ghost reader-more', () => { extra.hidden = !extra.hidden; more.classList.toggle('on', !extra.hidden); });
      more.setAttribute('aria-label', 'More actions'); more.title = 'Star, mark unread, always important, mute, add as lead';
      main.append(...all.slice(0, 3), more); extra.append(...all.slice(3));
      wrap.append(acts);
    } catch (e) { wrap.replaceChildren(el('p', 'msg', e.message === 'signin' ? 'Gmail sign-in expired. Close this and tap Connect Gmail.' : 'Couldn’t open: ' + e.message)); }
  }
  async function senderRule(key, email, silent) {
    const before = {mail_vip: (setting('mail_vip') || []).slice(), mail_mute: (setting('mail_mute') || []).slice()};
    const other = key === 'mail_vip' ? 'mail_mute' : 'mail_vip';
    const cur = (setting(key) || []).filter((x) => x !== email); cur.push(email);
    const oth = (setting(other) || []).filter((x) => x !== email);
    await saveSetting(key, cur); await saveSetting(other, oth);
    M.list.forEach((m) => Object.assign(m, score(m)));
    draw(); refreshBadges();
    if (!silent) window.HQ_UI.undoable(key === 'mail_vip' ? email + ' is always Important now.' : email + ' is muted.', async () => { await saveSetting('mail_vip', before.mail_vip); await saveSetting('mail_mute', before.mail_mute); M.list.forEach((x) => Object.assign(x, score(x))); draw(); refreshBadges(); });
  }
  async function saveSetting(key, value) {
    const D = ctx.D; D.settings = D.settings || [];
    const i = D.settings.findIndex((s) => s.key === key); const row = {user_id: ctx.user.id, key, value};
    if (i >= 0) D.settings[i] = row; else D.settings.push(row);
    const {error} = await ctx.sb.from('settings').upsert(row, {onConflict: 'user_id,key'});
    if (error) ctx.toast('Setting wasn’t saved: ' + error.message);
  }

  // ---------- Compose ----------
  const TEMPLATES = [
    ['Thanks', 'Hi NAME,\n\nThanks for getting back to me. \n\nBest,\nWilliam'],
    ['Follow up', 'Hi NAME,\n\nJust following up on my last message. Would you have 10 minutes this week for a quick call?\n\nBest,\nWilliam'],
    ['Book a call', 'Hi NAME,\n\nWould any of these times work for a quick call?\n\n- \n- \n\nBest,\nWilliam']
  ];
  function compose(o) {
    o = o || {};
    const f = el('div', 'compose');
    const to = U.field('To', 'to', 'email', o.to || ''); to.querySelector('input').type = 'text'; to.querySelector('input').setAttribute('autocomplete', 'email');
    const sub = U.field('Subject', 'subject', 'text', o.subject || '');
    let start = o.body || '';
    const sig = window.HQ_PREFS ? String(window.HQ_PREFS.get('mailSignature') || '').trim() : '';
    if (sig && !o.draftId && !o.body) start = '\n\n' + sig + start;
    if (!start && o.quote) start = '\n\n\nOn ' + o.quote.when.toLocaleString('en-CA', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) + ', ' + o.quote.who + ' wrote:\n' + String(o.quote.text).split('\n').slice(0, 40).map((l) => '> ' + l).join('\n');
    const body = U.field('Message', 'body', 'textarea', start, {rows: 12});
    const chips = el('div', 'chips left');
    TEMPLATES.forEach(([label, text]) => {
      const c = el('button', 'chip', label); c.type = 'button';
      c.addEventListener('click', () => {
        const name = (to.querySelector('input').value.match(/^\s*"?([^"<@,]+?)"?\s*</) || [])[1] || '';
        const ta = body.querySelector('textarea');
        ta.value = text.replace('NAME', name.split(' ')[0] || 'there') + (ta.value.trim() ? '\n' + ta.value : '');
        ta.focus(); ta.setSelectionRange(0, 0);
      });
      chips.append(c);
    });
    const note = el('p', 'muted small', o.draftId ? 'This is a draft Claude wrote. Edit anything, then send.' : 'Nothing is sent until you tap Send.');
    f.append(to, sub, chips, body, note);
    const send = btn('Send', 'primary');
    const save = btn('Save draft', '');
    const del = o.draftId ? btn('Delete draft', 'ghost') : null;
    const sh = U.sheet(o.draftId ? 'Draft' : o.threadId ? 'Reply' : 'New email', f, {wide: true, actions: [send, save].concat(del ? [del] : [])});
    const raw = () => {
      const v = U.values(f);
      if (!v.to) throw new Error('Add who it’s to.');
      const lines = ['To: ' + v.to, 'Subject: ' + encWord(v.subject || ''), 'MIME-Version: 1.0', 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: 8bit'];
      if (o.inReplyTo) lines.push('In-Reply-To: ' + o.inReplyTo, 'References: ' + (o.refs || o.inReplyTo));
      return {raw: b64e(lines.join('\r\n') + '\r\n\r\n' + v.body.replace(/\r?\n/g, '\r\n')), threadId: o.threadId || undefined};
    };
    const busy = (on) => { [send, save].concat(del ? [del] : []).forEach((b) => { b.disabled = on; }); };
    send.addEventListener('click', () => {
      let msg; try { msg = raw(); } catch (e) { ctx.toast(e.message); return; }
      const v = U.values(f);
      sh.close();
      // Undo send: wait 5 seconds before it actually goes
      let cancelled = false;
      const timer = setTimeout(async () => {
        if (cancelled) return;
        try {
          if (o.draftId) { await api('drafts/' + o.draftId, {method: 'PUT', body: JSON.stringify({id: o.draftId, message: msg})}); await api('drafts/send', {method: 'POST', body: JSON.stringify({id: o.draftId})}); }
          else await api('messages/send', {method: 'POST', body: JSON.stringify(msg)});
          U.notice('Sent to ' + v.to.replace(/<.*?>/, '').trim() + '.'); load();
        } catch (e) { ctx.toast(e.message === 'signin' ? 'Not sent: Google sign-in expired. Reconnect, then send again.' : 'Not sent: ' + e.message); compose(Object.assign({}, o, {to: v.to, subject: v.subject, body: v.body, quote: null})); }
      }, 5000);
      U.undoable('Sending in 5 seconds…', () => { cancelled = true; clearTimeout(timer); compose(Object.assign({}, o, {to: v.to, subject: v.subject, body: v.body, quote: null})); }, {ms: 5000});
    });
    save.addEventListener('click', async () => {
      let msg; try { msg = raw(); } catch (e) { ctx.toast(e.message); return; }
      busy(true);
      try {
        if (o.draftId) await api('drafts/' + o.draftId, {method: 'PUT', body: JSON.stringify({id: o.draftId, message: msg})});
        else await api('drafts', {method: 'POST', body: JSON.stringify({message: msg})});
        sh.close(); ctx.toast('Draft saved in Gmail.'); load();
      } catch (e) { busy(false); ctx.toast('Not saved: ' + e.message); }
    });
    if (del) del.addEventListener('click', async () => {
      busy(true);
      let msg = null; try { msg = raw(); } catch (e) { /* no recipient */ }
      try { await api('drafts/' + o.draftId, {method: 'DELETE'}); sh.close(); M.drafts = M.drafts.filter((d) => d.id !== o.draftId); draw();
        if (msg) window.HQ_UI.undoable('Draft deleted.', async () => { await api('drafts', {method: 'POST', body: JSON.stringify({message: msg})}); load(); }); else ctx.toast('Draft deleted.'); }
      catch (e) { busy(false); ctx.toast(e.message); }
    });
  }
  // Send every ticked draft, after a confirm sheet that lists who gets what. Sent mail can't be unsent.
  function sendDrafts() {
    const list = M.drafts.filter((d) => M.dsel.has(d.id)); if (!list.length) return;
    const w = el('div', 'form');
    w.append(el('p', '', 'These go out exactly as written. Sent email can’t be unsent, so open any you haven’t read first.'));
    const ul = el('ul', 'gl-list');
    list.forEach((d) => { const li = el('li'); li.append(el('b', '', who(d.to).name || d.to || '—'), el('span', '', d.subject)); ul.append(li); });
    w.append(ul);
    const go = btn('Send ' + list.length + (list.length === 1 ? ' email' : ' emails'), 'primary');
    const sh = U.sheet('Send ' + list.length + ' drafts?', w, {noFocus: true, actions: [go, btn('Cancel', 'ghost', () => sh.close())]});
    go.addEventListener('click', async () => {
      go.disabled = true; let ok = 0; const bad = [];
      for (const d of list) {
        go.textContent = 'Sending ' + (ok + bad.length + 1) + ' of ' + list.length + '…';
        try { await api('drafts/send', {method: 'POST', body: JSON.stringify({id: d.id})}); ok++; M.drafts = M.drafts.filter((x) => x.id !== d.id); M.dsel.delete(d.id); }
        catch (e) { bad.push(d.subject); }
      }
      sh.close(); draw();
      ctx.toast(ok + (ok === 1 ? ' email sent.' : ' emails sent.') + (bad.length ? ' ' + bad.length + ' failed: ' + bad.join(', ') : ''));
    });
  }
  async function openDraft(d) {
    try {
      const full = await api('drafts/' + d.id + '?format=full');
      const p = full.message.payload;
      compose({draftId: d.id, threadId: full.message.threadId, to: hdr(p, 'To'), subject: hdr(p, 'Subject'), body: bodyOf(p).text || full.message.snippet || '', inReplyTo: hdr(p, 'In-Reply-To'), refs: hdr(p, 'References')});
    } catch (e) { ctx.toast(e.message === 'signin' ? 'Connect Gmail first.' : e.message); }
  }

  // ---------- Drawing ----------
  function row(m, idx, shown) {
    const li = el('li', 'mrow' + (m.unread ? ' unread' : '') + (M.openId === m.id ? ' open' : '') + (M.sel.has(m.id) ? ' picked' : ''));
    li.dataset.id = m.id;
    const cb = el('input'); cb.type = 'checkbox'; cb.className = 'msel'; cb.checked = M.sel.has(m.id); cb.setAttribute('aria-label', 'Select: ' + m.subject);
    // Ticking never redraws the list (so it never jumps). Shift-click ticks everything in between.
    cb.addEventListener('click', (e) => {
      const on = cb.checked;
      const range = e.shiftKey && M.lastPick != null && shown && M.lastPick !== idx
        ? shown.slice(Math.min(M.lastPick, idx), Math.max(M.lastPick, idx) + 1) : [m];
      range.forEach((x) => (on ? M.sel.add(x.id) : M.sel.delete(x.id)));
      M.lastPick = idx;
      syncPicks();
    });
    const b = el('button', 'mrow-b'); b.type = 'button';
    const top = el('div', 'mrow-top');
    const name = M.folder === 'sent' && m.to ? 'To ' + m.to.name : m.who.name;
    top.append(el('span', 'dot', ''), el('span', 'mfrom', name), el('span', 'mtime', (m.starred ? '★ ' : '') + U.ago(m.date)));
    const sub = el('div', 'msub'); if (m.p === 'high' && M.view !== 'important') sub.append(el('span', 'tag hi', 'Important')); m.tags.forEach((t) => sub.append(el('span', 'tag t-' + t.toLowerCase(), t))); sub.append(document.createTextNode(m.subject));
    b.append(top, sub, el('div', 'msnip', m.snippet));
    b.addEventListener('click', () => openMsg(m));
    li.append(cb, b);
    return li;
  }
  async function trashThreads(list, label) {
    const tids = [...new Set(list.map((m) => m.threadId || m.id))];
    const before = M.list.slice();
    try {
      await Promise.all(tids.map((t) => api('threads/' + t + '/trash', {method: 'POST'})));
      M.list = M.list.filter((x) => !tids.includes(x.threadId || x.id));
      list.forEach((m) => M.sel.delete(m.id));
      draw(); refreshBadges();
      window.HQ_UI.undoable(label, async () => {
        await Promise.all(tids.map((t) => api('threads/' + t + '/untrash', {method: 'POST'})));
        const back = before.filter((x) => tids.includes(x.threadId || x.id));
        M.list = M.list.concat(back).sort((a, b) => b.date - a.date); draw(); refreshBadges();
      });
      return true;
    } catch (e) { ctx.toast(e.message === 'signin' ? 'Reconnect Google first.' : 'Couldn’t delete: ' + e.message); return false; }
  }
  async function bulk(kind) {
    const ids = [...M.sel]; if (!ids.length) return;
    if (kind === 'trash') { const L = M.list.filter((m) => M.sel.has(m.id)); return trashThreads(L, 'Deleted ' + L.length + ' email' + (L.length === 1 ? '' : 's') + ' (in Gmail’s Trash).'); }
    M.all_before = M.list.slice();
    const ops = {archive: [[], ['INBOX']], read: [[], ['UNREAD']], unread: [['UNREAD'], []], star: [['STARRED'], []]}[kind];
    try {
      await api('messages/batchModify', {method: 'POST', body: JSON.stringify({ids, addLabelIds: ops[0], removeLabelIds: ops[1]})});
      if (kind === 'archive') M.list = M.list.filter((m) => !M.sel.has(m.id));
      else M.list.forEach((m) => { if (M.sel.has(m.id)) { if (kind === 'read') m.unread = false; if (kind === 'unread') m.unread = true; if (kind === 'star') m.starred = true; } });
      const gone = kind === 'archive' ? M.all_before.filter((x) => ids.includes(x.id)) : [];
      const prev = {}; M.all_before.forEach((x) => { if (ids.includes(x.id)) prev[x.id] = {unread: x.unread, starred: x.starred}; });
      M.sel.clear(); draw(); refreshBadges();
      window.HQ_UI.undoable({archive: 'Archived ', read: 'Marked read: ', unread: 'Marked unread: ', star: 'Starred '}[kind] + ids.length + ' email' + (ids.length === 1 ? '' : 's') + '.', async () => {
        await api('messages/batchModify', {method: 'POST', body: JSON.stringify({ids, addLabelIds: ops[1].filter((l) => kind !== 'read' || l === 'UNREAD'), removeLabelIds: ops[0]})});
        if (kind === 'archive') M.list = M.list.concat(gone).sort((a, b) => b.date - a.date);
        M.list.forEach((x) => { if (prev[x.id]) { x.unread = prev[x.id].unread; x.starred = prev[x.id].starred; } });
        draw(); refreshBadges();
      });
    } catch (e) { ctx.toast(e.message === 'signin' ? 'Reconnect Google first.' : e.message); }
  }
  // Update ticks + the selection bar without rebuilding the list
  function syncPicks() {
    document.querySelectorAll('#mail-root .mrow[data-id]').forEach((li) => { const on = M.sel.has(li.dataset.id); li.classList.toggle('picked', on); const c = li.querySelector('.msel'); if (c) c.checked = on; });
    if (M.fillBar) M.fillBar(); else draw();
  }
  function draw() {
    const root = $('mail-root'); if (!root || !ctx) return;
    const key = M.folder + '|' + M.view + '|' + M.q, oldList = root.querySelector('.mail-list');
    const keep = M.drawKey === key ? {list: oldList ? oldList.scrollTop : 0, win: window.scrollY} : null;
    M.drawKey = key; if (!keep) M.lastPick = null;
    if (!clientId()) { root.replaceChildren(setupPanel()); return; }
    if (!tok.get() || M.status === 'signin') { root.replaceChildren(connectPanel()); return; }
    const out = [];
    // Header: title, unread, refresh, compose
    const head = el('div', 'mail-head');
    const ht = el('div'); ht.append(el('h2', 'big', 'Mail'), el('p', 'muted small', M.me ? M.me + ' · ' + M.list.filter((m) => m.unread).length + ' unread' : 'Loading…'));
    const rf = btn(M.busy ? '…' : '↻', 'mail-icon', () => load()); rf.title = 'Refresh'; rf.setAttribute('aria-label', 'Refresh mail');
    const hb = el('div', 'mail-head-b'); hb.append(rf, btn('✎ Compose', 'primary', () => compose()));
    head.append(ht, hb); out.push(head);
    // Priority chips
    const hi = M.list.filter((m) => m.p === 'high'), lo = M.list.filter((m) => m.p === 'low');
    const pick = {important: hi, all: M.list, unread: M.list.filter((m) => m.unread), money: M.list.filter((m) => m.tags.includes('Money')), people: M.list.filter((m) => m.tags.some((t) => /Lead|Shop|VIP/.test(t))), low: lo};
    const views = [['important', '● Important'], ['all', 'All'], ['unread', 'Unread'], ['people', 'Leads & shops'], ['money', 'Money'], ['low', 'Low']];
    const chips = el('div', 'chips left mail-chips');
    views.forEach(([k, label]) => { const c = el('button', 'chip' + (M.view === k ? ' on' : '') + (k === 'important' ? ' hot' : ''), label); c.type = 'button'; c.append(el('span', 'cnt', String(pick[k].length))); c.addEventListener('click', () => { M.view = k; M.sel.clear(); draw(); }); chips.append(c); });
    // Phones hide the tick boxes until you tap Select
    const selc = el('button', 'chip mail-selchip' + (M.selMode ? ' on' : ''), M.selMode ? 'Done' : 'Select'); selc.type = 'button';
    selc.addEventListener('click', () => { M.selMode = !M.selMode; if (!M.selMode) M.sel.clear(); draw(); }); chips.append(selc);
    if (!(M.folder === 'drafts' && !M.q)) out.push(chips);
    // Folders + search
    const bar = el('div', 'mail-bar');
    const folds = el('div', 'seg');
    Object.entries(FOLDERS).forEach(([k, [label]]) => { const f = el('button', M.folder === k && !M.q ? 'on' : '', label + (k === 'drafts' && M.drafts.length ? ' · ' + M.drafts.length : '')); f.type = 'button'; f.addEventListener('click', () => { M.folder = k; M.q = ''; M.sel.clear(); M.view = k === 'inbox' ? 'important' : 'all'; load(); }); folds.append(f); });
    const search = el('input', 'mail-search'); search.type = 'search'; search.placeholder = 'Search mail'; search.title = 'Gmail search terms work too: from:, has:attachment, newer_than:7d'; search.value = M.q; search.setAttribute('aria-label', 'Search mail');
    search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { M.q = search.value.trim(); M.view = 'all'; load(); } });
    bar.append(folds, search); out.push(bar);
    if (M.err) out.push(el('p', 'msg', 'Gmail: ' + M.err));

    // List column
    const listCol = el('div', 'mail-list');
    const shown = pick[M.view] || M.list;
    const sb = el('div', 'selbar');
    M.fillBar = () => {
      const all = el('input'); all.type = 'checkbox'; all.checked = shown.length > 0 && shown.every((m) => M.sel.has(m.id)); all.setAttribute('aria-label', 'Select all');
      all.addEventListener('change', () => { shown.forEach((m) => (all.checked ? M.sel.add(m.id) : M.sel.delete(m.id))); syncPicks(); });
      const sl = el('label', 'selall'); sl.append(all, document.createTextNode(M.sel.size ? M.sel.size + ' selected' : 'Select all'));
      sb.replaceChildren(sl);
      if (M.sel.size) sb.append(btn('Archive', 'mini', () => bulk('archive')), btn('🗑 Delete', 'mini danger', () => bulk('trash')), btn('Read', 'mini', () => bulk('read')), btn('Unread', 'mini', () => bulk('unread')), btn('★', 'mini', () => bulk('star')), btn('Clear', 'mini ghost', () => { M.sel.clear(); syncPicks(); }));
      else sb.append(el('span', 'muted small selhint', 'Shift-click ticks a range'));
    };
    M.fillBar();
    const inDrafts = M.folder === 'drafts' && !M.q;
    if (!inDrafts) listCol.append(sb);
    if (!inDrafts && M.folder === 'inbox' && !M.q && M.drafts.length) {
      const hint = btn('✎ ' + M.drafts.length + (M.drafts.length === 1 ? ' draft' : ' drafts') + ' waiting in Drafts →', 'ghost mini draft-hint', () => { M.folder = 'drafts'; M.sel.clear(); draw(); });
      listCol.append(hint);
    }
    if (inDrafts) {
      listCol.append(el('p', 'mgroup', M.drafts.length ? 'Drafts · tick the ones to send, or tap one to read and edit' : 'No drafts right now.'));
      // Tick drafts, then send them together (you confirm the list first)
      [...M.dsel].forEach((id) => { if (!M.drafts.some((d) => d.id === id)) M.dsel.delete(id); });
      const dbar = el('div', 'selbar dbar');
      const fillD = () => {
        const all = el('input'); all.type = 'checkbox'; all.checked = M.dsel.size === M.drafts.length; all.setAttribute('aria-label', 'Select all drafts');
        all.addEventListener('change', () => { M.drafts.forEach((d) => (all.checked ? M.dsel.add(d.id) : M.dsel.delete(d.id))); syncD(); });
        const sl = el('label', 'selall'); sl.append(all, document.createTextNode(M.dsel.size ? M.dsel.size + ' selected' : 'Select all drafts'));
        dbar.replaceChildren(sl);
        if (M.dsel.size) dbar.append(btn('➤ Send ' + M.dsel.size, 'mini primary', sendDrafts), btn('Clear', 'mini ghost', () => { M.dsel.clear(); syncD(); }));
      };
      const dul = el('ul', 'mlist drafts');
      const syncD = () => { dul.querySelectorAll('.mrow[data-did]').forEach((li) => { const on = M.dsel.has(li.dataset.did); li.classList.toggle('picked', on); li.querySelector('.dsel').checked = on; }); fillD(); };
      M.drafts.forEach((d) => {
        const li = el('li', 'mrow' + (M.dsel.has(d.id) ? ' picked' : '')); li.dataset.did = d.id;
        const cb = el('input'); cb.type = 'checkbox'; cb.className = 'msel dsel'; cb.checked = M.dsel.has(d.id); cb.setAttribute('aria-label', 'Select draft: ' + d.subject);
        cb.addEventListener('click', () => { cb.checked ? M.dsel.add(d.id) : M.dsel.delete(d.id); syncD(); });
        const b = el('button', 'mrow-b'); b.type = 'button';
        const top = el('div', 'mrow-top'); top.append(el('span', 'tag draft', 'Draft'), el('span', 'mfrom', 'To ' + (who(d.to).name || '—')), el('span', 'mtime', U.ago(d.date)));
        b.append(top, el('div', 'msub', d.subject), el('div', 'msnip', d.snippet));
        b.addEventListener('click', () => openDraft(d)); li.append(cb, b); dul.append(li);
      });
      fillD();
      listCol.append(dbar, dul);
    }
    const ul = el('ul', 'mlist'); if (inDrafts) ul.hidden = true;
    if (!shown.length) ul.append(el('li', 'muted empty', M.status === 'ok' && !M.busy ? (M.view === 'important' ? 'Nothing important right now. Nice.' : 'Nothing here.') : 'Loading your mail…'));
    shown.forEach((m, i) => ul.append(row(m, i, shown)));
    listCol.append(ul);
    if (!inDrafts && M.view === 'important' && M.list.length > hi.length) { const more = btn('See the other ' + (M.list.length - hi.length) + ' emails', 'ghost', () => { M.view = 'all'; draw(); }); more.classList.add('wide-btn'); listCol.append(more); }

    const split = el('div', 'mail-split');
    const pane = el('div', 'mail-pane'); pane.id = 'mail-pane';
    pane.append(el('p', 'pane-empty', 'Pick a conversation.'));
    split.append(listCol, pane);
    out.push(split);

    const foot = el('p', 'muted small mail-foot'); foot.textContent = 'Important = clients, leads, shops, school, work, money and anything urgent.' + (M.loadedAt ? ' Updated ' + (U.ago(M.loadedAt) === 'now' ? 'just now.' : U.ago(M.loadedAt) + ' ago.') : '');
    const dis = el('button', 'link', 'Disconnect Google'); dis.type = 'button'; dis.addEventListener('click', disconnect);
    foot.append(' ', dis);
    out.push(foot);
    root.classList.toggle('selecting', !!M.selMode);
    root.replaceChildren(...out);
    if (M.openId && wide() && M.paneNodes && M.paneNodes.id === M.openId) pane.replaceChildren(...M.paneNodes.nodes);
    if (keep) { listCol.scrollTop = keep.list; if (Math.abs(window.scrollY - keep.win) > 2) window.scrollTo(0, keep.win); }
  }
  function disconnect() {
    const t = tok.get(); tok.clear(); M.status = 'signin'; M.list = []; M.drafts = []; M.me = null;
    try { if (t) window.google.accounts.oauth2.revoke(t); } catch (e) { /* ignore */ }
    draw(); refreshBadges(); if (window.HQ_CAL) window.HQ_CAL.redraw();
  }
  function connectPanel() {
    const p = el('div', 'panel connect');
    p.append(el('h2', '', 'Google'), el('p', '', 'Connect Google to use your Gmail and Calendar right here. It stays connected for about an hour at a time. After that, one tap reconnects.'));
    const b = btn('Connect Google', 'primary', async () => {
      b.disabled = true; b.textContent = 'Connecting…';
      try { await connect(false); M.status = 'ok'; M.err = ''; load(); if (window.HQ_CAL) window.HQ_CAL.reload(); } catch (e) { M.err = e.message; b.disabled = false; b.textContent = 'Connect Google'; draw(); }
    });
    p.append(b);
    if (M.err) p.append(el('p', 'msg', M.err));
    return p;
  }

  function setupPanel() {
    const p = el('div', 'panel setup');
    p.append(el('h2', '', 'Set up Google (one time, about 10 minutes)'));
    p.append(el('p', '', 'Google needs a free “Client ID” so HQ is allowed to ask for your Gmail and Calendar. You make it once, paste it below, and it works on your Mac and phone.'));
    const ol = el('ol', 'setup-steps');
    [
      ['Open Google Cloud', 'Go to console.cloud.google.com and sign in as ' + C.ownerEmail + '. Create a project called “HQ”.'],
      ['Turn on Gmail and Calendar', 'Search “Gmail API” in the top bar, open it and press Enable. Do the same for “Google Calendar API”.'],
      ['Consent screen', 'Go to “Google Auth Platform” (or APIs & Services → OAuth consent screen). App name: HQ. User type: External. Under Audience, add yourself (' + C.ownerEmail + ') as a test user.'],
      ['Make the Client ID', 'Clients → Create client → Web application. Under “Authorized JavaScript origins” add https://wrlanteigne.github.io and press Create.'],
      ['Paste it here', 'Copy the Client ID (it ends in .apps.googleusercontent.com) and paste it below.']
    ].forEach(([k, v]) => { const li = el('li'); li.append(el('b', '', k + '. '), document.createTextNode(v)); ol.append(li); });
    p.append(ol);
    const f = U.field('Client ID', 'cid', 'text', '', {placeholder: '1234-abc.apps.googleusercontent.com'});
    const save = btn('Save', 'primary', async () => {
      const v = f.querySelector('input').value.trim();
      if (!/\.apps\.googleusercontent\.com$/.test(v)) { ctx.toast('That doesn’t look like a Client ID. It ends in .apps.googleusercontent.com'); return; }
      await saveSetting('google_client_id', v); draw();
    });
    p.append(f, save, el('p', 'muted small', 'Google will warn that the app “isn’t verified” the first time. That’s normal for your own app: tap Continue.'));
    return p;
  }

  function refreshBadges() {
    const n = M.list.filter((m) => m.p === 'high' && m.unread).length;
    const b = document.querySelector('.tab[data-tab="mail"]');
    if (b) b.dataset.badge = n ? String(n) : '';
    if (window.HQ_EXTRAS && ctx) window.HQ_EXTRAS.inboxPanel(ctx);
  }

  window.HQ_MAIL = {
    render(c) {
      const first = !ctx; ctx = c;
      if (first && clientId() && !tok.get()) connect(true).then(() => { M.status = 'ok'; load(); }).catch(() => { M.status = 'signin'; draw(); });
      else if (first && tok.get()) load();
      draw();
    },
    compose: (o) => compose(o),
    open: (m) => openMsg(m),
    summary: () => ({ready: !!clientId(), connected: !!tok.get() && M.status === 'ok', important: M.list.filter((m) => m.p === 'high' && m.unread), drafts: M.drafts.length, loaded: M.loadedAt}),
    refresh: () => { if (tok.get()) load(); },
    google: {fetch: gfetch, ready: () => !!clientId(), connected: () => !!tok.get() && M.status !== 'signin', connectPanel: () => (clientId() ? connectPanel() : setupPanel())}
  };
  setInterval(() => { const r = window.HQ_PREFS ? +window.HQ_PREFS.get('mailRefresh') : 3; if (r && ctx && tok.get() && M.status === 'ok' && (!document.hidden || (window.HQ_PREFS && window.HQ_PREFS.get('mailNotify'))) && Date.now() - M.loadedAt > r * 60000) load(); }, 30000);
})();
