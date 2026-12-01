// Businesses tab: each business on its own page so nothing mixes.
// Clearform Studio (websites for trades) and ClearformSheets (Etsy templates), plus an overview
// that shows them side by side with shared costs kept separate.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (...a) => window.HQ_UI.el(...a);
  const btn = (...a) => window.HQ_UI.btn(...a);
  const money = (n, dp) => ((+n || 0) < 0 ? '−$' : '$') + Math.abs(+n || 0).toLocaleString('en-CA', {minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0});
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const thisMonth = () => ymd(new Date()).slice(0, 7);
  const nice = (s) => new Date(String(s).slice(0, 10) + 'T12:00').toLocaleDateString('en-CA', {month: 'short', day: 'numeric'});
  const go = (tab) => { const b = document.querySelector('.tab[data-tab="' + tab + '"]'); if (b) b.click(); };
  const countUp = (node, v, fmt) => { if (window.HQ_DECK) window.HQ_DECK.countUp(node, v, fmt, 900); else node.textContent = fmt(v); };

  const BIZ = {
    studio: {
      name: 'Clearform Studio', what: 'Websites for trades, Hope to Pemberton', color: '#22D3EE', glyph: '◆',
      link: ['clearformstudio.ca', 'https://clearformstudio.ca'],
      income: (r) => /website|build|hosting|care plan|clearform studio/i.test(r.source || ''),
      area: (a) => /clearform studio|clients?|leads?|website|sales|preview/i.test(a || ''),
      autos: [['Overnight crew', 'Every night · 1:13 am', 'Researches leads, builds preview sites, lines up your calls'], ['Morning HQ refresh', 'Every day · 5:37 am', 'Stripe payments, client pay status, Gmail replies']]
    },
    sheets: {
      name: 'ClearformSheets', what: 'Canadian Google Sheets templates on Etsy', color: '#34D399', glyph: '▦',
      link: ['clearformsheets.etsy.com', 'https://clearformsheets.etsy.com'],
      income: (r) => /etsy|template|sheets/i.test(r.source || ''),
      area: (a) => /etsy|clearformsheets|pinterest|shop|template/i.test(a || ''),
      autos: [['ClearformSheets shop check', 'Every day · 9:47 am', 'Etsy + Pinterest stats, fixes, new pins. Needs your Mac awake'], ['Morning HQ refresh', 'Every day · 5:37 am', 'Copies shop numbers into HQ']]
    },
    rebateguard: {
      name: 'RebateGuard', what: 'Checks BC heat pump rebate claims before contractors submit them', color: '#F59E0B', glyph: '✓',
      link: ['rebateguard.ca', 'https://rebateguard-wrlanteigne.vercel.app'],
      income: (r) => /rebate/i.test(r.source || ''),
      area: (a) => /rebate/i.test(a || ''),
      autos: []
    }
  };
  const ORDER = ['studio', 'sheets', 'rebateguard'];
  let view = (() => { try { return localStorage.getItem('hq_biz') || 'all'; } catch (e) { return 'all'; } })();
  let sub = (() => { try { return localStorage.getItem('hq_biz_sub') || 'home'; } catch (e) { return 'home'; } })();
  let last = null;
  const setSub = (v, ctx) => { sub = v; try { localStorage.setItem('hq_biz_sub', v); } catch (e) { /* ignore */ } render(ctx); window.scrollTo({top: 0, behavior: 'smooth'}); };
  const setView = (v, ctx) => { view = v; try { localStorage.setItem('hq_biz', v); } catch (e) { /* ignore */ } render(ctx); window.scrollTo({top: 0, behavior: 'smooth'}); };

  // ---------- Numbers per business ----------
  function costsFor(D, k) {
    const m = thisMonth();
    return (D.costs || []).filter((c) => (c.business || 'shared') === k && (!c.once_month || c.once_month === m));
  }
  function stats(D, k) {
    const B = BIZ[k], m = thisMonth();
    const inc = (D.income || []).filter(B.income);
    const made = inc.filter((r) => r.month === m).reduce((t, r) => t + (+r.amount_cad || 0), 0);
    const costs = costsFor(D, k), cost = costs.reduce((t, c) => t + (+c.monthly || 0), 0);
    const months = []; const d = new Date(); d.setDate(1);
    for (let i = 5; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); const key = ymd(x).slice(0, 7); months.push({key, label: x.toLocaleDateString('en-CA', {month: 'short'}), v: inc.filter((r) => r.month === key).reduce((t, r) => t + (+r.amount_cad || 0), 0)}); }
    const allTime = inc.reduce((t, r) => t + (+r.amount_cad || 0), 0);
    const needs = (D.attention || []).filter((a) => a.status === 'open' && B.area(a.area));
    return {made, cost, profit: made - cost, costs, months, allTime, needs};
  }

  // ---------- To-dos: auto-updated ----------
  // Metrics HQ can measure itself; a to-do with a metric ticks off on its own when (now - base) >= target.
  function metric(D, m) {
    const L = (b) => (D.leads || []).filter((l) => (l.biz || 'studio') === b);
    const C = (b) => (D.clients || []).filter((c) => (c.biz || 'studio') === b && !/cancel|lost|ended/i.test(c.status || ''));
    switch (m) {
      case 'studio_contacted': return L('studio').filter((l) => l.stage && l.stage !== 'new').length;
      case 'studio_interested': return L('studio').filter((l) => ['replied', 'preview', 'signed'].includes(l.stage)).length;
      case 'studio_previews_sent': return L('studio').filter((l) => ['preview', 'signed'].includes(l.stage)).length;
      case 'studio_clients': return C('studio').length;
      case 'rg_contacted': return L('rebateguard').filter((l) => l.stage && l.stage !== 'new').length;
      case 'rg_requests': return (D.rgreq || []).length;
      case 'rg_paying': return C('rebateguard').length;
      case 'sheets_orders': { const e = (D.etsy || [])[0]; return e && e.orders_month != null ? +e.orders_month : 0; }
      default: return null;
    }
  }
  const ageDays = (t) => Math.floor((Date.now() - new Date(t.created_at)) / 864e5);
  async function setTodo(ctx, t, patch, msg, undo) {
    Object.assign(t, patch); render(ctx); if (window.HQ_WEBSITE && document.body.dataset.view === 'website') window.HQ_WEBSITE.draw();
    const {error} = await ctx.sb.from('biz_todos').update(patch).eq('id', t.id);
    if (error) { ctx.toast('Not saved: ' + error.message); return; }
    if (msg && window.HQ_UI.undoable) window.HQ_UI.undoable(msg, () => setTodo(ctx, t, undo));
  }
  function autoTick(ctx) {
    (ctx.D.todos || []).forEach((t) => {
      if (t.status !== 'open' || !t.metric || !t.target || t._auto) return;
      const now = metric(ctx.D, t.metric); if (now == null) return;
      if (now - (+t.base || 0) >= t.target) { t._auto = 1; setTodo(ctx, t, {status: 'done', done_at: new Date().toISOString(), evidence: 'Reached ' + t.target + ' (ticked by HQ)'}); if (ctx.toast) ctx.toast('✓ Done: ' + t.text); }
    });
  }
  function todoPanel(ctx, k) {
    const D = ctx.D, all = (D.todos || []).filter((t) => t.biz === k);
    const open = all.filter((t) => t.status === 'open').sort((a, b) => (a.sort ?? 100) - (b.sort ?? 100) || (a.created_at < b.created_at ? -1 : 1));
    const recent = all.filter((t) => t.status === 'done' && t.done_at && Date.now() - new Date(t.done_at) < 14 * 864e5).sort((a, b) => (a.done_at < b.done_at ? 1 : -1));
    const ul = el('ul', 'td-list');
    open.forEach((t, i) => {
      const li = el('li', 'td' + (i === 0 ? ' first' : '')); li.style.setProperty('--i', i);
      const cb = el('input'); cb.type = 'checkbox'; cb.setAttribute('aria-label', 'Done: ' + t.text);
      cb.addEventListener('change', () => setTodo(ctx, t, {status: 'done', done_at: new Date().toISOString(), evidence: 'Ticked by you'}, 'Done: ' + t.text.slice(0, 40), {status: 'open', done_at: null, evidence: null}));
      const body = el('div', 'td-b');
      const top = el('div', 'td-t'); top.append(el('b', '', t.text));
      const age = ageDays(t);
      if (t.source === 'auto') top.append(el('span', 'td-ai', '✦'));
      if (age >= 4) top.append(el('span', 'td-stuck', age + ' days · stuck? break it down or skip'));
      body.append(top);
      if (t.why) body.append(el('span', 'muted small', t.why));
      if (t.metric && t.target) {
        const now = metric(D, t.metric); const got = Math.max(0, Math.min(t.target, (now ?? 0) - (+t.base || 0)));
        const bar = el('div', 'td-bar'); const f = el('i'); f.style.width = Math.round(got / t.target * 100) + '%'; bar.append(f);
        const p = el('div', 'td-prog'); p.append(bar, el('span', 'small', got + '/' + t.target)); body.append(p);
      }
      const skip = el('button', 'td-x', '×'); skip.type = 'button'; skip.title = 'Skip this (it won’t come back)';
      skip.addEventListener('click', () => setTodo(ctx, t, {status: 'skipped', done_at: new Date().toISOString(), evidence: 'Skipped by you'}, 'Skipped: ' + t.text.slice(0, 40), {status: 'open', done_at: null, evidence: null}));
      li.append(cb, body, skip); ul.append(li);
    });
    if (!open.length) ul.append(el('li', 'td-empty muted small', 'All clear. Tomorrow morning’s refresh adds the next step.'));
    // Add your own
    const add = el('form', 'td-add'); const inp = el('input'); inp.placeholder = 'Add a to-do for ' + BIZ[k].name; inp.setAttribute('aria-label', 'New to-do');
    add.append(inp, (() => { const b = el('button', 'btn mini', 'Add'); b.type = 'submit'; return b; })());
    add.addEventListener('submit', async (e) => {
      e.preventDefault(); const text = inp.value.trim(); if (!text) return; inp.value = '';
      const row = {user_id: ctx.user.id, biz: k, text, source: 'me', sort: 50};
      const {data, error} = await ctx.sb.from('biz_todos').insert(row).select().single();
      if (error) { ctx.toast('Not saved: ' + error.message); return; }
      D.todos = (D.todos || []).concat(data); render(ctx); if (window.HQ_WEBSITE && document.body.dataset.view === 'website') window.HQ_WEBSITE.draw();
    });
    const kids = [ul, add];
    if (recent.length) {
      const d = el('details', 'td-done'); d.append(el('summary', '', 'Done lately · ' + recent.length));
      const dl = el('ul', 'bz-list'); recent.slice(0, 8).forEach((t) => dl.append(row(t.text, [t.evidence, nice(t.done_at)].filter(Boolean).join(' · '), '✓'))); d.append(dl); kids.push(d);
    }
    const p = panel('To-do · updates itself', open.length + ' open', ...kids); p.classList.add('td-panel'); p.style.setProperty('--bz', BIZ[k].color);
    return p;
  }

  // ---------- Small building blocks ----------
  const kpi = (k, v, fmt, sub, hot) => { const c = el('div', 'bz-kpi' + (hot ? ' hot' : '')); const b = el('b', '', '—'); c.append(el('span', 'bz-k', k), b, el('span', 'bz-s', sub || '')); if (v == null) b.textContent = '—'; else countUp(b, v, fmt || ((x) => money(x))); return c; };
  function bars(months, color) {
    const max = Math.max(1, ...months.map((x) => x.v));
    const w = el('div', 'bz-bars');
    months.forEach((x, i) => { const col = el('div', 'bz-bar' + (i === months.length - 1 ? ' now' : '')); const f = el('i'); f.style.setProperty('--h', Math.max(2, Math.round(x.v / max * 100)) + '%'); f.style.background = color; f.title = x.label + ': ' + money(x.v); col.append(el('span', 'bz-bv', x.v ? money(x.v) : ''), f, el('span', 'bz-bl', x.label)); w.append(col); });
    return w;
  }
  function panel(title, right, ...kids) { const p = el('div', 'panel bz-panel'); const h = el('div', 'panel-h'); h.append(el('h2', '', title)); if (right) h.append(typeof right === 'string' ? el('span', 'muted small', right) : right); p.append(h, ...kids.filter(Boolean)); return p; }
  function list(rows, empty) { if (!rows.length) return el('p', 'muted small', empty); const ul = el('ul', 'bz-list'); rows.forEach((r) => ul.append(r)); return ul; }
  function row(main, sub, right) { const li = el('li'); const l = el('div', 'bz-row-l'); l.append(el('b', '', main)); if (sub) l.append(el('span', 'muted small', sub)); li.append(l); if (right) li.append(typeof right === 'string' ? el('span', 'bz-row-r', right) : right); return li; }
  function costPanel(s, k) {
    return panel('Costs', money(s.cost, 2) + '/mo', list(s.costs.map((c) => row(c.item, [c.once_month ? 'One-time, ' + c.once_month : '', c.note || ''].filter(Boolean).join(' · '), money(c.monthly, 2))), k === 'shared' ? 'No shared costs.' : 'No costs for this business. Shared ones (like Claude Max) are on the overview.'));
  }
  function needsPanel(s) {
    return panel('Needs you', s.needs.length + ' open', list(s.needs.slice(0, 6).map((a) => row(a.title, a.action || a.item, el('span', 'pill ' + (a.priority || 'low'), a.priority || 'low'))), 'Nothing open for this business.'));
  }
  const pair = (a, b) => { const d = el('div', 'bz-pair'); d.append(a, b); return d; };
  function autoPanel(B) { return panel('Working for this business', 'automations', list(B.autos.map(([n, w, d]) => row(n, d, w)), '')); }
  function header(B, k, extra) {
    const h = el('div', 'bz-head'); h.style.setProperty('--bz', B.color);
    const t = el('div', 'bz-head-t'); t.append(el('span', 'bz-glyph', B.glyph), (() => { const d = el('div'); d.append(el('h2', 'bz-name', B.name), el('p', 'muted small', B.what)); return d; })());
    const a = el('a', 'btn mini', B.link[0] + ' ↗'); a.href = B.link[1]; a.target = '_blank'; a.rel = 'noopener';
    const r = el('div', 'bz-head-r'); r.append(a, ...(extra || []));
    h.append(t, r); return h;
  }

  // ---------- Clearform Studio ----------
  function studio(ctx) {
    const D = ctx.D, B = BIZ.studio, s = stats(D, 'studio');
    const leads = (D.leads || []).filter((l) => (l.biz || 'studio') === 'studio');
    const clients = (D.clients || []).filter((c) => !/cancel|lost|ended/i.test(c.status || '') && (c.biz || 'studio') === 'studio');
    const mrr = clients.reduce((t, c) => t + (+c.monthly || 0), 0);
    const late = clients.filter((c) => /late|failed/.test(c.pay_status || ''));
    const stages = [['new', 'To call'], ['contacted', 'Called'], ['replied', 'Interested'], ['preview', 'Preview sent'], ['signed', 'Clients']];
    const counts = stages.map(([k, n]) => [n, leads.filter((l) => l.stage === k).length]);
    const researched = leads.filter((l) => l.research).length, previews = leads.filter((l) => l.preview_url).length;
    const parts = [header(B, 'studio', [btn('Clients & leads', 'mini', () => setSub('people', ctx)), btn('Website', 'mini', () => go('website'))])];
    const k = el('div', 'bz-kpis'); k.style.setProperty('--bz', B.color);
    k.append(kpi('Made this month', s.made, null, 'builds + care plans'), kpi('Monthly recurring', mrr, null, clients.length + (clients.length === 1 ? ' client' : ' clients')), kpi('Costs', s.cost, (x) => money(x, 2), 'this business only'), kpi('Profit', s.profit, (x) => money(x, 2), 'before shared costs', s.profit < 0));
    parts.push(k, todoPanel(ctx, 'studio'));
    // Funnel
    const max = Math.max(1, ...counts.map((c) => c[1]));
    const fun = el('div', 'bz-funnel'); fun.style.setProperty('--bz', B.color);
    counts.forEach(([n, v]) => { const r = el('div', 'bz-fr'); const bar = el('div', 'bz-fb'); const i = el('i'); i.style.width = Math.max(v ? 3 : 0, Math.round(v / max * 100)) + '%'; bar.append(i); r.append(el('span', 'bz-fn', n), bar, el('b', '', String(v))); fun.append(r); });
    const lost = leads.filter((l) => l.stage === 'lost').length;
    parts.push(panel('Sales pipeline', leads.length + ' companies', fun, el('p', 'muted small', 'Overnight crew so far: ' + researched + ' researched · ' + previews + ' preview site' + (previews === 1 ? '' : 's') + ' built' + (lost ? ' · ' + lost + ' not now' : ''))));
    // Clients
    parts.push(panel('Clients', late.length ? late.length + ' late' : (clients.length ? 'all paid up' : ''), list(clients.map((c) => row(c.business, [c.plan, c.next_due ? 'next due ' + nice(c.next_due) : ''].filter(Boolean).join(' · '), el('span', 'pill ' + (/late|failed/.test(c.pay_status || '') ? 'high' : 'low'), (c.monthly ? money(c.monthly) + '/mo' : '') + (c.pay_status ? ' · ' + c.pay_status : '')))), 'No clients yet. Your first one shows up here with plan, price and payment status.')));
    parts.push(panel('Income', 'last 6 months · all time ' + money(s.allTime), bars(s.months, B.color)));
    parts.push(pair(needsPanel(s), costPanel(s, 'studio')), autoPanel(B));
    return parts;
  }

  // ---------- ClearformSheets ----------
  function sheets(ctx) {
    const D = ctx.D, B = BIZ.sheets, s = stats(D, 'sheets');
    const e = (D.etsy || [])[0];
    const conv = e && e.visits_month ? Math.round((e.orders_month || 0) / e.visits_month * 1000) / 10 : null;
    const shop = el('a', 'btn mini', 'Shop manager ↗'); shop.href = 'https://www.etsy.com/your/shops/me/dashboard'; shop.target = '_blank'; shop.rel = 'noopener';
    const pin = el('a', 'btn mini', 'Pinterest ↗'); pin.href = 'https://ca.pinterest.com/clearformsheets/_created/'; pin.target = '_blank'; pin.rel = 'noopener';
    const parts = [header(B, 'sheets', [shop, pin])];
    const k = el('div', 'bz-kpis'); k.style.setProperty('--bz', B.color);
    k.append(kpi('Made this month', s.made, null, 'Etsy templates'),
      kpi('Orders', e && e.orders_month != null ? +e.orders_month : null, (x) => String(Math.round(x)), 'this month'),
      kpi('Shop visits', e && e.visits_month != null ? +e.visits_month : null, (x) => Math.round(x).toLocaleString('en-CA'), conv != null ? conv + '% buy' : 'this month'),
      kpi('Profit', s.profit, (x) => money(x, 2), 'before shared costs', s.profit < 0));
    parts.push(k, todoPanel(ctx, 'sheets'));
    const L = e && Array.isArray(e.listings) ? e.listings.slice().sort((a, b) => (+b.sales || 0) - (+a.sales || 0) || (+b.views || 0) - (+a.views || 0)) : [];
    parts.push(panel('Listings', e ? 'as of ' + nice(e.date) : 'waiting for shop numbers',
      list(L.slice(0, 8).map((x) => row(x.title || x.name || 'Listing', [x.views != null ? x.views + ' views' : '', x.price != null ? money(x.price, 2) : ''].filter(Boolean).join(' · '), (x.sales != null ? x.sales : 0) + ' sold')), 'Shop numbers land here after the daily shop check writes them (it needs your Mac awake with the Claude app open).')));
    if (e && e.note) parts.push(el('p', 'muted small bz-note', e.note));
    parts.push(panel('Income', 'last 6 months · all time ' + money(s.allTime), bars(s.months, B.color)));
    parts.push(pair(needsPanel(s), costPanel(s, 'sheets')), autoPanel(B));
    return parts;
  }

  // ---------- RebateGuard ----------
  const RG = {
    site: 'https://rebateguard-wrlanteigne.vercel.app',
    plans: [['Free check', 'Free', 'Their last 5 claims, no obligation. This is the whole sales strategy.'], ['Starter', '$79/mo', 'Most shops. Every claim checked, deadline alerts, weekly open-claims list.'], ['Pro', '$199/mo', 'High-volume shops. “$199 is less than one denial.”']],
    how: ['They forward a job’s invoice + install photos (customer names blacked out is fine).', 'Each claim is checked against the current CleanBC / BC Hydro / FortisBC program rules: qualified model, invoice details, load calc, photos, the 6-month deadline.', 'They get “ready to submit”, “missing X” or “deadline in X days”, plus a weekly list of every open claim.'],
    checklist: [['addr', 'Add a mailing address to your email signature (Canada’s anti-spam law needs one; a PO box or virtual address works)'], ['stripe', 'Finish the Stripe ID check so payouts turn on'], ['send10', 'Review and send the first 10 cold emails (drafts are in Gmail)'], ['domain', 'Point rebateguard.ca at the website'], ['next20', 'Have Claude draft the next 20 emails from the BC contractor directory'], ['instantly', 'Decide on Instantly Growth (about US$47/mo) for sending at scale']],
    stack: [['rebateguard.ca', 'Main domain · Vercel · US$16.99/yr · renews Nov 30, 2027'], ['getrebateguard.ca', 'Backup cold-email domain · Vercel · US$16.99/yr · renews Nov 30, 2027'], ['Zoho Mail Lite', '2 inboxes on getrebateguard.ca · C$30/yr + GST · renews Nov 29, 2027'], ['Stripe', 'Separate RebateGuard account, same login as Clearform · free, fees per payment'], ['Website', 'Next.js on Vercel (free) · free-check form saves to HQ'], ['Instantly Growth', 'Planned, not bought · about US$47/mo']]
  };
  function rgChecks(ctx) { const r = (ctx.D.settings || []).find((x) => x.key === 'rg_checklist'); return (r && r.value) || {}; }
  async function rgToggle(ctx, id, on) {
    const v = Object.assign({}, rgChecks(ctx), {[id]: on ? new Date().toISOString().slice(0, 10) : null});
    const row = {user_id: ctx.user.id, key: 'rg_checklist', value: v};
    const D = ctx.D; D.settings = D.settings || []; const i = D.settings.findIndex((x) => x.key === 'rg_checklist'); if (i >= 0) D.settings[i] = row; else D.settings.push(row);
    render(ctx);
    const {error} = await ctx.sb.from('settings').upsert(row, {onConflict: 'user_id,key'}); if (error) ctx.toast('Not saved: ' + error.message);
  }
  async function rgStatus(ctx, r, status) {
    r.status = status; render(ctx);
    const {error} = await ctx.sb.from('rebateguard_requests').update({status}).eq('id', r.id); if (error) ctx.toast('Not saved: ' + error.message);
  }
  function rebate(ctx) {
    const D = ctx.D, B = BIZ.rebateguard, s = stats(D, 'rebateguard');
    const reqs = D.rgreq || [];
    const ext = (label, url) => { const a = el('a', 'btn mini', label + ' ↗'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; };
    const parts = [header(B, 'rebateguard', [ext('Live site', RG.site), ext('Stripe', 'https://dashboard.stripe.com/'), ext('Zoho Mail', 'https://mail.zohocloud.ca/'), btn('Gmail drafts', 'mini', () => window.open('https://mail.google.com/mail/u/0/#drafts?compose=new', '_blank', 'noopener'))])];
    const paying = reqs.filter((r) => /paying|customer|signed/i.test(r.status || '')).length;
    const k = el('div', 'bz-kpis'); k.style.setProperty('--bz', B.color);
    k.append(kpi('Made this month', s.made, null, 'Starter $79 · Pro $199'), kpi('Free-check requests', reqs.length, (x) => String(Math.round(x)), 'from the website form'), kpi('Paying shops', paying, (x) => String(Math.round(x)), 'goal: first one'), kpi('Profit', s.profit, (x) => money(x, 2), 'before shared costs', s.profit < 0));
    parts.push(k, todoPanel(ctx, 'rebateguard'));
    // Go / stop rule from the council
    const need = 3, got = Math.min(need, reqs.length);
    const gate = el('div', 'rg-gate'); gate.style.setProperty('--bz', B.color);
    const bar = el('div', 'bz-fb'); const fill = el('i'); fill.style.width = Math.round(got / need * 100) + '%'; bar.append(fill);
    gate.append(el('p', '', 'The council said GO WITH CHANGES. Stop if the first 30 emails bring fewer than 3 free-check requests, or 5 free checks find no real problems.'), (() => { const r = el('div', 'bz-fr'); r.append(el('span', 'bz-fn', 'Requests'), bar, el('b', '', got + '/' + need)); return r; })(),
      el('p', 'muted small', reqs.length >= need ? 'Passed the first test. Next: do 5 free checks and see if they find real problems.' : 'Send the first 30 emails, then check back here.'));
    parts.push(panel('Go / stop test', 'first 30 emails', gate));
    // Requests
    const STAT = [['new', 'New'], ['checking', 'Checking'], ['sent', 'Results sent'], ['paying', 'Paying'], ['no', 'Not now']];
    parts.push(panel('Free-check requests', reqs.length ? reqs.length + ' total' : 'none yet', list(reqs.map((r) => {
      const sel = el('select', 'rg-stat'); STAT.forEach(([v, n]) => { const o = el('option', '', n); o.value = v; if ((r.status || 'new') === v) o.selected = true; sel.append(o); });
      sel.addEventListener('change', () => rgStatus(ctx, r, sel.value));
      const right = el('div', 'rg-right'); if (r.email) { const a = el('a', 'btn mini', 'Email'); a.href = 'mailto:' + r.email + '?subject=' + encodeURIComponent('Your free RebateGuard check'); right.append(a); } right.append(sel);
      return row(r.company || r.name || 'Request', [r.name, r.rebate_jobs_per_month ? r.rebate_jobs_per_month + ' rebate jobs/mo' : '', r.programs, r.province, r.created_at ? nice(r.created_at) : ''].filter(Boolean).join(' · ') + (r.note ? ' — ' + r.note : ''), right);
    }), 'When a contractor asks for a free check on the website, it shows up here. To run a check, paste their invoices into Claude and say “RebateGuard check”.')));
    // Offer + how it works
    const plans = el('div', 'rg-plans'); RG.plans.forEach(([n, p, d]) => { const c = el('div', 'rg-plan'); c.append(el('b', '', n), el('span', 'rg-price', p), el('p', 'muted small', d)); plans.append(c); });
    const how = el('ol', 'rg-how'); RG.how.forEach((t) => how.append(el('li', '', t)));
    parts.push(panel('The offer', 'BC heat pump contractors', plans, how, el('p', 'muted small', 'Contractors front the rebate on the customer’s bill, so a late or incomplete claim comes out of their pocket. Independent service, not affiliated with CleanBC, BC Hydro or FortisBC. First prospects: Airlux, Energy 1, Moore and Russell, Trifecta, Wagner, Storm Industries, Tidal Mechanical, 5 Star Systems, Milani, Hilltop (drafts waiting in Gmail).')));
    parts.push(panel('Market test', 'simulated, 34 contractors', el('p', 'small', '7 of 34 said buy or likely (realistic buy rate about 2.7%, 5.3% among core targets). $199 felt high for most; the comfortable range was $50–120, hence Starter at $79. Top objections: price, data privacy, not knowing you. The site answers each one: no customer names needed, data stored in Canada, clearly independent, first check free.')));
    parts.push(pair(panel('What it runs on', 'accounts + tools', list(RG.stack.map(([n, d]) => row(n, d)), '')), costPanel(s, 'rebateguard')));
    parts.push(pair(needsPanel(s), panel('Income', 'last 6 months', bars(s.months, B.color))));
    return parts;
  }

  // ---------- Clients & leads for one business ----------
  function people(ctx, k) {
    const D = ctx.D, B = BIZ[k];
    const parts = [header(B, k)];
    const clients = (D.clients || []).filter((c) => (c.biz || 'studio') === k);
    if (k === 'studio') return parts; // pipeline, this week, website clients and payments panels follow below
    if (k === 'sheets') {
      const e = (D.etsy || [])[0];
      const a = el('a', 'btn mini primary', 'Etsy orders ↗'); a.href = 'https://www.etsy.com/your/orders/sold'; a.target = '_blank'; a.rel = 'noopener';
      const m = el('a', 'btn mini', 'Etsy messages ↗'); m.href = 'https://www.etsy.com/messages'; m.target = '_blank'; m.rel = 'noopener';
      const r = el('div', 'hrow'); r.append(a, m);
      parts.push(panel('Customers', e ? (e.orders_month ?? 0) + ' orders this month' : 'Etsy buyers',
        el('p', 'small', 'ClearformSheets customers are Etsy buyers, so their names, orders and messages stay in Etsy (Etsy doesn’t share buyer details with other apps). The daily shop check drafts replies to buyer questions for you.'), r));
      return parts;
    }
    // RebateGuard: paying shops, then free-check requests; the prospect pipeline follows below
    parts.push(panel('Paying shops', clients.length ? clients.length + ' active' : 'none yet', list(clients.map((c) => row(c.business, [c.plan, c.next_due ? 'next due ' + nice(c.next_due) : ''].filter(Boolean).join(' · '), (c.monthly ? money(c.monthly) + '/mo' : '') + (c.pay_status ? ' · ' + c.pay_status : ''))), 'Your first paying contractor shows up here.')));
    const reqs = D.rgreq || [];
    parts.push(panel('Free-check requests', reqs.length + ' from the website', list(reqs.map((r) => row(r.company || r.name || 'Request', [r.name, r.email, r.rebate_jobs_per_month ? r.rebate_jobs_per_month + ' jobs/mo' : '', r.status || 'new'].filter(Boolean).join(' · '))), 'None yet.')));
    return parts;
  }

  // ---------- Overview: side by side, shared costs on their own ----------
  function overview(ctx) {
    const D = ctx.D, parts = [];
    const S = Object.fromEntries(ORDER.map((k) => [k, stats(D, k)]));
    const shared = costsFor(D, 'shared'), sharedCost = shared.reduce((t, c) => t + (+c.monthly || 0), 0);
    const grid = el('div', 'bz-cards');
    ORDER.forEach((k) => {
      const B = BIZ[k], s = S[k];
      const c = el('button', 'bz-card'); c.type = 'button'; c.style.setProperty('--bz', B.color);
      c.addEventListener('click', () => setView(k, ctx));
      const top = el('div', 'bz-card-top'); top.append(el('span', 'bz-glyph', B.glyph), (() => { const d = el('div'); d.append(el('b', '', B.name), el('span', 'muted small', B.what)); return d; })());
      const nums = el('div', 'bz-card-n');
      const n = (lbl, v, fmt) => { const d = el('div'); const b = el('b'); countUp(b, v, fmt || ((x) => money(x))); d.append(b, el('span', '', lbl)); return d; };
      nums.append(n('made', s.made), n('costs', s.cost, (x) => money(x, 2)), n('profit', s.profit, (x) => money(x, 2)));
      const extra = k === 'rebateguard' ? (D.rgreq || []).length + ' free-check request' + ((D.rgreq || []).length === 1 ? '' : 's') + ' · Starter $79 / Pro $199' : k === 'studio'
        ? (() => { const L = (D.leads || []).filter((l) => (l.biz || 'studio') === 'studio'); const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'); return L.filter((l) => l.stage === 'new').length + ' to call · ' + pl(L.filter((l) => l.preview_url).length, 'preview') + ' · ' + pl((D.clients || []).length, 'client'); })()
        : (() => { const e = (D.etsy || [])[0]; return e ? (e.orders_month ?? 0) + ' orders · ' + (e.visits_month ?? '—') + ' visits this month' : 'Shop numbers arrive after the daily check'; })();
      const nxt = (D.todos || []).filter((t) => t.biz === k && t.status === 'open').sort((a, b) => (a.sort ?? 100) - (b.sort ?? 100))[0];
      c.append(top, bars(s.months, B.color), nums, nxt ? (() => { const n2 = el('p', 'bz-next'); n2.append(el('span', '', 'Next'), document.createTextNode(nxt.text)); return n2; })() : el('span'), el('p', 'bz-card-x', extra + (s.needs.length ? ' · ' + s.needs.length + ' need you' : '')), el('span', 'bz-open', 'Open →'));
      grid.append(c);
    });
    parts.push(grid);
    // Shared + combined
    const made = ORDER.reduce((t, k) => t + S[k].made, 0), own = ORDER.reduce((t, k) => t + S[k].cost, 0);
    const k = el('div', 'bz-kpis');
    k.append(kpi('All made', made, null, 'this month'), kpi('Their own costs', own, (x) => money(x, 2), 'each business’s own'), kpi('Shared costs', sharedCost, (x) => money(x, 2), shared.map((c) => c.item).join(', ') || 'none'), kpi('Net after everything', made - own - sharedCost, (x) => money(x, 2), 'all businesses', made - own - sharedCost < 0));
    parts.push(panel('All businesses together', 'shared costs aren’t split between them', k));
    const goal = ((ctx.C && ctx.C.goalProgress) || [])[0];
    if (goal) parts.push(el('p', 'muted small bz-note', 'Goal: $5,000/month by Jan 1 · ' + goal.daysLeft + ' days left. Meadow Park pay isn’t counted here; it lives on the Money tab.'));
    return parts;
  }

  function render(ctx) {
    const box = $('biz-root'); if (!box || !ctx || !ctx.D) return;
    try { autoTick(ctx); } catch (e) { console.error(e); }
    const seg = el('div', 'bz-seg');
    [['all', 'Overview'], ['studio', 'Clearform Studio'], ['sheets', 'ClearformSheets'], ['rebateguard', 'RebateGuard']].forEach(([k, n]) => {
      const b = el('button', view === k ? 'on' : '', n); b.type = 'button'; if (BIZ[k]) b.style.setProperty('--bz', BIZ[k].color);
      b.addEventListener('click', () => setView(k, ctx)); seg.append(b);
    });
    let parts = [];
    const isPeople = view !== 'all' && sub === 'people';
    try {
      if (view === 'all') parts = overview(ctx);
      else if (isPeople) parts = people(ctx, view);
      else parts = view === 'studio' ? studio(ctx) : view === 'sheets' ? sheets(ctx) : rebate(ctx);
    } catch (e) { console.error('biz', e); parts = [el('p', 'muted', 'Couldn’t draw this page.')]; }
    const nodes = [seg];
    if (view !== 'all') {
      const sn = el('div', 'bz-sub'); sn.style.setProperty('--bz', BIZ[view].color);
      [['home', 'Overview'], ['people', view === 'sheets' ? 'Customers' : 'Clients & leads']].forEach(([k, n]) => { const b = el('button', sub === k ? 'on' : '', n); b.type = 'button'; b.addEventListener('click', () => setSub(k, ctx)); sn.append(b); });
      nodes.push(sn);
    }
    const body = el('div', 'bz-body bz-' + view); body.append(...parts);
    nodes.push(body);
    box.replaceChildren(...nodes);
    // The clients & leads list (old People tab) lives below, filtered to this business
    const ppl = $('biz-people');
    if (ppl) {
      const show = isPeople && view !== 'sheets';
      ppl.hidden = !show;
      if (show) {
        ppl.querySelectorAll('.bp-studio').forEach((p) => { p.hidden = view !== 'studio'; });
        const pl = $('pipeline');
        if (pl && pl.dataset.biz !== view) { pl.dataset.biz = view; delete pl.dataset.q; delete pl.dataset.open; delete pl.dataset.show; pl.dataset.step = 'new'; if (window.HQ_EXTRAS && window.HQ_EXTRAS.pipeline) window.HQ_EXTRAS.pipeline(); }
      }
    }
    last = ctx;
  }
  window.HQ_BIZ = {render, todoPanel: (ctx, k) => { try { autoTick(ctx); } catch (e) { /* ignore */ } return todoPanel(ctx, k); }, open(k, s) {
    view = BIZ[k] ? k : 'all'; sub = s || 'home';
    try { localStorage.setItem('hq_biz', view); localStorage.setItem('hq_biz_sub', sub); } catch (e) { /* ignore */ }
    const b = document.querySelector('.tab[data-tab="biz"]'); if (b && !b.classList.contains('on')) b.click(); else if (last) render(last);
  }};
})();
