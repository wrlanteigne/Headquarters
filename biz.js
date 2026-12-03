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
      name: 'RebateGuard', what: 'Checks BC and Ontario heat pump rebate claims before contractors submit them', color: '#38BDF8', glyph: '✓',
      link: ['rebateguard.ca', 'https://rebateguard.ca'],
      income: (r) => /rebate/i.test(r.source || ''),
      area: (a) => /rebate/i.test(a || ''),
      autos: [['RebateGuard morning check', 'Weekdays · 7:00 am · cloud', 'Sends 10 new Ontario emails a day plus day-3 and day-8 follow-ups by itself (pauses if bounces pile up). Checks new claims and drafts the reports, replies, sign-up emails and deadline reminders for you to send from the Zoho drafts panel here or in Zoho. Runs with your laptop off']]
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
      case 'rg_claims': return (D.rgclaims || []).length;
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
    site: 'https://rebateguard.ca',
    zoho: 'https://mail.zohocloud.ca/',
    plans: [['First claim', 'Free', 'They see the report before paying anything.'], ['Monthly', '$149/mo', 'Unlimited claim checks, cancel anytime. The subscribe link is in every report.'], ['Founding shops', '$99/mo', 'First 5 shops, locked in for as long as they stay.']],
    how: ['A shop emails the invoice, work order and photos to william@rebateguard.ca (names blacked out is fine).', 'At 7am the morning check goes through every row of the program checklist: BC Energy Savings Program, BC Home Renovation Rebate or Ontario Home Renovation Savings.', 'You read the drafted report and send it from the Zoho drafts panel on this page (or in Zoho): “ready to submit” or exactly what to fix, plus the filing deadline. First claim free, then $149 a month for unlimited checks (first 10 shops $99). It drafts a reminder before the deadline too.'],
    stack: [['rebateguard.ca', 'Website + main email · Vercel · US$16.99/yr · renews Nov 30, 2027 · code in ~/Projects/rebateguard (Git)'], ['getrebateguard.ca', 'Cold-email domain for Ontario outreach · Vercel · US$16.99/yr · renews Nov 30, 2027'], ['Zoho Mail Lite', 'william@getrebateguard.ca, with william@rebateguard.ca as an alias · C$30/yr + GST · renews Nov 29, 2027'], ['Stripe', 'RebateGuard account · $149/mo and $99/mo (founding) subscribe links · no GST yet (small supplier)'], ['Supabase', 'Claims log, Ontario lead list (named owners at small shops first, big chains last) and website sign-ups, in the same database as HQ'], ['Morning check', 'Claude cloud routine, weekdays 7am · 10 new emails + up to 10 follow-ups a day · works with your laptop off'], ['HQ ↔ Zoho', 'zoho-mail function in Supabase: read and send Zoho drafts from this page · your Zoho key is stored encrypted']]
  };
  // What the 7am cloud check drafted today, from the claims log and the Ontario lead list
  function rgDay(D) {
    const t = ymd(new Date()), isT = (s) => !!s && ymd(new Date(s)) === t;
    const out = D.rgout || [], cl = D.rgclaims || [];
    const m = {ontario: out.filter((o) => isT(o.drafted_at)).length, reports: cl.filter((c) => isT(c.report_drafted_at)).length, reminders: cl.filter((c) => isT(c.reminder_drafted_at)).length,
      queued: out.filter((o) => o.status === 'queued').length, emailed: out.filter((o) => o.status !== 'queued').length, replied: out.filter((o) => o.status === 'replied').length,
      unsub: out.filter((o) => o.status === 'unsubscribed').length, bounced: out.filter((o) => o.status === 'bounced').length,
      open: cl.filter((c) => c.status === 'open'), billed: cl.reduce((x, c) => x + (+c.amount || 0), 0)};
    m.total = m.ontario + m.reports + m.reminders;
    const now = new Date(), wk = now.getDay() > 0 && now.getDay() < 6;
    m.late = wk && (now.getHours() * 60 + now.getMinutes()) >= 7 * 60 + 30 && m.total === 0 && m.queued > 0 && out.length > 0;
    return m;
  }
  // Last n days of drafts and claims, from the same timestamps rgDay reads (display only)
  function rgTrend(D, n) {
    const days = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push({k: ymd(d), d, o: 0, f: 0, r: 0, m: 0, c: 0}); }
    const at = Object.fromEntries(days.map((x) => [x.k, x]));
    const add = (s, f) => { if (!s) return; const x = at[ymd(new Date(s))]; if (x) x[f]++; };
    (D.rgout || []).forEach((o) => { add(o.drafted_at, 'o'); (String(o.notes || '').match(/fu[12]:\d{4}-\d{2}-\d{2}/g) || []).forEach((f) => add(f.slice(4) + 'T12:00', 'f')); });
    (D.rgclaims || []).forEach((c) => { add(c.report_drafted_at, 'r'); add(c.reminder_drafted_at, 'm'); add(c.created_at, 'c'); });
    return days;
  }
  const RGS = [['o', 'Ontario emails'], ['f', 'Follow-ups'], ['r', 'Claim reports'], ['m', 'Reminders'], ['c', 'Claims in']];
  function rgChart(D, mini) {
    const days = rgTrend(D, 14), max = Math.max(1, ...days.map((x) => x.o + x.f + x.r + x.m + x.c));
    const w = el('div', 'rg-chart' + (mini ? ' mini' : ''));
    const cols = el('div', 'rg-cols');
    days.forEach((x, i) => {
      const col = el('div', 'rg-col' + ([0, 6].includes(x.d.getDay()) ? ' wkend' : '') + (i === days.length - 1 ? ' now' : ''));
      const tot = x.o + x.f + x.r + x.m + x.c;
      col.title = x.d.toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'}) + ': ' + (tot ? RGS.filter(([f]) => x[f]).map(([f, n]) => x[f] + ' ' + n.toLowerCase()).join(', ') : 'nothing');
      const stack = el('div', 'rg-stack'); stack.style.setProperty('--h', (tot / max * 100) + '%');
      RGS.forEach(([f]) => { if (x[f]) { const seg = el('i', 'rg-' + f); seg.style.flexGrow = x[f]; stack.append(seg); } });
      col.append(stack); if (!mini) col.append(el('span', 'rg-day', i === days.length - 1 ? 'today' : x.d.toLocaleDateString('en-CA', {weekday: 'narrow'})));
      cols.append(col);
    });
    w.append(cols);
    if (!mini) {
      const sum = RGS.map(([f, n]) => [n, days.reduce((t, x) => t + x[f], 0)]);
      const lg = el('div', 'rg-legend'); RGS.forEach(([f], i) => { const s = el('span'); s.append(el('i', 'rg-' + f), document.createTextNode(sum[i][0] + ' '), el('b', '', String(sum[i][1]))); lg.append(s); });
      w.append(lg);
    }
    return w;
  }
  // From cold email to paying shop, one row per step (display only)
  function rgFunnel(D) {
    const o = D.rgout || [], cl = D.rgclaims || [];
    const subs = (D.clients || []).filter((c) => c.biz === 'rebateguard' && !/cancel|lost|ended/i.test(c.status || '')).length;
    const shops = new Set(cl.map((c) => String(c.contact_email || c.shop || '').toLowerCase().split('@').pop())).size;
    const steps = [['Emailed', o.filter((x) => x.status !== 'queued').length], ['Followed up', o.filter((x) => /fu1:/.test(x.notes || '')).length], ['Replied', o.filter((x) => x.status === 'replied').length + (D.rgreq || []).length], ['Sent a claim', shops], ['Subscribed', subs]];
    const max = Math.max(1, ...steps.map((s) => s[1]));
    const fun = el('div', 'bz-funnel'); fun.style.setProperty('--bz', BIZ.rebateguard.color);
    steps.forEach(([n, v], i) => {
      const r = el('div', 'bz-fr'); const bar = el('div', 'bz-fb'); const f = el('i'); f.style.width = Math.max(v ? 3 : 0, Math.round(v / max * 100)) + '%'; bar.append(f);
      const prev = i ? steps[i - 1][1] : 0; const pct = i && prev && v ? ' · ' + Math.round(v / prev * 100) + '%' : '';
      r.append(el('span', 'bz-fn', n), bar, el('b', '', v + pct)); fun.append(r);
    });
    const left = o.filter((x) => x.status === 'queued').length;
    const next = !steps[1][1] ? 'First follow-ups go out 3 days after each email.' : !steps[2][1] ? 'No replies yet. Most come after the 2nd or 3rd email.' : !steps[3][1] ? 'Replies in! Next: get one of them to send a claim (it’s free).' : !steps[4][1] ? 'Claims coming in. The report’s subscribe link does the asking.' : 'Paying shops. Ask the happiest one for a one-line quote.';
    return panel('Funnel', left + ' leads still to email', fun, el('p', 'muted small', next));
  }
  const rgLate = () => el('p', 'small', 'Nothing sent or drafted yet today. Check the “read me first” draft in Zoho for why (bounces can pause sending), or tell Claude “it didn’t run”.');
  // Display only: Ontario emails are sent (by the 7am check or from HQ), never left as drafts, so today's Ontario count is all sent
  const rgSent = (D) => { const t = ymd(new Date()); return (D.rgout || []).filter((o) => o.drafted_at && ymd(new Date(o.drafted_at)) === t).length; };
  const rgWaiting = (m, D) => m.total - rgSent(D);
  function rgDrafted(m, D) {
    const p = el('p', 'small'); const b = (n, w) => { const x = el('b', '', String(n)); p.append(x, document.createTextNode(' ' + w)); };
    const sent = rgSent(D), od = m.ontario - sent;
    if (sent) { p.append(document.createTextNode('Sent by itself today: ')); b(sent, 'Ontario email' + (sent === 1 ? '' : 's') + '. '); }
    p.append(document.createTextNode('Waiting in Zoho drafts: ')); if (od) b(od, 'Ontario email' + (od === 1 ? '' : 's') + ' · '); b(m.reports, 'claim report' + (m.reports === 1 ? '' : 's') + ' · '); b(m.reminders, 'reminder' + (m.reminders === 1 ? '' : 's') + '.');
    return p;
  }
  const rgZoho = () => { const a = el('a', 'btn mini primary', 'Open Zoho drafts ↗'); a.href = RG.zoho; a.target = '_blank'; a.rel = 'noopener'; return a; };
  // Today tab: only shows when something is waiting, or the check looks late
  function todayRG(ctx) {
    const box = $('today-rg'); if (!box) return;
    const m = rgDay(ctx.D);
    box.hidden = !(rgWaiting(m, ctx.D) || m.late); if (box.hidden) return;
    const h = el('div', 'panel-h'); h.append(el('h2', '', 'RebateGuard'), el('span', 'muted small', '7am check · cloud'));
    const parts = [h, m.late ? rgLate() : rgDrafted(m, ctx.D), rgChart(ctx.D, true)];
    if (m.reports) parts.push(el('p', 'muted small', 'Read the “read me first” draft, then each claim report before you send it.'));
    const r = el('div', 'hrow'); r.append(rgZoho(), btn('RebateGuard page', 'mini', () => window.HQ_BIZ.open('rebateguard'))); parts.push(r);
    box.replaceChildren(...parts);
  }
  // ---------- Zoho drafts: read and send them from HQ (through the zoho-mail Supabase function) ----------
  const ZD = {state: 'idle', drafts: [], err: '', open: {}, body: {}, busy: '', note: ''};
  const ONT = (d) => !d.readOnly && /^30 days after install$/i.test(d.subject);
  const redraw = () => { if (last && view === 'rebateguard' && sub === 'home') render(last); };
  async function zcall(ctx, body) {
    const {data, error} = await ctx.sb.functions.invoke('zoho-mail', {body});
    if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (e) { /* not JSON */ } throw new Error(m); }
    if (data && data.error) throw new Error(data.error);
    return data || {};
  }
  async function zLoad(ctx) {
    ZD.state = 'loading'; redraw();
    try { const d = await zcall(ctx, {action: 'list'}); ZD.state = d.connected ? 'ok' : 'off'; ZD.drafts = (d.drafts || []).sort((a, b) => b.time - a.time); ZD.err = ''; }
    catch (e) { ZD.state = 'err'; ZD.err = e.message; }
    redraw();
  }
  async function zSend(ctx, d) {
    const r = await zcall(ctx, {action: 'send', id: d.id, thread: d.thread});
    ZD.drafts = ZD.drafts.filter((x) => x.id !== d.id);
    if (ONT(d)) { const e = emailOf(d.to); (ctx.D.rgout || []).forEach((o) => { if (String(o.email || '').toLowerCase() === e) o.drafted_at = new Date().toISOString(); }); }
    return r;
  }
  // Two taps to send: the first arms the button, the second sends (same pattern as Settings → Reset)
  // Plain-English name for a draft: what kind it is and who it's for (the real subject stays underneath)
  const emailOf = (to) => (String(to || '').match(/[^<>\s,"']+@[^<>\s,"']+/) || [''])[0].toLowerCase();
  function zName(d, D) {
    const email = emailOf(d.to), s = d.subject || '';
    const lead = (D.rgout || []).find((o) => String(o.email || '').toLowerCase() === email);
    const hi = ((d.summary || '').match(/^Hi ([^,]{2,80}?)( team)?,/) || [])[1];
    const who = (lead && lead.company) || hi || email || 'someone';
    if (d.readOnly) return ['Summary', 'Your morning summary', 'Read this first. HQ never sends it.'];
    if (ONT(d)) return ['Ontario email', who + (lead && lead.city ? ' · ' + lead.city : ''), 'First cold email · to ' + email];
    if (/^RebateGuard report:/i.test(s)) return ['Claim report', s.replace(/^RebateGuard report:\s*/i, ''), 'To ' + email];
    if (/^Reminder:/i.test(s)) return ['Reminder', s.replace(/^Reminder:\s*/i, ''), 'Deadline reminder · to ' + email];
    if (/^Re:/i.test(s)) return ['Reply', who, s + ' · to ' + email];
    return ['Email', s || '(no subject)', 'To ' + email];
  }
  function sureBtn(label, armed, run) {
    const b = btn(label, 'mini');
    b.addEventListener('click', () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = armed; b.classList.add('primary'); setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = label; b.classList.remove('primary'); } }, 4000); return; } run(b); });
    return b;
  }
  function zohoPanel(ctx) {
    if (ZD.state === 'idle') setTimeout(() => zLoad(ctx), 0);
    const kids = [];
    const right = el('div', 'hrow');
    if (ZD.state === 'ok') right.append(btn('Refresh', 'mini', () => zLoad(ctx)));
    if (ZD.state === 'idle' || ZD.state === 'loading') kids.push(el('p', 'muted small', 'Checking Zoho…'));
    else if (ZD.state === 'err') kids.push(el('p', 'small', 'Zoho didn’t answer: ' + ZD.err), (() => { const r = el('div', 'hrow'); r.append(btn('Try again', 'mini', () => zLoad(ctx)), rgZoho()); return r; })());
    else if (ZD.state === 'off') {
      const how = el('ol', 'rg-how');
      const con = el('a', '', 'api-console.zohocloud.ca'); con.href = 'https://api-console.zohocloud.ca/'; con.target = '_blank'; con.rel = 'noopener';
      [[document.createTextNode('Open '), con, document.createTextNode(' → Add Client → Self Client → Create.')],
        [document.createTextNode('Copy the Client ID and Client Secret into the boxes below.')],
        [document.createTextNode('Open the Generate Code tab. Scope: '), el('code', '', 'ZohoMail.messages.ALL'), document.createTextNode(' · Time: 10 minutes · Description: HQ → Create, then copy the code into the third box.')],
        [document.createTextNode('Press Connect within 10 minutes. You only do this once.')]].forEach((bits) => { const li = el('li'); li.append(...bits); how.append(li); });
      const f = el('form', 'zd-form');
      const fld = (lbl, name, type) => { const w = window.HQ_UI.field(lbl, name, type); const i = w.querySelector('input'); i.autocomplete = 'off'; i.spellcheck = false; i.required = true; return w; };
      const go = el('button', 'btn mini primary', 'Connect'); go.type = 'submit';
      f.append(fld('Client ID', 'client_id', 'text'), fld('Client Secret', 'client_secret', 'password'), fld('Code', 'code', 'password'), go);
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); go.disabled = true; go.textContent = 'Connecting…';
        try { await zcall(ctx, Object.assign({action: 'connect'}, window.HQ_UI.values(f))); ctx.toast('Zoho connected.'); zLoad(ctx); }
        catch (x) { go.disabled = false; go.textContent = 'Connect'; ctx.toast(x.message); }
      });
      kids.push(el('p', 'small', 'Connect Zoho once and you can read and send your RebateGuard drafts right here. Your key is stored encrypted; only HQ’s server can use it.'), how, f);
    } else {
      const ds = ZD.drafts, ont = ds.filter(ONT);
      if (ZD.note) kids.push(el('p', 'small zd-note', ZD.note));
      if (ont.length) kids.push((() => { const r = el('div', 'hrow'); r.append(sureBtn('Send all ' + ont.length + ' Ontario emails', 'Tap again to send ' + ont.length, async (b) => {
        b.disabled = true; let n = 0;
        for (const d of ont) {
          b.textContent = 'Sending ' + (n + 1) + ' of ' + ont.length + '…';
          try { await zSend(ctx, d); n++; } catch (x) { ZD.note = 'Sent ' + n + ', then stopped: ' + x.message; break; }
        }
        if (n === ont.length) ZD.note = 'Sent all ' + n + ' Ontario emails.';
        ctx.toast(ZD.note); render(ctx);
      })); return r; })());
      const ul = el('ul', 'bz-list zd-list');
      ds.forEach((d) => {
        const li = el('li', 'zd'); const l = el('div', 'bz-row-l');
        const [kind, title, line] = zName(d, ctx.D);
        const t = el('div', 'zd-t'); t.append(el('span', 'zd-kind zd-' + kind.split(' ')[0].toLowerCase(), kind), el('b', '', title));
        l.append(t, el('span', 'muted small', line));
        const acts = el('div', 'hrow');
        acts.append(btn(ZD.open[d.id] ? 'Hide' : 'Read', 'mini', async () => {
          ZD.open[d.id] = !ZD.open[d.id]; render(ctx);
          if (ZD.open[d.id] && ZD.body[d.id] == null) { try { ZD.body[d.id] = (await zcall(ctx, {action: 'read', id: d.id})).content; } catch (x) { ZD.body[d.id] = '<p>Couldn’t load: ' + x.message.replace(/</g, '&lt;') + '</p>'; } render(ctx); }
        }));
        if (!d.readOnly) acts.append(sureBtn('Send', 'Tap again to send', async (b) => {
          b.disabled = true; b.textContent = 'Sending…';
          try { const r = await zSend(ctx, d); ctx.toast(r.trashed ? 'Sent: ' + d.subject : 'Sent, but the draft is still in Zoho. Delete it there so it isn’t sent twice.'); }
          catch (x) { ctx.toast(x.message); }
          render(ctx);
        }));
        li.append(l, acts);
        if (ZD.open[d.id]) {
          // Draft HTML shown in a sandboxed frame: no scripts, no access to HQ
          const fr = el('iframe', 'zd-body'); fr.setAttribute('sandbox', ''); fr.title = 'Draft: ' + d.subject;
          fr.srcdoc = '<style>body{font:14px/1.5 -apple-system,system-ui,sans-serif;margin:12px;color:#111;background:#fff}</style>' + (ZD.body[d.id] == null ? '<p>Loading…</p>' : ZD.body[d.id]);
          li.append(fr);
        }
        ul.append(li);
      });
      kids.push(ds.length ? ul : el('p', 'muted small', 'No drafts waiting in Zoho.'));
      kids.push((() => { const r = el('div', 'hrow zd-foot'); const off = el('button', 'link', 'Disconnect Zoho'); off.type = 'button'; off.addEventListener('click', async () => { await zcall(ctx, {action: 'disconnect'}).catch(() => null); ZD.state = 'off'; render(ctx); }); r.append(rgZoho(), off); return r; })());
    }
    const n = ZD.state === 'ok' ? ZD.drafts.filter((d) => !d.readOnly).length : 0;
    right.prepend(el('span', 'muted small', ZD.state === 'ok' ? n + ' to send' : 'Zoho'));
    return panel('Zoho drafts', right, ...kids);
  }
  async function rgStatus(ctx, r, status) {
    r.status = status; render(ctx);
    const {error} = await ctx.sb.from('rebateguard_requests').update({status}).eq('id', r.id); if (error) ctx.toast('Not saved: ' + error.message);
  }
  function rebate(ctx) {
    const D = ctx.D, B = BIZ.rebateguard, s = stats(D, 'rebateguard');
    const reqs = D.rgreq || [];
    const ext = (label, url) => { const a = el('a', 'btn mini', label + ' ↗'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; };
    const parts = [header(B, 'rebateguard', [ext('Zoho Mail', RG.zoho), ext('Stripe', 'https://dashboard.stripe.com/')])];
    const m = rgDay(D);
    const k = el('div', 'bz-kpis'); k.style.setProperty('--bz', B.color);
    k.append(kpi('Made this month', s.made, null, '$149/mo per shop'), kpi('Done today', m.total, (x) => String(Math.round(x)), rgSent(D) + ' sent · ' + rgWaiting(m, D) + ' in Zoho drafts'), kpi('Leads replied', m.replied, (x) => String(Math.round(x)), m.emailed + ' Ontario shops emailed'), kpi('Profit', s.profit, (x) => money(x, 2), 'before shared costs', s.profit < 0));
    parts.push(k);
    // The 7am cloud check
    const mc = [m.late ? rgLate() : rgDrafted(m, D)];
    const sm = el('p', 'muted small'); sm.textContent = m.queued + ' Ontario leads left in the queue' + (m.unsub ? ' · ' + m.unsub + ' unsubscribed' : '') + (m.bounced ? ' · ' + m.bounced + ' bounced' : '') + '. It sends 10 new a day plus follow-ups on day 3 and day 8, and pauses if more than 1 in 10 bounce.' + (() => { const o = D.rgout || [], f1 = o.filter((x) => /fu1:/.test(x.notes || '')).length, f2 = o.filter((x) => /fu2:/.test(x.notes || '')).length; return f1 ? ' Follow-ups so far: ' + f1 + ' first, ' + f2 + ' last.' : ' First follow-ups go out 3 days after each email.'; })();
    mc.push(sm, el('p', 'dk-k rg-chart-k', 'Last 14 days'), rgChart(D), (() => { const r = el('div', 'hrow'); r.append(rgZoho()); return r; })());
    parts.push(panel('Morning check', 'weekdays 7am · cloud', ...mc), rgFunnel(D), zohoPanel(ctx), todoPanel(ctx, 'rebateguard'));
    // Claims log
    const PROG = {bc_esp: 'BC ESP', esp: 'BC ESP', bc_hrr: 'BC HRR', hrr: 'BC HRR', on_hrs: 'Ontario HRS', hrs: 'Ontario HRS'};
    const claims = D.rgclaims || [];
    parts.push(panel('Claims', claims.length ? m.open.length + ' open · ' + money(m.billed, 2) + ' billed' : 'none yet', list(claims.slice(0, 30).map((c) => row(c.shop || c.contact_email || 'Claim',
      [PROG[String(c.program || '').toLowerCase()] || c.program, c.customer_ref, c.result, c.submit_by ? 'submit by ' + nice(c.submit_by) : ''].filter(Boolean).join(' · ') + (c.notes ? ' — ' + c.notes : ''),
      c.free_claim ? 'free' : money(c.amount, 2))), 'When a shop emails a claim, the 7am check logs it here and drafts the report in Zoho.')));
    // Website sign-ups
    const STAT = [['new', 'New'], ['contacted', 'Emailed'], ['checking', 'Checking'], ['sent', 'Results sent'], ['paying', 'Paying'], ['no', 'Not now']];
    parts.push(panel('Website sign-ups', reqs.length ? reqs.length + ' total' : 'none yet', list(reqs.map((r) => {
      const sel = el('select', 'rg-stat'); STAT.forEach(([v, n]) => { const o = el('option', '', n); o.value = v; if ((r.status || 'new') === v) o.selected = true; sel.append(o); });
      sel.addEventListener('change', () => rgStatus(ctx, r, sel.value));
      const right = el('div', 'rg-right'); if (r.email) { const a = el('a', 'btn mini', 'Email'); a.href = 'mailto:' + r.email + '?subject=' + encodeURIComponent('Your free RebateGuard check'); right.append(a); } right.append(sel);
      return row(r.company || r.name || 'Request', [r.name, r.rebate_jobs_per_month ? r.rebate_jobs_per_month + ' rebate jobs/mo' : '', r.programs, r.province, r.created_at ? nice(r.created_at) : ''].filter(Boolean).join(' · ') + (r.note ? ' — ' + r.note : ''), right);
    }), 'When a contractor signs up on the website, the 7am check drafts a reply and marks them Emailed.')));
    // Offer + how it works
    const plans = el('div', 'rg-plans'); RG.plans.forEach(([n, p, d]) => { const c = el('div', 'rg-plan'); c.append(el('b', '', n), el('span', 'rg-price', p), el('p', 'muted small', d)); plans.append(c); });
    const how = el('ol', 'rg-how'); RG.how.forEach((t) => how.append(el('li', '', t)));
    parts.push(panel('The offer', 'BC and Ontario heat pump contractors', plans, how, el('p', 'muted small', 'BC ESP contractors front up to $16,000 of rebate on the customer’s bill, and Ontario contractors have 30 days after install to file, so a rejected claim costs them. Independent service, not affiliated with any program.')));
    parts.push(pair(panel('What it runs on', 'accounts + tools', list(RG.stack.map(([n, d]) => row(n, d)), '')), costPanel(s, 'rebateguard')));
    parts.push(pair(needsPanel(s), panel('Income', 'last 6 months', bars(s.months, B.color))), autoPanel(B));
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
    parts.push(panel('Website sign-ups', reqs.length + ' from the website', list(reqs.map((r) => row(r.company || r.name || 'Request', [r.name, r.email, r.rebate_jobs_per_month ? r.rebate_jobs_per_month + ' jobs/mo' : '', r.status || 'new'].filter(Boolean).join(' · '))), 'None yet.')));
    return parts;
  }

  // ---------- Overview: side by side, shared costs on their own ----------
  function overview(ctx) {
    const D = ctx.D, parts = [];
    const S = Object.fromEntries(ORDER.map((k) => [k, stats(D, k)]));
    const shared = costsFor(D, 'shared'), sharedCost = shared.reduce((t, c) => t + (+c.monthly || 0), 0);
    // Top: one big number for all businesses, tap for every dollar in and out
    const madeAll = ORDER.reduce((t, k) => t + S[k].made, 0), ownAll = ORDER.reduce((t, k) => t + S[k].cost, 0), netAll = madeAll - ownAll - sharedCost;
    const openAll = () => {
      const w = el('div', 'spot-sheet');
      const row = (a, sub, v, vsub) => { const d = el('div', 'spot-goal'); const r = el('div', 'spot-row'); const l = el('div'); l.append(el('b', '', a)); if (sub) l.append(el('span', '', sub)); const rr = el('div', 'lg-r'); rr.append(el('b', '', v)); if (vsub) rr.append(el('span', '', vsub)); r.append(l, rr); d.append(r); return d; };
      const head = (a, sub) => { const h = el('div', 'spot-gh'); const l = el('div'); l.append(el('h4', '', a)); if (sub) l.append(el('span', '', sub)); h.append(l); return h; };
      const one = el('div', 'spot-one'); const ol = el('div'); ol.append(el('span', '', 'Net after everything'), el('small', '', money(madeAll) + ' made · ' + money(ownAll + sharedCost, 2) + ' costs')); one.append(ol, el('b', '', money(netAll, 2))); w.append(one);
      ORDER.forEach((k) => {
        const B = BIZ[k], st = S[k], m = thisMonth();
        w.append(head(B.name, money(st.made) + ' made · ' + money(st.cost, 2) + ' costs · ' + money(st.profit, 2) + ' profit'));
        const inc = (D.income || []).filter(B.income).filter((r) => r.month === m);
        inc.forEach((r) => w.append(row(r.source, r.note || 'income', '+' + money(r.amount_cad, 2))));
        st.costs.slice().sort((a, b) => b.monthly - a.monthly).forEach((c) => w.append(row(c.item, c.once_month ? 'one time' : 'every month', '−' + money(c.monthly, 2))));
        if (!inc.length && !st.costs.length) w.append(el('p', 'muted small', 'Nothing in or out this month.'));
        w.append(row('Last 6 months', st.months.map((x) => x.label + ' ' + money(x.v)).join(' · '), money(st.allTime), 'all time'));
      });
      if (shared.length) { w.append(head('Shared by all', money(sharedCost, 2) + ' a month')); shared.forEach((c) => w.append(row(c.item, 'shared tool', '−' + money(c.monthly, 2)))); }
      w.append(el('p', 'lg-foot', 'Meadow Park pay isn’t counted here; it lives on the Money tab.'));
      window.HQ_UI.sheet('All businesses · this month', w, {noFocus: true, wide: true});
    };
    const top = el('div', 'panel lg'); const hero = el('div', 'lg-hero'); const stt = el('div', 'lg-stat tappable');
    const bigN = el('div', 'lg-big', money(netAll, 2));
    stt.append(el('div', 'lg-k', 'All businesses · net this month'), bigN, el('div', 'lg-n', money(madeAll) + ' made · ' + money(ownAll + sharedCost, 2) + ' costs · tap for every dollar'));
    stt.addEventListener('click', openAll); hero.append(stt); top.append(hero); parts.push(top);
    countUp(bigN, netAll, (x) => money(x, 2));
    const grid = el('div', 'bz-cards');
    ORDER.forEach((k) => {
      const B = BIZ[k], s = S[k];
      const c = el('button', 'bz-card'); c.type = 'button'; c.style.setProperty('--bz', B.color);
      c.addEventListener('click', () => setView(k, ctx));
      const top = el('div', 'bz-card-top'); top.append(el('span', 'bz-glyph', B.glyph), (() => { const d = el('div'); d.append(el('b', '', B.name), el('span', 'muted small', B.what)); return d; })());
      const nums = el('div', 'bz-card-n');
      const n = (lbl, v, fmt) => { const d = el('div'); const b = el('b'); countUp(b, v, fmt || ((x) => money(x))); d.append(b, el('span', '', lbl)); return d; };
      nums.append(n('made', s.made), n('costs', s.cost, (x) => money(x, 2)), n('profit', s.profit, (x) => money(x, 2)));
      const extra = k === 'rebateguard' ? (() => { const m = rgDay(D); return m.total + ' done today · ' + m.replied + ' replied · ' + (D.rgclaims || []).length + ' claim' + ((D.rgclaims || []).length === 1 ? '' : 's') + ' · $149/mo'; })() : k === 'studio'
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
    const together = panel('All businesses together', 'tap for every dollar', k); together.classList.add('tappable'); together.addEventListener('click', openAll);
    parts.push(together);
    const goal = ((ctx.C && ctx.C.goalProgress) || [])[0];
    if (goal) parts.push(el('p', 'muted small bz-note', 'Goal: $5,000/month by Jan 1 · ' + goal.daysLeft + ' days left. Meadow Park pay isn’t counted here; it lives on the Money tab.'));
    return parts;
  }

  function render(ctx) {
    try { if (ctx && ctx.D) todayRG(ctx); } catch (e) { console.error(e); }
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
  window.HQ_BIZ = {render, rgDay, rgWaiting, todoPanel: (ctx, k) => { try { autoTick(ctx); } catch (e) { /* ignore */ } return todoPanel(ctx, k); }, open(k, s) {
    view = BIZ[k] ? k : 'all'; sub = s || 'home';
    try { localStorage.setItem('hq_biz', view); localStorage.setItem('hq_biz_sub', sub); } catch (e) { /* ignore */ }
    const b = document.querySelector('.tab[data-tab="biz"]'); if (b && !b.classList.contains('on')) b.click(); else if (last) render(last);
  }};
})();
