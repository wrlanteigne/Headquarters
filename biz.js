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
    }
  };
  const ORDER = ['studio', 'sheets'];
  let view = (() => { try { return localStorage.getItem('hq_biz') || 'all'; } catch (e) { return 'all'; } })();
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
    const leads = D.leads || [];
    const clients = (D.clients || []).filter((c) => !/cancel|lost|ended/i.test(c.status || ''));
    const mrr = clients.reduce((t, c) => t + (+c.monthly || 0), 0);
    const late = clients.filter((c) => /late|failed/.test(c.pay_status || ''));
    const stages = [['new', 'To call'], ['contacted', 'Called'], ['replied', 'Interested'], ['preview', 'Preview sent'], ['signed', 'Clients']];
    const counts = stages.map(([k, n]) => [n, leads.filter((l) => l.stage === k).length]);
    const researched = leads.filter((l) => l.research).length, previews = leads.filter((l) => l.preview_url).length;
    const parts = [header(B, 'studio', [btn('People', 'mini', () => go('sales')), btn('Website', 'mini', () => go('website'))])];
    const k = el('div', 'bz-kpis'); k.style.setProperty('--bz', B.color);
    k.append(kpi('Made this month', s.made, null, 'builds + care plans'), kpi('Monthly recurring', mrr, null, clients.length + (clients.length === 1 ? ' client' : ' clients')), kpi('Costs', s.cost, (x) => money(x, 2), 'this business only'), kpi('Profit', s.profit, (x) => money(x, 2), 'before shared costs', s.profit < 0));
    parts.push(k);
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
    parts.push(k);
    const L = e && Array.isArray(e.listings) ? e.listings.slice().sort((a, b) => (+b.sales || 0) - (+a.sales || 0) || (+b.views || 0) - (+a.views || 0)) : [];
    parts.push(panel('Listings', e ? 'as of ' + nice(e.date) : 'waiting for shop numbers',
      list(L.slice(0, 8).map((x) => row(x.title || x.name || 'Listing', [x.views != null ? x.views + ' views' : '', x.price != null ? money(x.price, 2) : ''].filter(Boolean).join(' · '), (x.sales != null ? x.sales : 0) + ' sold')), 'Shop numbers land here after the daily shop check writes them (it needs your Mac awake with the Claude app open).')));
    if (e && e.note) parts.push(el('p', 'muted small bz-note', e.note));
    parts.push(panel('Income', 'last 6 months · all time ' + money(s.allTime), bars(s.months, B.color)));
    parts.push(pair(needsPanel(s), costPanel(s, 'sheets')), autoPanel(B));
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
      nums.append(n('made this month', s.made), n('costs', s.cost, (x) => money(x, 2)), n('profit', s.profit, (x) => money(x, 2)));
      const extra = k === 'studio'
        ? (() => { const L = D.leads || []; const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'); return L.filter((l) => l.stage === 'new').length + ' to call · ' + pl(L.filter((l) => l.preview_url).length, 'preview') + ' · ' + pl((D.clients || []).length, 'client'); })()
        : (() => { const e = (D.etsy || [])[0]; return e ? (e.orders_month ?? 0) + ' orders · ' + (e.visits_month ?? '—') + ' visits this month' : 'Shop numbers arrive after the daily check'; })();
      c.append(top, bars(s.months, B.color), nums, el('p', 'bz-card-x', extra + (s.needs.length ? ' · ' + s.needs.length + ' need you' : '')), el('span', 'bz-open', 'Open →'));
      grid.append(c);
    });
    parts.push(grid);
    // Shared + combined
    const made = ORDER.reduce((t, k) => t + S[k].made, 0), own = ORDER.reduce((t, k) => t + S[k].cost, 0);
    const k = el('div', 'bz-kpis');
    k.append(kpi('Both made', made, null, 'this month'), kpi('Their own costs', own, (x) => money(x, 2), 'studio + sheets'), kpi('Shared costs', sharedCost, (x) => money(x, 2), shared.map((c) => c.item).join(', ') || 'none'), kpi('Net after everything', made - own - sharedCost, (x) => money(x, 2), 'all businesses', made - own - sharedCost < 0));
    parts.push(panel('All businesses together', 'shared costs aren’t split between them', k));
    const goal = ((ctx.C && ctx.C.goalProgress) || [])[0];
    if (goal) parts.push(el('p', 'muted small bz-note', 'Goal: $5,000/month by Jan 1 · ' + goal.daysLeft + ' days left. Meadow Park pay isn’t counted here; it lives on the Money tab.'));
    return parts;
  }

  function render(ctx) {
    const box = $('biz-root'); if (!box || !ctx || !ctx.D) return;
    const seg = el('div', 'bz-seg');
    [['all', 'Overview'], ['studio', 'Clearform Studio'], ['sheets', 'ClearformSheets']].forEach(([k, n]) => {
      const b = el('button', view === k ? 'on' : '', n); b.type = 'button'; if (BIZ[k]) b.style.setProperty('--bz', BIZ[k].color);
      b.addEventListener('click', () => setView(k, ctx)); seg.append(b);
    });
    let parts = [];
    try { parts = view === 'studio' ? studio(ctx) : view === 'sheets' ? sheets(ctx) : overview(ctx); } catch (e) { console.error('biz', e); parts = [el('p', 'muted', 'Couldn’t draw this page.')]; }
    const body = el('div', 'bz-body bz-' + view); body.append(...parts);
    box.replaceChildren(seg, body);
  }
  window.HQ_BIZ = {render};
})();
