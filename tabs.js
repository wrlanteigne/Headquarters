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
    const C = ctx.C, D = ctx.D, J = C.job, inv = C.inv, g = C.goals[0];
    const box = $('money-top'); if (!box) return;
    const kmoney = (v) => (Math.abs(v) >= 1e4 ? big(v) : money(v));
    const mon = (s) => window.HQ_CALC.parse(String(s).slice(0, 7) + '-01').toLocaleDateString('en-CA', {month: 'short', year: 'numeric'});
    const sheet = (title, ...kids) => { const w = el('div', 'spot-sheet'); w.append(...kids.filter(Boolean)); window.HQ_UI.sheet(title, w, {noFocus: true, wide: true}); };
    const one = (label, sub, val) => { const d = el('div', 'spot-one'); const l = el('div'); l.append(el('span', '', label)); if (sub) l.append(el('small', '', sub)); d.append(l, el('b', '', val)); return d; };
    const head = (t, sub) => { const h = el('div', 'spot-gh'); const l = el('div'); l.append(el('h4', '', t)); if (sub) l.append(el('span', '', sub)); h.append(l); return h; };
    const row = (t, sub, v, vsub, extra) => { const d = el('div', 'spot-goal'); const r = el('div', 'spot-row'); const l = el('div'); l.append(el('b', '', t)); if (sub) l.append(el('span', '', sub)); const rr = el('div', 'lg-r'); rr.append(el('b', '', v)); if (vsub) rr.append(el('span', '', vsub)); r.append(l, rr); d.append(r); if (extra) d.append(extra); return d; };
    const foot = (t) => el('p', 'lg-foot', t);
    const bar = (pct) => { const b = el('div', 'bar'); const i = el('i'); i.style.width = Math.max(0, Math.min(100, pct)) + '%'; b.append(i); return b; };

    // ---------- Numbers ----------
    const acc = (D.accounts || []).slice().sort((a, b) => (+b.balance_cad || 0) - (+a.balance_cad || 0));
    const cash = acc.reduce((a, x) => a + (+x.balance_cad || 0), 0);
    const tfsa = inv ? +inv.total_equity_cad || 0 : 0;
    const worth = cash + tfsa;
    const ym = ymdLocal(new Date()).slice(0, 7), y = ym.slice(0, 4);
    const lmD = new Date(); lmD.setDate(1); lmD.setMonth(lmD.getMonth() - 1); const lm = ymdLocal(lmD).slice(0, 7);
    const spentRows = [
      ...(D.expenses || []).filter((e) => e.type === 'spent' || e.type === 'paid').map((e) => ({when: String(e.paid_on || e.month), item: e.item, what: e.category || 'Personal', amt: +e.amount_cad || 0})),
      ...(D.costs || []).filter((c) => c.once_month && c.once_month <= ym).map((c) => ({when: c.once_month, item: c.item, what: BIZN[c.business] || 'Business', amt: +c.monthly || 0}))
    ].sort((a, b) => (a.when < b.when ? 1 : -1));
    const spentIn = (f) => spentRows.filter(f).reduce((a, r) => a + r.amt, 0);
    const spentMonth = spentIn((r) => r.when.slice(0, 7) === ym);
    const planned = C.plannedUpcoming.filter((r) => r.type === 'planned');
    const plannedTot = planned.reduce((a, r) => a + (+r.amount_cad || 0), 0);
    const pays = (D.paycheques || []).slice().sort((a, b) => (a.paid < b.paid ? 1 : -1));
    const etsyNow = (D.etsy || [])[0];

    // ---------- Sheets ----------
    const openAccounts = () => sheet('Accounts',
      one('Everything you have', 'cash in every account + TFSA', money(worth)),
      head('Bank', C.balancesAsOf ? 'balances as of ' + day(C.balancesAsOf) : ''),
      ...acc.map((a) => row(a.name, a.purpose || a.type, money(a.balance_cad, 2), a.as_of ? 'as of ' + day(a.as_of) : '')),
      inv ? head('Investing') : null,
      inv ? row('TFSA · Questrade', 'Invested + cash', money(tfsa, 2), (inv.open_pnl_cad >= 0 ? '+' : '') + money(inv.open_pnl_cad, 2) + ' gain') : null,
      head('Checking rule', 'keep checking at ' + money(C.G.CHECKING_CAP) + ' or less'),
      row(C.sweep.move > 0 ? 'Move ' + money(C.sweep.move) + ' to savings' : 'Checking is fine', money(C.sweep.reserved) + ' set aside for planned costs', money(C.sweep.checking, 2), 'in checking'),
      g ? head('Savings goal', g.label || g.name || '') : null,
      g ? row(money(g.saved) + ' of ' + money(g.target), g.eta ? 'on pace for ' + day(g.eta) + ' · ' + money(g.perPay) + ' a payday' : '', g.pct + '%', money(g.left) + ' to go', bar(g.pct)) : null);
    const openIncome = () => sheet('Income',
      one('This month so far', '~' + money(C.projectedMonth) + ' by month end', money(C.thisMonthIncome)),
      head('Where it comes from', 'this month · all time'),
      ...C.incomeBySource.map((r) => row(r.source, '', money(r.this_month), money(r.all_time) + ' all time')),
      head('By month', 'last 6 months'),
      ...C.incomeMonthly.slice(-6).reverse().map((r) => row(mon(r.month), r.passive ? money(r.passive) + ' passive' : '', money(r.total))),
      foot('Meadow Park is after tax.'));
    const openJob = () => sheet('Meadow Park',
      one('Paid this month', money(J.grossPaid) + ' before tax', money(J.net)),
      head('This month'),
      row('Worked', J.shifts + ' shifts · ' + J.upcoming + ' still to go', J.hours + ' h'),
      J.nph ? row('Take-home per hour', '$33.40 before tax', money(J.nph, 2)) : null,
      row('Next payday', day(J.nextPay.date) + ' · ' + J.nextPay.shifts + ' shifts in it', '~' + money(J.nextPay.est), 'after tax'),
      head('Paycheques', pays.length + ' so far'),
      ...pays.slice(0, 12).map((p) => row(day(p.paid), (p.hours ? p.hours + ' hours' : '') + (p.period ? ' · ' + p.period : ''), money(p.net_cad, 2), p.hours ? money(p.net_cad / p.hours, 2) + '/h' : '')),
      foot('Paid every second Friday. Estimates use your real take-home rate from past cheques.'));
    const openPlanned = () => {
      const markPaid = (r) => { const b = el('button', 'btn mini', 'Mark paid'); b.type = 'button'; b.addEventListener('click', async () => {
        const prev = {type: r.type, paid_on: r.paid_on || null}, now = ymdLocal(new Date());
        Object.assign(r, {type: 'paid', paid_on: now}); b.closest('.spot-goal').remove(); ctx.rerender();
        const {error} = await ctx.sb.from('expenses').update({type: 'paid', paid_on: now}).eq('id', r.id);
        if (error) { Object.assign(r, prev); ctx.rerender(); ctx.toast('Could not save.'); return; }
        window.HQ_UI.undoable(r.item + ' marked paid. It is under Spent now.', async () => { await ctx.sb.from('expenses').update(prev).eq('id', r.id).throwOnError(); Object.assign(r, prev); ctx.rerender(); });
      }); return b; };
      sheet('Coming up',
        one('Planned, not paid yet', 'set aside from checking until you mark it paid', money(plannedTot)),
        ...(planned.length ? planned.map((r) => { const a = el('div', 'pl-act'); a.append(markPaid(r)); return row(r.item.replace(/ \(.*\)$/, ''), (r.from_pay ? 'off the ' + day(r.from_pay) + ' cheque' : mon(r.month)) + (r.note ? ' · ' + r.note : ''), money(r.amount_cad), r.category || '', a); }) : [el('p', 'muted small', 'Nothing planned.')]));
    };
    const openSpent = () => {
      const cats = {}; spentRows.filter((r) => r.when.slice(0, 4) === y).forEach((r) => { cats[r.what] = (cats[r.what] || 0) + r.amt; });
      const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]);
      const yearTot = spentIn((r) => r.when.slice(0, 4) === y) || 1;
      sheet('Spent',
        one('This month', money(spentIn((r) => r.when.slice(0, 7) === lm)) + ' last month · ' + money(spentIn((r) => r.when.slice(0, 4) === y)) + ' this year', money(spentMonth)),
        catList.length ? head('Where it went', 'this year, by category') : null,
        ...catList.map(([k, v]) => row(k, Math.round(v / yearTot * 100) + '% of the year', money(v), '', bar(v / yearTot * 100))),
        head('Every purchase', spentRows.length + ' logged'),
        ...(spentRows.length ? spentRows.slice(0, 60).map((r) => row(r.item, r.what + ' · ' + (r.when.length > 7 ? day(r.when) : mon(r.when)), money(r.amt, 2))) : [el('p', 'muted small', 'Nothing yet. Tap ＋ → Spent when you buy something.')]),
        foot('One-time purchases only. Monthly bills live on the Subscriptions tab.'));
    };
    const openTfsa = () => {
      const pos = (inv && inv.positions) || [];
      sheet('TFSA · Questrade',
        one('Total', inv ? 'as of ' + new Date(inv.as_of).toLocaleString('en-CA', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : 'updated each morning', inv ? money(tfsa, 2) : '—'),
        inv ? row('Invested', 'market value', money(inv.market_value_cad, 2)) : null,
        inv ? row('Cash', 'waiting to be invested', money(inv.cash_cad, 2)) : null,
        inv ? row('Gain / loss', 'since you bought', (inv.open_pnl_cad >= 0 ? '+' : '') + money(inv.open_pnl_cad, 2)) : null,
        pos.length ? head('Holdings', pos.length + ' positions') : null,
        ...pos.map((p) => { const val = p.market_value != null ? +p.market_value : p.current_price != null ? p.current_price * p.qty : null; const pnl = p.open_pnl != null ? +p.open_pnl : (val != null && p.avg_price != null ? val - p.avg_price * p.qty : null); return row(p.symbol, p.qty + ' shares · avg ' + money(p.avg_price, 2), val != null ? money(val, 2) : money(p.avg_price * p.qty, 2), pnl != null ? (pnl >= 0 ? '+' : '') + money(pnl, 2) : 'cost'); }),
        foot(C.G.SPLIT.tfsa + '% of every paycheque goes here.'));
    };
    const openBiz = () => sheet('Businesses',
      one('Profit this month', money(C.businessMonth) + ' made · ' + money(C.monthlySpend) + ' costs', money(C.businessNet)),
      head('Made this month'),
      ...C.incomeBySource.filter((r) => !/Meadow Park/.test(r.source)).map((r) => row(r.source, money(r.all_time) + ' all time', money(r.this_month))),
      head('Costs this month', 'tools and fees'),
      ...C.bizCosts.filter((c) => !c.once_month || c.once_month === ym).sort((a, b) => b.monthly - a.monthly).map((c) => row(c.item, BIZN[c.business] || 'Business', money(c.monthly, 2))),
      foot('Tools are itemized on Subscriptions.'));
    const openEtsy = () => { const src = $('etsy'); sheet('Etsy · ClearformSheets', src ? src.cloneNode(true) : null); };
    const openPay = () => {
      const rows = C.paySplit.filter((r) => r.next > 0 || r.last > 0);
      sheet('Payday · ' + day(J.nextPay.date),
        one('Next cheque', J.nextPay.shifts + ' shifts · after tax', '~' + money(J.nextPay.est)),
        head('Where it goes', 'next cheque · last cheque'),
        ...rows.map((r) => row(r.bucket, r.share, money(r.next), J.lastPay ? money(r.last) + ' last time' : '')),
        J.lastPay ? foot('Last cheque: ' + money(J.lastPay.net_cad, 2) + ' on ' + day(J.lastPay.paid) + '.') : null);
    };

    // ---------- Top: one big number + tiles ----------
    const p = el('div', 'panel lg');
    const h = el('div', 'panel-h'); h.append(el('h2', '', 'Money'), el('span', 'muted small', C.balancesAsOf ? 'Balances ' + day(C.balancesAsOf) : '')); p.append(h);
    const hero = el('div', 'lg-hero'); const st = el('div', 'lg-stat');
    const bigN = el('div', 'lg-big', money(worth));
    st.append(el('div', 'lg-k', 'Everything you have'), bigN, el('div', 'lg-n', money(cash) + ' in the bank · ' + money(tfsa) + ' in your TFSA'));
    // Net worth over time: one point a day in settings 'worth_log' ({date: amount}), so the line fills in from Dec 2026
    const logRow = (D.settings || []).find((x) => x.key === 'worth_log');
    const wlog = {...((logRow && logRow.value) || {})}, today = ymdLocal(new Date());
    if (inv && worth > 0 && wlog[today] !== Math.round(worth)) {
      wlog[today] = Math.round(worth);
      Object.keys(wlog).sort().slice(0, -730).forEach((k) => delete wlog[k]);
      if (logRow) logRow.value = wlog; else (D.settings = D.settings || []).push({key: 'worth_log', value: wlog});
      if (ctx.user) ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'worth_log', value: wlog}, {onConflict: 'user_id,key'}).then(({error}) => { if (error) console.error(error); });
    }
    const pts = Object.entries(wlog).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const nw = el('div', 'nw');
    if (pts.length < 2) nw.append(el('div', 'lg-n', 'Your net worth line starts today and adds a point every day.'));
    else {
      const NS = 'http://www.w3.org/2000/svg', W = 600, H = 80, vals = pts.map((x) => x[1]), lo = Math.min(...vals), hi = Math.max(...vals);
      const sy = (v) => H - 4 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * (H - 8);
      const line = pts.map((x, i) => (i / (pts.length - 1) * W).toFixed(1) + ',' + sy(x[1]).toFixed(1)).join(' ');
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'nw-svg');
      const area = document.createElementNS(NS, 'polygon'); area.setAttribute('points', '0,' + H + ' ' + line + ' ' + W + ',' + H); area.setAttribute('class', 'nw-area');
      const pl = document.createElementNS(NS, 'polyline'); pl.setAttribute('points', line); pl.setAttribute('class', 'nw-line');
      svg.append(area, pl);
      const ch = vals[vals.length - 1] - vals[0];
      nw.append(svg, el('div', 'lg-n', (ch >= 0 ? '+' : '') + money(ch) + ' since ' + day(pts[0][0])));
    }
    st.append(nw);
    st.classList.add('tappable'); st.addEventListener('click', openAccounts); hero.append(st); p.append(hero);
    const grid = el('div', 'spots');
    const tile = (k, v, n, fn, hot, to = grid) => { const b = el('button', 'spot' + (hot === true ? ' hot' : hot ? ' ' + hot : '')); b.type = 'button'; b.append(el('span', 'spot-k', k), el('span', 'spot-v', v), el('span', 'spot-n', n)); b.addEventListener('click', fn); to.append(b); };
    // Only tiles with a number in them; empty ones show up once they have one
    if (Math.round(C.thisMonthIncome) !== Math.round(J.net)) tile('Income', kmoney(C.thisMonthIncome), 'this month · ~' + kmoney(C.projectedMonth) + ' by the end', openIncome);
    const jMon = new Date().toLocaleString('en-CA', {month: 'short'}), jDue = Math.max(0, J.net - (J.received || 0));
    // v198: when the job is all of this month's income, its number is In vs out's "In this month" below, so it isn't a tile too
    if (Math.round(C.thisMonthIncome || 0) !== Math.round(J.net)) tile('Meadow Park', kmoney(J.net), (jDue >= 1 ? kmoney(J.received || 0) + ' received · about ' + kmoney(jDue) + ' still to come' : 'received in ' + jMon) + ' · ' + J.shifts + (J.shifts === 1 ? ' shift' : ' shifts') + ' in ' + jMon, openJob);
    // v198: chequing, savings and the TFSA are each shown once, in Buckets below (tap one for its details)
    if (C.sweep.move > 0) tile('Checking', money(C.sweep.checking), 'Move ' + money(C.sweep.move) + ' to savings', openAccounts, true);
    if (planned.length) tile('Coming up', kmoney(plannedTot), planned.length ? planned.length + ' planned cost' + (planned.length === 1 ? '' : 's') : 'nothing planned', openPlanned);
    if (spentMonth) tile('Spent', kmoney(spentMonth), 'this month · tap for categories', openSpent);
    if (C.businessMonth) tile('Businesses', kmoney(C.businessNet), 'profit this month', openBiz, C.businessNet < 0 ? 'hot' : C.businessNet > 0 ? 'good' : '');
    if (etsyNow && +etsyNow.revenue_month) tile('Etsy', etsyNow ? money(etsyNow.revenue_month) : '—', etsyNow ? (etsyNow.orders_month || 0) + ' orders this month' : 'updated each morning', openEtsy);
    p.append(grid);

    // ---------- In vs out: what came in, what went out, what was kept ----------
    // Out = monthly bills + business tools + one-time buys (by the month they were paid). shortcut: bills count in every month shown, even before they started; fine while history is short
    const outFor = (m) => (D.expenses || []).filter((e) => e.type === 'recurring' || String(e.paid_on || e.month || '').slice(0, 7) === m).reduce((a, e) => a + (+e.amount_cad || 0), 0)
      + C.bizCosts.filter((c) => !c.once_month || c.once_month === m).reduce((a, c) => a + (+c.monthly || 0), 0);
    const io = [...new Set([...C.incomeMonthly.map((r) => r.month), ym])].filter((m) => m <= ym).sort().slice(-6)
      .map((m) => { const im = C.incomeMonthly.find((r) => r.month === m) || {}, inn = im.total || 0, out = outFor(m); return {m, inn, out, kept: inn - out, est: im.est || 0}; });
    const cur = io[io.length - 1];
    const iop = el('div', 'panel lg tappable'); const ih = el('div', 'panel-h'); ih.append(el('h2', '', 'In vs out'), el('span', 'muted small', 'what you kept · tap for purchases')); iop.append(ih);
    const ik = el('div', 'io-now');
    const jobOnly = Math.round(C.thisMonthIncome || 0) === Math.round(J.net), jSub = jobOnly ? 'Meadow Park · ' + J.shifts + (J.shifts === 1 ? ' shift' : ' shifts') + (cur.est ? ' · ~' + money(cur.est) + ' to come' : '') : cur.est ? 'includes about ' + money(cur.est) + ' not paid yet (estimate)' : '';
    [['In this month', cur.inn, '', jSub, jobOnly ? openJob : null], ['Out', cur.out, '', ''], ['Kept', cur.kept, cur.kept < 0 ? 'neg' : 'pos', cur.est ? 'if the estimate holds' : '']].forEach(([k, v, c, sub, fn]) => { const d = el('div', c); d.append(el('span', 'spot-k', k), el('b', 'spot-v', money(v))); if (sub) d.append(el('small', 'io-est', sub)); if (fn) { d.style.cursor = 'pointer'; d.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); } ik.append(d); });
    const iomax = Math.max(1, ...io.map((r) => Math.max(r.inn, r.out)));
    const iob = el('div', 'io-bars');
    io.forEach((r) => {
      const c = el('div', 'io-m'), pair = el('div', 'io-pair'), a = el('i', 'in'), b = el('i', 'out');
      a.style.height = r.inn / iomax * 100 + '%'; b.style.height = r.out / iomax * 100 + '%'; a.title = 'In ' + money(r.inn); b.title = 'Out ' + money(r.out);
      pair.append(a, b); c.append(pair, el('span', '', mon(r.m).split(' ')[0]), el('b', r.kept < 0 ? 'neg' : '', (r.kept >= 0 ? '+' : '') + kmoney(r.kept))); iob.append(c);
    });
    iop.append(ik, iob, el('div', 'muted small io-leg', 'Bright bar = in, dim bar = out. Out is bills, business tools and one-time buys.'));
    iop.addEventListener('click', openSpent);

    // ---------- Where this is going: simple math on his own numbers and life goals ----------
    const LG = ((D.settings || []).find((x) => x.key === 'life_goals') || {}).value || {};
    const R = 0.07, DRAW = LG.rate || 0.035;
    const tr = (C.paySplit || []).find((r) => /TFSA/.test(r.bucket)) || {}, tfsaAdd = tr.next || tr.last || 0; // last cheque when no shifts are booked yet
    const putIn = (yrs) => tfsa + tfsaAdd * 26 * yrs;
    const grow = (yrs) => tfsa * (1 + R) ** yrs + tfsaAdd * 26 * ((1 + R) ** yrs - 1) / R;
    const shift = J.nph ? 9 * J.nph : (J.nextPay.shifts ? J.nextPay.est / J.nextPay.shifts : 0);
    const cost = (re) => ((LG.buy || []).find((b) => re.test(b.what)) || {}).cost;
    const lvTop = (LG.levels || []).slice(-1)[0], target = lvTop ? lvTop.amount : 1e8;
    const doubles = worth > 0 ? Math.log2(target / worth) : 0;
    const openDay = () => sheet('Your money’s pay',
      one('Right now', 'if all ' + money(worth) + ' were invested', money(worth * DRAW / 365, 2) + ' a day'),
      head('What invested money pays you', 'at ' + DRAW * 100 + '% a year, before tax'),
      ...[1e4, 1e5, 1.5e6, 10.7e6, target].map((x) => row(big(x) + ' invested', money(x * DRAW) + ' a year', money(x * DRAW / 365) + ' a day')),
      foot(DRAW * 100 + '% is about what you can take each year and never run out. At $1.5M you never have to work again.'));
    const openGrow = () => sheet('Your TFSA later',
      one('In 30 years', money(tfsa) + ' now + ' + money(tfsaAdd) + ' every payday', big(grow(30))),
      head('If you keep adding the same', 'growing ' + R * 100 + '% a year'),
      ...[5, 10, 20, 30, 40].map((y) => row(y + ' years', 'you put in ' + big(putIn(y)), big(grow(y)), big(grow(y) - putIn(y)) + ' is growth')),
      foot('7% a year is about what stock index funds have averaged over long periods. Some years drop 20–30%. Not a promise, and not financial advice.'));
    const openShift = () => sheet('One shift',
      one('One 9-hour shift', 'Meadow Park, after tax', money(shift)),
      head('What things cost in shifts', '5 shifts a week, 48 weeks a year'),
      ...[['Her 911 Turbo S', cost(/911 Turbo S/)], ['Lake Zug house', cost(/Lake Zug house/)], ['Never have to work', 1.5e6], [lvTop ? lvTop.name : 'Everything', target]].filter((x) => x[1] && shift)
        .map(([n, c]) => row(n, big(c), Math.round(c / shift).toLocaleString('en-CA') + ' shifts', Math.round(c / shift / 240).toLocaleString('en-CA') + ' years')),
      foot('A job pays per hour. A business can pay while you sleep: that is the way to the big goals.'));
    const openDbl = () => { const rows = []; for (let v = worth, i = 1; v > 0 && v < target && i < 40; i++) { v = Math.min(v * 2, target); rows.push(row('Doubling ' + i, '', big(v))); }
      sheet('Doublings to ' + big(target),
        one('Doublings left', 'starting from ' + money(worth), doubles.toFixed(1)),
        head('Each one', 'the last one alone is half the goal'), ...rows,
        foot('Rule of 72: divide 72 by the growth rate to get the years to double. At 7% that is about 10 years. A growing business can double in one.')); };
    const fun = el('div', 'panel lg'); const fh = el('div', 'panel-h'); fh.append(el('h2', '', 'Where this is going'), el('span', 'muted small', 'your numbers, played forward')); fun.append(fh);
    const fg = el('div', 'spots');
    tile('Your money’s pay', money(worth * DRAW / 365, 2), 'a day, if it were invested', openDay, '', fg);
    tile('TFSA in 30 years', big(grow(30)), 'adding ' + money(tfsaAdd) + ' a payday · 7%, future dollars', openGrow, '', fg);
    tile('One shift', shift ? money(shift) : '—', cost(/911 Turbo S/) && shift ? 'her 911 is ' + Math.round(cost(/911 Turbo S/) / shift).toLocaleString('en-CA') + ' shifts' : 'take-home', openShift, '', fg);
    tile('Doublings to ' + big(target), doubles.toFixed(1), 'at 7% a year before inflation, an assumption', openDbl, '', fg);
    fun.append(fg);
    // ---------- Buckets (v172): the six jobs his money does. Balances only where a real account holds them; the rest say what's missing ----------
    const bk = el('div', 'panel lg mb'); const bh = el('div', 'panel-h'); bh.append(el('h2', '', 'Buckets'), el('span', 'muted small', 'what each dollar is for')); bk.append(bh);
    const g0 = (C.goals || [])[0], chk = acc.filter((a) => a.type === 'checking').reduce((a, x) => a + (+x.balance_cad || 0), 0);
    const mvLeft = g0 ? g0.left : 0, mvMonths = g0 ? Math.max(1, window.HQ_CALC.daysUntil(g0.by) / 30.44) : 0, mvPlan = g0 ? g0.perPay * 26 / 12 : 0, mvNeed = mvMonths ? mvLeft / mvMonths : 0;
    const spend = ((C.paySplit || []).find((r) => /^Spending/.test(r.bucket)) || {});
    const B = [
      ['Essentials', money(chk), 'Chequing, kept under the ' + money((window.HQ_CALC.G && window.HQ_CALC.G.CHECKING_CAP) || 750) + ' cap', '', openAccounts],
      ['Emergency reserve', 'Not set', 'No amount or account chosen yet. Decide how many months of costs it should hold.', 'is-gap'],
      ['Business risk capital', 'Up to $500', 'Your figure. Not a separate account yet, and not part of your savings below.', 'is-gap'],
      g0 && ['September 2027 move', money(g0.saved), money(g0.saved) + ' of ' + money(g0.target) + ' by ' + day(g0.by) + ' · needs about ' + money(Math.round(mvNeed / 10) * 10) + ' a month; your 60% share is about ' + money(Math.round(mvPlan / 10) * 10) + (mvPlan >= mvNeed ? ': on pace' : ': short'), mvPlan >= mvNeed ? 'is-ok' : 'is-short', openAccounts],
      ['Long-term investing', money(tfsa), 'TFSA' + (inv && inv.open_pnl_cad ? ' · ' + (inv.open_pnl_cad >= 0 ? '+' : '') + money(inv.open_pnl_cad) + ' gain' : '') + ' · ' + ((window.HQ_CALC.G && window.HQ_CALC.G.SPLIT && window.HQ_CALC.G.SPLIT.tfsa) || 15) + '% of each cheque', '', openTfsa]
      // v198: spending money is shown once, in Next payday below
    ].filter(Boolean);
    const bg = el('div', 'bk-grid');
    B.forEach(([k, v, sub, cls, fn]) => { const d = el(fn ? 'button' : 'div', 'bk ' + cls); if (fn) { d.type = 'button'; d.addEventListener('click', fn); } d.append(el('span', 'spot-k', k), el('b', 'spot-v', v), el('small', '', sub)); bg.append(d); });
    bk.append(bg);
    box.replaceChildren(p, bk, iop, fun);
    if (window.HQ_DECK && window.HQ_DECK.countUp && !document.body.classList.contains('no-motion') && !box.dataset.counted) { box.dataset.counted = '1'; window.HQ_DECK.countUp(bigN, worth, money, 1100); }

    // ---------- Next payday: where the cheque goes, always visible ----------
    const pn = $('paynext');
    if (pn) {
      const hh = el('div', 'pay-h'); hh.append(el('b', '', 'Next payday · ' + day(J.nextPay.date)), el('span', 'muted small', '~' + money(J.nextPay.est) + ' after tax · tap for details'));
      const rows = C.paySplit.filter((r) => r.next > 0);
      const pb = el('div', 'pay-bar'), leg = el('ul', 'pay-leg');
      rows.forEach((r, i) => {
        const seg = el('i', 'c' + i); seg.style.flex = String(r.next); seg.title = r.bucket + ': ' + money(r.next); pb.append(seg);
        const li = el('li'); li.append(el('span', 'dot c' + i), el('span', '', r.bucket.replace(' (buffer included)', '').replace(' or school fund', ' fund').replace(' · one time', '')), el('b', '', money(r.next))); leg.append(li);
      });
      pn.replaceChildren(hh, pb, leg);
      pn.onclick = openPay; pn.classList.add('tappable');
    }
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
    fill('trip-cards', ...TRIPS.map((tr) => {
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
          window.HQ_UI.undoable(cb.checked ? tr.k + ' marked booked.' : tr.k + ' marked not booked.', async () => { await ctx.sb.from('expenses').update({type: prev, paid_on: prevOn}).eq('id', e.id).throwOnError(); e.type = prev; e.paid_on = prevOn; ctx.rerender(); });
        });
        c.append(lb);
      }
      return c;
    }));
  }

  // Bought: one-time spending (things bought, paid trips, one-time business costs). Subscriptions stay on their own page.
  const ymdLocal = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const BIZN = {studio: 'Clearform Studio', sheets: 'ClearformSheets', rebateguard: 'RebateGuard', shared: 'Business'};
  const TRIPS = [
    {k: 'Switzerland · Lea + ski', date: '2027-02-04', n: 'Leaves YVR Thu Feb 4, 12:45 pm · back Sun Feb 21', exp: 'e1'},
    {k: 'Puerto Vallarta', date: '2027-03-22', n: 'From YVR, Mar 22, 2027', exp: 'e2'}
  ];

  // Today, beside the plan: money, and what is open at school; under them the next trip; at the foot, recent docs and what Claude last did.
  // Read-only: nothing here writes to Supabase.
  function renderTodayCards(ctx) {
    const C = ctx.C, D = ctx.D, fin = $('today-money'), foot = $('today-foot'); if (!fin || !foot) return;
    const K = window.HQ_CALC, go = (t) => { const b = document.querySelector('.tab[data-tab="' + t + '"]'); if (b) b.click(); };
    const svgI = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>', ARROW = 'M5 12h14M13 6l6 6-6 6';
    const head = (t, r) => { const h = el('div', 'td-h'); h.append(el('h2', '', t)); if (r) h.append(el('span', 'td-hr', r)); return h; };
    const row = (k, sub, v, vsub, pct) => {
      const r = el('div', 'td-rw'), l = el('span', 'td-rk'), rt = el('span', 'td-rv');
      l.append(el('b', '', k)); if (sub) l.append(el('small', '', sub));
      rt.append(el('b', '', v)); if (vsub) rt.append(el('small', '', vsub));
      r.append(l, rt);
      if (pct != null) { const bar = el('span', 'td-bar'), i = el('i'); i.style.width = Math.max(0, Math.min(100, pct)) + '%'; bar.append(i); r.append(bar); }
      return r;
    };

    // Money: one total, the line since the log began, then every part of that total, then the next cheque (always labelled an estimate)
    const acc = D.accounts || [], inv = C.inv, of = (t) => acc.filter((a) => a.type === t), tot = (list) => list.reduce((a, x) => a + (+x.balance_cad || 0), 0);
    const chq = of('checking'), sav = of('savings'), trips = of('trip'), other = acc.filter((a) => !['checking', 'savings', 'trip'].includes(a.type));
    const tfsa = inv ? +inv.total_equity_cad || 0 : 0, worth = tot(acc) + tfsa;
    fin.replaceChildren(head('Money', C.balancesAsOf ? 'Balances ' + day(C.balancesAsOf) : ''));
    const lead = el('div', 'td-lead'), fig = el('div', 'td-fig'); fig.append(el('b', 'td-n', money(worth)));
    const wl = (D.settings || []).find((x) => x.key === 'worth_log'), all = Object.entries((wl && wl.value) || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const from = ymdLocal(new Date(Date.now() - 30 * 864e5)), pts = all.filter((x) => x[0] >= from);
    if (pts.length > 1) {
      // The change is counted from the first day actually logged, and says so: a log that is a few days old is not "30 days"
      const base = +pts[0][1], last = +pts[pts.length - 1][1], d = last - base, whole = all[0][0] < from;
      const up = el('span', 'td-up' + (d < 0 ? ' dn' : ''), (d >= 0 ? '+' : '−') + money(Math.abs(d)) + (base ? ' (' + (d >= 0 ? '+' : '−') + Math.abs(d / base * 100).toFixed(1) + '%)' : ''));
      fig.append(up, el('small', 'td-cap', whole ? 'in the last 30 days' : 'since ' + day(pts[0][0])));
      const lo = Math.min(...pts.map((x) => +x[1])), hi = Math.max(...pts.map((x) => +x[1])), W = 300, H = 72;
      const X = (k) => (k / (pts.length - 1) * W).toFixed(1), Y = (v) => (H - 8 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * (H - 22)).toFixed(1);
      const path = pts.map((x, k) => (k ? 'L' : 'M') + X(k) + ' ' + Y(+x[1])).join(' '), sp = el('div', 'td-spk');
      sp.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="tdsp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E0B67F" stop-opacity=".22"/><stop offset="1" stop-color="#E0B67F" stop-opacity="0"/></linearGradient></defs><path d="' + path + ' V' + H + ' H0z" fill="url(#tdsp)"/><path d="' + path + '" fill="none" stroke="#E0B67F" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
      const dot = el('i'); dot.style.top = (Y(last) / H * 100) + '%'; sp.append(dot);
      lead.append(fig, sp);
    } else { fig.append(el('small', 'td-cap', 'in the bank and invested')); lead.append(fig); }
    fin.append(lead);
    const list = el('div', 'td-rows'), sg = (C.goals || [])[0], cap = (C.G && C.G.CHECKING_CAP) || 0;
    if (chq.length) list.append(row('Chequing', C.sweep && C.sweep.move > 0 ? money(C.sweep.move) + ' to move to savings' : cap ? 'Under the ' + money(cap) + ' cap' : '', money(tot(chq))));
    if (sav.length) list.append(row('Savings', sg ? sg.pct + '% of ' + money(sg.target) : '', money(tot(sav)), '', sg ? sg.pct : null));
    if (inv) list.append(row('TFSA', inv.as_of ? 'Invested · ' + day(ymdLocal(new Date(inv.as_of))) : 'Invested', money(tfsa)));
    if (tot(trips)) list.append(row('Trip funds', trips.filter((a) => +a.balance_cad).map((a) => a.name).join(' · '), money(tot(trips))));
    other.filter((a) => +a.balance_cad).forEach((a) => list.append(row(a.name || a.type || 'Account', '', money(+a.balance_cad))));
    const np = C.job && C.job.nextPay;
    if (np && np.date) {
      const n = K.daysUntil(np.date, C.t);
      const r = row('Next paycheque', day(np.date) + (n > 1 ? ' · in ' + n + ' days' : n === 1 ? ' · tomorrow' : n === 0 ? ' · today' : ' · not logged yet'), np.est ? 'about ' + money(np.est) : '—', np.est ? 'estimate' : '');
      r.classList.add('td-pay'); list.append(r);
    }
    // v198: Today shows the total and its line only. The accounts, the TFSA and the next cheque are on Money,
    // so they aren't listed twice; tapping the card opens Money.
    fin.hidden = false; fin.tabIndex = 0; fin.setAttribute('role', 'button'); fin.setAttribute('aria-label', 'Open Money');
    fin.onclick = () => go('money'); fin.onkeydown = (e) => { if (e.key === 'Enter' && e.target === fin) go('money'); };

    // v198: the School line is gone from Needs you: today's three and the plan already carry Economics,
    // and the count lives on School.
    const op = $('today-open'), sc = {};
    if (op) {
      op.hidden = true;
      if (sc.total) {
        const b = el('button', 'td-ol' + (sc.behind ? ' warn' : '')); b.type = 'button';
        b.append(el('span', '', 'School'), el('em', '', (sc.behind ? sc.behind + ' late · ' : '') + sc.done + ' of ' + sc.total + ' done')); b.insertAdjacentHTML('beforeend', svgI(ARROW));
        b.addEventListener('click', () => go('school')); op.replaceChildren(b);
      }
    }

    // The next trip: a photograph, the place and the days left. It sits beside the Goals photograph.
    const trip = $('today-trip'), nextTrip = TRIPS.find((x) => K.daysUntil(x.date, C.t) >= 0);
    if (trip) {
      trip.hidden = !nextTrip;
      if (nextTrip) {
        const days = K.daysUntil(nextTrip.date, C.t), e = (D.expenses || []).find((x) => x.id === nextTrip.exp), paid = e && e.type === 'paid', nm = nextTrip.k.split(' · ');
        const b = el('button', 'gq-tg'); b.type = 'button'; b.setAttribute('aria-label', 'Next trip: ' + nextTrip.k + ', in ' + days + ' days');
        const im = el('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = 'img/goals/dusk-peaks.webp'; im.addEventListener('error', () => im.remove());
        const tx = el('span', 'gq-tg-t'), cd = el('span', 'gq-tg-n');
        tx.append(el('span', 'gq-eye', 'Next trip'), el('b', '', nm[0]), el('small', '', [nm.slice(1).join(' · '), nextTrip.n.replace(/^Leaves YVR /, '').replace(/,? \d{1,2}:\d{2} [ap]m/, ''), paid ? 'flights booked' : e ? 'flights not booked yet' : ''].filter(Boolean).join(' · ')));
        cd.append(el('b', '', days === 0 ? 'Today' : String(days)), el('small', '', days === 0 ? '' : days === 1 ? 'day' : 'days'));
        b.append(im, tx, cd); b.addEventListener('click', () => go('goals')); trip.replaceChildren(b);
      }
    }

    // Foot: the docs you touched last (only when there are some), and the last things Claude did. Plain lists, no boxes.
    const sect = (title, r, ul) => { const d = el('section', 'td-list'); d.append(head(title, r), ul); return d; };
    const docs = (D.docs || []).slice().sort((a, b) => (String(a.updated_at) < String(b.updated_at) ? 1 : -1)).slice(0, 4), out = [];
    if (docs.length) {
      const DOC = 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', dl = el('ul', 'gq-nl');
      docs.forEach((d) => { const li = el('li'), b = el('button'); b.type = 'button'; b.innerHTML = svgI(DOC); b.append(el('span', '', d.title || 'Untitled'), el('em', '', d.updated_at ? new Date(d.updated_at).toLocaleDateString('en-CA', {month: 'short', day: 'numeric'}) : '')); b.addEventListener('click', () => { if (window.HQ_DOCS && window.HQ_DOCS.open) window.HQ_DOCS.open(d); else go('docs'); }); li.append(b); dl.append(li); });
      out.push(sect('Docs', 'Recent', dl));
    }
    const al = el('ul', 'gq-nl');
    (D.log || []).slice(0, 4).forEach((r) => { const li = el('li'), b = el('button'); b.type = 'button'; b.innerHTML = svgI('M5 12.5l4.5 4.5L19 7.5'); const first = String(r.did || '').split(/(?<=[.!?])\s/)[0]; b.append(el('span', '', (r.area ? r.area + ': ' : '') + first), el('em', '', day(r.date))); b.addEventListener('click', () => go('automations')); li.append(b); al.append(li); });
    if (al.children.length) out.push(sect('Recent activity', '', al));
    foot.classList.toggle('one', out.length === 1);
    foot.replaceChildren(...out);
  }
  // Life goals: the things William wants, what they cost, and the levels to get there (settings key 'life_goals', priced by Claude)
  const big = (v) => (v >= 1e6 ? '$' + (Math.round(v / 1e5) / 10).toLocaleString('en-CA') + 'M' : v >= 1e4 ? '$' + Math.round(v / 1e3) + 'k' : money(v));
  function renderLife(ctx) {
    const row = (ctx.D.settings || []).find((x) => x.key === 'life_goals'), L = row && row.value;
    const box = $('life-goals'); if (!box) return;
    if (!L || !L.buy) { box.replaceChildren(); return; }
    const C = ctx.C, rate = +L.rate || 0.035, yrs = +L.years || 10, have = C.savingsTotal || 0;
    const sig = JSON.stringify([L, Math.round(have), Math.round(C.businessNet || 0), document.body.classList.contains('no-motion')]);
    if (sig === lifeSig && box.firstChild) return;
    lifeSig = sig;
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
    const h = el('div', 'panel-h'); h.append(el('h2', '', 'The numbers'), el('span', 'muted small', 'Prices ' + day(L.checked))); p.append(h);


    // Spots: one small tile per kind of goal (Houses, Cars, Boat…). Tap one to see every goal in it and real listings with average prices.
    const R = Object.assign({usd: 1.4, eur: 1.6, chf: 1.75}, L.rates || {});
    const cad = (x) => x.cad || (x.eur ? x.eur * R.eur : x.chf ? x.chf * R.chf : x.usd ? x.usd * R.usd : 0);
    const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
    const gAvg = (g) => avg((g.picks || []).map(cad).filter((v) => v > 0));
    const isVeh = (s) => s.id === 'cars' || s.id === 'boat' || s.id === 'air';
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
      const home = s.id === 'homes';
      const pr = el('div', 'veh-price');
      const plan = home ? (s.items || []).find((x) => x.what.toLowerCase().startsWith(g.name.toLowerCase())) : null;
      pr.append(el('b', '', plan && plan.cost ? big(plan.cost) : full ? big(full) : 'In the family'), el('span', '', home ? (plan && plan.cost && full ? 'in your plan · real listings average ' + big(full) : full ? 'average of real asking prices' : 'Already yours') : s.id !== 'cars' ? 'asking price, before tax' : 'fully specced · ≈ ' + big(taxed(full)) + ' with BC taxes'));
      w.append(pr);
      if (g.note) w.append(el('p', 'veh-note', g.note.replace(/^📍\s*/u, '')));
      if (home) {
        const it = plan;
        if (it && it.note) w.append(el('p', 'veh-note', it.note));
        const rows = (g.picks || []).filter((x) => cad(x) > 0);
        if (rows.length) {
          const sec = el('section', 'veh-sec'); sec.append(el('h4', '', 'Real listings'));
          const dl = el('dl');
          rows.forEach((x) => { const dt = el('dt'); const nm = x.url ? el('a', '', x.name) : el('span', '', x.name); if (x.url) { nm.href = x.url; nm.target = '_blank'; nm.rel = 'noopener'; } dt.append(nm); dl.append(dt, el('dd', '', big(cad(x)))); });
          sec.append(dl); w.append(sec);
        }
      }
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
      const q = g.search || (s.id === 'homes' ? g.name + ' modern house' : g.name);
      const links = el('div', 'veh-links');
      (s.id === 'homes' ? [['More like this', q]] : [['Inside photos', q + ' interior'], ['More photos', q]]).forEach(([t, qq]) => { const a = el('a', 'btn ghost', t + ' ↗'); a.href = 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(qq); a.target = '_blank'; a.rel = 'noopener'; links.append(a); });
      w.append(links);
      if (g.specSrc) w.append(el('p', 'lg-foot', g.specSrc));
      window.HQ_UI.sheet(g.name, w, {noFocus: true, wide: true});
    };
    const openSpot = (s) => {
      const w = el('div', 'spot-sheet');
      // One average for the whole spot (average of each place's or car's average), not one per group
      const vehicle = isVeh(s);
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
        l.append(el('span', '', 'Every year, on top of the prices'), el('small', '', 'needs ≈ ' + big(upkeep / net / rate) + ' invested to pay it at a ' + (Math.round(rate * 1000) / 10) + '% withdrawal (an assumption, not a guarantee)'));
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
    // Investments: how the money that pays your yearly life for good is spread (shares in settings life_goals.invest)
    const inv = L.invest, pot = yearly / net / rate;
    if (inv && inv.rows && pot) {
      const b = el('button', 'spot'); b.type = 'button';
      b.append(el('span', 'spot-k', 'Investments'), el('span', 'spot-v', big(pot)), el('span', 'spot-n', inv.sub || 'How the money is spread'));
      b.addEventListener('click', () => {
        const w = el('div', 'spot-sheet');
        const top = el('div', 'spot-one'); const l = el('div');
        l.append(el('span', '', 'Invested for good'), el('small', '', 'meant to pay your yearly life from what it earns; returns vary, so it is not guaranteed'));
        top.append(l, el('b', '', big(pot))); w.append(top);
        inv.rows.forEach((x) => {
          const d = el('div', 'spot-goal'); const t = el('div', 'spot-row');
          const gl = el('div'); gl.append(el('b', '', x.what), el('span', '', x.note || ''));
          const r = el('div', 'lg-r'); r.append(el('b', '', Math.round(x.share * 100) + '%'), el('span', '', big(pot * x.share)));
          t.append(gl, r); d.append(t); w.append(d);
        });
        if (inv.foot) w.append(el('p', 'lg-foot', inv.foot));
        window.HQ_UI.sheet('Investments', w, {noFocus: true, wide: true});
      });
      grid.append(b);
    }
    p.append(grid, el('p', 'lg-foot', 'Tap a tile for the full breakdown and real listings. Includes ~' + Math.round((+L.invTax || 0) * 100) + '% tax on what your investments pay you. Rough numbers, not financial advice.'));

    // ── The showroom: the life in pictures. Hero, map, then each place with its garage. ──
    const still = () => document.body.classList.contains('no-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10V8a4.5 4.5 0 0 1 9 0v2M6 10h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z"/></svg>';
    const pic = (ph, alt, eager) => { const img = el('img'); img.alt = alt || ''; img.referrerPolicy = 'no-referrer'; img.loading = eager ? 'eager' : 'lazy'; img.decoding = 'async'; img.src = imgSrc(ph, 1000); img.addEventListener('error', () => img.remove()); return img; };
    const homesS = spots.find((s) => s.id === 'homes'), rideS = spots.filter(isVeh);
    // The last stop is the whole plan, so it always matches your number
    const LV = L.levels.map((x, i) => (i === L.levels.length - 1 && x.kind !== 'profit' ? {...x, amount: number} : x));
    const curIdx = LV.findIndex((x) => (x.kind === 'profit' ? C.businessNet : have) < x.amount);
    const freeAt = (LV.find((x) => /never have to work/i.test(x.name)) || {}).amount || 1500000;
    const locOf = (g) => { const m = /^📍\s*([^·]+?)\s*·/u.exec(g.note || ''); return m ? m[1].trim() : ''; };
    const cleanNote = (g) => (g.note || '').replace(/^📍\s*[^·]+·\s*/u, '').replace(/^Already in the family\s*·\s*/i, '');
    const short = (g) => g.short || g.name.replace(/ · .*/, '');
    // A thing unlocks at its own stop on the road if it has one; otherwise once you hold the never-work money plus its price
    const lvlFor = (g) => {
      if (/ · /.test(g.name)) return null;
      const w = g.name.split(' '), keys = [g.name, ...(g.name.match(/\b\d{3}\b/g) || []), ...(w.length > 2 ? [w.slice(0, 2).join(' ')] : [])].map((k) => k.toLowerCase());
      return LV.find((x) => x.kind !== 'profit' && keys.some((k) => x.name.toLowerCase().includes(k))) || null;
    };
    // Price shown on a card: what it costs in your plan (taxes and extras in), or the average listing if it isn't in the plan
    const planOf = (g, s) => (s.items || []).find((x) => x.what === g.name) || (s.id === 'homes' ? (s.items || []).find((x) => x.what.toLowerCase().startsWith(g.name.toLowerCase())) : null);
    const stateOf = (g, s) => { const it = planOf(g, s), v = (it && it.cost) || gVal(g, s); if (!v) return {k: 'family', at: 0, v: 0}; const lv = lvlFor(g), at = lv ? lv.amount : freeAt + v; return {k: have >= at ? 'open' : 'locked', at, v}; };
    const badge = (st, small) => {
      const b = el('span', 'gx-badge ' + st.k);
      if (st.k === 'locked') { const i = el('i'); i.innerHTML = LOCK; b.append(i, (small ? '' : 'Unlocks at ') + big(st.at)); }
      else b.textContent = st.k === 'family' ? 'In the family' : 'Unlocked';
      return b;
    };
    const places = ((homesS && homesS.groups) || []).map((g) => ({g, s: homesS, st: stateOf(g, homesS), rides: []}));
    const loose = [];
    rideS.forEach((s) => (s.groups || []).forEach((g) => {
      const at = locOf(g).toLowerCase();
      const pl = at && places.find((x) => { const n = x.g.name.toLowerCase(); return n === at || n.startsWith(at) || at.startsWith(n); });
      (pl ? pl.rides : loose).push({g, s, st: stateOf(g, s)});
    }));
    const all = [...places, ...places.flatMap((x) => x.rides), ...loose];

    // Opening: one photograph, the headline and where you stand. The other photographs live in Vision.
    const named = (L.hero || []).map((n) => all.find((x) => x.g.name === n)).filter(Boolean);
    const slides = (named.length ? named : places.filter((x) => x.st.k !== 'family')).filter((x) => x.g.photo && (x.g.photo.url || x.g.photo.file));
    // Chapters group the stops; they are named in the plan itself (`chapters`: a name and the stop it starts from)
    const CHP = (L.chapters || []).filter((c) => c && c.name && c.from);
    const stopN = (curIdx < 0 ? LV.length : curIdx + 1), reached = curIdx < 0 ? LV.length : curIdx;
    const chIdx = CHP.map((c) => ({c, i: LV.findIndex((x) => x.name === c.from)})).filter((x) => x.i >= 0);
    const curCh = chIdx.filter((x) => x.i <= Math.min(stopN - 1, LV.length - 1)).pop();
    // A photo with a second choice: the first that loads is shown
    const pic2 = (first, second, alt, eager) => { const img = el('img'); img.alt = alt || ''; img.referrerPolicy = 'no-referrer'; img.loading = eager ? 'eager' : 'lazy'; img.decoding = 'async'; const list = [first, second].filter((ph) => ph && (ph.url || ph.file)); let k = 0; img.addEventListener('error', () => { k++; if (list[k]) img.src = imgSrc(list[k], 1600); else img.remove(); }); if (list[0]) img.src = imgSrc(list[0], 1600); return img; };
    const ART = {url: 'img/goals/zug-villa.webp'}, PEAKS = {url: 'img/goals/dusk-peaks.webp'};
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    const hero = el('section', 'gq-hero');
    const hbg = pic2(ART, slides[0] && slides[0].g.photo, '', true); hbg.className = 'gq-bg';
    const bigN = el('dd', 'gq-lead', big(number));
    const stats = el('dl', 'gq-stats');
    const stat1 = (k, v) => { const d = el('div'); d.append(el('dt', '', k), v); stats.append(d); };
    const nxt = curIdx < 0 ? null : LV[curIdx];
    stat1('Total target', bigN); stat1('Saved and invested', el('dd', '', money(have)));
    stat1('Next milestone', el('dd', '', nxt ? (nxt.kind === 'profit' ? money(nxt.amount) + '/mo' : big(nxt.amount)) : 'All reached'));
    if (curCh) stat1('Life chapter', el('dd', '', curCh.c.name));
    const ring = el('div', 'gq-ring'), RC = 2 * Math.PI * 46;
    ring.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle class="gq-on" cx="50" cy="50" r="46" stroke-dasharray="' + (RC * reached / LV.length).toFixed(1) + ' ' + RC.toFixed(1) + '"/></svg>';
    const ringT = el('span'); ringT.append(el('b', '', reached + '/' + LV.length), el('small', '', 'Milestones')); ring.append(ringT);
    const htx = el('div', 'gq-htx'); htx.append(el('p', 'gq-eye', 'Goals'), el('h2', 'gq-h1', 'The life you’re building.'), el('p', 'gq-sub', 'A long-term plan for freedom, family and the life I want.'));
    hero.append(hbg, htx, stats, ring);
    // Today carries one card that leads here
    const tg = $('today-goals');
    if (tg) {
      const tim = pic2(ART, slides[0] && slides[0].g.photo, '', false), tt = el('span', 'gq-tg-t');
      tt.append(el('span', 'gq-eye', 'Goals'), el('b', '', 'The life you’re building.'), el('small', '', big(number) + ' in all · ' + (nxt ? 'next: ' + nxt.name : 'every stop reached')));
      const tn = el('span', 'gq-tg-n'); tn.append(el('b', '', reached + '/' + LV.length), el('small', '', 'milestones'));
      tg.replaceChildren(tim, tt, tn); tg.hidden = false;
      tg.onclick = () => { const b = document.querySelector('.tab[data-tab="goals"]'); if (b) b.click(); };
    }

    // Map: where it all is. Tap a pin to jump to that place.
    const MAPS = [{id: 'eu', name: 'Switzerland & Sardinia', lon: [0.5, 17.5], lat: [38.6, 48.2], ar: '84 / 66'}, {id: 'bc', name: 'British Columbia', lon: [-130.5, -117.5], lat: [46.8, 53.5], ar: '84 / 68'}];
    const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
    const inMap = (m, geo) => geo && geo[1] >= m.lon[0] && geo[1] <= m.lon[1] && geo[0] >= m.lat[0] && geo[0] <= m.lat[1];
    const jump = (pl) => { if (!pl.node) return; pl.node.classList.add('in'); pl.node.scrollIntoView({behavior: still() ? 'auto' : 'smooth', block: 'center'}); pl.node.classList.remove('flash'); void pl.node.offsetWidth; pl.node.classList.add('flash'); };
    const maps = el('div', 'gx-maps'); maps.setAttribute('data-noswipe', '');
    MAPS.forEach((m) => {
      const here = places.filter((x) => inMap(m, x.g.geo)), you = L.you && inMap(m, L.you.geo) ? L.you : null;
      if (!here.length && !you) return;
      const f = el('figure', 'gx-map'); f.style.setProperty('--ar', m.ar);
      const im = el('img'); im.alt = 'Map of ' + m.name; im.loading = 'lazy'; im.src = 'img/goals/map-' + m.id + '.svg'; f.append(im, el('figcaption', '', m.name));
      const put = (node, geo) => { node.style.left = ((geo[1] - m.lon[0]) / (m.lon[1] - m.lon[0]) * 100).toFixed(2) + '%'; node.style.top = ((merc(m.lat[1]) - merc(geo[0])) / (merc(m.lat[1]) - merc(m.lat[0])) * 100).toFixed(2) + '%'; };
      if (you) { const y = el('span', 'gx-pin you' + (you.geo[2] === 'l' ? ' l' : '')); y.append(el('i'), el('span', '', you.name)); put(y, you.geo); f.append(y); }
      here.forEach((pl) => {
        const b = el('button', 'gx-pin ' + pl.st.k + (pl.g.geo[2] === 'l' ? ' l' : '')); b.type = 'button';
        b.append(el('i'), el('span', '', short(pl.g))); put(b, pl.g.geo);
        b.addEventListener('click', () => jump(pl)); f.append(b);
      });
      maps.append(f);
    });
    const hav = (a, b) => { const r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r, h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
    const ends = MAPS.map((m) => places.find((x) => x.st.k !== 'family' && inMap(m, x.g.geo))).filter(Boolean);
    const count = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const nCars = all.filter((x) => x.s.id === 'cars').length, nBoats = all.filter((x) => x.s.id === 'boat').length, nAir = all.filter((x) => x.s.id === 'air').length;
    const mapSec = el('section', 'gx-sec gx-rv');
    const mh = el('div', 'gx-h'); mh.append(el('h2', '', 'Your world'), el('span', 'muted small', [count(places.length, 'place'), count(nCars, 'car'), count(nBoats, 'boat'), nAir ? count(nAir, 'plane') : ''].filter(Boolean).join(' · ')));
    const legend = el('div', 'gx-legend');
    [['', 'The dream'], ['family', 'In the family'], ['you', 'You, today']].forEach(([c, t]) => { if (c === 'you' && !L.you) return; const s = el('span', c); s.append(el('i'), t); legend.append(s); });
    if (ends.length === 2) legend.append(el('span', 'far', '✈ ' + (Math.round(hav(ends[0].g.geo, ends[1].g.geo) / 100) * 100).toLocaleString('en-CA') + ' km apart'));
    if (maps.children.length) mapSec.append(mh, maps, legend);

    // Places: each home with the cars and boats that live there. Locked ones stay dim until your money gets there.
    const seen = (() => { try { return JSON.parse(localStorage.getItem('hq-goals-open') || 'null'); } catch (e) { return null; } })();
    const openNow = all.filter((x) => x.st.k === 'open').map((x) => x.g.name);
    const fresh = seen ? openNow.filter((n) => !seen.includes(n)) : [];
    try { localStorage.setItem('hq-goals-open', JSON.stringify(openNow)); } catch (e) { /* private mode */ }
    if (fresh.length && window.HQ_UI.notice) window.HQ_UI.notice('Unlocked: ' + fresh.join(', '));
    const wrap = el('div', 'gx-places' + (peek ? ' peek' : ''));
    const rideCard = (r) => {
      const c = el('button', 'gx-ride ' + r.st.k + (fresh.includes(r.g.name) ? ' just' : '')); c.type = 'button';
      if (r.g.photo) c.append(pic(r.g.photo, r.g.name));
      const t = el('div', 'gx-ride-t'); t.append(el('b', '', short(r.g)), el('span', '', r.st.v ? big(r.st.v) : ''));
      c.append(badge(r.st, true), t);
      c.addEventListener('click', () => openVehicle(r.g, r.s));
      return c;
    };
    places.forEach((pl, i) => {
      const sec = el('section', 'gx-place gx-rv ' + pl.st.k + (pl.rides.length ? '' : ' solo')); pl.node = sec;
      const home = el('button', 'gx-home ' + pl.st.k + (fresh.includes(pl.g.name) ? ' just' : '')); home.type = 'button';
      if (pl.g.photo) home.append(pic(pl.g.photo, pl.g.name, i === 0));
      const t = el('div', 'gx-home-t');
      t.append(el('span', 'gx-k', pl.st.k === 'family' ? 'Yours already' : 'Home ' + (places.filter((x) => x.st.k !== 'family').indexOf(pl) + 1)), el('b', '', pl.g.name), el('span', 'gx-note', cleanNote(pl.g)));
      if (pl.st.v) t.append(el('span', 'gx-price', big(pl.st.v)));
      home.append(badge(pl.st), t);
      home.addEventListener('click', () => openVehicle(pl.g, pl.s));
      sec.append(home);
      if (pl.rides.length) {
        const gar = el('div', 'gx-garage');
        const gh = el('div', 'gx-gh'); gh.append(el('span', '', ['Garage', pl.rides.some((r) => r.s.id === 'boat') ? 'dock' : '', pl.rides.some((r) => r.s.id === 'air') ? 'hangar' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' & $1')), el('span', '', String(pl.rides.length)));
        const rw = el('div', 'gx-rides'); rw.setAttribute('data-noswipe', '');
        pl.rides.forEach((r) => rw.append(rideCard(r)));
        gar.append(gh, rw); sec.append(gar);
      }
      wrap.append(sec);
    });
    if (loose.length) {
      const sec = el('section', 'gx-place gx-rv solo'); const gar = el('div', 'gx-garage');
      const gh = el('div', 'gx-gh'); gh.append(el('span', '', 'No home yet'), el('span', '', String(loose.length)));
      const rw = el('div', 'gx-rides'); rw.setAttribute('data-noswipe', ''); loose.forEach((r) => rw.append(rideCard(r)));
      gar.append(gh, rw); sec.append(gar); wrap.append(sec);
    }
    const placeSec = el('section', 'gx-sec');
    const ph = el('div', 'gx-h'); ph.append(el('h2', '', 'Homes & garages'));
    if (all.some((x) => x.st.k === 'locked')) {
      const pk = el('button', 'gx-peek' + (peek ? ' on' : ''), peek ? 'Lock them again' : 'Peek in colour'); pk.type = 'button';
      pk.addEventListener('click', () => { peek = !peek; wrap.classList.toggle('peek', peek); pk.classList.toggle('on', peek); pk.textContent = peek ? 'Lock them again' : 'Peek in colour'; });
      ph.append(pk);
    }
    placeSec.append(ph, wrap);

    // ── The road: every stop on the left as one timeline; the stop you pick opens on the right with its whole plan ──
    // Each thing waits at its own stop, or at the first savings stop that covers it
    const savedLv = LV.filter((x) => x.kind !== 'profit');
    const stopFor = (a) => (a.st.k === 'family' ? null : lvlFor(a.g) || savedLv.find((x) => x.amount >= a.st.at) || savedLv[savedLv.length - 1]);
    const rdAmt = (x) => (x.kind === 'profit' ? money(x.amount) + '/mo' : big(x.amount));
    const rdState = (i) => (i < curIdx || curIdx < 0 ? 'done' : i === curIdx ? 'here' : 'later');
    const chapOf = (i) => chIdx.filter((c) => c.i <= i).pop();
    const road = el('div', 'gq-rd'), list = el('ol', 'gq-rd-list'), det = el('aside', 'gq-rd-det'); det.setAttribute('aria-live', 'polite');
    const rows = [];
    const drawStop = (i) => {
      const x = LV[i], st = rdState(i), ch = chapOf(i), last = i === LV.length - 1;
      const cur = x.kind === 'profit' ? C.businessNet : have, pct = st === 'done' ? 100 : Math.max(0, Math.min(100, Math.round(cur / x.amount * 100)));
      const eye = el('p', 'gq-rd-eye'); eye.append('Stop ' + (i + 1) + ' of ' + LV.length + (ch ? ' · ' + ch.c.name : ''));
      const tag = el('span', 'gq-rd-tag ' + st, st === 'done' ? 'Reached' : st === 'here' ? 'You are here' : 'Ahead');
      const top = el('div', 'gq-rd-top'); top.append(eye, tag);
      const hd = el('div', 'gq-rd-hd'); hd.append(el('h3', 'gq-rd-name', x.name), el('b', 'gq-rd-amt', rdAmt(x)));
      const kids = [top, hd];
      if (x.takes) kids.push(el('p', 'gq-rd-takes', x.takes));
      if (st === 'here') { const pr = el('div', 'gq-rd-prog'), tr = el('span', 'gq-rd-bar'), fi = el('i'); fi.style.width = pct + '%'; tr.append(fi); pr.append(tr, el('span', '', (x.kind === 'profit' ? money(Math.max(0, cur)) + ' a month of ' + money(x.amount) : money(cur) + ' of ' + big(x.amount)) + ' · ' + pct + '%')); kids.push(pr); }
      // What's waiting at this stop
      const won = (last ? slides.slice(0, 3) : all.filter((a) => stopFor(a) === x)).filter((a) => a.g.photo).slice(0, 3);
      const wonAll = last ? [] : all.filter((a) => stopFor(a) === x);
      if (won.length) {
        const fg = el('figure', 'gq-rd-won n' + won.length); won.forEach((a) => fg.append(pic(a.g.photo, a.g.name)));
        fg.append(el('figcaption', '', last ? 'All of it, paid for by your investments' : 'Waiting here: ' + (wonAll.length <= 2 ? wonAll.map((a) => short(a.g)).join(' + ') : short(wonAll[0].g) + ' + ' + (wonAll.length - 1) + ' more')));
        kids.push(fg);
      }
      const fact = (k, v) => { const d = el('div', 'gq-rd-f'); d.append(el('span', '', k), el('p', '', v)); return d; };
      const facts = el('div', 'gq-rd-facts');
      if (x.how) facts.append(fact('How', x.how));
      if (x.when) facts.append(fact('Rough timing', String(x.when).replace(/^rough timing:\s*/i, '').replace(/^./, (c) => c.toUpperCase())));
      if (facts.children.length) kids.push(facts);
      if (x.steps && x.steps.length) { const sec = el('div', 'gq-rd-steps'); sec.append(el('span', 'gq-rd-k', 'The plan')); const ol = el('ol'); x.steps.forEach((t) => ol.append(el('li', '', t))); sec.append(ol); kids.push(sec); }
      const notes = el('div', 'gq-rd-facts');
      if (x.changes) notes.append(fact('What changes', x.changes));
      if (x.watch) { const w = fact('Watch out for', x.watch); w.classList.add('warn'); notes.append(w); }
      if (notes.children.length) kids.push(notes);
      det.replaceChildren(...kids);
    };
    const phoneRd = () => window.matchMedia('(max-width: 899px)').matches;
    const pick = (i, user) => {
      roadSel = i; rows.forEach((r, k) => { r.li.classList.toggle('is-sel', k === i); r.btn.setAttribute('aria-expanded', String(k === i)); });
      drawStop(i);
      // On a phone the plan opens under the stop you tapped; on a laptop it stays beside the road
      if (phoneRd()) rows[i].li.append(det); else if (det.parentNode !== road) road.append(det);
      if (user && phoneRd()) rows[i].li.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    };
    LV.forEach((x, i) => {
      const chap = chIdx.find((c) => c.i === i);
      if (chap) { const nx = chIdx.find((c) => c.i > i), h = el('li', 'gq-rd-ch'); h.setAttribute('role', 'presentation'); h.append(el('b', '', chap.c.name), el('span', '', 'Stops ' + (i + 1) + ' to ' + (nx ? nx.i : LV.length))); list.append(h); }
      const st = rdState(i), li = el('li', 'gq-rd-st ' + st), btn = el('button', 'gq-rd-row'); btn.type = 'button';
      const tx = el('span', 'gq-rd-tx'); tx.append(el('b', '', x.name)); if (st === 'here') tx.append(el('em', '', 'You are here')); else if (x.takes) tx.append(el('small', '', x.takes));
      btn.append(el('i', 'gq-rd-dot'), el('span', 'gq-rd-no', String(i + 1).padStart(2, '0')), tx, el('span', 'gq-rd-a', rdAmt(x)));
      btn.addEventListener('click', () => pick(i, true));
      li.append(btn); list.append(li); rows.push({li, btn});
    });
    const rh = el('div', 'gq-rd-h'), rhr = el('span', 'gq-rd-hr'); rhr.append(el('b', '', String(reached)), ' of ' + LV.length + ' reached');
    rh.append(el('h3', 'gq-h3', 'The road'), rhr);
    const lcol = el('div', 'gq-rd-l'); lcol.append(rh, list);
    road.append(lcol, det);
    pick(roadSel != null && roadSel < LV.length ? roadSel : Math.max(0, Math.min(LV.length - 1, curIdx < 0 ? LV.length - 1 : curIdx)));
    if (window.matchMedia) { const mq = window.matchMedia('(max-width: 899px)'); if (roadMq && roadMqFn) roadMq.removeEventListener('change', roadMqFn); roadMq = mq; roadMqFn = () => { if (document.body.contains(road)) pick(roadSel); }; mq.addEventListener('change', roadMqFn); }

    // ── Four views of one page: Overview, Roadmap, Collection, Simulator. The choice lives in memory only. ──
    const svgI = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
    const TI = {overview: 'M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', roadmap: 'M4 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M16 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 17h5a3 3 0 0 0 3-3V9', collection: 'M3 16v-3l2-5h14l2 5v3zM3 13h18M7 16v2M17 16v2', simulator: 'M4 20V10M10 20V4M16 20v-7M21 20H3'};
    const tabsBar = el('div', 'gq-tabs'); tabsBar.setAttribute('role', 'tablist'); tabsBar.setAttribute('data-noswipe', '');
    const panes = {};
    const setTab = (t) => { lifeTab = panes[t] ? t : 'overview'; [...tabsBar.children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === lifeTab))); Object.keys(panes).forEach((k) => { panes[k].hidden = k !== lifeTab; }); const sec = box.closest('section'); if (sec) sec.dataset.lt = lifeTab; };
    [['overview', 'Overview'], ['roadmap', 'Roadmap'], ['collection', 'Collection'], ['simulator', 'Simulator']].forEach(([t, n]) => { const b = el('button', 'gq-tab'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.t = t; b.innerHTML = svgI(TI[t]); b.append(el('span', '', n)); b.addEventListener('click', () => setTab(t)); tabsBar.append(b); panes[t] = el('div', 'gq-pane'); });

    // Overview: the journey by chapter, where the total goes, and the places
    let jp = chIdx.map((x) => ({i: x.i, a: x.c.name, b: LV[x.i].name}));
    if (!jp.length) jp = [0, 0.25, 0.5, 0.75].map((f) => Math.floor(f * LV.length)).filter((i, k, a) => a.indexOf(i) === k).map((i) => ({i, a: LV[i].name, b: LV[i].kind === 'profit' ? money(LV[i].amount) + '/mo' : big(LV[i].amount)}));
    jp = jp.slice(0, 4); if (!jp.some((x) => x.i === LV.length - 1)) jp.push({i: LV.length - 1, a: LV[LV.length - 1].name, b: big(number)});
    const jNow = jp.filter((x) => x.i <= Math.min(stopN - 1, LV.length - 1)).pop() || jp[0];
    const jx = (k) => 76 + k * (518 / Math.max(1, jp.length - 1)), jy = (k) => 118 - k * (63 / Math.max(1, jp.length - 1));
    const jLine = 'M0 ' + (jy(0) + 9) + ' ' + jp.map((x, k) => 'L' + jx(k).toFixed(1) + ' ' + jy(k).toFixed(1)).join(' ') + ' L670 ' + (jy(jp.length - 1) - 5);
    const jr = el('button', 'panel gq-jr'); jr.type = 'button'; jr.setAttribute('aria-label', 'The journey. Open the roadmap');
    const jbg = pic2(PEAKS, null, ''); jbg.className = 'gq-jbg';
    const jsv = el('div', 'gq-jsv');
    jsv.innerHTML = '<svg viewBox="0 0 670 186" aria-hidden="true"><defs><linearGradient id="gqja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E0B67F" stop-opacity=".18"/><stop offset="1" stop-color="#E0B67F" stop-opacity="0"/></linearGradient></defs><path d="' + jLine + ' V186 H0z" fill="url(#gqja)"/><path class="ln" d="' + jLine + '"/>'
      + jp.map((x, k) =>  '<g class="' + (x === jNow ? 'gq-now' : '') + '"><circle class="o" cx="' + jx(k).toFixed(1) + '" cy="' + jy(k).toFixed(1) + '" r="6.5"/><circle class="i" cx="' + jx(k).toFixed(1) + '" cy="' + jy(k).toFixed(1) + '" r="3"/><text class="a" x="' + jx(k).toFixed(1) + '" y="' + (jy(k) + 30).toFixed(1) + '" text-anchor="middle">' + esc(x.a) + '</text><text class="b" x="' + jx(k).toFixed(1) + '" y="' + (jy(k) + 47).toFixed(1) + '" text-anchor="middle">' + esc(x.b) + '</text></g>').join('') + '</svg>';
    const jgo = el('span', 'gq-go'); jgo.innerHTML = svgI('M5 12h14M13 6l6 6-6 6');
    jr.append(jbg, el('h3', 'gq-h3', 'The journey'), jgo, jsv); jr.addEventListener('click', () => setTab('roadmap'));
    // The steps on a phone, where the line would be too small to read
    const jl = el('ol', 'gq-jl'); jp.forEach((x) => { const li = el('li', x === jNow ? 'gq-now' : ''); li.append(el('i', '', String(x.i + 1)), el('b', '', x.a), el('span', '', x.b)); jl.append(li); }); jr.append(jl);

    const COL = ['#E0B67F', '#829DC8', '#A58BE0', '#69BE98', '#58B8C4', '#E88A5A', '#E58FA8', '#8A8F99', '#C9CCD3'];
    const cats = [{n: 'Kept invested', v: yearly / net / rate}].concat(spots.map((s) => ({n: s.name, v: s.items.reduce((a, g) => a + g.cost, 0)}))).filter((c) => c.v > 0).sort((a, b) => b.v - a.v).slice(0, COL.length);
    const al = el('div', 'panel gq-al'), dn = el('div', 'gq-dn'), DC = 2 * Math.PI * 62; let off = 0;
    dn.innerHTML = '<svg viewBox="0 0 160 160" role="img" aria-label="Where the total target goes">' + cats.map((c, k) => { const len = c.v / number * DC, s = '<circle cx="80" cy="80" r="62" fill="none" stroke="' + COL[k] + '" stroke-width="19" stroke-dasharray="' + Math.max(0, len - 2).toFixed(2) + ' ' + (DC - len + 2).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>'; off += len; return s; }).join('') + '</svg>';
    dn.append(el('b', '', big(number)));
    const lgd = el('ul', 'gq-lg'); cats.forEach((c, k) => { const li = el('li'); const dot = el('i'); dot.style.background = COL[k]; li.append(dot, el('span', '', c.n), el('b', '', big(c.v)), el('em', '', Math.round(c.v / number * 100) + '%')); lgd.append(li); });
    al.append(el('h3', 'gq-h3', 'Capital allocation'), dn, lgd);
    const two = el('div', 'gq-two'); two.append(jr, al);
    const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const dst = el('div', 'gq-dst'); dst.setAttribute('data-noswipe', '');
    places.forEach((pl) => {
      const b = el('button', 'gq-dc'); b.type = 'button'; if (pl.g.photo) b.append(pic(pl.g.photo, pl.g.name));
      const t = el('span', 'gq-dc-t'), l = el('span'); l.append(el('b', '', pl.g.name), el('small', '', cleanNote(pl.g)));
      const pr = el('span', 'gq-pr ' + pl.st.k), ico = el('i'); ico.innerHTML = pl.st.k === 'locked' ? LOCK : CHECK; pr.append(ico, pl.st.k === 'family' ? 'Owned' : big(pl.st.v));
      t.append(l, pr); b.append(t); b.addEventListener('click', () => openVehicle(pl.g, pl.s)); dst.append(b);
    });
    const dh = el('div', 'gx-h'); const va = el('button', 'gq-more', 'View all'); va.type = 'button'; va.insertAdjacentHTML('beforeend', svgI('M5 12h14M13 6l6 6-6 6')); va.addEventListener('click', () => setTab('collection')); dh.append(el('h2', '', 'Key destinations'), va);
    panes.overview.append(two, dh, dst);

    // Collection opens on one residence with what lives there; the arrow moves to the next
    const dream = places.filter((x) => x.st.k !== 'family');
    const feat = el('section', 'panel gq-ft');
    const drawFeat = () => {
      if (!dream.length) return; featIdx = ((featIdx % dream.length) + dream.length) % dream.length; const pl = dream[featIdx];
      const ph = el('button', 'gq-fp'); ph.type = 'button'; ph.setAttribute('aria-label', pl.g.name + ': photos and listings');
      const im = pic2(pl.g.art, pl.g.photo, pl.g.name, true); ph.append(im);
      const fo = el('span', 'gq-fo'); fo.append(el('i'), el('b', '', short(pl.g)), el('em', '', big(pl.st.v) + ' target')); ph.append(fo); ph.addEventListener('click', () => openVehicle(pl.g, pl.s));
      const fb = el('div', 'gq-fb'), dl = el('dl', 'gq-fr');
      const line = (k, v, cls) => { const d = el('div', cls || ''); d.append(el('dt', '', k), el('dd', '', money(v))); dl.append(d); };
      let total = pl.st.v; line('Residence', pl.st.v);
      [['cars', 'Garage', 'car'], ['boat', 'Dock', 'boat'], ['air', 'Hangar', 'plane']].forEach(([id, n, unit]) => { const rs = pl.rides.filter((r) => r.s.id === id); if (!rs.length) return; const v = rs.reduce((a, r) => a + r.st.v, 0); total += v; line(n + ' (' + (rs.length === 1 ? short(rs[0].g) : rs.length + ' ' + unit + 's') + ')', v); });
      line('Total', total, 'gq-tot');
      const hd = el('div', 'gq-fh'); hd.append(el('p', 'gq-eye', 'Residence ' + String(featIdx + 1).padStart(2, '0')), badge(pl.st, true));
      if (dream.length > 1) { const nx = el('button', 'gq-nx'); nx.type = 'button'; nx.setAttribute('aria-label', 'Next residence'); nx.innerHTML = svgI('M5 12h14M13 6l6 6-6 6'); nx.addEventListener('click', () => { featIdx++; drawFeat(); }); hd.append(nx); }
      fb.append(hd, el('h3', 'gq-fn', pl.g.name), el('p', 'gq-fd', cleanNote(pl.g)), dl);
      feat.replaceChildren(ph, fb);
    };
    drawFeat();

    // ── Simulator 2.0 (v164). Two questions: when do I get there, and what will it take. Money from the job and money from what you own
    // (business profit invested), a range instead of one year, today's dollars by default, and what the total could pay you.
    // Only arithmetic: nothing is saved to the plan or the accounts. The values are remembered on this device (hq_sim4).
    const sim = el('section', 'gq-sm'); const calc = window.HQ_CALC;
    const targets = LV.filter((x) => x.kind !== 'profit' && x.amount > (C.inv ? +C.inv.total_equity_cad || 0 : have));
    if (calc && calc.simReach && targets.length) {
      const keep = () => { try { localStorage.setItem('hq_sim4', JSON.stringify(simS)); } catch (e) { /* private mode: the simulator just isn't remembered */ } };
      const now = new Date(), Y0 = now.getFullYear(), M0 = now.getMonth();
      const yearAt = (m) => calc.reachDate(m, now).getFullYear(), span = calc.dur;
      const monthAt = (m) => calc.reachDate(m, now).toLocaleDateString('en-CA', {month: 'long', year: 'numeric'});
      const pc = (g) => (Math.round(g * 1000) / 10) + '%', ax = (v) => (v ? big(v) : '$0');
      // His age at a point on the road, from the profile's birth fact (a full date or a year; never in code). Null when there is none.
      const bornAt = (() => {
        const prof = ((ctx.D.settings || []).find((x) => x.key === 'profile') || {}).value || [];
        const f = Array.isArray(prof) ? prof.find((x) => /born|birth/i.test(x.k || '') || x.id === 'born') : null, v = f ? String(f.v || '') : '';
        const y = (v.match(/(19|20)\d\d/) || [])[0]; if (!y) return null;
        const d = new Date(v); return isNaN(d) || d.getFullYear() !== +y ? new Date(+y, 6, 1) : d;
      })();
      const ageOn = (d) => { if (!bornAt) return null; let a = d.getFullYear() - bornAt.getFullYear(); if (d.getMonth() < bornAt.getMonth() || (d.getMonth() === bornAt.getMonth() && d.getDate() < bornAt.getDate())) a--; return a; };
      const ageAt = (m) => ageOn(calc.reachDate(m, now)), ageNow = ageOn(now);
      // Months from now until January of a year (the business start and "get there by" are whole years)
      const toYear = (y) => Math.max(0, 12 * (y - Y0) - M0);
      const SP = (calc.G && calc.G.SPLIT) || {save: 60, tfsa: 15}, start = C.inv ? +C.inv.total_equity_cad || 0 : have, perMo = C.typical ? C.typical * 26 / 12 : 0;
      const r50 = (v) => Math.round(v / 50) * 50, paceNow = perMo ? r50(perMo * SP.tfsa / 100) : 0, paceAll = perMo ? r50(perMo * (SP.save + SP.tfsa) / 100) : 0;
      if (simS.add == null) simS.add = paceNow || 500;
      if (!simS.bizY || simS.bizY < Y0 + 1) simS.bizY = Y0 + 2;
      if (!simS.by || simS.by < Y0 + 1) simS.by = Y0 + 15;
      if (!targets.some((x) => x.name === simS.t)) simS.t = (targets.find((x) => /never have to work/i.test(x.name)) || targets[0]).name;
      const T = () => targets.find((x) => x.name === simS.t) || targets[0];
      // The plan as the maths sees it; `over` changes one thing for the comparisons
      const plan = (over) => Object.assign({start, add: simS.add, g: simS.g, r: simS.r, biz: simS.biz || 0, bizAt: toYear(simS.bizY), bizGrow: 0, real: simS.real, infl: 0.025}, over || {});
      const need = (o, tg, by) => calc.simNeed(o, tg.amount, toYear(by));

      // ── Controls ──
      const ctl = el('div', 'gq-sm-ctl');
      const seg = el('div', 'gq-sm-seg'); seg.setAttribute('role', 'tablist'); seg.setAttribute('aria-label', 'Question');
      const segB = [['when', 'When do I get there?'], ['need', 'What will it take?']].map(([k, t]) => { const b = el('button', '', t); b.type = 'button'; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { simS.mode = k; keep(); draw(); }); seg.append(b); return [k, b]; });
      const slider = (label, min, max, step, toV, fromV, fmt, key, foot) => {
        const w = el('div', 'gq-sm-in'), top = el('div', 'gq-sm-it'), v = el('b'), r = el('input');
        r.type = 'range'; r.min = min; r.max = max; r.step = step; r.setAttribute('aria-label', label);
        top.append(el('span', '', label), v); w.append(top, r); if (foot) w.append(foot);
        // While it is being dragged the thumb stays where the finger is; it snaps to the value when let go
        let held = false;
        const show = () => { v.textContent = fmt(simS[key]); r.setAttribute('aria-valuetext', fmt(simS[key])); if (!held) r.value = fromV(simS[key]); r.style.setProperty('--p', ((r.value - min) / (max - min) * 100) + '%'); };
        r.addEventListener('input', () => { held = true; simS[key] = toV(+r.value); keep(); draw(); });
        r.addEventListener('change', () => { held = false; show(); });
        r.addEventListener('blur', () => { if (held) { held = false; show(); } });
        return {w, show};
      };
      // Money sliders are finer at the low end: $0 to $1,000 in $25 steps over the first half, up to $20,000 over the rest
      const toAdd = (p) => (p <= 50 ? Math.round(p / 50 * 1000 / 25) * 25 : Math.round((1000 + Math.pow((p - 50) / 50, 2) * 19000) / 50) * 50);
      const fromAdd = (v) => (v <= 1000 ? v / 1000 * 50 : 50 + Math.sqrt((v - 1000) / 19000) * 50);
      const group = (title, ...kids) => { const g = el('div', 'gq-sm-grp'); g.append(el('p', 'gq-sm-gt', title), ...kids); return g; };

      const chips = el('div', 'gq-sm-chips');
      const chip = (txt, v) => { const b = el('button', 'gq-sm-chip', txt); b.type = 'button'; b.addEventListener('click', () => { simS.add = v; keep(); draw(); }); return b; };
      const CH = [paceNow && ['TFSA now · ' + money(paceNow), paceNow], paceAll && ['All you save · ' + money(paceAll), paceAll], ['$1,000', 1000]].filter(Boolean).filter((c, i, a) => a.findIndex((d) => d[1] === c[1]) === i);
      CH.forEach(([t, v]) => chips.append(chip(t, v)));
      const reset = el('button', 'gq-sm-chip gq-sm-reset', 'Back to my pace'); reset.type = 'button';
      reset.addEventListener('click', () => { simS.add = paceNow || 500; simS.r = 0; simS.g = 0.05; simS.biz = 0; simS.real = true; keep(); draw(); });
      chips.append(reset);
      const how = el('p', 'gq-sm-how', perMo ? 'A typical cheque is about ' + money(r50(C.typical)) + ' after tax, so about ' + money(r50(perMo)) + ' a month. ' + SP.tfsa + '% goes to the TFSA; the ' + SP.save + '% savings share is for the move, so it is left out unless you pick All you save.' : '');
      const chw = el('div'); chw.append(chips, how);
      const sAdd = slider('Into investments each month', 0, 100, 0.5, toAdd, fromAdd, (v) => money(v), 'add', chw);
      const sBy = slider('Get there by', Y0 + 1, Y0 + 50, 1, (v) => v, (v) => v, (v) => String(v), 'by');
      const sR = slider('Raise it each year', 0, 20, 1, (v) => v / 100, (v) => Math.round(v * 100), (v) => (v ? '+' + pc(v) : 'None'), 'r');
      const sBiz = slider('Business profit you invest, a month', 0, 100, 0.5, toAdd, fromAdd, (v) => (v ? money(v) : 'None yet'), 'biz');
      const sBizY = slider('Starting in', Y0 + 1, Y0 + 15, 1, (v) => v, (v) => v, (v) => String(v), 'bizY');
      const bizNote = el('p', 'gq-sm-how', 'Your own estimate. Only profit you actually invest counts, not sales.');
      const sG = slider('Growth a year', 1, 10, 0.5, (v) => v / 100, (v) => v * 100, pc, 'g');
      const realB = el('button', 'gq-sm-chip gq-sm-tog'); realB.type = 'button';
      realB.addEventListener('click', () => { simS.real = !simS.real; keep(); draw(); });
      const realW = el('div', 'gq-sm-chips'); realW.append(realB);
      const gJob = group('From your job', sAdd.w, sR.w), gOwn = group('From what you own', sBiz.w, sBizY.w, bizNote), gMkt = group('The market', sG.w, realW);
      sBy.w.classList.add('gq-sm-by'); ctl.append(sBy.w, gJob, gOwn, gMkt);

      // ── The answer ──
      const ans = el('div', 'gq-sm-ans'), aEye = el('p', 'gq-sm-eye'), aYear = el('b', 'gq-sm-yr'), aSub = el('p', 'gq-sm-sub'), aRange = el('div', 'gq-sm-range'), aLine = el('p', 'gq-sm-line'), aPay = el('p', 'gq-sm-pay');
      ans.append(aEye, aYear, aSub, aRange, aLine, aPay);
      const segW = el('div', 'gq-sm-segw'); segW.append(seg);
      const head = el('div', 'panel gq-sm-head'); head.append(segW, ctl, ans);

      // ── The chart: the plan, a band from cautious to strong growth, the target, every road stop it crosses, and when the business starts ──
      const chartP = el('div', 'panel gq-sm-chart'), cHead = el('div', 'gq-sm-h'), fig = el('figure', 'gq-sm-fig');
      chartP.append(cHead, fig);
      const nice = (x) => { const q = Math.pow(10, Math.floor(Math.log10(x))), m = x / q; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * q; };
      const drawChart = (P, yrs, tg) => {
        const ph = window.matchMedia && window.matchMedia('(max-width: 899px)').matches, W = ph ? 440 : 900, H = ph ? 270 : 310, L = ph ? 46 : 58, R = ph ? 12 : 20, Tp = 22, B = 28, n = yrs * 12;
        const pts = calc.simPath(P, n, 3), lo = calc.simPath(Object.assign({}, P, {g: Math.max(0.005, P.g - 0.02)}), n, 3), hi = calc.simPath(Object.assign({}, P, {g: P.g + 0.02}), n, 3);
        const end = pts[pts.length - 1][1], mx = Math.max(end, tg ? tg.amount * 1.08 : 0, 1000), stp = nice(mx / 4), top = Math.ceil(mx / stp) * stp;
        const X = (k) => L + k / n * (W - L - R), Y = (v) => Tp + (1 - Math.min(v, top * 1.04) / top) * (H - Tp - B);
        let g = '';
        for (let v = 0; v <= top * 1.001; v += stp) g += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="yl" x="' + (L - 10) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + ax(v) + '</text>';
        const every = ph ? (yrs <= 12 ? 4 : yrs <= 30 ? 10 : 20) : yrs <= 12 ? 2 : yrs <= 35 ? 5 : 10;
        for (let yr = Y0 + 1; 12 * (yr - Y0) - M0 <= n; yr++) { if ((yr - Y0) % every) continue; g += '<text class="xl" x="' + X(12 * (yr - Y0) - M0).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + yr + '</text>'; }
        // The band: strong growth on top, cautious underneath (the top edge is clipped to the chart so it never runs off)
        const line = (a) => a.map(([k, v], i) => (i ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
        g += '<path class="bd" d="' + line(hi) + ' ' + lo.slice().reverse().map(([k, v]) => 'L' + X(k).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ') + 'z"/>';
        g += '<path class="cv" d="' + line(pts) + '"/>';
        // The business starts: a quiet vertical line
        if (P.biz && P.bizAt <= n) { const bx = X(P.bizAt); g = '<line class="bz" x1="' + bx.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y1="' + Tp + '" y2="' + (H - B) + '"/><text class="bzl" x="' + (bx + 6).toFixed(1) + '" y="' + (Tp + 10) + '">Business from ' + simS.bizY + '</text>' + g; }
        let lastX = -1e9, lab = '';
        targets.forEach((x) => {
          const m = calc.simReach(P, x.amount); if (m === Infinity || m > n) return;
          const cx = X(m), cy = Y(x.amount), sel = tg && x.name === tg.name;
          g += '<circle class="' + (sel ? 'mk sel' : 'mk') + '" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (sel ? 5.5 : 3.5) + '"/>';
          if (sel || cx - lastX > (ph ? 150 : 130)) { const right = cx > W - (ph ? 130 : 200); lab += '<text class="' + (sel ? 'ml sel' : 'ml') + '" x="' + (right ? cx - 6 : cx + 8).toFixed(1) + '" y="' + Math.min(cy + 19, H - B - 8).toFixed(1) + '" text-anchor="' + (right ? 'end' : 'start') + '">' + esc(x.name) + '</text>'; lastX = cx; }
        });
        g += lab;
        if (tg) { const ty = Y(tg.amount); g = '<line class="tgt" x1="' + L + '" x2="' + (W - R) + '" y1="' + ty.toFixed(1) + '" y2="' + ty.toFixed(1) + '"/>' + g; }
        g += '<circle class="st" cx="' + X(0) + '" cy="' + Y(start).toFixed(1) + '" r="4"/>';
        fig.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc('Projected total from ' + Y0 + ' to ' + (Y0 + yrs) + ', with a cautious-to-strong range') + '">' + g + '</svg>';
        return end;
      };
      const legend = el('p', 'gq-sm-leg'); legend.append(el('i', 'gq-sm-lgl'), el('span', '', 'Your plan'), el('i', 'gq-sm-lgb'), el('span', '', 'Growth 2 points lower to 2 points higher'));
      chartP.append(legend);

      // ── The road at this pace, and what changes it ──
      const roadP = el('div', 'panel gq-sm-road'), rl = el('ol', 'gq-sm-rl');
      const rh = el('div', 'gq-sm-h'), rhT = el('h3', 'gq-h3', 'The road at this pace'); rh.append(rhT, el('span', 'gq-sm-hr', 'Pick one to aim for'));
      roadP.append(rh, rl);
      const whatP = el('div', 'panel gq-sm-what'), wl = el('div', 'gq-sm-wl');
      const wh = el('div', 'gq-sm-h'); wh.append(el('h3', 'gq-h3', 'What changes it'));
      whatP.append(wh, wl);
      const fine = el('p', 'gq-sm-fine');
      const yr = (m) => (m === Infinity ? 'Not yet' : String(yearAt(m)));

      const draw = () => {
        if (typeof drawOwn === 'function') { try { drawOwn(); } catch (e) { console.error('Simulator company panel', e); } }
        const tg = T(), isNeed = simS.mode === 'need', base = plan();
        const needAdd = isNeed ? need(base, tg, simS.by) : null;
        // In "what will it take" the plan is the monthly amount that gets there by the chosen year
        const P = isNeed && needAdd !== Infinity ? plan({add: needAdd}) : base;
        const mo = calc.simReach(P, tg.amount), rg = calc.simRange(P, tg.amount);
        const yrs = Math.max(10, Math.min(60, isNeed ? simS.by - Y0 + 3 : mo === Infinity ? 40 : Math.ceil(mo / 12) + 3));
        segB.forEach(([k, b]) => b.setAttribute('aria-selected', String((simS.mode || 'when') === k)));
        sAdd.w.hidden = isNeed; sBy.w.hidden = !isNeed; sBizY.w.hidden = !simS.biz;
        sAdd.show(); sBy.show(); sR.show(); sBiz.show(); sBizY.show(); sG.show();
        [...chips.children].forEach((b, i) => { if (CH[i]) b.setAttribute('aria-pressed', String(CH[i][1] === simS.add)); });
        reset.hidden = simS.add === (paceNow || 500) && !simS.r && simS.g === 0.05 && !simS.biz && simS.real;
        realB.textContent = simS.real ? 'In today’s dollars' : 'In future dollars'; realB.setAttribute('aria-pressed', String(!!simS.real));
        aEye.textContent = tg.name + ' · ' + big(tg.amount);
        const bizTxt = simS.biz ? ' Counting ' + money(simS.biz) + ' a month of business profit from ' + simS.bizY + '.' : '';
        aRange.replaceChildren();
        if (isNeed) {
          aYear.textContent = needAdd === Infinity ? 'Out of reach' : needAdd === 0 ? '$0' : money(needAdd);
          aEye.textContent = tg.name + ' · ' + big(tg.amount) + ' · from your job';
          aSub.textContent = needAdd === Infinity ? 'Not by ' + simS.by + ' with these numbers' : needAdd === 0 ? 'Nothing more needed: it gets there by ' + simS.by + ' already' : 'a month, to get there by ' + simS.by + ' (' + span(toYear(simS.by)) + ')';
          if (needAdd !== Infinity && needAdd > 0) {
            const lo = need(plan({g: Math.max(0.005, simS.g - 0.02)}), tg, simS.by), hi = need(plan({g: simS.g + 0.02}), tg, simS.by);
            const cell = (k, v) => { const c = el('span'); c.append(el('small', '', k), el('b', '', v === Infinity ? '—' : money(v))); return c; };
            aRange.append(cell('Cautious', lo), cell('Expected', needAdd), cell('Strong', hi));
          }
          const gap = needAdd === Infinity ? null : needAdd - (paceNow || 0);
          aLine.textContent = needAdd === Infinity ? 'Try a later year, business profit, or a smaller stop.' : (paceNow ? (gap > 0 ? 'Your TFSA pace now is ' + money(paceNow) + ': about ' + money(gap) + ' more a month.' : 'Your TFSA pace now, ' + money(paceNow) + ', already covers it.') : '') + bizTxt;
        } else {
          aYear.textContent = yr(mo);
          aSub.textContent = mo === Infinity ? 'Not within 100 years at this pace' : mo ? monthAt(mo) + ' · ' + span(mo) + ' from now' + (ageAt(mo) != null ? ' · you’d be ' + ageAt(mo) : '') : 'Already there';
          if (mo !== Infinity && mo > 0) {
            const cell = (k, m) => { const c = el('span'); c.append(el('small', '', k), el('b', '', yr(m))); return c; };
            aRange.append(cell('Cautious', rg.low), cell('Expected', rg.mid), cell('Strong', rg.high));
          }
          const put = mo === Infinity || !mo ? 0 : calc.simAt(Object.assign({}, P, {start: 0, g: 0, real: false}), mo);
          if (mo === Infinity) { const go = el('button', 'gq-sm-chip gq-sm-reset', 'See what it would take'); go.type = 'button'; go.addEventListener('click', () => { simS.mode = 'need'; keep(); draw(); }); aLine.replaceChildren(document.createTextNode(bizTxt.trim() + (bizTxt ? ' ' : '')), go); }
          else aLine.textContent = !mo ? bizTxt.trim() : 'You would put in about ' + big(Math.round(put)) + '; growth adds the other ' + big(Math.max(0, Math.round(tg.amount - start - put))) + '.' + bizTxt;
        }
        // What it could pay: the same total at a 4% withdrawal (rule of thumb), in the same dollars as the rest
        aPay.replaceChildren(el('span', '', 'At that point it could pay about'), el('b', '', money(r50(calc.simPays(tg.amount))) + ' a month'), el('small', '', '4% a year, a rule of thumb, ' + (simS.real ? 'in today’s dollars' : 'in future dollars') + '. A rule of thumb, not a guarantee or advice.'));
        const end = drawChart(P, yrs, tg);
        cHead.replaceChildren(el('h3', 'gq-h3', (isNeed && needAdd !== Infinity ? 'At ' + money(needAdd) + ' a month, ' : 'Your money, ') + Y0 + ' to ' + (Y0 + yrs)), el('span', 'gq-sm-hr', big(end) + ' in ' + (Y0 + yrs) + (simS.real ? ', today’s dollars' : '') + (!isNeed && mo !== Infinity && mo > yrs * 12 ? ' · ' + T().name + ' comes later, in ' + yearAt(mo) : '')));
        rhT.textContent = isNeed && needAdd !== Infinity ? 'The road at ' + money(needAdd) + ' a month' : 'The road at this pace';
        rl.replaceChildren(...targets.map((x) => {
          const m = calc.simReach(P, x.amount), li = el('li', 'gq-sm-st' + (x.name === tg.name ? ' is-sel' : '') + (m === Infinity ? ' far' : '')), b = el('button', 'gq-sm-row'); b.type = 'button';
          const tx = el('span', 'gq-sm-tx'); tx.append(el('b', '', x.name), el('small', '', big(x.amount)));
          const wn = el('span', 'gq-sm-wn'); wn.append(el('b', '', m === Infinity ? '—' : String(yearAt(m))), el('small', '', m === Infinity ? 'not at this pace' : span(m) + (ageAt(m) != null ? ' · age ' + ageAt(m) : '')));
          b.append(el('i', 'gq-sm-dot'), tx, wn); b.addEventListener('click', () => { simS.t = x.name; keep(); draw(); });
          li.append(b); return li;
        }));
        // What changes it: in "when", the same stop under other choices (in years); in "what will it take", the monthly amount for other years
        if (isNeed) {
          const rows = [-5, 5, 10].map((d) => simS.by + d).filter((y) => y > Y0).map((y) => [['Get there by ' + y], need(base, tg, y)]);
          if (!simS.biz) rows.push([['With ' + money(1000) + ' a month of business profit from ' + (Y0 + 2)], need(plan({biz: 1000, bizAt: toYear(Y0 + 2)}), tg, simS.by)]);
          else rows.push([['Without the business'], need(plan({biz: 0}), tg, simS.by)]);
          rows.push([[simS.real ? 'In future dollars' : 'In today’s dollars'], need(plan({real: !simS.real}), tg, simS.by)]);
          wl.replaceChildren(...rows.map(([[n], v]) => {
            const r = el('div', 'gq-sm-wr'), right = el('span', 'gq-sm-wv'), d = needAdd === Infinity || v === Infinity ? null : v - needAdd;
            right.append(el('b', '', v === Infinity ? 'Out of reach' : money(v) + ' a month'), el('small', 'gq-sm-d' + (d < 0 ? ' up' : d > 0 ? ' dn' : ''), d == null ? '' : d === 0 ? 'Same' : (d < 0 ? money(-d) + ' less' : money(d) + ' more')));
            r.append(el('span', 'gq-sm-wk', n), right); return r;
          }));
        } else {
          const alt = [
            ['$250 more a month', plan({add: simS.add + 250})],
            ['Twice as much a month', plan({add: simS.add * 2})],
            ...(paceAll && simS.add !== paceAll ? [['All you save, ' + money(paceAll) + ' a month', plan({add: paceAll})]] : []),
            [simS.r ? 'No yearly raise' : '5% more every year', plan({r: simS.r ? 0 : 0.05})],
            simS.biz ? ['Without the business', plan({biz: 0})] : ['With ' + money(1000) + ' a month of business profit from ' + (Y0 + 2), plan({biz: 1000, bizAt: toYear(Y0 + 2)})],
            ...(simS.biz ? [['Business starts two years later', plan({bizAt: toYear(simS.bizY + 2)})]] : []),
          ];
          wl.replaceChildren(...alt.map(([n, o]) => {
            const m = calc.simReach(o, tg.amount), r = el('div', 'gq-sm-wr'), diff = mo === Infinity || m === Infinity ? null : mo - m;
            const right = el('span', 'gq-sm-wv'); right.append(el('b', '', yr(m)));
            right.append(el('small', 'gq-sm-d' + (diff > 0 ? ' up' : diff < 0 ? ' dn' : ''), calc.moveLabel(mo, m)));
            r.append(el('span', 'gq-sm-wk', n), right); return r;
          }));
        }
        fine.textContent = 'Starts from the ' + money(start) + ' in your TFSA today (savings for the move are left out). Money goes in at the end of each month and grows at ' + pc(simS.g) + ' a year' + (simS.real ? ', minus 2.5% inflation, so every figure and every stop is in today’s dollars (the stops are priced at today’s prices)' : ', in future dollars: the stops are priced in today’s dollars, so this reads optimistic') + '. Cautious and strong are the same plan with growth 2 points lower and higher; real returns swing more than that from year to year. Business profit is your own estimate and counts only what you invest. No taxes or withdrawals. Arithmetic, not advice. Nothing here changes your plan or your accounts.';
      };
      const lower = el('div', 'gq-sm-two'); lower.append(roadP, whatP);
      // ── From a company to you, and three kinds of freedom (v169) ──
      // Illustrative only: none of this changes the saved goals. Remembered on this device in hq_sim_co.
      const CO0 = {rev: 1000000, margin: 0.15, own: 1, dist: 0.5, mult: 4, tax: 0.3, inv: 0.5, life: 0};
      let co = Object.assign({}, CO0); try { Object.assign(co, JSON.parse(localStorage.getItem('hq_sim_co') || '{}')); } catch (e) { /* first visit */ }
      const keepCo = () => { try { localStorage.setItem('hq_sim_co', JSON.stringify(co)); } catch (e) { /* private mode */ } };
      const goalLife = (L.yearly || []).reduce((a, g) => a + (+g.cost || 0), 0) + (L.buy || []).reduce((a, g) => a + (+g.yearly || 0), 0);
      const gRate = +L.rate || 0.035, gNet = 1 - (+L.invTax || 0);
      const coP = el('div', 'panel gq-co'), freeP = el('div', 'panel gq-fdm');
      const num = (label, key, fmt, parse, step, hint) => {
        const w = el('label', 'gq-co-in'), i = el('input'); i.type = 'text'; i.inputMode = 'decimal'; i.value = fmt(co[key]);
        i.addEventListener('change', () => { const v = parse(i.value); if (isFinite(v)) { co[key] = v; keepCo(); } i.value = fmt(co[key]); drawOwn(); });
        w.append(el('span', '', label), i); if (hint) w.append(el('small', '', hint)); return w;
      };
      const pIn = (t) => parseFloat(String(t).replace(/[^\d.\-]/g, '')) / 100, mIn = (t) => { const x = String(t).toLowerCase().replace(/[$,\s]/g, ''); const n = parseFloat(x); return /m$/.test(x) ? n * 1e6 : /k$/.test(x) ? n * 1e3 : n; };
      const pct = (v) => Math.round(v * 1000) / 10 + '%';
      const coIns = el('div', 'gq-co-ins');
      coIns.append(num('Revenue a year', 'rev', money, mIn, 0, 'Sales, before any costs'), num('Net margin', 'margin', pct, pIn, 0, 'Profit after the company’s costs and tax'), num('You own', 'own', pct, pIn), num('Paid out to owners', 'dist', pct, pIn, 0, 'The rest stays in the company to grow it'), num('Value, times profit', 'mult', (v) => v + '×', (t) => parseFloat(t), 0, 'What buyers pay for small profitable companies varies a lot'), num('Your personal tax on it', 'tax', pct, pIn, 0, 'An estimate, not tax advice'), num('Of that, you invest', 'inv', pct, pIn));
      const coFlow = el('div', 'gq-co-flow'), coUse = el('div', 'gq-sm-chips');
      coP.append(el('div', 'gq-sm-h', ''), coIns, coFlow, coUse);
      coP.firstChild.append(el('h3', 'gq-h3', 'From a company to you'), el('span', 'gq-sm-hr', 'Illustrative. Doesn’t change your goals.'));
      const lifeIn = num('Your life, a year', 'life', (v) => money(v || goalLife), mIn, 0, co.life ? 'Your own figure' : 'From your Goals: yearly upkeep and living costs');
      const frRows = el('div', 'gq-fdm-rows');
      freeP.append(el('div', 'gq-sm-h', ''), lifeIn, frRows, el('p', 'gq-sm-how', 'Freedom here means the money can carry your life, not that it is guaranteed to. Returns, taxes and costs change.'));
      freeP.firstChild.append(el('h3', 'gq-h3', 'Three kinds of freedom'), el('span', 'gq-sm-hr', 'Against one yearly cost'));
      const ownRow = (k, v, sub, cls) => { const r = el('div', 'gq-co-r' + (cls ? ' ' + cls : '')); r.append(el('span', '', k), el('b', '', v)); if (sub) r.append(el('small', '', sub)); return r; };
      const frRow = (name, ok, line, sub) => { const r = el('div', 'gq-fdm-r ' + (ok ? 'is-ok' : 'is-not')); r.append(el('i', 'gq-fdm-dot'), el('b', '', name), el('span', 'gq-fdm-st', ok ? 'Yes' : 'Not yet'), el('p', '', line)); if (sub) r.append(el('small', '', sub)); return r; };
      var drawOwn = () => {
        const b = calc.bizEcon({revenue: co.rev, margin: co.margin, own: co.own, dist: co.dist, multiple: co.mult});
        const after = b.toYou * (1 - co.tax), toInvest = after * co.inv;
        coFlow.replaceChildren(
          ownRow('Profit', money(b.profit), money(b.revenue) + ' × ' + pct(b.revenue ? b.profit / b.revenue : 0) + ' margin'),
          ownRow('Your share', money(b.yours), pct(co.own) + ' of the profit'),
          ownRow('Paid to you', money(b.toYou), 'before personal tax · ' + money(b.toYou / 12) + ' a month', 'is-key'),
          ownRow('After your tax', money(after), 'about ' + money(after / 12) + ' a month, estimate'),
          ownRow('Stays in the company', money(b.keptCo), 'all owners’ part, to reinvest; your part is ' + money(b.keptYours)),
          ownRow('Your stake is worth', money(b.value), co.mult + '× your share of profit. Kept profit is already inside this, so it isn’t added again', 'is-dim'));
        const mo = Math.min(20000, Math.round(toInvest / 12 / 50) * 50);
        const use = el('button', 'gq-sm-chip', mo > 0 ? 'Put ' + money(mo) + ' a month into the plan' + (toInvest / 12 > 20000 ? ' (the plan’s limit)' : '') : 'Nothing to invest at these numbers');
        use.type = 'button'; use.disabled = !(mo > 0);
        use.addEventListener('click', () => { simS.biz = mo; keep(); draw(); sim.scrollIntoView({behavior: 'smooth', block: 'start'}); });
        coUse.replaceChildren(use);
        const life = co.life || goalLife, fs = window.HQ_FOUNDER_STATE || ((ctx.D.settings || []).find((x) => x.key === 'founder') || {}).value || {};
        const phase = calc.ownerPhase ? calc.ownerPhase(fs.stage || 0, (fs.stage || 0) >= 7) : 0;
        const F = calc.freedoms({lifestyle: life, incomeAfterTax: after, portfolio: start, wr: gRate * gNet, opsFree: phase >= 2});
        const capMo = calc.simReach(plan(), F.capital.need);
        frRows.replaceChildren(
          frRow('Operational freedom', F.operational.ok, 'Your companies run without you there every day.', F.operational.ok ? '' : 'Comes at Systemize on your owner path (Ideas). No company yet, so not measured.'),
          frRow('Income freedom', F.income.ok, 'Money paid to you each year covers your life.', life ? 'The company above pays you about ' + money(after) + ' after tax: ' + Math.round(Math.min(F.income.cover, 99) * 100) + '% of ' + money(life) + '.' : ''),
          frRow('Capital independence', F.capital.ok, 'Investments alone could carry your life, with no business income.', 'Needs about ' + money(F.capital.need) + ' invested (' + pct(gRate) + ' withdrawal after ' + pct(1 - gNet) + ' investment tax, from your Goals). You have ' + money(start) + '. ' + (capMo === Infinity ? 'Your Money plan doesn’t get there within 100 years.' : 'Your Money plan gets there in ' + yearAt(capMo) + (ageAt(capMo) != null ? ', age ' + ageAt(capMo) : '') + '.')));
      };
      sim.append(head, chartP, coP, freeP, lower, fine);
      draw();
      // ── The Lab (v165): Money is this sim; Company, Life, Compare and Crash come from lab.js and build on its plan ──
      const LAB = window.HQ_LAB; let labDraw = null;
      if (LAB) {
        // A purchase's photo: its own, else the Collection group it belongs to (life_goals.buy items carry `what`, and photos live on spots[].groups[])
        const buyPhoto = (b) => {
          if (b.photo && (b.photo.url || b.photo.file)) return b.photo;
          const w = String(b.what || b.name || '').toLowerCase();
          for (const s of L.spots || []) {
            if (!(s.goals || []).includes(b.what)) continue;
            const gs = s.groups || [], nm = (g) => String(g.name || '').toLowerCase();
            const g = gs.find((g) => g.name === b.what) || gs.find((g) => nm(g) && w.startsWith(nm(g))) || gs.find((g) => nm(g).startsWith(w.split(' · ')[0])) || (gs.length === 1 ? gs[0] : null);
            if (g && g.photo && (g.photo.url || g.photo.file)) return g.photo;
          }
          return null;
        };
        const prof = ((ctx.D.settings || []).find((x) => x.key === 'profile') || {}).value || [];
        const bornF = Array.isArray(prof) ? prof.find((f) => /born|birth|age/i.test(f.k || '')) : null, bv = bornF ? String(bornF.v || '') : '';
        const by = (bv.match(/(19|20)\d\d/) || [])[0], ag = (bv.match(/^\s*(\d{1,2})\b/) || [])[1];
        const X = {Y0, M0, toYear, yearAt, monthAt, span, jobMonthly: perMo, saveShare: (SP.save + SP.tfsa) / 100, bank: (ctx.D.accounts || []).filter((a) => a.type === 'savings').reduce((a, x) => a + (+x.balance_cad || 0), 0), born: ageNow != null ? Y0 - ageNow : by ? +by : ag ? Y0 - +ag : 0,
          buys: (L.buy || []).filter((b) => b.cost > 0).map((b) => { const ph = buyPhoto(b); return {name: b.name || b.what, cost: b.cost, img: ph ? imgSrc(ph, 400) : null}; }).sort((a, b) => !!b.img - !!a.img), start, paceNow,
          shiftNet: C.job && C.job.nph ? Math.round(9 * C.job.nph / 5) * 5 : 0,
          plan: (o) => plan(o), target: () => T(), simState: () => simS,
          usePlan: (p) => { Object.assign(simS, p, {mode: 'when'}); keep(); labTab = 'money'; showLab(); draw(); }};
        const labNav = el('div', 'gq-sm-seg lb-nav'); labNav.setAttribute('role', 'tablist'); labNav.setAttribute('aria-label', 'Simulator Lab');
        const labHost = el('div', 'gq-sm lb-host'), money0 = [...sim.children];
        const showLab = () => {
          [...labNav.children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.k === labTab)));
          money0.forEach((c) => { c.hidden = labTab !== 'money'; });
          labHost.hidden = labTab === 'money';
          if (labTab !== 'money') labDraw = LAB.mount(labTab, labHost, X); else labDraw = null;
          try { localStorage.setItem('hq_lab_tab', labTab); } catch (e) { /* not remembered */ }
        };
        LAB.TABS.forEach(([k, t]) => { const b = el('button', '', t); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.k = k; b.addEventListener('click', () => { labTab = k; showLab(); }); labNav.append(b); });
        sim.prepend(labNav); sim.append(labHost); showLab();
      }
      if (window.matchMedia) { const mq = window.matchMedia('(max-width: 899px)'); if (simMq && simMqFn) simMq.removeEventListener('change', simMqFn); simMq = mq; simMqFn = () => { if (document.body.contains(sim)) { draw(); if (labDraw) labDraw(); } }; mq.addEventListener('change', simMqFn); }
    }

    // ── Vision: the manifesto first (v163), then the photographs, full screen. Arrow keys or a tap move on; Esc leaves. ──
    visionFn = (startAt) => openVision(slides, {pic, stopFor, short}, startAt);
    {
      const vb = el('button', 'gx-vision', 'Vision'); vb.type = 'button';
      vb.addEventListener('click', (ev) => { ev.stopPropagation(); visionFn(0); });
      hero.append(vb);
    }
    panes.roadmap.append(road);
    panes.collection.append(...[dream.length ? feat : null, placeSec, mapSec.children.length ? mapSec : null, p].filter(Boolean));
    if (sim.children.length) panes.simulator.append(sim); else { tabsBar.lastChild.remove(); delete panes.simulator; }
    setTab(lifeTab);
    box.replaceChildren(hero, tabsBar, ...Object.values(panes));

    // Things fade up as you reach them; the big number counts up the first time you see it
    const rv = [...box.querySelectorAll('.gx-rv')];
    if (still() || !('IntersectionObserver' in window)) rv.forEach((n) => n.classList.add('in'));
    else {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -6% 0px'});
      rv.forEach((n) => io.observe(n));
      if (window.HQ_DECK && window.HQ_DECK.countUp) { const once = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { once.disconnect(); window.HQ_DECK.countUp(bigN, number, big, 1600); } }); once.observe(hero); }
    }
  }
  const MF0 = () => window.HQ_MANIFESTO;
  function openVision(slides, h, startAt) {
    let k = 0; const ov = el('div', 'gx-vz'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Vision'); ov.tabIndex = -1;
    const reopen = () => (visionFn || ((n) => openVision([], {}, n)))(0);
    const MF = MF0(), mf = MF ? MF.page(() => { close(); MF.edit(reopen); }) : null;
    if (mf) { mf.classList.add('gx-vz-im'); ov.append(mf); }
    const ims = (mf ? [mf] : []).concat(slides.map((x) => { const im = h.pic(x.g.photo, x.g.name, true); im.className = 'gx-vz-im'; ov.append(im); return im; }));
    const n = ims.length; if (!n) return;
    const prog = el('div', 'gx-vz-p'); ims.forEach(() => prog.append(el('i'))); const cap = el('div', 'gx-vz-t'); const x = el('button', 'gx-vz-x', 'Leave'); x.type = 'button';
    const show = (j) => { k = (j + n) % n; ims.forEach((im, i) => im.classList.toggle('on', i === k)); [...prog.children].forEach((d, i) => d.classList.toggle('on', i <= k)); ov.classList.toggle('is-mf', !!mf && k === 0);
      const si = mf ? k - 1 : k; if (si < 0) { cap.replaceChildren(); return; } const s2 = slides[si], st = h.stopFor(s2); cap.replaceChildren(el('h2', '', h.short(s2.g)), el('p', '', st ? st.name : '')); };
    const prevOv = document.body.style.overflow;
    const close = () => { ov.remove(); document.removeEventListener('keydown', key, true); document.body.style.overflow = prevOv; const vb2 = document.querySelector('.gq-hero .gx-vision'); if (vb2) vb2.focus(); };
    const key = (e) => { if (document.querySelector('.sheet-back')) return; if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); show(k + 1); } else if (e.key === 'ArrowLeft') { e.stopPropagation(); show(k - 1); } };
    // On the manifesto page a tap on the words doesn't move on (people read and select here); the arrows and the edges still do
    ov.addEventListener('click', (e) => { if (e.target.closest('.gx-vz-x')) close(); else if (e.target.closest('.mf-edit')) return; else if (mf && k === 0 && e.target.closest('.mf-in')) return; else show(k + 1); });
    ov.append(prog, cap, x); document.body.append(ov); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', key, true); show(startAt || 0); ov.focus();
  }
  let labTab = 'money'; try { const t = localStorage.getItem('hq_lab_tab'); if (['money', 'game', 'drag', 'worth'].includes(t)) labTab = t; } catch (e) { /* default */ }
  let visionFn = null, lifeSig = '', lifeTab = 'overview', featIdx = 0, peek = false, roadSel = null, roadMq = null, roadMqFn = null, simMq = null, simMqFn = null;
  // The simulator's amounts are remembered on this device only; they are not part of the plan
  // (hq_sim3 since v139: the monthly amount starts at the TFSA share of your real pace; savings for the move are left out)
  let simS = {add: null, g: 0.05, r: 0, t: '', mode: 'when', biz: 0, bizY: 0, by: 0, real: true};
  // hq_sim4 since v164 (adds the question, business profit, its start year, "get there by" and today's dollars); hq_sim3 is carried over once
  try {
    const raw = localStorage.getItem('hq_sim4') || localStorage.getItem('hq_sim3'), w = JSON.parse(raw || 'null'), n = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    if (w && n(w.add, 0, 20000) && n(w.g, 0.01, 0.1) && n(w.r, 0, 0.2)) simS = {add: w.add, g: w.g, r: w.r, t: String(w.t || ''), mode: w.mode === 'need' ? 'need' : 'when', biz: n(w.biz, 0, 20000) ? w.biz : 0, bizY: n(w.bizY, 2000, 2200) ? w.bizY : 0, by: n(w.by, 2000, 2200) ? w.by : 0, real: w.real !== false};
  } catch (e) { /* keep the defaults */ }
  try { ['hq_sim', 'hq_sim2', 'hq_sim3'].forEach((k) => localStorage.removeItem(k)); } catch (e) { /* nothing to tidy */ }

  window.HQ_TABS = {
    // Opens Vision on the manifesto from anywhere (Today's principle line); goes to Goals first if Vision hasn't been built yet
    vision() { if (visionFn) visionFn(0); else openVision([], {}, 0); },
    render(ctx) {
      try { renderToday(ctx); } catch (e) { console.error(e); }
      try { renderTodayCards(ctx); } catch (e) { console.error(e); }
      try { renderSchoolCards(ctx); } catch (e) { console.error(e); }
      try { renderMoney(ctx); } catch (e) { console.error(e); }
      try { renderSales(ctx); } catch (e) { console.error(e); }
      try { renderGoals(ctx); } catch (e) { console.error(e); }
      try { renderLife(ctx); } catch (e) { console.error(e); }
    }
  };
})();
