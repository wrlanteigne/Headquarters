// Private area (v148). Neutral name on screen ("Private"). Everything inside is encrypted on this device before it is
// saved (vaultcrypto.js): the server keeps only settings.vault = {meta: {v, salt, rounds, check}, entries: [{id, iv, ct}]}.
// The date of each entry is inside the encrypted part too. The key lives in this closure only, is not extractable,
// and is dropped on Lock, after 5 minutes without a tap, when the page is hidden for 5 minutes, and on reload.
// Nothing here reaches reminders, the queue, logs, the profile, Today or any scheduled job.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const C = () => window.HQ_VAULTCRYPTO;
  const IDLE = 5 * 60 * 1000;
  let ctx = null, key = null, items = null, timer = null, hiddenAt = 0, busy = false, msg = '', sheetOpen = null;

  const row = () => ((ctx && ctx.D.settings) || []).find((s) => s.key === 'vault');
  const meta = () => { const r = row(); return r && r.value && r.value.meta; };
  const today = () => window.HQ_CALC.ymd(new Date());
  // Locking also closes any open sheet, so no decrypted text stays on screen
  function lock() { key = null; items = null; clearTimeout(timer); window.HQ_PRIVATE_MODE = false; if (sheetOpen) { try { sheetOpen.close(); } catch (e) { /* gone */ } sheetOpen = null; } draw(); }
  function poke() { if (!key) return; clearTimeout(timer); timer = setTimeout(lock, IDLE); }
  document.addEventListener('pointerdown', poke, true); document.addEventListener('keydown', poke, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now(); else if (key && Date.now() - hiddenAt > IDLE) lock();
  });

  // Change entries against the server's latest copy (not this page's), so another device's new entries survive
  async function change(fn) {
    const {data, error} = await ctx.sb.from('settings').select('value').eq('user_id', ctx.user.id).eq('key', 'vault').maybeSingle();
    if (error) { ctx.toast('Not saved: ' + error.message); return false; }
    const cur = (data && data.value) || row().value;
    return put({meta: cur.meta, entries: fn(cur.entries || [])});
  }
  async function put(value) {
    const r = row(), before = r ? r.value : null;
    if (r) r.value = value; else ctx.D.settings.push({key: 'vault', value});
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'vault', value}, {onConflict: 'user_id,key'});
    if (error) { const rr = row(); if (rr) rr.value = before; ctx.toast('Not saved: ' + error.message); return false; }
    return true;
  }
  async function decryptAll() {
    const out = [];
    for (const e of ((row().value.entries) || [])) { try { out.push(Object.assign({id: e.id}, await C().open(key, e, e.id))); } catch (x) { out.push({id: e.id, bad: true}); } }
    items = out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }

  // ---------- states ----------
  function intro() {
    const w = el('div', 'vt-box');
    w.append(el('p', 'pw-p', 'A locked space for anything you want to track that nobody else should see. It’s encrypted on this device with a passphrase only you know, before anything is saved.'));
    const ul = el('ul', 'fd-sw');
    ['HQ never stores the passphrase. If you forget it, what’s inside can’t be recovered by anyone, including you or Claude. You can only delete it and start again.',
     'Nothing from here is used in reminders, Today, the profile or anywhere else.',
     'It locks itself after 5 minutes without a tap.'].forEach((t) => ul.append(el('li', '', t)));
    w.append(ul, btn('Set up', 'btn primary', setup));
    return w;
  }
  function passInputs(confirm) {
    const f = el('div', 'vt-f');
    const mk = (ph, name) => { const i = el('input', 'vt-in'); i.type = 'password'; i.placeholder = ph; i.name = name; i.autocomplete = name === 'p' && !confirm ? 'current-password' : 'new-password'; i.setAttribute('autocapitalize', 'off'); return i; };
    f.append(mk('Passphrase', 'p')); if (confirm) f.append(mk('Same passphrase again', 'p2'));
    return f;
  }
  function setup() {
    const U = window.HQ_UI, w = el('div');
    w.append(el('p', 'pw-sub', 'At least 12 characters. Four or five random words are strong and easy to type. Don’t reuse a password from anywhere else. Write it down somewhere safe offline: it can’t be reset.'), passInputs(true));
    const err = el('p', 'ex-check'); w.append(err);
    let sh; sh = U.sheet('Choose a passphrase', w, {actions: [btn('Create', 'btn primary', async () => {
      const p = w.querySelector('[name=p]').value, p2 = w.querySelector('[name=p2]').value;
      if (p.length < 12) { err.textContent = 'Use at least 12 characters.'; return; }
      if (p !== p2) { err.textContent = 'The two don’t match.'; return; }
      err.textContent = 'Setting up…';
      const made = await C().create(p);
      if (!(await put({meta: made.meta, entries: []}))) { err.textContent = 'Not saved.'; return; }
      key = made.key; items = []; poke(); sh.close(); draw();
    })]});
  }
  function locked() {
    const w = el('div', 'vt-box'), f = passInputs(false), err = el('p', 'ex-check', msg); msg = '';
    // v159: decrypted entries never share the page with an outside script. Google's sign-in script is the only one HQ
    // loads; if it's already on this page, offer a fresh page without it (?private=1 keeps it from loading at all).
    const gsi = !!(window.google && window.google.accounts);
    const go = async () => {
      if (busy) return; const p = f.querySelector('input').value; if (!p) return;
      busy = true; err.textContent = 'Unlocking…';
      const k = await C().unlock(p, meta()); busy = false;
      if (!k) { err.textContent = 'That passphrase doesn’t open it.'; f.querySelector('input').value = ''; return; }
      key = k; window.HQ_PRIVATE_MODE = true; await decryptAll(); poke();
      // Life doesn't redraw while a field in it has focus (v154): let go of the passphrase box first, or Enter would leave the old screen up
      try { if (document.activeElement) document.activeElement.blur(); } catch (e) { /* none */ }
      draw();
    };
    f.querySelector('input').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    w.append(el('p', 'pw-p', 'Locked.'));
    if (gsi && !window.HQ_PRIVATE_MODE) {
      const iso = el('div', 'vt-iso');
      iso.append(el('p', 'lo-meta', 'Google’s sign-in script (for Mail and Calendar) is loaded on this page. For the most privacy, open Private on a fresh page without it.'),
        btn('Reopen without Google', 'btn', () => { location.href = location.pathname + '?private=1'; }));
      w.append(iso);
    }
    w.append(f, err);
    const ft = el('div', 'pw-f'); ft.append(btn('Unlock', 'btn primary', go), btn('Delete everything', 'link', wipe)); w.append(ft);
    return w;
  }
  function stats() {
    const ok = items.filter((x) => !x.bad && x.date);
    const days = [...new Set(ok.map((x) => x.date))].sort();
    const slips = ok.filter((x) => x.acted === true).map((x) => x.date).sort();
    const since = slips.length ? slips[slips.length - 1] : (days[0] || null);
    const streak = since ? Math.round((Date.parse(today() + 'T12:00:00') - Date.parse(since + 'T12:00:00')) / 864e5) : 0;
    return {acted: slips.length > 0, entries: ok.length, since, streak: Math.max(0, streak), last30: ok.filter((x) => x.date >= window.HQ_CALC.ymd(new Date(Date.now() - 30 * 864e5)) && x.acted === true).length};
  }
  function open() {
    const w = el('div', 'vt-box'), s = stats();
    const top = el('div', 'pw-f'); top.append(btn('Add an entry', 'btn primary', () => entry(null)), btn('Lock', 'btn', lock)); w.append(top);
    if (s.entries) {
      const g = el('div', 'pw-stats');
      [[s.since ? s.streak + (s.streak === 1 ? ' day' : ' days') : '–', s.acted ? 'since the last time you acted on it' : 'since your first entry, without acting on it'], [String(s.last30), 'times in the last 30 days'], [String(s.entries), 'entries']].forEach(([v, l]) => { const b = el('div', 'pw-nb'); b.append(el('b', '', v), el('span', '', l)); g.append(b); });
      w.append(g, el('p', 'pw-sub', 'Counted only from what you entered. Days you didn’t write anything are unknown, not counted as good or bad.'));
      const ul = el('ul', 'nt-list');
      items.slice(0, 20).forEach((x) => {
        const li = el('li');
        if (x.bad) { li.append(el('span', 'nt-n', 'One entry couldn’t be opened (changed or damaged).')); ul.append(li); return; }
        li.append(el('span', 'nt-t', x.date), el('span', 'nt-n', [x.urge != null ? 'urge ' + x.urge + '/5' : '', x.acted === true ? 'acted on it' : x.acted === false ? 'didn’t act' : '', x.trigger || '', x.note || ''].filter(Boolean).join(' · ')));
        const e = btn('Edit', 'link', () => entry(x)); li.append(e); ul.append(li);
      });
      w.append(ul);
    } else w.append(el('p', 'pw-sub', 'Nothing here yet. An entry takes 20 seconds: how strong the urge was, whether you acted on it, what set it off.'));
    const ft = el('div', 'pw-f'); ft.append(btn('Delete everything', 'link', wipe)); w.append(ft);
    return w;
  }
  function entry(x) {
    const U = window.HQ_UI, w = el('div', 'pw-sheet'), d = {urge: x ? x.urge : null, acted: x ? x.acted : null};
    w.append(U.field('Date', 'date', 'date', x ? x.date : today()));
    const chips = (q, k, opts) => { w.append(el('p', 'pw-q', q)); const h = el('div'); w.append(h); const paint = () => { const c = el('div', 'pw-chips'); opts.forEach(([v, l]) => { const b = btn(l, 'pw-chip', () => { d[k] = d[k] === v ? null : v; paint(); }); b.setAttribute('aria-pressed', String(d[k] === v)); c.append(b); }); h.replaceChildren(c); }; paint(); };
    chips('How strong was the urge?', 'urge', [[0, 'None'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]);
    chips('Did you act on it?', 'acted', [[false, 'No'], [true, 'Yes']]);
    w.append(U.field('What set it off? (optional)', 'trigger', 'text', x ? x.trigger || '' : ''), U.field('Anything else (optional)', 'note', 'textarea', x ? x.note || '' : '', {rows: 2}));
    const acts = [btn('Save', 'btn primary', async () => {
      if (!key) { sh.close(); return; }
      const v = U.values(w), rec = {date: v.date || today(), urge: d.urge, acted: d.acted, trigger: v.trigger || null, note: v.note || null};
      const id = x ? x.id : Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
      const box = await C().seal(key, rec, id);
      if (await change((es) => es.filter((e) => e.id !== id).concat([Object.assign({id}, box)]))) { await decryptAll(); sh.close(); draw(); ctx.toast('Saved privately.'); }
    })];
    if (x) acts.unshift(btn('Delete entry', 'link', async () => {
      if (await change((es) => es.filter((e) => e.id !== x.id))) { await decryptAll(); sh.close(); draw(); }
    }));
    let sh; sh = U.sheet(x ? 'Edit entry' : 'New entry', w, {actions: acts}); sheetOpen = sh;
  }
  function wipe() {
    const U = window.HQ_UI, w = el('div');
    w.append(el('p', 'pw-p', 'This deletes the private area and every entry in it from HQ’s database now. It can’t be undone.'),
      el('p', 'pw-sub', 'Copies: Supabase’s free plan has no backups you can restore, but Supabase may keep its own daily copies for up to about 7 days. Those, and the copy saved on your other devices until HQ next loads there, hold only the encrypted data, unreadable without your passphrase.'),
      U.field('Type delete to confirm', 'c', 'text', ''));
    let sh; sh = U.sheet('Delete everything private', w, {actions: [btn('Delete', 'btn danger', async () => {
      if (U.values(w).c.toLowerCase() !== 'delete') return;
      const {error} = await ctx.sb.from('settings').delete().eq('user_id', ctx.user.id).eq('key', 'vault');
      if (error) { ctx.toast('Not deleted: ' + error.message); return; }
      ctx.D.settings = ctx.D.settings.filter((s) => s.key !== 'vault');
      // The device copy of the data (hq_snap) also held the encrypted entries: drop them from it now
      try { const sn = JSON.parse(localStorage.getItem('hq_snap')); if (sn && sn.d && sn.d.settings) { sn.d.settings = sn.d.settings.filter((s) => s.key !== 'vault'); localStorage.setItem('hq_snap', JSON.stringify(sn)); } else if (sn) localStorage.removeItem('hq_snap'); } catch (e) { try { localStorage.removeItem('hq_snap'); } catch (x) { /* none */ } }
      sh.close(); lock(); ctx.toast('Deleted.');
    })]});
  }

  function panel() {
    const w = el('section', 'pw-sec vt');
    const h = el('div', 'pw-h'); h.append(el('h3', 'pw-h3', 'Private')); w.append(h);
    if (!crypto || !crypto.subtle) { w.append(el('p', 'pw-sub', 'This browser can’t encrypt here. Open HQ over https.')); return w; }
    w.append(!meta() ? intro() : !C().sound(meta()) ? (() => { const d = el('div', 'vt-box'); d.append(el('p', 'ex-check', 'This private area was made by an older version or was changed on the server, so HQ won’t open it.'), btn('Delete it and start again', 'link', wipe)); return d; })() : key && items ? open() : locked());
    return w;
  }
  function draw() { if (window.HQ_LIFE && window.HQ_LIFE.redraw) window.HQ_LIFE.redraw(); }
  window.HQ_VAULT = {render(c) { ctx = c; if (key && !meta()) lock(); }, panel: () => (ctx ? panel() : el('div')), lock};
})();
