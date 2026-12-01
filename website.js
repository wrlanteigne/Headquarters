// HQ: Website tab — everything about clearformstudio.ca in one place
(function () {
  'use strict';
  let ctx = null;
  const $ = (id) => document.getElementById(id);
  const el = (...a) => window.HQ_UI.el(...a);
  const btn = (...a) => window.HQ_UI.btn(...a);
  const SITE = 'https://clearformstudio.ca';
  const PLANS = [
    ['Grow', '$500/mo + $2,500 setup', 'Up to 10 pages, managed Google profile. Recommended.'],
    ['Launch', '$300/mo + $1,500 setup', 'Up to 5 pages, hosting and changes.'],
    ['Own it', '$6,000 once', 'Up to 5 pages, handed over, no monthly. Later changes quoted.']
  ];
  const PAGES = [
    ['Homepage', SITE + '/', 'What customers see first'],
    ['Sample: Cedarline Landscaping', SITE + '/samples/cedarline-landscaping/', 'Landscaping demo'],
    ['Sample: Tidewater Plumbing', SITE + '/samples/tidewater-plumbing/', 'Plumbing / emergency demo'],
    ['Sample: Granite Coat Painting', SITE + '/samples/granite-coat-painting/', 'Painting demo'],
    ['Old homepage (backup)', SITE + '/backup-a/', 'Hidden from Google. Ask Claude to switch back if you want it.']
  ];
  const TOOLS = [
    ['Cloudflare', 'https://dash.cloudflare.com/', 'Hosting, domain, visitor stats'],
    ['GitHub', 'https://github.com/wrlanteigne?tab=repositories', 'The site’s code (every change publishes)'],
    ['Search Console', 'https://search.google.com/search-console', 'How you show up on Google'],
    ['Speed test', 'https://pagespeed.web.dev/analysis?url=' + encodeURIComponent(SITE + '/'), 'Is the site fast on phones?'],
    ['Stripe', 'https://dashboard.stripe.com/', 'Client payments'],
    ['Facebook page', 'https://business.facebook.com/', 'Clearform Studio page'],
    ['Business email', 'https://mail.google.com/mail/u/0/#search/to%3Awilliam%40clearformstudio.ca', 'Mail sent to william@clearformstudio.ca']
  ];
  const S = {up: null, ms: 0, checkedAt: 0, req: null, reqAt: 0, reqErr: ''};

  const link = (label, href, cls) => { const a = el('a', cls || '', label); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const ago = (d) => { const s = (Date.now() - d) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };

  async function ping(force) {
    if (!force && Date.now() - S.checkedAt < 5 * 60e3) return;
    S.checkedAt = Date.now();
    const t0 = performance.now();
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
      await fetch(SITE + '/robots.txt?hq=' + Date.now(), {mode: 'no-cors', cache: 'no-store', signal: ctl.signal});
      clearTimeout(tm); S.up = true; S.ms = Math.round(performance.now() - t0);
    } catch (e) { S.up = navigator.onLine ? false : null; }
    draw();
  }

  async function loadRequests(force) {
    const G = window.HQ_MAIL && window.HQ_MAIL.google;
    if (!G || !G.connected()) { S.req = null; S.reqErr = 'connect'; return; }
    if (!force && S.req && Date.now() - S.reqAt < 10 * 60e3) return;
    S.reqAt = Date.now();
    try {
      const API = 'https://gmail.googleapis.com/gmail/v1/users/me/';
      const q = encodeURIComponent('(subject:"preview request" OR from:formsubmit.co) newer_than:90d');
      const list = await G.fetch(API + 'messages?maxResults=15&q=' + q);
      const ids = (list.messages || []).map((m) => m.id);
      const msgs = await Promise.all(ids.map((id) => G.fetch(API + 'messages/' + id + '?format=metadata&metadataHeaders=Subject&metadataHeaders=Date').catch(() => null)));
      S.req = msgs.filter(Boolean).map((m) => {
        const sn = (m.snippet || '').replace(/^.*?had to say:?\s*/i, '').replace(/&#39;/g, '’').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
        const pick = (k) => { const r = new RegExp(k + '\\s*:?\\s*(.+?)(?=\\s+(name|business|contact|phone|email|message)\\s*:?\\s|$)', 'i').exec(sn); return r ? r[1].trim() : ''; };
        return {id: m.id, thread: m.threadId, date: new Date(+m.internalDate), name: pick('name'), business: pick('business'), contact: pick('contact'), snippet: sn};
      });
      S.reqErr = '';
    } catch (e) { S.reqErr = e.message === 'signin' ? 'connect' : e.message; }
    draw();
  }

  function panel(title, sub) { const p = el('div', 'panel'); const h = el('div', 'panel-h'); h.append(el('h2', '', title)); if (sub) h.append(typeof sub === 'string' ? el('span', 'muted small', sub) : sub); p.append(h); return p; }

  function draw() {
    const root = $('website-root'); if (!root || !ctx) return;
    const D = ctx.D;
    // 1. Status
    const top = el('div', 'panel ws-hero');
    const st = el('div', 'ws-status');
    const dot = el('span', 'ws-dot ' + (S.up === true ? 'up' : S.up === false ? 'down' : ''));
    st.append(dot, el('div', '', ''));
    st.lastChild.append(el('b', '', 'clearformstudio.ca'), el('span', 'muted small', S.up === true ? 'Online · answered in ' + S.ms + ' ms · checked ' + ago(S.checkedAt) : S.up === false ? 'Not answering right now. Check Cloudflare.' : 'Checking…'));
    const acts = el('div', 'ws-acts');
    acts.append(link('Open site ↗', SITE + '/', 'btn primary'), btn('Check again', '', () => { S.up = null; draw(); ping(true); }));
    top.append(st, acts);

    // 2. Preview requests
    const rq = panel('Free preview requests', 'from your site’s form, last 90 days');
    if (S.reqErr === 'connect') { rq.append(el('p', 'muted small', 'Connect Gmail (Mail tab) to see requests from your site here.')); }
    else if (S.reqErr) rq.append(el('p', 'muted small', 'Couldn’t check Gmail: ' + S.reqErr));
    else if (!S.req) rq.append(el('p', 'muted small', 'Checking Gmail…'));
    else if (!S.req.length) rq.append(el('p', 'muted small', 'No requests yet. When someone fills in the form on your site, it shows up here and Claude builds them a preview.'));
    else {
      const ul = el('ul', 'items ws-req');
      S.req.forEach((r) => {
        const li = el('li', '');
        const l = el('div', 'pay-l');
        l.append(el('b', '', r.business || r.name || (r.snippet ? r.snippet.slice(0, 70) + (r.snippet.length > 70 ? '…' : '') : 'Preview request')), el('span', 'muted small', [r.name && r.business ? r.name : '', r.contact, r.date.toLocaleDateString('en-CA', {month: 'short', day: 'numeric'})].filter(Boolean).join(' · ')));
        if (/test/i.test(r.snippet)) l.append(el('span', 'small muted', 'Test submission'));
        li.append(l, link('Open email', 'https://mail.google.com/mail/u/0/#all/' + r.thread, 'btn mini'));
        ul.append(li);
      });
      rq.append(ul);
    }

    // 3. Previews & client sites
    const live = panel('Previews & client sites');
    const rows = [];
    (D.clients || []).filter((c) => c.site_url).forEach((c) => rows.push([c.business, c.site_url, 'Client · ' + (c.plan || '') + (c.status ? ' · ' + c.status : '')]));
    (D.leads || []).filter((l) => l.preview_url).forEach((l) => rows.push([l.business, l.preview_url, 'Preview · ' + ({new: 'to call', contacted: 'called', replied: 'interested', preview: 'preview sent', signed: 'signed', lost: 'not now'}[l.stage] || l.stage)]));
    if (!rows.length) live.append(el('p', 'muted small', 'No previews yet. Previews Claude builds live at clearformstudio.ca/previews/<name>/. Paste a preview link into a company in Businesses → Clearform Studio → Clients & leads (“Preview link”) and it shows here.'));
    else { const ul = el('ul', 'items ws-links'); rows.forEach(([n, u, s]) => { const li = el('li', ''); const l = el('div', 'pay-l'); l.append(el('b', '', n), el('span', 'muted small', s)); li.append(l, link('Open ↗', u, 'btn mini')); ul.append(li); }); live.append(ul); }

    // 4. Your pages
    const pages = panel('Your pages');
    const pl = el('ul', 'items ws-links');
    PAGES.forEach(([n, u, s]) => { const li = el('li', ''); const l = el('div', 'pay-l'); l.append(el('b', '', n), el('span', 'muted small', s)); li.append(l, link('Open ↗', u, 'btn mini')); pl.append(li); });
    pages.append(pl);

    // 5. Prices on the site
    const pr = panel('Prices on your site', 'CAD + GST · monthly plans: 30 days’ notice');
    const cards = el('div', 'cards');
    PLANS.forEach(([n, p, d]) => { const c = el('div', 'card'); c.append(el('div', 'k', n), el('div', 'v ws-price', p), el('div', 'n', d)); cards.append(c); });
    pr.append(cards, el('p', 'muted small', 'Want to change a price? Ask Claude: it updates the site and HQ together.'));

    // 6. To-dos
    const td = panel('Website to-dos');
    const todos = (() => { const r = (D.settings || []).find((x) => x.key === 'site_todos'); return r && Array.isArray(r.value) ? r.value : []; })();
    const saveTodos = async (list, msg, prev) => {
      let r = (D.settings || []).find((x) => x.key === 'site_todos'); if (!r) { r = {key: 'site_todos', value: []}; D.settings.push(r); }
      r.value = list; draw();
      await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'site_todos', value: list}, {onConflict: 'user_id,key'});
      if (msg) window.HQ_UI.undoable(msg, async () => { r.value = prev; draw(); await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'site_todos', value: prev}, {onConflict: 'user_id,key'}); });
    };
    const f = el('form', 'idea-add'); const inp = el('input', 'mini-search'); inp.placeholder = 'Add something the site needs (photos, new page, fix a typo…)'; inp.setAttribute('aria-label', 'New website to-do');
    f.append(inp, btn('Add', 'primary'));
    f.addEventListener('submit', (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; saveTodos(todos.concat([{t: v, done: false}])); });
    const tl = el('ul', 'items ws-todo');
    if (!todos.length) tl.append(el('li', 'muted small', 'Nothing on the list.'));
    todos.forEach((x, i) => {
      const li = el('li', x.done ? 'done' : '');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!x.done; cb.setAttribute('aria-label', x.t);
      cb.addEventListener('change', () => { const prev = todos.map((y) => Object.assign({}, y)); const next = todos.map((y, j) => (j === i ? Object.assign({}, y, {done: cb.checked}) : y)); saveTodos(next, cb.checked ? 'Done: ' + x.t : null, prev); });
      const del = btn('✕', 'mini ghost', () => { const prev = todos.slice(); saveTodos(todos.filter((_, j) => j !== i), 'Removed “' + x.t + '”.', prev); }); del.setAttribute('aria-label', 'Remove');
      li.append(cb, el('span', '', x.t), del); tl.append(li);
    });
    td.append(f, tl);

    // 7. Tools
    const tools = panel('Tools & logins');
    const tg = el('div', 'ws-tools');
    TOOLS.forEach(([n, u, s]) => { const a = link('', u, 'ws-tool'); a.append(el('b', '', n + ' ↗'), el('span', 'muted small', s)); tg.append(a); });
    tools.append(tg);

    // Visitor stats panel lives here too (filled by tabs.js)
    const vis = $('site-visitors');
    const col1 = el('div', 'ws-col'), col2 = el('div', 'ws-col');
    col1.append(rq, live, td); col2.append(pages, pr, tools);
    const grid = el('div', 'ws-grid'); grid.append(col1, col2);
    root.replaceChildren(top, ...(vis ? [vis] : []), grid);
  }

  function render(c) {
    ctx = c;
    draw();
    if (document.body.dataset.view === 'website') { ping(); loadRequests(); }
  }
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('.tab[data-tab="website"]'); if (t && ctx) setTimeout(() => { ping(); loadRequests(); }, 50); });
  window.HQ_WEBSITE = {render, draw};
})();
