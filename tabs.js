// Draws the Today extras, School, Money, Sales and Goals tabs.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const money = (v, dp) => (v < 0 ? '−$' : '$') + Math.abs(+v || 0).toLocaleString('en-CA', {minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0});
  const day = (s) => s ? window.HQ_CALC.parse(s).toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'}) : '—';
  const pct = (n) => (isFinite(n) ? n : 0) + '%';

  function card(k, v, n, opt) {
    const c = el('div', 'card' + (opt && opt.hot ? ' hot' : ''));
    c.append(el('div', 'k', k), el('div', 'v', v));
    if (opt && opt.bar != null) { const b = el('div', 'bar'); const i = el('i'); i.style.width = Math.max(0, Math.min(100, opt.bar)) + '%'; b.append(i); c.append(b); }
    (Array.isArray(n) ? n : [n]).filter(Boolean).forEach((x) => c.append(el('div', 'n', x)));
    return c;
  }
  function table(cols, rows) {
    const w = el('div', 'tw'); const t = el('table', 'tbl');
    const hr = el('tr'); cols.forEach(([label, , num]) => hr.append(el('th', num ? 'num' : '', label)));
    const th = el('thead'); th.append(hr); t.append(th);
    const tb = el('tbody');
    rows.forEach((r) => { const tr = el('tr'); cols.forEach(([, f, num]) => { const v = f(r); const td = el('td', num ? 'num' : ''); if (v instanceof Node) td.append(v); else td.textContent = v == null ? '' : v; tr.append(td); }); tb.append(tr); });
    if (!rows.length) { const tr = el('tr'); const td = el('td', 'muted', 'Nothing yet.'); td.colSpan = cols.length; tr.append(td); tb.append(tr); }
    t.append(tb); w.append(t); return w;
  }
  const fill = (id, ...kids) => { const n = $(id); if (n) n.replaceChildren(...kids); };

  // Short daily lines, one per day
  const HYPE = [
    'Start before you feel ready. The feeling shows up after you begin.',
    'Five contacts today beats fifty someday.',
    'Boring reps, every day. That is the whole secret.',
    'You don’t need more time. You need the next block, started on time.',
    'Small business, big habits.',
    'Every quiz you finish is one less thing following you around.',
    'Do the hard thing first. The rest of the day gets easy.',
    'Switzerland is paid for one client at a time.',
    'Discipline is just remembering what you want.',
    'One focused hour beats a distracted day.'
  ];

  const BIZ_SHORT = {studio: 'Clearform', sheets: 'Sheets', rebateguard: 'RebateGuard'};
  function todoItem(t, ctx) {
    const li = el('li', 'item');
    const row = el('div', 'item-row'); row.append(el('span', 'pill', BIZ_SHORT[t.biz] || t.biz || 'Me'), el('span', 'item-t', t.text));
    const b = el('button', 'btn mini', 'Done'); b.type = 'button';
    const save = async (patch) => { const {error} = await ctx.sb.from('biz_todos').update(patch).eq('id', t.id); if (error) throw error; Object.assign(t, patch); ctx.rerender(); };
    b.addEventListener('click', async () => {
      li.hidden = true;
      try { await save({status: 'done', done_at: new Date().toISOString(), evidence: 'Ticked by you'}); } catch (e) { li.hidden = false; ctx.toast('That wasn’t saved. Try again.'); return; }
      window.HQ_UI.undoable('Done: “' + t.text.slice(0, 40) + '”.', () => save({status: 'open', done_at: null, evidence: null}));
    });
    li.append(row, b);
    return li;
  }
  function needsItem(r, ctx) {
    const li = el('li', 'item');
    const d = el('details');
    const s = el('summary');
    s.append(el('span', 'pill ' + (r.priority || 'low'), r.priority === 'med' ? 'medium' : r.priority || 'low'), el('span', 'item-t', r.title || r.item));
    d.append(s);
    {
      const body = el('div', 'item-b');
      if (r.area) body.append(el('div', 'k', r.area));
      if (r.item) body.append(el('p', '', r.item));
      if (r.action) { const p = el('p', 'act'); p.append(el('b', '', 'Next step: '), document.createTextNode(r.action)); body.append(p); }
      d.append(body);
    }
    const b = el('button', 'btn mini', 'Done'); b.type = 'button';
    b.addEventListener('click', async () => {
      li.hidden = true;
      const {error} = await ctx.sb.from('attention').update({status: 'done'}).eq('id', r.id);
      if (error) { li.hidden = false; ctx.toast('That wasn’t cleared. Try again.'); } else {
        r.status = 'done'; ctx.rerender();
        window.HQ_UI.undoable('Cleared “' + (r.title || r.item) + '”.', async () => { const {error: e2} = await ctx.sb.from('attention').update({status: 'open'}).eq('id', r.id); if (e2) throw e2; r.status = 'open'; ctx.rerender(); });
      }
    });
    li.append(d, b);
    return li;
  }

  async function tapOut(ctx, key, delta, silent) {
    const t = ctx.C.t;
    let row = ctx.D.outreach.find((r) => r.date === t);
    if (!row) { row = {user_id: ctx.user.id, date: t, contacted: 0, replies: 0, previews: 0, signed: 0}; ctx.D.outreach.push(row); }
    row[key] = Math.max(0, (+row[key] || 0) + delta);
    ctx.rerender();
    const {error} = await ctx.sb.from('outreach').upsert({user_id: ctx.user.id, date: t, contacted: row.contacted, replies: row.replies, previews: row.previews, signed: row.signed}, {onConflict: 'user_id,date'});
    if (error) { ctx.toast('That wasn’t saved. Try again.'); return; }
    if (!silent) window.HQ_UI.undoable((delta > 0 ? 'Added 1 to ' : 'Took 1 off ') + ({contacted: 'contacted', replies: 'replies', previews: 'previews', signed: 'signed'}[key] || key) + '.', () => tapOut(ctx, key, -delta, true));
  }

  function renderToday(ctx) {
    const C = ctx.C, D = ctx.D;
    $('hype').textContent = HYPE[Math.floor(Date.now() / 864e5) % HYPE.length];

    // To do: what Claude flagged, then every business's open to-dos (same rows as the Businesses tab); first 5, rest folded
    const todos = (D.todos || []).filter((t) => t.status === 'open').sort((a, b) => (a.sort ?? 100) - (b.sort ?? 100));
    const all = [...C.open.map((r) => needsItem(r, ctx)), ...todos.map((t) => todoItem(t, ctx))];
    const top = all.slice(0, 5), rest = all.slice(5);
    $('needs-count').textContent = all.length ? all.length + ' open' : '';
    fill('needs-list', ...(top.length ? top : [el('li', 'muted', 'All done. Nice.')]));
    $('needs-more-wrap').hidden = !rest.length;
    $('needs-more').textContent = 'Show ' + rest.length + ' more';
    fill('needs-rest', ...rest);

    // Outreach
    const o = C.todayOut;
    $('out-done').textContent = o.contacted;
    $('out-week').textContent = C.week.contacted + ' of ' + C.G.SALES_TARGETS.contacted + ' this week';
    $('out-minus').onclick = () => tapOut(ctx, 'contacted', -1);
    $('out-plus').onclick = () => tapOut(ctx, 'contacted', 1);
    fill('out-steps', ...[['replies', 'Replies'], ['previews', 'Previews'], ['signed', 'Signed']].map(([k, label]) => {
      const s = el('div', 'step');
      const minus = el('button', 'btn mini', '−'); minus.type = 'button'; minus.setAttribute('aria-label', 'One less ' + label.toLowerCase());
      const plus = el('button', 'btn mini', '+'); plus.type = 'button'; plus.setAttribute('aria-label', 'One more ' + label.toLowerCase());
      minus.addEventListener('click', () => tapOut(ctx, k, -1)); plus.addEventListener('click', () => tapOut(ctx, k, 1));
      s.append(el('span', 'k', label), minus, el('b', '', String(o[k] || 0)), plus);
      return s;
    }));
    fill('log-list', ...D.log.slice(0, 12).map((r) => { const li = el('li'); li.append(el('span', 'k', day(r.date) + ' · ' + (r.area || '')), el('div', '', r.did)); return li; }));
  }

  function renderMission(ctx) {
    const C = ctx.C, M = C.mission;
    const dots = el('div', 'dots'); M.last14.forEach((on) => dots.append(el('i', on ? 'on' : '')));
    const m1 = el('div', 'm'); m1.append(el('div', 'k', 'January needs'), el('div', 'mv', M.janClients + ' Grow client' + (M.janClients === 1 ? '' : 's')), el('div', 'n', money(M.janBiz) + ' from websites on top of shifts'));
    const m2 = el('div', 'm'); m2.append(el('div', 'k', 'Outreach streak'), el('div', 'mv', M.streak + ' day' + (M.streak === 1 ? '' : 's')), dots);
    const m3 = el('div', 'm'); m3.append(el('div', 'k', 'Move to Switzerland'), el('div', 'mv', M.moveClients + ' Grow clients'), el('div', 'n', 'to reach $5,000/mo profit'));
    fill('mission', m1, m2, m3);
  }

  function renderSchoolCards(ctx) {
    const S = ctx.C.school;
    const daysLeft = S.lastDay ? Math.max(0, Math.ceil((window.HQ_CALC.parse(S.lastDay) - window.HQ_CALC.parse(ctx.C.t)) / 864e5)) : 0;
    fill('school-cards',
      card('Tasks done', S.done + ' / ' + S.total, null, {bar: S.total ? S.done / S.total * 100 : 0}),
      card('Late', String(S.behind), 'Missed tasks still to do', {hot: S.behind > 0}),
      card('Next test', S.nextTest ? day(S.nextTest.date) : '—', S.nextTest ? S.nextTest.task : ''),
      card('Days to finish', String(daysLeft), 'All done by ' + day(S.lastDay)));
  }

  function renderMoney(ctx) {
    const C = ctx.C, J = C.job, inv = C.inv, g = C.goals[0];
    // Four numbers that matter
    fill('money-cards',
      card('Income this month', money(C.thisMonthIncome), '~' + money(C.projectedMonth) + ' by month end'),
      card('Checking', money(C.sweep.checking), C.sweep.move > 0 ? 'Move ' + money(C.sweep.move) + ' to savings' : money(C.sweep.reserved) + ' set aside for plans', {hot: C.sweep.move > 0}),
      card('Saved', money(C.savingsTotal), g.pct + '% of the ' + money(g.target) + ' goal', {bar: g.pct}),
      card('TFSA', inv ? money(inv.total_equity_cad) : '—', inv ? (inv.open_pnl_cad >= 0 ? '+' : '') + money(inv.open_pnl_cad) + ' gain' : 'Updated each morning'));
    // Next paycheque: one bar showing where it goes
    const pn = $('paynext');
    if (pn) {
      const h = el('div', 'pay-h'); h.append(el('b', '', 'Next payday · ' + day(J.nextPay.date)), el('span', 'muted small', '~' + money(J.nextPay.est) + ' after tax'));
      const rows = C.paySplit.filter((r) => r.next > 0), tot = rows.reduce((a, r) => a + r.next, 0) || 1;
      const bar = el('div', 'pay-bar'), leg = el('ul', 'pay-leg');
      rows.forEach((r, i) => {
        const seg = el('i', 'c' + i); seg.style.flex = String(r.next); seg.title = r.bucket + ': ' + money(r.next); bar.append(seg);
        const li = el('li'); li.append(el('span', 'dot c' + i), el('span', '', r.bucket.replace(' (buffer included)', '').replace(' or school fund', ' fund').replace(' · one time', '')), el('b', '', money(r.next))); leg.append(li);
      });
      pn.replaceChildren(h, bar, leg);
    }
    const unpaid = C.plannedUpcoming.filter((r) => r.type === 'planned');
    $('planned-total').textContent = unpaid.length ? money(unpaid.reduce((a, r) => a + (+r.amount_cad || 0), 0)) + ' total' : '';
    const mon = (s) => window.HQ_CALC.parse(String(s).slice(0, 7) + '-01').toLocaleDateString('en-CA', {month: 'short', year: 'numeric'});
    const markPaid = (r) => { const b = el('button', 'btn mini', 'Mark paid'); b.type = 'button'; b.addEventListener('click', async () => {
      const prev = {type: r.type, paid_on: r.paid_on || null}, now = ymdLocal(new Date());
      Object.assign(r, {type: 'paid', paid_on: now}); ctx.rerender();
      const {error} = await ctx.sb.from('expenses').update({type: 'paid', paid_on: now}).eq('id', r.id);
      if (error) { Object.assign(r, prev); ctx.rerender(); ctx.toast('Could not save.'); return; }
      window.HQ_UI.undoable(r.item + ' marked paid. It is under Bought now.', async () => { Object.assign(r, prev); ctx.rerender(); await ctx.sb.from('expenses').update(prev).eq('id', r.id); });
    }); return b; };
    fill('pers-planned', table([['When', (r) => (r.from_pay ? day(r.from_pay) + ' cheque' : mon(r.month))], ['What', (r) => r.item.replace(/ \(.*\)$/, '')], ['Cost', (r) => money(r.amount_cad), 1], ['', (r) => markPaid(r)]], unpaid));
    // Details (folded)
    fill('money-sources', table([['Source', (r) => r.source], ['This month', (r) => money(r.this_month), 1], ['All time', (r) => money(r.all_time), 1]], C.incomeBySource));
    fill('job-cards',
      card('Paid this month', money(J.net), 'Take-home · ' + money(J.grossPaid) + ' before tax'),
      card('Worked this month', J.hours + ' h', J.shifts + ' shifts · ' + J.upcoming + ' to go'),
      card('Last paycheque', J.lastPay ? money(J.lastPay.net_cad) : '—', J.lastPay ? day(J.lastPay.paid) + ' · ' + J.lastPay.hours + ' hours' : ''));
    $('job-note').textContent = J.nph ? 'You take home about ' + money(J.nph, 2) + ' an hour.' : '';
    fill('biz-cards', card('Made', money(C.businessMonth)), card('Costs', money(C.monthlySpend), 'Itemized on Subscriptions'), card('Profit', money(C.businessNet), null, {hot: C.businessNet < 0}));
    $('inv-asof').textContent = inv ? 'Questrade TFSA · ' + new Date(inv.as_of).toLocaleString('en-CA', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : 'Updated each morning';
    fill('inv-cards', card('Invested', inv ? money(inv.market_value_cad, 2) : '—'), card('Cash', inv ? money(inv.cash_cad, 2) : '—'), card('Gain / loss', inv ? money(inv.open_pnl_cad, 2) : '—', null, {hot: inv && inv.open_pnl_cad < 0}));
    fill('inv-holdings', table([['Symbol', (r) => r.symbol], ['Shares', (r) => String(r.qty), 1], ['Avg price', (r) => money(r.avg_price, 2), 1]], (inv && inv.positions) || []));
    renderBought(ctx);
  }


  // Website visitors (Cloudflare Web Analytics, real people only), fetched at most every 10 minutes
  let siteCache = null, siteAt = 0, siteBusy = false;
  function renderSite(ctx) {
    const box = $('site-stats'); if (!box) return;
    const draw = (d) => {
      if (!d) return;
      if (d.error) {
        box.replaceChildren(el('p', 'muted small', d.error === 'setup' ? 'Not connected yet: add the Cloudflare key in Supabase (see the setup note from Claude).' : 'Couldn’t load visitor stats' + (d.message ? ': ' + d.message : '.')));
        return;
      }
      $('site-asof').textContent = 'clearformstudio.ca · ' + new Date(d.updated).toLocaleTimeString('en-CA', {hour: 'numeric', minute: '2-digit'});
      const cards = el('div', 'cards');
      cards.append(card('Visits, last 24 h', String(d.day.visits), d.day.views + ' page views'), card('Visits, last 7 days', String(d.week.visits), d.week.views + ' page views'));
      const max = Math.max(1, ...d.days.map((x) => x.visits));
      const bars = el('div', 'site-days');
      d.days.forEach((x) => {
        const col = el('div', 'sd'); const b = el('i'); b.style.height = Math.round(x.visits / max * 100) + '%'; b.title = x.date + ': ' + x.visits + ' visits';
        col.append(b, el('span', '', window.HQ_CALC.parse(x.date).toLocaleDateString('en-CA', {weekday: 'narrow'})));
        bars.append(col);
      });
      const list = (title, rows, key) => { const w = el('div', 'site-list'); w.append(el('div', 'k', title)); (rows.length ? rows : [{name: 'Nothing yet', [key]: ''}]).forEach((r) => { const li = el('div', 'row'); li.append(el('span', '', r.name), el('b', '', String(r[key]))); w.append(li); }); return w; };
      const grid = el('div', 'site-grid');
      grid.append(list('Came from', d.referrers, 'visits'), list('Pages viewed', d.pages.map((r) => ({...r, name: r.name === '/' ? 'Homepage' : r.name.replace(/^\/samples\/([^/]+)\/?$/, 'Sample: $1')})), 'views'), list('Country', d.countries, 'visits'));
      box.replaceChildren(cards, bars, grid);
    };
    draw(siteCache);
    if (siteBusy || Date.now() - siteAt < 6e5) return;
    siteBusy = true;
    ctx.sb.functions.invoke('site-stats').then(({data, error}) => { siteCache = error ? {error: 'failed', message: error.message} : data; siteAt = Date.now(); draw(siteCache); }).catch((e) => { siteCache = {error: 'failed', message: String(e)}; draw(siteCache); }).finally(() => { siteBusy = false; });
  }

  function renderSales(ctx) {
    try { renderSite(ctx); } catch (e) { console.error(e); }
    const C = ctx.C, T = C.G.SALES_TARGETS;
    fill('week-cards', ...[['contacted', 'Contacted'], ['replies', 'Replies'], ['previews', 'Previews sent'], ['signed', 'Signed']].map(([k, label]) =>
      card(label, C.week[k] + ' / ' + T[k], null, {bar: T[k] ? C.week[k] / T[k] * 100 : 0})));
    fill('past-weeks', table([['Week of', (r) => day(r.week)], ['Contacted', (r) => String(r.contacted), 1], ['Replies', (r) => String(r.replies), 1], ['Previews', (r) => String(r.previews), 1], ['Signed', (r) => String(r.signed), 1]], C.weeks));
    const launch = C.active.filter((c) => c.plan === 'Launch').length, grow = C.active.filter((c) => c.plan === 'Grow').length;
    fill('mrr-cards',
      card('Recurring a month', money(C.mrr), Math.round(C.mrr / C.G.MRR_TARGET * 100) + '% of ' + money(C.G.MRR_TARGET), {bar: C.mrr / C.G.MRR_TARGET * 100}),
      card('Active clients', String(C.active.length), launch + ' Launch · ' + grow + ' Grow'));
    fill('clients', table([['Business', (r) => r.business], ['Plan', (r) => r.plan || ''], ['Monthly', (r) => money(r.monthly), 1], ['Status', (r) => r.status]], ctx.D.clients.filter((c) => (c.biz || 'studio') === 'studio')));
  }

  function renderGoals(ctx) {
    const C = ctx.C;
    fill('goal-cards', ...C.goalProgress.map((g) => card(g.label, money(g.amount) + '/mo', g.pct + '% there · ' + g.daysLeft + ' days left', {bar: g.pct})));
    // Simple bar chart: income per month against the first goal line
    const rows = C.incomeMonthly.slice(-6);
    const box = $('goal-chart');
    if (box) {
      const W = Math.max(280, box.clientWidth || 600), H = 200, P = {l: 44, r: 8, t: 10, b: 24};
      const max = Math.max(C.G.GOALS[0].amount, ...rows.map((r) => r.total)) * 1.1;
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'gchart');
      const y = (v) => P.t + (H - P.t - P.b) * (1 - v / max);
      const bw = rows.length ? (W - P.l - P.r) / rows.length : 0;
      [0, max / 2, C.G.GOALS[0].amount].forEach((v) => {
        const tx = document.createElementNS(ns, 'text'); tx.setAttribute('x', P.l - 6); tx.setAttribute('y', y(v) + 4); tx.setAttribute('text-anchor', 'end'); tx.textContent = '$' + Math.round(v / 1000 * 10) / 10 + 'k'; svg.append(tx);
      });
      rows.forEach((r, i) => {
        const x = P.l + i * bw + bw * 0.2, w = bw * 0.6;
        const b = document.createElementNS(ns, 'rect'); b.setAttribute('x', x); b.setAttribute('y', y(r.total)); b.setAttribute('width', w); b.setAttribute('height', Math.max(0, y(0) - y(r.total))); b.setAttribute('class', 'bar-total');
        const ti = document.createElementNS(ns, 'title'); ti.textContent = r.month + ': ' + money(r.total) + (r.passive ? ' (' + money(r.passive) + ' passive)' : ''); b.append(ti); svg.append(b);
        if (r.passive) { const p = document.createElementNS(ns, 'rect'); p.setAttribute('x', x); p.setAttribute('y', y(r.passive)); p.setAttribute('width', w); p.setAttribute('height', y(0) - y(r.passive)); p.setAttribute('class', 'bar-passive'); svg.append(p); }
        const lb = document.createElementNS(ns, 'text'); lb.setAttribute('x', x + w / 2); lb.setAttribute('y', H - 6); lb.setAttribute('text-anchor', 'middle'); lb.textContent = window.HQ_CALC.parse(r.month + '-01').toLocaleDateString('en-CA', {month: 'short'}); svg.append(lb);
      });
      const gl = document.createElementNS(ns, 'line'); gl.setAttribute('x1', P.l); gl.setAttribute('x2', W - P.r); gl.setAttribute('y1', y(C.G.GOALS[0].amount)); gl.setAttribute('y2', y(C.G.GOALS[0].amount)); gl.setAttribute('class', 'goal-line'); svg.append(gl);
      box.replaceChildren(svg, (() => { const l = el('div', 'legend'); l.append(el('span', 'sw total'), document.createTextNode('Income '), el('span', 'sw passive'), document.createTextNode('Passive '), el('span', 'sw goal'), document.createTextNode('$5,000 goal')); return l; })());
    }
    fill('swiss-cards',
      card('Target', money(C.G.SWISS_TARGET_CAD) + '/mo', 'Business profit'),
      card('Profit this month', money(C.businessNet, 2)),
      card('There', pct(Math.max(0, C.swissPct)), null, {bar: C.swissPct}),
      card('Living costs there', money(C.G.SWISS_MONTHLY_CHF * C.G.CHF_CAD) + '/mo', '1,400 CHF a month'));
    const trips = [
      {k: 'Switzerland · Lea + ski', date: '2027-02-04', n: 'Leaves YVR Thu Feb 4, 12:45 pm · back Sun Feb 21', exp: 'e1'},
      {k: 'Puerto Vallarta', date: '2027-03-22', n: 'From YVR, Mar 22, 2027', exp: 'e2'}
    ];
    fill('trip-cards', ...trips.map((tr) => {
      const days = Math.ceil((window.HQ_CALC.parse(tr.date) - window.HQ_CALC.parse(C.t)) / 864e5);
      const e = ctx.D.expenses.find((x) => x.id === tr.exp); const have = C.funded[tr.exp] || 0;
      const paid = e && e.type === 'paid';
      const c = card(tr.k, days + ' days', [tr.n, paid ? '✓ Flights booked and paid · ' + money(e.amount_cad) : e ? '⚠ Not booked yet · ' + money(have) + ' of ' + money(e.amount_cad) + ' set aside' : ''], {bar: paid ? 100 : e && +e.amount_cad ? have / e.amount_cad * 100 : null});
      if (paid) c.classList.add('booked');
      if (e) {
        // Tick it off once it's booked (or untick if that was a mistake)
        const lb = el('label', 'trip-tick'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = paid;
        lb.append(cb, document.createTextNode(paid ? ' Booked' : ' Mark booked'));
        cb.addEventListener('change', async () => {
          const prev = e.type, prevOn = e.paid_on || null; e.type = cb.checked ? 'paid' : 'planned'; e.paid_on = cb.checked ? ymdLocal(new Date()) : null; ctx.rerender();
          const {error} = await ctx.sb.from('expenses').update({type: e.type, paid_on: e.paid_on}).eq('id', e.id);
          if (error) { e.type = prev; e.paid_on = prevOn; ctx.rerender(); ctx.toast('Not saved: ' + error.message); return; }
          window.HQ_UI.undoable(cb.checked ? tr.k + ' marked booked.' : tr.k + ' marked not booked.', async () => { e.type = prev; e.paid_on = prevOn; ctx.rerender(); await ctx.sb.from('expenses').update({type: prev, paid_on: prevOn}).eq('id', e.id); });
        });
        c.append(lb);
      }
      return c;
    }));
  }

  // Bought: one-time spending (things bought, paid trips, one-time business costs). Subscriptions stay on their own page.
  const ymdLocal = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const BIZN = {studio: 'Clearform Studio', sheets: 'ClearformSheets', rebateguard: 'RebateGuard', shared: 'Business'};
  function renderBought(ctx) {
    const box = $('bought'); if (!box) return;
    const D = ctx.D, now = new Date(), m = ymdLocal(now).slice(0, 7), y = m.slice(0, 4);
    const lm = (() => { const d = new Date(now.getFullYear(), now.getMonth() - 1, 1); return ymdLocal(d).slice(0, 7); })();
    const rows = [
      ...(D.expenses || []).filter((e) => e.type === 'spent' || e.type === 'paid').map((e) => ({when: String(e.paid_on || e.month), item: e.item, what: e.category || 'Personal', amt: +e.amount_cad || 0})),
      ...(D.costs || []).filter((c) => c.once_month && c.once_month <= m).map((c) => ({when: c.once_month, item: c.item, what: BIZN[c.business] || 'Business', amt: +c.monthly || 0}))
    ].sort((a, b) => (a.when < b.when ? 1 : -1));
    const tot = (f) => rows.filter(f).reduce((a, r) => a + r.amt, 0);
    const p = el('div', 'panel');
    const h = el('div', 'panel-h'); h.append(el('h2', '', 'Bought'), el('span', 'muted small', 'Log with ＋ → Spent')); p.append(h);
    const tl = el('div', 'b-tots');
    [['This month', tot((r) => r.when.slice(0, 7) === m)], ['Last month', tot((r) => r.when.slice(0, 7) === lm)], ['This year', tot((r) => r.when.slice(0, 4) === y)]].forEach(([k, v]) => { const d = el('div'); d.append(el('span', '', k), el('b', '', money(v))); tl.append(d); });
    p.append(tl);
    const item = (r) => { const li = el('li'); const l = el('div', 'grow'); l.append(el('b', '', r.item), el('span', 'muted small', r.what + ' · ' + (r.when.length > 7 ? day(r.when) : window.HQ_CALC.parse(r.when + '-01').toLocaleDateString('en-CA', {month: 'short', year: 'numeric'})))); li.append(l, el('span', 'num', money(r.amt))); return li; };
    const ul = el('ul', 'subs bought');
    if (!rows.length) ul.append(el('li', 'muted', 'Nothing yet. Tap ＋ → Spent when you buy something.'));
    rows.slice(0, 4).forEach((r) => ul.append(item(r)));
    p.append(ul);
    if (rows.length > 4) { const d = el('details', 'more'); d.append(el('summary', '', 'Show all ' + rows.length)); const u2 = el('ul', 'subs bought'); rows.slice(4, 60).forEach((r) => u2.append(item(r))); d.append(u2); p.append(d); }
    box.replaceChildren(p);
  }

  // Life goals: the things William wants, what they cost, and the levels to get there (settings key 'life_goals', priced by Claude)
  const big = (v) => (v >= 1e6 ? '$' + (Math.round(v / 1e5) / 10).toLocaleString('en-CA') + 'M' : v >= 1e4 ? '$' + Math.round(v / 1e3) + 'k' : money(v));
  function renderLife(ctx) {
    const row = (ctx.D.settings || []).find((x) => x.key === 'life_goals'), L = row && row.value;
    const box = $('life-goals'); if (!box) return;
    if (!L || !L.buy) { box.replaceChildren(); return; }
    const C = ctx.C, rate = +L.rate || 0.035, yrs = +L.years || 10, have = C.savingsTotal || 0;
    const items = [...L.buy, ...(L.yearly || []).map((g) => ({...g, cost: 0, yearly: g.cost}))];
    const once = items.reduce((a, g) => a + g.cost, 0), yearly = items.reduce((a, g) => a + (g.yearly || 0), 0);
    // Investments pay out before tax: draw enough that the yearly costs are covered after ~invTax
    const net = 1 - (+L.invTax || 0), number = once + yearly / net / rate;
    // A month, after tax: what to invest monthly so that in `yrs` years (growing at `growth`) you can buy it and fund its yearly cost forever
    const growth = +L.growth || 0.05, gm = growth / 12, fv = (Math.pow(1 + gm, yrs * 12) - 1) / gm;
    const mo = (g) => (g.cost + (g.yearly || 0) / net / rate) / fv;
    const bar = (pct) => { const b = el('div', 'bar'); const i = el('i'); i.style.width = Math.max(0, Math.min(100, pct)) + '%'; b.append(i); return b; };
    const stat = (k, v, n) => { const d = el('div', 'lg-stat'); d.append(el('div', 'lg-k', k), el('div', 'lg-big', v)); if (n) d.append(n); return d; };

    const p = el('div', 'panel lg');
    const h = el('div', 'panel-h'); h.append(el('h2', '', 'Life goals'), el('span', 'muted small', 'Prices ' + day(L.checked))); p.append(h);

    const saved = el('div'); saved.append(bar(have / number * 100), el('div', 'lg-n', money(have) + ' saved'));
    const hero = el('div', 'lg-hero');
    hero.append(stat('Your number', big(number), saved));
    p.append(hero);

    // Spots: one small tile per kind of goal (Houses, Cars, Boat…). Tap one to see every goal in it and real listings with average prices.
    const R = Object.assign({usd: 1.4, eur: 1.6, chf: 1.75}, L.rates || {});
    const cad = (x) => x.cad || (x.eur ? x.eur * R.eur : x.chf ? x.chf * R.chf : x.usd ? x.usd * R.usd : 0);
    const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
    const gAvg = (g) => avg((g.picks || []).map(cad).filter((v) => v > 0));
    const isVeh = (s) => s.id === 'cars' || s.id === 'boat';
    // Value of one place/car: a car counts fully specced (base + its build options); a place is its average listing
    const gVal = (g, s) => gAvg(g) + (isVeh(s) ? ((g.spec && g.spec.items) || []).reduce((t, [, v]) => t + (typeof v === 'number' ? v : 0), 0) : 0);
    const taxed = (v) => v + v * 0.25 + Math.max(0, Math.min(v * 0.10, (v - 100000) * 0.20));
    const spotTotal = (s) => { const vals = (s.groups || []).map((g) => gVal(g, s)).filter((v) => v > 0); return {n: vals.length, total: vals.reduce((a, v) => a + v, 0), taxed: vals.reduce((a, v) => a + taxed(v), 0)}; };
    const spots = (L.spots || []).map((s) => ({...s, items: items.filter((g) => (s.goals || []).includes(g.what))}));
    const left = items.filter((g) => !spots.some((s) => s.items.includes(g)));
    if (left.length) spots.push({id: 'other', name: 'Other', sub: '', items: left});
    const costOf = (list) => { const o = list.reduce((a, g) => a + g.cost, 0), y = list.filter((g) => !g.cost).reduce((a, g) => a + (g.yearly || 0), 0); return [o ? big(o) : '', y ? big(y) + '/yr' : ''].filter(Boolean).join(' + '); };
    // One vehicle up close: swipeable photos (outside and inside), then every spec, then your build
    const imgSrc = (ph, w) => ph.url || 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(ph.file) + '?width=' + (w || 1280);
    const openVehicle = (g, s) => {
      const w = el('div', 'veh');
      const pics = [g.photo, ...(g.gallery || [])].filter((ph) => ph && (ph.url || ph.file));
      const strip = el('div', 'veh-strip'); strip.setAttribute('data-noswipe', '');
      const count = el('span', 'veh-count', '1 / ' + pics.length);
      pics.forEach((ph, i) => {
        const fig = el('figure', 'veh-pic');
        const img = el('img'); img.alt = g.name + ' photo ' + (i + 1); img.referrerPolicy = 'no-referrer'; img.loading = i < 2 ? 'eager' : 'lazy'; img.src = imgSrc(ph);
        img.addEventListener('error', () => { fig.remove(); count.textContent = '1 / ' + strip.children.length; });
        fig.append(img);
        if (ph.cap) fig.append(el('figcaption', '', ph.cap));
        strip.append(fig);
      });
      strip.addEventListener('scroll', () => { const i = Math.round(strip.scrollLeft / (strip.clientWidth || 1)); count.textContent = (i + 1) + ' / ' + strip.children.length; }, {passive: true});
      const nav = el('div', 'veh-nav');
      const step = (d) => strip.scrollBy({left: d * strip.clientWidth, behavior: 'smooth'});
      const prev = el('button', 'veh-arrow', '‹'), next = el('button', 'veh-arrow', '›');
      prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous photo'); next.setAttribute('aria-label', 'Next photo');
      prev.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
      nav.append(prev, count, next);
      const stage = el('div', 'veh-stage'); stage.append(strip, nav); w.append(stage);
      // Price, same math as the spot sheet
      const extra = ((g.spec && g.spec.items) || []).reduce((t, [, v]) => t + (typeof v === 'number' ? v : 0), 0);
      const full = (gAvg(g) || 0) + extra;
      const pr = el('div', 'veh-price'); pr.append(el('b', '', big(full)), el('span', '', s.id === 'boat' ? 'asking price, before tax' : 'fully specced · ≈ ' + big(taxed(full)) + ' with BC taxes'));
      w.append(pr);
      // Every spec, in sections
      (g.specs || []).forEach(([head, rows]) => {
        const sec = el('section', 'veh-sec'); sec.append(el('h4', '', head));
        const dl = el('dl');
        rows.forEach(([k, v]) => dl.append(el('dt', '', k), el('dd', '', v)));
        sec.append(dl); w.append(sec);
      });
      // Your build: colour, interior and the options in the price
      if (g.spec) {
        const sec = el('section', 'veh-sec'); sec.append(el('h4', '', 'Your build'));
        const dl = el('dl');
        if (g.spec.colour) { const dd = el('dd'); const sw = el('i', 'veh-sw'); sw.style.background = g.spec.colour.hex; dd.append(sw, g.spec.colour.name); dl.append(el('dt', '', 'Colour'), dd); }
        if (g.spec.interior) dl.append(el('dt', '', 'Interior'), el('dd', '', g.spec.interior));
        (g.spec.items || []).forEach(([k, v]) => dl.append(el('dt', '', k), el('dd', '', typeof v === 'number' ? '+' + money(v) : 'Included')));
        sec.append(dl); w.append(sec);
      }
      // More photos from the web, inside and out
      const q = g.search || g.name;
      const links = el('div', 'veh-links');
      [['Inside photos', q + ' interior'], ['More photos', q]].forEach(([t, qq]) => { const a = el('a', 'btn ghost', t + ' ↗'); a.href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(qq); a.target = '_blank'; a.rel = 'noopener'; links.append(a); });
      w.append(links);
      if (g.specSrc) w.append(el('p', 'lg-foot', g.specSrc));
      window.HQ_UI.sheet(g.name, w, {noFocus: true, wide: true});
    };
    const openSpot = (s) => {
      const w = el('div', 'spot-sheet');
      // One average for the whole spot (average of each place's or car's average), not one per group
      const vehicle = s.id === 'cars' || s.id === 'boat';
      const T = spotTotal(s);
      if (T.n) {
        // Total for everything in this spot (e.g. 4 places at ~$7.3M = ~$29M)
        const top = el('div', 'spot-one');
        const l = el('div'); l.append(el('span', '', 'Total · ' + T.n + ' ' + (s.unit || 'pick') + (T.n === 1 ? '' : 's')), el('small', '', 'avg ' + big(T.total / T.n) + (vehicle ? ' · ≈ ' + big(T.taxed) + ' with BC taxes' : '')));
        top.append(l, el('b', '', big(T.total))); w.append(top);
      }
      (s.groups || []).forEach((g) => {
        const h = el('div', 'spot-gh' + (vehicle ? ' car-h' : ''));
        const hl = el('div'); hl.append(el('h4', '', g.name), el('span', '', vehicle ? '' : (g.note || '')));
        h.append(hl); w.append(h);
        // Vehicles: one card per car = photo with the price printed right under it
        const mine = vehicle ? (s.items.find((it) => it.what === g.name) || (s.groups.length === 1 ? s.items[0] : null)) : null;
        const f = el('figure', 'spot-photo');
        if (g.photo && (g.photo.file || g.photo.url)) {
          const img = el('img'); img.loading = 'lazy'; img.alt = g.name; img.referrerPolicy = 'no-referrer';
          img.src = g.photo.url || 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(g.photo.file) + '?width=900';
          img.addEventListener('error', () => img.remove());
          f.append(img);
        }
        if (vehicle) {
          // One number: the car fully specced (base + the options in its build), and roughly what that is with BC taxes
          const extra = ((g.spec && g.spec.items) || []).reduce((t, [, v]) => t + (typeof v === 'number' ? v : 0), 0);
          const full = (gAvg(g) || 0) + extra;
          const withTax = full + full * 0.25 + Math.max(0, Math.min(full * 0.10, (full - 100000) * 0.20)); // 20% BC PST + 5% GST + federal luxury tax
          const pr = el('div', 'spot-cap');
          pr.append(el('b', '', big(full)), el('span', '', 'fully specced · ≈ ' + big(withTax) + ' with BC taxes'));
          f.append(pr);
        }
        if (g.photo && (g.photo.file || g.photo.url)) {
          const cap = el('figcaption'); const a = el('a', '', g.photo.file ? 'Photo: ' + (g.photo.by || 'Wikimedia Commons') + ' · Wikimedia Commons' : 'Photo'); a.href = g.photo.file ? 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(g.photo.file) : g.photo.url; a.target = '_blank'; a.rel = 'noopener';
          if (g.photo.note) cap.append(g.photo.note + ' · '); cap.append(a); f.append(cap);
        }
        if (f.childNodes.length) w.append(f);
        // Vehicles: tap the photo for the full gallery (outside + inside) and every spec
        if (vehicle && (g.gallery || g.specs)) {
          f.classList.add('tappable'); f.setAttribute('role', 'button'); f.tabIndex = 0;
          f.append(el('span', 'veh-more', 'Photos and specs ›'));
          const go = (e) => { if (e.target.closest('a')) return; openVehicle(g, s); };
          f.addEventListener('click', go); f.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(e); });
        }
        const ul = el('ul', 'spot-picks');
        (g.picks || []).forEach((x) => {
          const li = el('li'); const l = el('div');
          const nm = x.url ? el('a', '', x.name) : el('b', '', x.name);
          if (x.url) { nm.href = x.url; nm.target = '_blank'; nm.rel = 'noopener'; }
          l.append(nm); if (x.note) l.append(el('span', '', x.note));
          li.append(l); ul.append(li);
        });
        // Places: just the asking prices as chips, highest first (no house names or details)
        if (!vehicle) {
          const vals = (g.picks || []).map((x) => (x.ask ? null : cad(x))).filter((v) => v > 0).sort((a, b) => b - a);
          const ch = el('div', 'price-chips');
          vals.forEach((v) => ch.append(el('span', '', big(v))));
          if ((g.picks || []).some((x) => x.ask)) ch.append(el('span', 'ask', 'On request'));
          w.append(ch);
        }
      });
      if (s.items.length && !vehicle) {
        w.append(el('h4', 'spot-plan', 'In your plan'));
        s.items.forEach((g) => {
          const d = el('div', 'spot-goal'); const t = el('div', 'spot-row');
          const l = el('div'); l.append(el('b', '', g.what), el('span', '', g.sub || ''));
          const r = el('div', 'lg-r'); r.append(el('b', '', g.cost ? big(g.cost) : big(g.yearly) + '/yr'), el('span', '', big(mo(g)) + '/mo to save'));
          t.append(l, r); d.append(t); if (g.note) d.append(el('p', '', g.note)); w.append(d);
        });
      }
      if (s.groups) w.append(el('p', 'lg-foot', 'The average is from real asking prices on ' + day(L.checked) + ', in CAD.' + (s.id === 'cars' ? ' Before tax: BC adds about 25–30% on cars this price.' : '') + ''));
      window.HQ_UI.sheet(s.name, w, {noFocus: true, wide: true});
    };
    const grid = el('div', 'spots');
    spots.forEach((s) => {
      const b = el('button', 'spot'); b.type = 'button';
      const T = spotTotal(s);
      b.append(el('span', 'spot-k', s.name));
      if (T.n) {
        b.append(el('span', 'spot-v', big(T.total)), el('span', 'spot-n', T.n + ' ' + (s.unit || 'pick') + (T.n === 1 ? '' : 's') + ' · avg ' + big(T.total / T.n)));
      } else {
        b.append(el('span', 'spot-v', costOf(s.items)), el('span', 'spot-n', s.sub || (s.items.length + ' goals')));
      }
      b.addEventListener('click', () => openSpot(s)); grid.append(b);
    });
    // Upkeep: every yearly running cost of the things you own (homes, cars, boat), in one place
    const owned = spots.map((s) => ({s, list: s.items.filter((g) => g.cost && g.yearly)})).filter((x) => x.list.length);
    const upkeep = owned.reduce((a, x) => a + x.list.reduce((t, g) => t + g.yearly, 0), 0);
    if (upkeep) {
      const b = el('button', 'spot'); b.type = 'button';
      b.append(el('span', 'spot-k', 'Upkeep'), el('span', 'spot-v', big(upkeep) + '/yr'), el('span', 'spot-n', 'Running your homes, cars and boat'));
      b.addEventListener('click', () => {
        const w = el('div', 'spot-sheet');
        const top = el('div', 'spot-one'); const l = el('div');
        l.append(el('span', '', 'Every year, on top of the prices'), el('small', '', 'needs ≈ ' + big(upkeep / net / rate) + ' invested to pay it for good'));
        top.append(l, el('b', '', big(upkeep) + '/yr')); w.append(top);
        owned.forEach(({s, list}) => {
          const sum = list.reduce((t, g) => t + g.yearly, 0);
          const h = el('div', 'spot-gh'); const hl = el('div'); hl.append(el('h4', '', s.name), el('span', '', big(sum) + ' a year')); h.append(hl); w.append(h);
          list.forEach((g) => {
            const d = el('div', 'spot-goal'); const t = el('div', 'spot-row');
            const gl = el('div'); gl.append(el('b', '', g.what), el('span', '', g.sub || ''));
            const r = el('div', 'lg-r'); r.append(el('b', '', big(g.yearly) + '/yr'), el('span', '', Math.round(g.yearly / 12).toLocaleString('en-CA', {style: 'currency', currency: 'CAD', maximumFractionDigits: 0}) + '/mo'));
            t.append(gl, r); d.append(t); w.append(d);
          });
        });
        w.append(el('p', 'lg-foot', 'Upkeep covers staff, maintenance, insurance, berths and taxes, not the purchase prices. Already included in your number.'));
        window.HQ_UI.sheet('Upkeep', w, {noFocus: true, wide: true});
      });
      grid.append(b);
    }
    p.append(grid);

    // Dream reel: big swipeable photo cards for every car and place, tap one to open its spot
    const photoSrc = (ph) => ph.url || 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(ph.file) + '?width=900';
    const reel = el('div', 'reel'); reel.setAttribute('data-noswipe', '');
    spots.forEach((sp) => (sp.groups || []).forEach((g) => {
      const v = gVal(g, sp); if (!v && !g.photo) return;
      const c = el('button', 'reel-card'); c.type = 'button';
      if (g.photo && (g.photo.file || g.photo.url)) { const img = el('img'); img.loading = 'lazy'; img.alt = g.name; img.referrerPolicy = 'no-referrer'; img.src = photoSrc(g.photo); img.addEventListener('error', () => img.remove()); c.append(img); }
      const t = el('div', 'reel-t');
      t.append(el('span', 'reel-k', isVeh(sp) ? (sp.id === 'boat' ? 'Boat' : 'Car') : 'Home'), el('b', '', g.name), el('span', 'reel-p', v ? big(v) + (isVeh(sp) ? ' fully specced' : ' avg') : ''));
      c.append(t);
      c.addEventListener('click', () => openSpot(sp));
      reel.append(c);
    }));
    const reelWrap = el('div', 'reel-wrap');
    const rh = el('div', 'reel-h'); rh.append(el('h2', '', 'The dream'), el('span', 'muted small', 'Swipe · tap to open'));
    reelWrap.append(rh, reel);

    const lv = el('ol', 'lg-levels journey');
    const curIdx = L.levels.findIndex((x) => (x.kind === 'profit' ? C.businessNet : have) < x.amount);
    L.levels.forEach((x, i) => {
      const cur = x.kind === 'profit' ? C.businessNet : have, pct = Math.max(0, Math.min(100, Math.round(cur / x.amount * 100)));
      const li = el('li', i < curIdx || curIdx < 0 ? 'done' : i === curIdx ? 'here' : 'later'); li.title = x.takes || '';
      const top = el('div', 'lg-lt'); top.append(el('span', '', x.name), el('b', '', x.kind === 'profit' ? money(x.amount) + '/mo' : big(x.amount)));
      li.append(top);
      if (i === curIdx) { li.append(bar(pct), el('p', 'jr-here', 'You are here · ' + pct + '%' + (x.takes ? ' · ' + x.takes : ''))); }
      lv.append(li);
    });
    const jh = el('div', 'panel-h jr-h'); jh.append(el('h2', '', 'The road'), el('span', 'muted small', 'Level ' + ((curIdx < 0 ? L.levels.length : curIdx) + 1) + ' of ' + L.levels.length));
    p.append(jh, lv, el('p', 'lg-foot', 'Tap a spot to see your goals and real listings. Includes ~' + Math.round((+L.invTax || 0) * 100) + '% tax on what your investments pay you. Rough numbers, not financial advice.'));
    box.replaceChildren(reelWrap, p);
    // Count the big number up when Goals opens
    const bigN = p.querySelector('.lg-hero .lg-big');
    if (bigN && window.HQ_DECK && window.HQ_DECK.countUp && !document.body.classList.contains('no-motion')) window.HQ_DECK.countUp(bigN, number, big, 1400);
  }

  window.HQ_TABS = {
    render(ctx) {
      try { renderToday(ctx); } catch (e) { console.error(e); }
      try { renderSchoolCards(ctx); } catch (e) { console.error(e); }
      try { renderMoney(ctx); } catch (e) { console.error(e); }
      try { renderSales(ctx); } catch (e) { console.error(e); }
      try { renderGoals(ctx); renderMission(ctx); } catch (e) { console.error(e); }
      try { renderLife(ctx); } catch (e) { console.error(e); }
    }
  };
})();
