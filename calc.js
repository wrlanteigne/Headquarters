// Money, sales and goal maths (same rules as the old dashboard).
(function () {
  'use strict';
  const G = {
    GOALS: [
      {id: 'g1', label: 'By Jan 1, 2027', amount: 5000, by: '2027-01-01', passive: false},
      {id: 'g2', label: 'By Jul 1, 2027', amount: 10000, by: '2027-07-01', passive: false},
      {id: 'g3', label: 'Passive, by Dec 31, 2027', amount: 20000, by: '2027-12-31', passive: true}
    ],
    SWISS_TARGET_CAD: 5000, SWISS_MONTHLY_CHF: 1400, CHF_CAD: 1.72,
    SHIFT_GROSS: 33.40 * 9, DEFAULT_SHIFTS_PER_WEEK: 3,
    DAILY_CONTACT: 5, SALES_TARGETS: {contacted: 35, replies: 4, previews: 2, signed: 1}, MRR_TARGET: 5000,
    CHECKING_CAP: 750,
    SPLIT: {save: 60, tfsa: 15, claudeMonthly: 155},
    SAVE_GOALS: [{id: 'future', name: 'Switzerland or school fund', target: 15500, by: '2027-09-01'}],
    PAY: {end0: '2026-11-15', days: 14, lag: 5}
  };
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => ymd(new Date());
  const thisMonth = () => today().slice(0, 7);
  const sum = (a, f) => a.reduce((t, x) => t + (+f(x) || 0), 0);
  const weekOf = (s) => { const d = parse(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };

  const worked = (shifts) => shifts.filter((s) => s.date <= today());
  function pace(shifts) {
    const w = worked(shifts).filter((s) => !s.extra);
    if (!w.length) return G.DEFAULT_SHIFTS_PER_WEEK;
    const first = w.map((s) => s.date).sort()[0];
    return w.length / Math.max(1, (Date.now() - parse(first)) / (7 * 864e5));
  }
  function netRate(shifts) {
    const A = G.SHIFT_GROSS * pace(shifts) * 52;
    if (A <= 0) return 1;
    const prog = (x, br) => { let t = 0, lo = 0; for (const [hi, r] of br) { if (x > lo) t += (Math.min(x, hi) - lo) * r; lo = hi; } return t; };
    const cpp = Math.max(0, Math.min(A, 74600) - 3500) * 0.0595, ei = Math.min(A, 68900) * 0.0163;
    const fed = Math.max(0, prog(A, [[58523, .14], [117045, .205], [Infinity, .26]]) - .14 * (16452 + cpp + ei));
    const bc = Math.max(0, prog(A, [[50363, .056], [100728, .077], [Infinity, .105]]) - .056 * (13216 + cpp + ei));
    return 1 - (cpp + ei + fed + bc) / A;
  }
  const paidThrough = (pay) => pay.map((p) => p.covers_through).sort().pop() || '';
  const unpaid = (shifts, pay) => { const t = paidThrough(pay); return shifts.filter((s) => s.date > t); };
  const netPerHour = (pay) => { const p = pay.filter((x) => +x.hours > 0); const h = sum(p, (x) => x.hours); return h ? sum(p, (x) => x.net_cad) / h : null; };
  function payPeriod(s) {
    const k = Math.ceil(Math.round((parse(s) - parse(G.PAY.end0)) / 864e5) / G.PAY.days);
    const end = parse(G.PAY.end0); end.setDate(end.getDate() + k * G.PAY.days);
    const start = new Date(end); start.setDate(end.getDate() - G.PAY.days + 1);
    const pay = new Date(end); pay.setDate(end.getDate() + G.PAY.lag);
    return {start: ymd(start), end: ymd(end), pay: ymd(pay)};
  }
  const paidIn = (list, month) => list.filter((s) => payPeriod(s.date).pay.slice(0, 7) === month);
  const estNet = (list, shifts, pay) => { const n = netPerHour(pay); return n ? sum(list, (s) => +s.pay_hours || +s.hours || 9) * n : sum(list, (s) => s.gross_cad) * netRate(shifts); };
  function paydaysUntil(by) { let d = payPeriod(today()).pay, n = 0; while (d <= by) { n++; const t = parse(d); t.setDate(t.getDate() + 14); d = ymd(t); } return n; }

  // Everything the tabs show, worked out once per load
  function compute(D) {
    const t = today(), m = thisMonth();
    const shifts = D.shifts, pay = D.paycheques;
    const real = shifts.filter((s) => !s.extra);

    // Income
    const jobRows = pay.map((p) => ({month: String(p.paid).slice(0, 7), source: 'Meadow Park (after tax)', amount_cad: +p.net_cad, passive: false}));
    const unpaidWorked = unpaid(worked(shifts), pay);
    const byMonth = {};
    unpaidWorked.forEach((s) => { const k = payPeriod(s.date).pay.slice(0, 7); (byMonth[k] = byMonth[k] || []).push(s); });
    Object.entries(byMonth).forEach(([k, v]) => jobRows.push({month: k, source: 'Meadow Park (after tax)', amount_cad: Math.round(estNet(v, shifts, pay) * 100) / 100, passive: false, est: true}));
    const allIncome = D.income.map((r) => ({...r, amount_cad: +r.amount_cad})).concat(jobRows);
    const inM = (rows, key) => rows.filter((r) => String(r[key]).slice(0, 7) === m);
    const thisMonthIncome = sum(inM(allIncome, 'month'), (r) => r.amount_cad);
    const passiveMonth = sum(inM(allIncome, 'month').filter((r) => r.passive), (r) => r.amount_cad);
    const sources = {};
    allIncome.forEach((r) => { const s = sources[r.source] = sources[r.source] || {source: r.source, this_month: 0, all_time: 0}; s.all_time += r.amount_cad; if (r.month === m) s.this_month += r.amount_cad; });
    const incomeBySource = Object.values(sources).sort((a, b) => b.this_month - a.this_month || b.all_time - a.all_time);
    const monthly = {};
    allIncome.forEach((r) => { const o = monthly[r.month] = monthly[r.month] || {month: r.month, total: 0, passive: 0, est: 0}; o.total += r.amount_cad; if (r.passive) o.passive += r.amount_cad; if (r.est) o.est += r.amount_cad; });

    // Business
    const businessMonth = sum(inM(D.income, 'month'), (r) => r.amount_cad);
    const bizCosts = D.costs.filter((c) => c.kind === 'business');
    const monthlySpend = sum(bizCosts.filter((c) => !c.once_month || c.once_month === m), (c) => c.monthly);
    const businessNet = businessMonth - monthlySpend;

    // Meadow Park
    const wm = inM(worked(shifts), 'date');
    const jobMonth = sum(inM(pay, 'paid'), (p) => p.net_cad) + estNet(paidIn(unpaidWorked, m), shifts, pay);
    const jobProjected = sum(inM(pay, 'paid'), (p) => p.net_cad) + estNet(paidIn(unpaid(shifts, pay), m), shifts, pay);
    const lastPay = pay.slice().sort((a, b) => (a.paid < b.paid ? 1 : -1))[0] || null;
    const pt = paidThrough(pay) || G.PAY.end0; const ptd = parse(pt); ptd.setDate(ptd.getDate() + 1);
    const per = payPeriod(ymd(ptd));
    const nextList = shifts.filter((s) => s.date >= per.start && s.date <= per.end);
    const nextPay = {date: per.pay, est: Math.round(estNet(nextList, shifts, pay) * 100) / 100, shifts: nextList.filter((s) => !s.extra).length};
    const nph = netPerHour(pay);
    const job = {
      hours: sum(wm.filter((s) => !s.extra), (s) => s.hours), shifts: wm.filter((s) => !s.extra).length,
      gross: sum(wm, (s) => s.gross_cad), net: jobMonth, received: sum(inM(pay, 'paid'), (p) => p.net_cad), projected: jobProjected,
      grossPaid: sum(worked(shifts).filter((s) => payPeriod(s.date).pay.slice(0, 7) === m), (s) => s.gross_cad),
      laterGross: sum(wm.filter((s) => payPeriod(s.date).pay.slice(0, 7) > m), (s) => s.gross_cad),
      laterPay: (wm.filter((s) => payPeriod(s.date).pay.slice(0, 7) > m).map((s) => payPeriod(s.date).pay).sort()[0]) || null,
      hoursPaid: sum(wm, (s) => +s.pay_hours || +s.hours || 0),
      upcoming: inM(real, 'date').filter((s) => s.date > t).length, lastPay, nextPay, nph, pace: pace(shifts)
    };
    const projectedMonth = businessMonth + jobProjected;

    // Personal
    const exp = D.expenses;
    const personalRecurring = sum(exp.filter((e) => e.type === 'recurring'), (e) => e.amount_cad);
    const personalMonth = sum(exp.filter((e) => e.type === 'recurring' || e.month === m), (e) => e.amount_cad);
    const plannedUpcoming = exp.filter((e) => e.type !== 'recurring' && String(e.month) >= m).sort((a, b) => (a.month < b.month ? -1 : 1));
    const leftOver = thisMonthIncome - personalMonth - monthlySpend;

    // Savings + sweep
    const acc = D.accounts;
    const typical = nph ? pace(shifts) * 2 * 9 * nph : G.SHIFT_GROSS * netRate(shifts) * pace(shifts) * 2;
    // One-time costs set to come off the top of the next cheque (e.g. a one-off transfer), before the usual split
    const payOff = exp.filter((e) => e.type === 'planned' && e.from_pay && String(e.from_pay).slice(0, 10) === nextPay.date);
    const payDeduct = sum(payOff, (e) => e.amount_cad);
    const afterOff = Math.max(0, nextPay.est - payDeduct);
    const goals = G.SAVE_GOALS.map((g) => {
      const saved = sum(acc.filter((a) => a.goal === g.id), (a) => a.balance_cad);
      const left = Math.max(0, g.target - saved);
      const planned = typical * G.SPLIT.save / 100;
      const need = planned > 0 ? Math.ceil(left / planned) : null;
      let eta = null; if (need != null) { const e = parse(per.pay); e.setDate(e.getDate() + 14 * Math.max(0, need - 1)); eta = ymd(e); }
      return {...g, saved, left, pct: Math.round(saved / g.target * 100), eta, perPay: Math.round(planned), nextSave: Math.round(afterOff * G.SPLIT.save / 100), paydays: paydaysUntil(g.by)};
    });
    const checking = sum(acc.filter((a) => a.type === 'checking'), (a) => a.balance_cad);
    const funded = {}; acc.filter((a) => a.type === 'trip').forEach((a) => { funded[a.expense] = (funded[a.expense] || 0) + (+a.balance_cad || 0); });
    const reserved = sum(exp.filter((e) => e.type !== 'recurring' && e.type !== 'paid' && String(e.month) >= m), (e) => Math.max(0, (+e.amount_cad || 0) - (funded[e.id] || 0)));
    const sweep = {checking, reserved, move: Math.max(0, Math.floor(checking - G.CHECKING_CAP - reserved))};
    const inv = D.invest || null;
    const savingsTotal = sum(acc.filter((a) => a.type === 'savings'), (a) => a.balance_cad) + (inv ? +inv.total_equity_cad || 0 : 0);
    const balancesAsOf = acc.map((a) => a.as_of).filter(Boolean).sort().pop() || null;

    // Paycheque split
    // Claude Max is paid in full from the first paycheque of each month (payday on the 1st–14th); the second cheque pays none
    const claudeFor = (date) => (date && +String(date).slice(8, 10) <= 14 ? G.SPLIT.claudeMonthly : 0);
    const split = (c, date) => { const claude = claudeFor(date), save = Math.round(c * G.SPLIT.save / 100), tfsa = Math.round(c * G.SPLIT.tfsa / 100); return {save, tfsa, claude, spend: Math.round(c - save - tfsa - claude)}; };
    const sNext = split(afterOff, nextPay.date), sLast = split(lastPay ? +lastPay.net_cad : 0, lastPay && lastPay.paid);
    const paySplit = [
      ...payOff.map((e) => ({bucket: e.item.replace(/ \(.*\)$/, '') + ' · one time', share: 'Off the top', next: +e.amount_cad || 0, last: 0})),
      {bucket: 'Switzerland or school fund', share: G.SPLIT.save + '%', next: sNext.save, last: sLast.save},
      {bucket: 'TFSA investing', share: G.SPLIT.tfsa + '%', next: sNext.tfsa, last: sLast.tfsa},
      {bucket: 'Claude Max', share: 'Full month, 1st cheque', next: sNext.claude, last: sLast.claude},
      {bucket: 'Spending (buffer included)', share: 'The rest', next: sNext.spend, last: sLast.spend}
    ];

    // Sales
    const salesDays = D.outreach.map((r) => ({date: r.date, contacted: +r.contacted, replies: +r.replies, previews: +r.previews, signed: +r.signed}));
    const wk = weekOf(t);
    const K = ['contacted', 'replies', 'previews', 'signed'];
    const week = {}; K.forEach((k) => { week[k] = sum(salesDays.filter((r) => weekOf(r.date) === wk), (r) => r[k]); });
    const weeks = {};
    salesDays.forEach((r) => { const w = weeks[weekOf(r.date)] = weeks[weekOf(r.date)] || {week: weekOf(r.date), contacted: 0, replies: 0, previews: 0, signed: 0}; K.forEach((k) => { w[k] += r[k]; }); });
    const todayOut = salesDays.find((r) => r.date === t) || {date: t, contacted: 0, replies: 0, previews: 0, signed: 0};
    const active = D.clients.filter((c) => c.status !== 'cancelled' && (c.biz || 'studio') === 'studio');
    const mrr = sum(active, (c) => c.monthly);
    const days = new Set(salesDays.filter((r) => K.some((k) => r[k] > 0)).map((r) => r.date));
    const dd = parse(t); if (!days.has(ymd(dd))) dd.setDate(dd.getDate() - 1);
    let streak = 0; while (days.has(ymd(dd))) { streak++; dd.setDate(dd.getDate() - 1); }
    const last14 = []; for (let i = 13; i >= 0; i--) { const x = parse(t); x.setDate(x.getDate() - i); last14.push(days.has(ymd(x))); }

    // Mission + goals
    const janJob = Math.round((nph ? 9 * nph : G.SHIFT_GROSS * netRate(shifts)) * pace(shifts) * 31 / 7);
    const janBiz = Math.max(0, G.GOALS[0].amount - janJob);
    const mission = {janClients: Math.ceil(janBiz / 1199), janBiz, streak, last14, moveClients: Math.ceil(Math.max(0, G.SWISS_TARGET_CAD + monthlySpend - mrr) / 200)};
    const goalProgress = G.GOALS.map((g) => { const cur = g.passive ? passiveMonth : thisMonthIncome; return {...g, current: cur, pct: Math.round(cur / g.amount * 100), daysLeft: Math.ceil((parse(g.by) - parse(t)) / 864e5)}; });

    // School
    const tasks = D.tasks;
    const nextTest = tasks.filter((r) => r.kind === 'test' && !r.done).sort((a, b) => (a.date < b.date ? -1 : 1))[0] || null;
    const school = {done: tasks.filter((r) => r.done).length, total: tasks.length, behind: tasks.filter((r) => !r.done && r.date < t).length, nextTest,
      lastDay: tasks.map((r) => r.date).sort().pop() || null};

    // Needs you
    const open = D.attention.filter((r) => r.status !== 'done');
    const rank = {high: 0, med: 1, medium: 1, low: 2};
    open.sort((a, b) => (rank[a.priority] ?? 3) - (rank[b.priority] ?? 3));

    return {
      G, t, m, allIncome, thisMonthIncome, projectedMonth, incomeBySource, incomeMonthly: Object.values(monthly).sort((a, b) => (a.month < b.month ? -1 : 1)),
      businessMonth, monthlySpend, businessNet, bizCosts, job, personalRecurring, personalMonth, plannedUpcoming, leftOver,
      goals, sweep, payOff, payDeduct, savingsTotal, typical, balancesAsOf, inv, paySplit, week, weeks: Object.values(weeks).sort((a, b) => (a.week < b.week ? 1 : -1)).slice(0, 8),
      todayOut, mrr, active, mission, goalProgress, school, open, pinned: open.filter((r) => r.priority === 'high').slice(0, 2),
      swissPct: Math.round(businessNet / G.SWISS_TARGET_CAD * 100), funded
    };
  }
  // Which step of today's plan is "the next move" at a given minute of the day.
  // It is the latest step that has already started and isn't ticked; before anything has started, the first unticked one.
  // Steps after midnight (a night shift's bedtime) count as tomorrow, so they never look "started" in the afternoon.
  function clockMin(s) { const m = /(\d{1,2}):(\d{2})\s*(am|pm)/i.exec(s || ''); return m ? (+m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0)) * 60 + +m[2] : null; }
  function pickNext(rows, nowM) {
    let prev = -1, add = 0;
    const at = rows.map((r) => { const m = clockMin(r.time); if (m == null) return null; if (m + add < prev) add += 1440; prev = m + add; return prev; });
    const open = rows.map((r, i) => i).filter((i) => !rows[i].done);
    const started = open.filter((i) => at[i] != null && at[i] <= nowM);
    const n = started.length ? started[started.length - 1] : (open.length ? open[0] : -1);
    if (n < 0) return {next: null, behind: 0, started: false};
    return {next: rows[n], behind: open.filter((i) => i !== n && at[i] != null && at[n] != null && at[i] < at[n]).length, started: at[n] != null && at[n] <= nowM};
  }
  // Where each step of today's plan stands at a given minute: 'done', 'now' (the next move), 'missed' (its time
  // has passed and it isn't ticked) or 'later'. Steps with no clock time are never 'missed'.
  function planStates(rows, nowM) {
    const pk = pickNext(rows, nowM);
    let prev = -1, add = 0;
    const at = rows.map((r) => { const m = clockMin(r.time); if (m == null) return null; if (m + add < prev) add += 1440; prev = m + add; return prev; });
    return rows.map((r, i) => (r.done ? 'done' : r === pk.next ? 'now' : at[i] != null && at[i] <= nowM ? 'missed' : 'later'));
  }
  // Whole calendar days from one date to another (both 'YYYY-MM-DD'): 0 is the same day, negative is in the past.
  // Counted on the calendar, so the time of day and a clock change never move it.
  const daysUntil = (to, from) => { const a = parse(to), b = parse(from || today()); return Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5); };
  // What-if arithmetic for Goals. It never reads or changes real accounts.
  // The total after n months of one steady monthly amount, growing at a yearly rate.
  // Money after n months: start with `have`, add `monthly` at the end of each month, grow at `rate` a year (compounded monthly).
  // `raise` (optional) lifts the monthly amount by that share once a year, e.g. 0.05 = 5% more each year.
  function grow(have, monthly, rate, n, raise) {
    const m = rate / 12;
    if (!raise) return m ? have * Math.pow(1 + m, n) + monthly * (Math.pow(1 + m, n) - 1) / m : have + monthly * n;
    let v = have, add = monthly;
    for (let k = 1; k <= n; k++) { v = v * (1 + m) + add; if (k % 12 === 0) add *= 1 + raise; }
    return v;
  }
  // Months until the total first reaches a target: 0 if it is already there, Infinity if it isn't reached within 100 years.
  function monthsTo(have, monthly, rate, target, raise) {
    if (have >= target) return 0;
    if (raise) { const m = rate / 12; let v = have, add = monthly; for (let k = 1; k <= 1200; k++) { v = v * (1 + m) + add; if (v >= target) return k; if (k % 12 === 0) add *= 1 + raise; } return Infinity; }
    let lo = 0, hi = 1200; if (grow(have, monthly, rate, hi) < target) return Infinity;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (grow(have, monthly, rate, mid) >= target) hi = mid; else lo = mid; }
    return hi;
  }


  // ── Simulator 2.0 (v164). One monthly path for everything: the job's monthly amount (raised each year), business profit
  // invested from a given month (growing each year), a one-off lump sum, growth, and today's dollars (real = after inflation).
  // o = {start, add, g, r, biz, bizAt, bizGrow, lump, lumpAt, infl, real}. Money goes in at the end of each month.
  function simRate(o) { return o.real ? (1 + o.g) / (1 + (o.infl == null ? 0.025 : o.infl)) - 1 : o.g; }
  function simPath(o, n, every) {
    const m = simRate(o) / 12, out = [[0, o.start || 0]]; let v = o.start || 0, add = o.add || 0, biz = o.biz || 0; every = every || 1;
    for (let k = 1; k <= n; k++) {
      v = v * (1 + m) + add + (o.biz && k > (o.bizAt || 0) ? biz : 0) + (o.lump && k === (o.lumpAt || 0) ? o.lump : 0);
      if (k % 12 === 0) { add *= 1 + (o.r || 0); if (k > (o.bizAt || 0)) biz *= 1 + (o.bizGrow || 0); }
      if (k % every === 0 || k === n) out.push([k, v]);
    }
    return out;
  }
  const simAt = (o, n) => { const p = simPath(o, n, n || 1); return p[p.length - 1][1]; };
  // Months until the total first reaches the target (0 if already there; Infinity past 100 years)
  function simReach(o, target) {
    if ((o.start || 0) >= target) return 0;
    const m = simRate(o) / 12; let v = o.start || 0, add = o.add || 0, biz = o.biz || 0;
    for (let k = 1; k <= 1200; k++) {
      v = v * (1 + m) + add + (o.biz && k > (o.bizAt || 0) ? biz : 0) + (o.lump && k === (o.lumpAt || 0) ? o.lump : 0);
      if (v >= target) return k;
      if (k % 12 === 0) { add *= 1 + (o.r || 0); if (k > (o.bizAt || 0)) biz *= 1 + (o.bizGrow || 0); }
    }
    return Infinity;
  }
  // The monthly amount (from the job side) needed to reach the target within n months, everything else as given. 0 if it is already enough.
  function simNeed(o, target, n) {
    if (n <= 0) return Infinity;
    if (simAt(Object.assign({}, o, {add: 0}), n) >= target) return 0;
    let lo = 0, hi = 1000; while (simAt(Object.assign({}, o, {add: hi}), n) < target) { hi *= 2; if (hi > 1e8) return Infinity; }
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (simAt(Object.assign({}, o, {add: mid}), n) >= target) hi = mid; else lo = mid; }
    return Math.ceil(hi / 10) * 10;
  }
  // A range, not one year: cautious and strong are the same plan with growth 2 points lower and higher
  function simRange(o, target) {
    return {low: simReach(Object.assign({}, o, {g: Math.max(0.005, o.g - 0.02)}), target), mid: simReach(o, target), high: simReach(Object.assign({}, o, {g: o.g + 0.02}), target)};
  }
  // What a total could pay each month at a withdrawal rate (rule of thumb, 4% by default; not advice)
  const simPays = (total, rate) => total * (rate || 0.04) / 12;


  // ── Simulator Lab (v165). One engine for life events and crashes, a company model, and the owner path. All pure, all tested.
  // simRun: the simPath plan plus events [{at, lump}] (a lump may be negative: a purchase), [{at, months, pause: true}] (no job saving),
  // [{at, add}] (the job amount changes by this much from then), and a crash {at, drop, rec}: the market falls by `drop` at month `at`
  // and climbs back to its old trend over `rec` months, so money added during the dip buys more.
  function simRun(o, n, every, stop) {
    const m = simRate(o) / 12, ev = o.events || [], cr = o.crash; every = every || 1;
    const idx = (k) => { if (!cr || k < cr.at) return 1; const rec = Math.max(1, cr.rec || 1); if (k >= cr.at + rec) return 1; return Math.pow(1 - cr.drop, 1 - (k - cr.at) / rec); };
    let v = o.start || 0, add = o.add || 0, biz = o.biz || 0, low = v; const out = [[0, v]];
    for (let k = 1; k <= n; k++) {
      // A shortfall (v < 0, a purchase bigger than what is invested) doesn't grow: it isn't invested, it is money you don't have
      if (v > 0) v = v * (1 + m) * (idx(k) / idx(k - 1));
      const paused = ev.some((e) => e.pause && k > e.at && k <= e.at + (e.months || 12));
      let lump = 0, dAdd = 0; ev.forEach((e) => { if (e.lump && k === e.at) lump += e.lump; if (e.add && k > e.at) dAdd += e.add; });
      v += (paused ? 0 : Math.max(0, add + dAdd)) + (o.biz && k > (o.bizAt || 0) ? biz : 0) + lump;
      if (v < low) low = v;
      if (k % 12 === 0) { add *= 1 + (o.r || 0); if (k > (o.bizAt || 0)) biz *= 1 + (o.bizGrow || 0); }
      if (stop != null && v >= stop) return {k, v, low};
      if (k % every === 0 || k === n) out.push([k, v]);
    }
    return stop != null ? {k: Infinity, v, low} : Object.assign(out, {low});
  }
  const runReach = (o, target) => ((o.start || 0) >= target ? 0 : simRun(o, 1200, 1, target).k);

  // A company, month by month: customers come in and some leave; profit = revenue − fixed costs − variable costs.
  // o = {price (a month per customer), cust0, perMonth (new a month), churn (share leaving a month), fixed (a month), varPct}
  function company(o, n) {
    let c = o.cust0 || 0; const out = [];
    for (let k = 1; k <= n; k++) {
      c = c * (1 - (o.churn || 0)) + (o.perMonth || 0);
      const rev = c * (o.price || 0), profit = rev - (o.fixed || 0) - rev * (o.varPct || 0);
      out.push({k, cust: c, rev, profit});
    }
    return out;
  }
  // Where customers settle: new each month ÷ the share that leaves each month
  const companyCap = (o) => (o.churn ? (o.perMonth || 0) / o.churn : Infinity);
  // Monthly payment on a loan (a seller note): standard annuity
  function loanPay(principal, yearRate, months) { const r = yearRate / 12; return r ? principal * r / (1 - Math.pow(1 + r, -months)) : principal / months; }

  // The owner path: the first company's profit (from company()), a share kept to buy more companies, each bought at `mult` × its yearly
  // profit with `down` paid in cash and the rest as a seller note (noteRate over noteYears) paid from that company's own profit.
  // o = {co, keep, acqProfit (yearly), mult, down, noteRate, noteYears, maxCos}. Returns monthly rows and when things happen.
  function owner(o, n) {
    const first = company(o.co, n), price = (o.mult || 3) * (o.acqProfit || 0), cash0 = price * (o.down == null ? 0.3 : o.down);
    const notes = []; let cash = 0, cos = 1; const out = [], buys = [];
    for (let k = 1; k <= n; k++) {
      const p1 = Math.max(0, first[k - 1].profit), acq = (cos - 1) * (o.acqProfit || 0) / 12;
      let pay = 0; notes.forEach((nt) => { if (nt.left > 0) { pay += nt.pay; nt.left--; } });
      const total = p1 + acq - pay, kept = total * (o.keep == null ? 0.5 : o.keep);
      cash += kept;
      if (o.acqProfit > 0 && cos < (o.maxCos || 10) && cash >= cash0 && k > 1) {
        cash -= cash0; cos++; buys.push(k);
        const m = (o.noteYears || 5) * 12; notes.push({pay: loanPay(price - cash0, o.noteRate == null ? 0.08 : o.noteRate, m), left: m});
      }
      out.push({k, cos, total, yours: total - kept, cash, notes: pay});
    }
    return {rows: out, buys, price, down: cash0};
  }
  // First month a monthly series reaches a level (Infinity if never)
  const firstAt = (rows, key, level) => { const r = rows.find((x) => x[key] >= level); return r ? r.k : Infinity; };


  // ── Life game (v166). Turn-based: each round is a year. Pick one of three cards, then the market moves (random around the expected
  // real growth) and sometimes life happens. Seeded, so a run can be replayed exactly. Pure: every step returns a new state.
  function rng(seed) { let t = (seed + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return [((t ^ (t >>> 14)) >>> 0) / 4294967296, (seed + 0x6D2B79F5) >>> 0]; }
  const roll = (st) => { const [v, s] = rng(st.rs); st.rs = s; return v; };
  // A year's market: roughly normal around the mean, 15% spread, kept between −40% and +45%
  const marketYear = (st, mean) => { const u = Math.max(1e-9, roll(st)), v = roll(st); const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); return Math.max(-0.4, Math.min(0.45, mean + 0.15 * z)); };
  // ── Life game 3 (v177): as close to real life as a yearly game gets. Today's dollars. Money = take-home pay − living costs
  // (+ business profit after tax − loan payments), invested; setbacks hit the safety net first. Recessions raise layoffs and
  // business failure. Sourced: business survival (StatCan/ISED: 63% of new firms last 5 years, the smallest lose ~1 in 4 in year one),
  // company prices (BizBuySell 2025: ~2.5–2.7× a year of cash flow), layoffs (StatCan: ~6% of workers a year, more in recessions),
  // trade pay (WorkBC 2025: HVAC/refrigeration median $40/h). Every other number is an estimate and labelled so on screen.
  const clampG = (v, a, b) => Math.max(a, Math.min(b, v));
  const fxG = (st, k, d) => { st[k] = clampG(st[k] + d, 0, k === 'skill' ? 10 : 100); };
  const hit = (st, amt) => { amt = Math.max(0, Math.round(amt)); const r = Math.min(st.reserve, amt); st.reserve -= r; st.cash -= amt - r; st.lost += amt; return amt; };
  const normG = (st) => { const u = Math.max(1e-9, roll(st)), v = roll(st); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const fmt$ = (v) => (v < 0 ? '−' : '') + '$' + Math.round(Math.abs(v)).toLocaleString('en-CA');
  const J_TRADE = 5100;   // journeyperson take-home a month: $40/h × 2,000 h ≈ $80k gross, after tax (estimate)
  const DEGREE = 4600;    // first job after a degree, take-home a month (estimate)
  const DIPLOMA = 3900;   // after a 2-year college diploma (estimate)
  const HAZ = [0.26, 0.18, 0.14, 0.12, 0.10, 0.09, 0.08];  // yearly chance a young small business closes, by age (fits the StatCan curve)
  const BIZ = {
    service: {name: 'Service business', start: 2000, first: [700, 1800], sd: 0.35, haz: 1, mult: 2.5},
    online: {name: 'Online shop', start: 500, first: [120, 450], sd: 0.6, haz: 1.25, mult: 2},
    software: {name: 'Software product', start: 3000, first: [60, 500], sd: 0.9, haz: 1.35, mult: 3},
    bought: {name: 'Bought company', start: 0, first: [0, 0], sd: 0.22, haz: 0.45, mult: 2.5},
  };
  const employed = (st) => ['job', 'apprentice', 'trade', 'pro'].includes(st.career.kind);
  const benefits = (st) => ['trade', 'pro'].includes(st.career.kind);
  const share = (b) => (b && b.share != null ? b.share : 1);
  const bizVal = (st) => (st.biz && st.biz.profit > 0 ? st.biz.profit * 12 * BIZ[st.biz.type].mult * share(st.biz) : 0);
  const holdVal = (st) => (st.holdings || []).reduce((a, h) => a + Math.max(0, h.profit) * 12 * 2.5, 0);
  const holdIn = (st) => (st.holdings || []).reduce((a, h) => a + Math.max(0, h.profit), 0);
  // Where a business is (v200): shown on the Business card
  const bizStage = (b) => (!b ? '' : b.fresh ? 'Finding customers' : b.profit < 1500 ? 'Early' : b.staff >= 2 ? 'Runs with a team' : b.profit < 4000 ? 'Growing' : 'Profitable');
  const loanLeft = (b) => (b && b.loan ? b.loan * 12 * b.loanYrs * 0.82 : 0);
  const careerLabel = (st) => ({job: 'Your job', apprentice: 'Apprentice, year ' + st.career.yr, trade: 'Red Seal tradesperson', school: (st.career.deg === 'uni' ? 'University' : 'College') + ', ' + st.career.yrs + (st.career.yrs === 1 ? ' year' : ' years') + ' left', pro: st.career.deg === 'uni' ? 'Degree job' : 'Diploma job', none: 'Full-time on the business'}[st.career.kind] || 'Work');
  const newBiz = (st, type) => { const B = BIZ[type]; st.cash -= B.start; st.biz = {type, profit: 0, age: 0, full: !employed(st) && st.career.kind !== 'school', staff: 0, loan: 0, loanYrs: 0, push: false, fresh: true, val: !!st.validated, share: 1, n: st.bizCount + 1}; st.validated = false; st.bizCount++; st.path.push(B.name + (st.biz.val ? ' (customers found first)' : '') + ' at ' + (st.age + 1)); fxG(st, 'energy', -10); fxG(st, 'skill', 1); };
  const toJob = (st, pay) => { st.career = {kind: 'job'}; st.pay = Math.round(pay); };
  const CARDS = [
    // Work
    {id: 'shifts', t: 'Pick up extra shifts', d: (st) => '+' + fmt$(st.pay * 0.2 * 12) + ' this year. Energy −15, people −5', ok: (st) => employed(st) && st.pay > 0, go: (st) => { st.cash += Math.round(st.pay * 0.2 * 12); fxG(st, 'energy', -15); fxG(st, 'people', -5); }},
    {id: 'raise', t: 'Ask for a raise', d: () => 'Make your case. Better odds with skill, worse in a recession', ok: (st) => ['job', 'trade', 'pro'].includes(st.career.kind), go: (st) => { const p = (0.3 + 0.03 * st.skill) * (st.econ === 'recession' ? 0.4 : 1); if (roll(st) < p) { st.pay = Math.round(st.pay * 1.07); return 'Yes: +7%, now ' + fmt$(st.pay) + ' a month'; } return 'They said not this year'; }},
    {id: 'switch', t: 'Switch jobs for more pay', d: () => 'Usually +10–20%. Sometimes the new place is worse. A month between jobs', ok: (st) => ['job', 'trade', 'pro'].includes(st.career.kind), go: (st) => { st.off += 1; if (roll(st) < 0.65) { st.pay = Math.round(st.pay * (1.1 + roll(st) * 0.1)); return 'Better job: ' + fmt$(st.pay) + ' a month'; } st.pay = Math.round(st.pay * 0.95); st.screwups++; return 'The new job is worse than it looked'; }},
    {id: 'appr', t: 'Start a trade apprenticeship', d: () => 'Refrigeration/HVAC, 4 levels. Pay starts about ' + fmt$(J_TRADE * 0.6) + '/mo, about ' + fmt$(J_TRADE) + ' once you have your Red Seal (estimates)', ok: (st) => st.career.kind === 'job' && !st.traded && st.age < 40, go: (st) => { st.career = {kind: 'apprentice', yr: 1}; st.traded = true; st.prevPay = st.pay; st.pay = Math.round(J_TRADE * 0.6); fxG(st, 'skill', 1); st.path.push('Apprenticeship at ' + (st.age + 1)); }},
    {id: 'college', t: 'Go to college (2 years)', d: () => 'About $4,000 a year tuition on a 0% student loan, part-time pay meanwhile. Then about ' + fmt$(DIPLOMA) + '/mo (estimate)', ok: (st) => st.career.kind === 'job' && !st.studied, go: (st) => { st.studied = true; st.prevPay = st.pay; st.career = {kind: 'school', yrs: 2, deg: 'college'}; st.pay = Math.round(Math.max(900, st.pay * 0.5)); st.path.push('College at ' + (st.age + 1)); }},
    {id: 'uni', t: 'Go to university (4 years)', d: () => 'About $7,500 a year tuition on a 0% student loan, part-time pay. Then about ' + fmt$(DEGREE) + '/mo, wide spread (estimate)', ok: (st) => st.career.kind === 'job' && !st.studied && st.age < 35, go: (st) => { st.studied = true; st.prevPay = st.pay; st.career = {kind: 'school', yrs: 4, deg: 'uni'}; st.pay = Math.round(Math.max(800, st.pay * 0.4)); st.path.push('University at ' + (st.age + 1)); }},
    {id: 'mentor', t: 'Find a mentor', d: () => 'Someone a few steps ahead. Skill +2, business odds up, people +5', ok: (st) => !st.mentor, go: (st) => { st.mentor = true; fxG(st, 'skill', 2); fxG(st, 'people', 5); }},
    {id: 'gig', t: 'Weekend gig work', d: (st) => 'About +$600/mo this year (deliveries, snow removal). Energy −15', ok: (st) => employed(st), go: (st) => { st.cash += 7200; fxG(st, 'energy', -15); }},
    {id: 'rental', t: 'Rent out a room', d: () => 'About −$900/mo off your costs. People −5', ok: (st) => st.home === 'own' && !st.renting, go: (st) => { st.renting = true; st.costs = Math.max(300, st.costs - 900); fxG(st, 'people', -5); }},
    {id: 'course', t: 'Take a course or certificate', d: () => 'Costs $1,500. Skill +2, pay +4%', ok: () => true, go: (st) => { st.cash -= 1500; fxG(st, 'skill', 2); st.pay = Math.round(st.pay * 1.04); fxG(st, 'energy', -5); }},
    {id: 'abroad', t: 'Move to Switzerland', d: () => 'Costs $10,000. Pay about +60%, living costs about +50%. Permits can take months (estimates)', ok: (st) => !st.moved && st.cash + st.reserve >= 10000 && st.career.kind !== 'school', go: (st) => { hit(st, 10000); st.moved = true; st.memories += 2; fxG(st, 'people', -10); st.pay = Math.round(st.pay * 1.6); st.costs = Math.round(st.costs * 1.5); if (st.home === 'family') { st.home = 'rent'; st.costs += 1200; } st.path.push('Moved to Switzerland at ' + (st.age + 1)); if (roll(st) < 0.35) { st.off += 6; return 'Hard landing: no work for 6 months'; } return 'Settled in and working within weeks'; }},
    // Business
    // Entrepreneurship (v200): validate first, price, sell, partner, borrow to grow, step back, build a portfolio, exit
    {id: 'validate', t: 'Talk to 20 potential customers first', d: () => 'Free, a few weeks of evenings. Your next business starts with real demand: a better first year and less chance of closing', ok: (st) => !st.biz && !st.validated, go: (st) => { st.validated = true; fxG(st, 'skill', 1); fxG(st, 'energy', -3); return 'You know what people will pay for'; }},
    {id: 'price', t: 'Raise your prices', d: () => 'Most small businesses undercharge. Better odds with skill; some customers may leave', ok: (st) => st.biz && st.biz.profit > 300 && st.biz.priced !== st.age, go: (st) => { st.biz.priced = st.age; if (roll(st) < 0.45 + 0.03 * st.skill) { st.biz.profit = Math.round(st.biz.profit * 1.15); return 'Most customers stayed: profit +15%'; } st.biz.profit = Math.round(st.biz.profit * 0.92); return 'Customers pushed back: profit −8%'; }},
    {id: 'channel', t: 'Test a new sales channel', d: () => '$1,500 on cold outreach, ads or partnerships. Odds better with skill', ok: (st) => !!st.biz, go: (st) => { st.cash -= 1500; fxG(st, 'energy', -5); if (roll(st) < 0.28 + 0.03 * st.skill) { st.biz.profit = Math.round(st.biz.profit * 1.2 + 200); fxG(st, 'skill', 1); return 'It works: profit up about 20%'; } return 'Nothing stuck this time: −$1,500, lesson learned'; }},
    {id: 'partner', t: 'Bring in a partner for half', d: () => 'Someone with the skills you lack. You keep 50%: profit split, growth faster, energy +15', ok: (st) => st.biz && share(st.biz) === 1 && st.biz.type !== 'bought', go: (st) => { st.biz.share = 0.5; st.biz.partner = true; fxG(st, 'energy', 15); fxG(st, 'skill', 1); st.path.push('Took on a partner at ' + (st.age + 1)); }},
    {id: 'loangrow', t: 'Take a growth loan ($50k)', d: () => 'A BDC-style loan, about ' + fmt$(loanPay(50000, 0.09, 84)) + '/mo for 7 years. Usually lifts profit, not always', ok: (st) => st.biz && st.biz.profit >= 1500 && !st.biz.loan, go: (st) => { st.biz.loan = Math.round(loanPay(50000, 0.09, 84)); st.biz.loanYrs = 7; if (roll(st) < 0.5 + 0.02 * st.skill) { st.biz.profit = Math.round(st.biz.profit * 1.3 + 400); return 'It paid off: profit up about 30%'; } st.biz.profit = Math.round(st.biz.profit * 1.05); st.screwups++; return 'Profit barely moved; the loan stays'; }},
    {id: 'portfolio', t: 'Hire a manager, start your next one', d: (st) => 'A manager runs it for about a quarter of the profit (' + fmt$(st.biz.profit * 0.75 * share(st.biz)) + '/mo stays yours). You are free to build the next one', ok: (st) => st.biz && st.biz.staff >= 2 && st.biz.profit >= 4000, go: (st) => { const b = st.biz, B = BIZ[b.type]; st.holdings = (st.holdings || []).concat([{name: B.name + ' #' + (b.n || st.bizCount), type: b.type, profit: Math.round(b.profit * 0.75 * share(b)), age: b.age, loan: b.loan, loanYrs: b.loanYrs}]); st.biz = null; fxG(st, 'energy', 20); fxG(st, 'skill', 1); st.memories += 1; st.path.push('Put a manager in ' + B.name + ' at ' + (st.age + 1) + ', free to start the next'); }},
    {id: 'sellhold', t: 'Sell one of your companies', d: (st) => { const h = [...st.holdings].sort((a, b) => b.profit - a.profit)[0]; return h.name + ': about ' + fmt$(h.profit * 12 * 2.5 * 0.9) + ' after fees (2.5× a year of profit)'; }, ok: (st) => (st.holdings || []).length > 0, go: (st) => { const h = [...st.holdings].sort((a, b) => b.profit - a.profit)[0]; const got = Math.round(h.profit * 12 * 2.5 * 0.9 - (h.loan ? h.loan * 12 * h.loanYrs * 0.82 : 0)); st.holdings = st.holdings.filter((x) => x !== h); st.cash += got; st.sold += Math.max(0, got); st.exits = (st.exits || 0) + 1; st.memories += 1; st.path.push('Sold ' + h.name + ' at ' + (st.age + 1) + ' for ' + fmt$(got)); return 'Sold: ' + fmt$(got); }},
    {id: 'offer', t: 'Accept the offer for your business', d: (st) => 'They offered ' + fmt$(st.offer.price) + (st.biz.loan ? ' (the loan is paid off from it)' : '') + '. It expires this year', ok: (st) => st.offer && st.offer.at === st.year && st.biz, go: (st) => { const got = Math.round(st.offer.price * share(st.biz) - loanLeft(st.biz)); st.cash += got; st.sold += Math.max(0, got); st.exits = (st.exits || 0) + 1; st.memories += 2; st.path.push('Sold the business at ' + (st.age + 1) + ' to a buyer for ' + fmt$(got)); const wasFull = st.biz.full; st.biz = null; st.offer = null; if (wasFull && !holdIn(st)) { toJob(st, Math.max(2500, (st.prevPay || 2500) * 0.95)); st.off += 2; } return 'Exit: ' + fmt$(got); }},
    {id: 'bizService', t: 'Start a service business on the side', d: () => 'Costs $2,000. Local work you can do. About 1 in 4 small businesses close in year one (StatCan)', ok: (st) => !st.biz, go: (st) => newBiz(st, 'service')},
    {id: 'bizOnline', t: 'Start an online shop or content', d: () => 'Costs $500. Cheap to try, most make little', ok: (st) => !st.biz, go: (st) => newBiz(st, 'online')},
    {id: 'bizSoftware', t: 'Build a software product', d: () => 'Costs $3,000 and a lot of evenings. Usually nothing, rarely a lot', ok: (st) => !st.biz, go: (st) => { newBiz(st, 'software'); fxG(st, 'energy', -10); }},
    {id: 'allin', t: 'Quit your job for the business', d: (st) => 'Your income becomes the business: ' + fmt$(st.biz.profit) + '/mo profit now. Faster growth, no safety', ok: (st) => st.biz && !st.biz.full && employed(st), go: (st) => { st.biz.full = true; st.prevPay = st.pay; st.career = {kind: 'none'}; st.pay = 0; fxG(st, 'energy', 5); st.path.push('Full-time on the business at ' + (st.age + 1)); }},
    {id: 'push', t: 'Push the business hard', d: () => '$3,000 on marketing and long weeks. Energy −12. It can backfire', ok: (st) => !!st.biz, go: (st) => { st.cash -= 3000; st.biz.push = true; fxG(st, 'energy', -12); fxG(st, 'skill', 1); }},
    {id: 'hire', t: 'Hire someone', d: () => 'Costs profit now, frees your time. Bad hires happen', ok: (st) => st.biz && st.biz.profit >= 3000 && st.biz.staff < 6, go: (st) => { st.biz.staff++; st.biz.profit = Math.round(st.biz.profit * 0.85); fxG(st, 'energy', 15); fxG(st, 'skill', 1); if (roll(st) < 0.25) { hit(st, 5000); st.biz.staff--; st.screwups++; return 'Bad hire: −$5,000 and back to doing it yourself'; } return 'Good hire: you have more time'; }},
    {id: 'buy', t: 'Buy a small company', d: (st) => { const dn = Math.round(Math.min((st.cash) * 0.8, 120000)), price = dn / 0.2, sde = price / 2.6 / 12; return 'About ' + fmt$(price) + ' for one making ~' + fmt$(sde) + '/mo (2.6× a year, BizBuySell). ' + fmt$(dn) + ' down, loan ~' + fmt$(loanPay(price * 0.8, 0.09, 84)) + '/mo for 7 years. You run it'; }, ok: (st) => !st.biz && st.cash >= 25000 && st.skill >= 3, go: (st) => { const dn = Math.round(Math.min(st.cash * 0.8, 120000)), price = dn / 0.2; st.cash -= dn; let sde = price / 2.6 / 12, note = 'Clean deal'; if (roll(st) < clampG(0.35 - 0.03 * st.skill, 0.08, 0.35)) { sde *= 0.7; st.screwups++; note = 'The books were better than the business: profit 30% lower than promised'; } st.biz = {type: 'bought', profit: Math.round(sde), age: 4, full: true, staff: 2, loan: Math.round(loanPay(price * 0.8, 0.09, 84)), loanYrs: 7, push: false, fresh: false, price}; st.bizCount++; st.cos++; if (employed(st)) { st.prevPay = st.pay; st.career = {kind: 'none'}; st.pay = 0; } st.path.push('Bought a company at ' + (st.age + 1)); return note; }},
    {id: 'sell', t: 'Sell the business', d: (st) => 'About ' + fmt$(bizVal(st) * 0.9 - loanLeft(st.biz)) + ' after fees' + (st.biz.loan ? ' and paying off the loan' : '') + ' (' + BIZ[st.biz.type].mult + '× a year of profit)', ok: (st) => st.biz && st.biz.age >= 2 && st.biz.profit > 0, go: (st) => { const got = Math.round(bizVal(st) * 0.9 - loanLeft(st.biz)); st.cash += got; st.sold += Math.max(0, got); st.exits = (st.exits || 0) + 1; st.path.push('Sold the business at ' + (st.age + 1) + ' for ' + fmt$(got)); const wasFull = st.biz.full; st.biz = null; st.memories += 1; if (wasFull) { toJob(st, Math.max(2500, (st.prevPay || 2500) * 0.95)); st.off += 2; } return 'Sold: ' + fmt$(got); }},
    // Money
    {id: 'net', t: 'Build a safety net', d: (st) => 'Put ' + fmt$(st.costs * 3) + ' aside (3 months of costs). Setbacks hit it first', ok: (st) => st.reserve < st.costs * 6 && st.cash >= st.costs * 3, go: (st) => { const a = Math.round(st.costs * 3); st.cash -= a; st.reserve += a; }},
    // Ways out of debt (v199): offered whenever money is going backwards
    {id: 'consol', t: 'Consolidate the debt', d: (st) => 'A bank loan at about 6% instead of about 10%. They only say yes if you have a job', ok: (st) => st.cash < -2000 && st.debtRate > 0.06, rescue: true, go: (st) => { if (!employed(st)) return 'No job: the bank said no'; st.debtRate = 0.06; return 'Approved: the debt now costs 6% a year'; }},
    {id: 'backhome', t: 'Move back home for a while', d: () => 'Rent and bills −$1,200/mo. Energy −5, people −5', ok: (st) => st.home === 'rent' && !st.kids.length && !st.cohab, rescue: true, go: (st) => { st.home = 'family'; st.costs = Math.max(300, st.costs - 1200); fxG(st, 'energy', -5); fxG(st, 'people', -5); }},
    {id: 'sellstuff', t: 'Sell things you don’t use', d: () => 'About +$2,500 once', ok: (st) => st.cash < 0 && st.soldStuff !== st.age, rescue: true, go: (st) => { st.cash += 2500; st.soldStuff = st.age; }},
    {id: 'lean', t: 'Cut your costs', d: (st) => 'Living costs −10% (−' + fmt$(st.costs * 0.1) + '/mo). It wears on you', ok: () => true, go: (st) => { st.costs = Math.round(st.costs * 0.9); st.leanYr = st.year + 1; fxG(st, 'energy', -5); fxG(st, 'people', -5); }},
    {id: 'upgrade', t: 'Upgrade your life', d: (st) => 'Living costs +15% (+' + fmt$(st.costs * 0.15) + '/mo). Energy +10, people +5', ok: () => true, go: (st) => { st.costs = Math.round(st.costs * 1.15); fxG(st, 'energy', 10); fxG(st, 'people', 5); st.memories += 1; }},
    {id: 'gamble', t: 'Put $5,000 on crypto or a hot stock', d: () => 'Could triple. Usually doesn’t', ok: (st) => st.cash >= 8000, go: (st) => { const v = roll(st); st.cash -= 5000; if (v < 0.45) { st.cash += 1500; st.screwups++; return 'It crashed: lost $3,500'; } if (v < 0.85) { const back = Math.round(5000 * (0.8 + roll(st) * 0.6)); st.cash += back; return 'Came back ' + fmt$(back); } st.cash += 15000; return 'It tripled: $15,000'; }},
    {id: 'home', t: 'Buy a place', d: () => 'About $600,000: $72,000 down with closing costs. Payments about $1,300/mo more than rent (estimates)', ok: (st) => st.home !== 'own' && st.cash >= 72000, go: (st) => { st.cash -= 72000; st.home = 'own'; st.homeVal = 600000; st.homeDebt = 540000; st.costs += st.home === 'family' ? 2500 : 1300; st.memories += 1; st.path.push('Bought a place at ' + (st.age + 1)); }},
    // Life
    {id: 'moveout', t: 'Move out on your own', d: () => 'Rent and bills about +$1,200/mo (estimate). Energy +5, people +5', ok: (st) => st.home === 'family', go: (st) => { st.home = 'rent'; st.costs += 1200; fxG(st, 'energy', 5); fxG(st, 'people', 5); st.memories += 1; }},
    {id: 'cohab', t: 'Move in with your partner', d: () => 'Split the rent: costs −15%. People +15', ok: (st) => st.partner && !st.cohab && st.home !== 'family', go: (st) => { st.cohab = true; st.costs = Math.round(st.costs * 0.85); fxG(st, 'people', 15); st.memories += 1; }},
    {id: 'wedding', t: 'Get married', d: () => 'A wedding: about $20,000 (estimate). Memories', ok: (st) => st.partner && st.together >= 2 && !st.married, go: (st) => { hit(st, 20000); st.married = true; st.memories += 3; fxG(st, 'people', 10); st.path.push('Married at ' + (st.age + 1)); }},
    {id: 'kid', t: 'Have a kid', d: () => 'About +$800/mo after the Canada Child Benefit, for 18 years (estimate). Energy −20, people +20', ok: (st) => st.partner && st.cohab && st.age >= 23 && st.kids.length < 3, go: (st) => { st.kids.push(0); st.costs += 800; fxG(st, 'energy', -20); fxG(st, 'people', 20); st.memories += 3; st.path.push('A kid at ' + (st.age + 1)); }},
    {id: 'trip', t: 'Take a big trip', d: () => 'Costs $4,000. Energy +30, people +10, memories', ok: (st) => st.cash + st.reserve >= 4000, go: (st) => { hit(st, 4000); st.lost -= 4000; st.memories += 2; fxG(st, 'energy', 30); fxG(st, 'people', 10); }},
    {id: 'people', t: 'Make time for your people', d: () => 'Costs $1,000. People +25', ok: () => true, go: (st) => { st.cash -= 1000; fxG(st, 'people', 25); st.memories += 1; fxG(st, 'energy', 5); }},
    {id: 'health', t: 'Train and sleep properly', d: () => 'Costs $600. Energy +15, health scares less likely for 2 years', ok: () => true, go: (st) => { st.cash -= 600; fxG(st, 'energy', 15); st.fit = 2; }},
    {id: 'easy', t: 'Take it easy this year', d: () => 'Rest. Energy +25, people +10. Nothing else moves', ok: () => true, go: (st) => { fxG(st, 'energy', 25); fxG(st, 'people', 10); }},
  ];
  const STEADY = {id: 'steady', t: 'Keep things as they are', d: () => 'No new move this year'};
  // Real life, each with its own yearly chance given where you are. Several can land in one year.
  const R2 = (st) => (st.econ === 'recession' ? 2 : 1);
  const EVENTS = [
    {id: 'layoff', bad: 1, p: (st) => (employed(st) ? 0.06 * R2(st) * (st.career.kind === 'trade' ? 0.7 : 1) : 0), go: (st) => { st.off += 4; st.ei += 4; return 'Laid off: 4 months on EI (about 55% of your pay)'; }},
    {id: 'hours', bad: 1, p: (st) => (st.career.kind === 'job' ? 0.08 * R2(st) : 0), go: (st) => { st.off += 2; return 'Hours cut: 2 months of short pay'; }},
    {id: 'health', bad: 1, p: (st) => (st.fit ? 0.015 : 0.03), go: (st) => { st.off += 3; st.ei += 3; hit(st, 800); fxG(st, 'energy', -20); return 'Health scare: 3 months off work'; }},
    {id: 'car', bad: 1, p: () => 0.1, go: (st) => fmt$(-hit(st, 1800 + roll(st) * 2500)).replace('−', 'Car repairs: −')},
    {id: 'cardead', bad: 1, p: () => 0.05, go: (st) => { hit(st, 12000); return 'The car died. A used replacement: −$12,000'; }},
    {id: 'tech', bad: 1, p: () => 0.06, go: (st) => { hit(st, 1200); return 'Laptop and phone broke: −$1,200'; }},
    {id: 'dental', bad: 1, p: (st) => (benefits(st) ? 0.03 : 0.06), go: (st) => { hit(st, 1800); return 'Dental work, no coverage: −$1,800'; }},
    {id: 'rent', bad: 1, p: (st) => (st.home === 'rent' ? 0.15 : 0), go: (st) => { const up = st.cohab ? 40 : 70; st.costs += up; return 'Rent went up: +$' + up + '/mo'; }},
    {id: 'reno', bad: 1, p: (st) => (st.home === 'rent' ? 0.05 : 0), go: (st) => { hit(st, 3000); st.costs += 200; return 'The landlord sold: moving costs and +$200/mo rent'; }},
    {id: 'houserep', bad: 1, p: (st) => (st.home === 'own' ? 0.15 : 0), go: (st) => fmt$(-hit(st, 6000 + roll(st) * 8000)).replace('−', 'The roof, the furnace, the usual: −')},
    {id: 'moveout', bad: 1, p: (st) => (st.home === 'family' ? (st.age >= 24 ? 0.35 : st.age >= 21 ? 0.12 : 0) : 0), go: (st) => { st.home = 'rent'; st.costs += 1200; return 'Time to move out: rent and bills +$1,200/mo'; }},
    {id: 'family', bad: 1, p: () => 0.05, go: (st) => { hit(st, 3000); fxG(st, 'people', 10); return 'Family needed help: −$3,000'; }},
    {id: 'impulse', bad: 1, p: (st) => (st.energy < 40 ? 0.15 : 0.05), go: (st) => { hit(st, 700); return 'Impulse buys and a ticket: −$700'; }},
    {id: 'breakup', bad: 1, p: (st) => (st.partner ? 0.07 * (st.people < 30 ? 3 : st.people > 70 ? 0.5 : 1) * (st.married ? 0.6 : 1) : 0), go: (st) => { const m = st.married; st.partner = false; st.married = false; st.together = 0; if (st.cohab) { st.cohab = false; st.costs = Math.round(st.costs * 1.18); } hit(st, 3000); if (m && st.cash > 0) { st.cash = Math.round(st.cash * 0.6); } fxG(st, 'energy', -25); st.people = Math.min(st.people, 40); return m ? 'Divorce: assets split, lawyers, a hard year' : 'A breakup: moving costs and a rough few months'; }},
    {id: 'friends', bad: 1, p: (st) => (st.age >= 22 && st.age <= 32 ? 0.08 : 0.03), go: (st) => { fxG(st, 'people', -15); return 'Close friends moved away'; }},
    {id: 'burnout', bad: 1, p: (st) => (st.energy < 30 ? 0.12 : 0), go: (st) => { st.off += 4; if (st.biz) st.biz.profit = Math.round(st.biz.profit * 0.8); st.energy = 55; st.burnouts++; return 'Burned out: 4 months where nothing moves'; }},
    {id: 'lostcust', bad: 1, p: (st) => (st.biz && st.biz.profit > 0 ? 0.15 * R2(st) : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 0.75); return 'Lost your biggest customer: profit −25%'; }},
    {id: 'nopay', bad: 1, p: (st) => (st.biz && st.biz.profit > 0 ? 0.1 : 0), go: (st) => { hit(st, st.biz.profit * 2); return 'A client never paid: 2 months of profit gone'; }},
    {id: 'cra', bad: 1, p: (st) => (st.biz && st.biz.profit > 0 ? 0.08 : 0), go: (st) => { hit(st, st.biz.profit * 3); st.screwups++; return 'CRA reassessment you hadn’t set money aside for'; }},
    {id: 'lawsuit', bad: 1, p: (st) => (st.biz && st.biz.profit > 0 ? 0.03 : 0), go: (st) => { hit(st, 8000); return 'A customer dispute went legal: −$8,000'; }},
    {id: 'competitor', bad: 1, p: (st) => (st.biz && st.biz.profit > 0 ? 0.1 : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 0.8); return 'A cheaper competitor opened: profit −20%'; }},
    {id: 'staffquit', bad: 1, p: (st) => (st.biz && st.biz.staff ? 0.15 : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 0.85); fxG(st, 'energy', -10); return 'Your best employee quit'; }},
    {id: 'bigclient', bad: 0, p: (st) => (st.biz && st.biz.profit > 0 ? 0.07 + 0.005 * st.skill : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 1.2 + 300); return 'A big client signed: profit up 20%'; }},
    {id: 'buyer', bad: 0, p: (st) => (st.biz && st.biz.profit >= 2000 && st.biz.age >= 3 && !st.offer ? 0.08 : 0), go: (st) => { const price = Math.round(st.biz.profit * 12 * BIZ[st.biz.type].mult * (0.9 + roll(st) * 0.5)); st.offer = {price, at: st.year + 1}; return 'Someone wants to buy your business for ' + fmt$(price) + ': decide next year'; }},
    {id: 'copycat', bad: 1, p: (st) => (st.biz && st.biz.profit > 1000 ? 0.06 : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 0.85); return 'A competitor copied your offer: profit −15%'; }},
    {id: 'supplier', bad: 1, p: (st) => (st.biz && st.biz.profit > 0 ? 0.06 : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 0.9); return 'Supplier and software costs up: profit −10%'; }},
    {id: 'dispute', bad: 1, p: (st) => (st.biz && st.biz.partner ? 0.06 : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 0.85); fxG(st, 'energy', -10); return 'A fight with your partner: a slow year'; }},
    {id: 'mgrquit', bad: 1, p: (st) => ((st.holdings || []).length ? 0.08 : 0), go: (st) => { const h = st.holdings[Math.floor(roll(st) * st.holdings.length)]; h.profit = Math.round(h.profit * 0.8); fxG(st, 'energy', -8); return 'The manager at ' + h.name + ' quit: profit −20% while you rehire'; }},
    {id: 'referral', bad: 0, p: (st) => (st.biz ? 0.15 : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 1.15 + 200); return 'Referrals brought new customers'; }},
    {id: 'viral', bad: 0, p: (st) => (st.biz ? 0.04 : 0), go: (st) => { st.biz.profit = Math.round(st.biz.profit * 1.5 + 300); return 'Press or a viral post: profit up 50%'; }},
    {id: 'raise', bad: 0, p: (st) => (employed(st) && st.career.kind !== 'apprentice' ? 0.25 / R2(st) : 0), go: (st) => { st.pay = Math.round(st.pay * 1.04); return 'A raise: +4%'; }},
    {id: 'promo', bad: 0, p: (st) => (employed(st) && st.skill >= 5 ? 0.07 : 0), go: (st) => { st.pay = Math.round(st.pay * 1.15); return 'Promoted: +15%'; }},
    {id: 'tip', bad: 0, p: (st) => (employed(st) ? 0.04 : 0), go: (st) => { st.pay = Math.round(st.pay * 1.12); return 'A friend got you a better job: +12%'; }},
    {id: 'refund', bad: 0, p: () => 0.3, go: (st) => { st.cash += 800; return 'Tax refund: +$800'; }},
    {id: 'inherit', bad: 0, p: () => 0.015, go: (st) => { st.cash += 20000; return 'An inheritance: +$20,000'; }},
    {id: 'met', bad: 0, p: (st) => (!st.partner ? (st.people > 50 ? 0.35 : 0.2) : 0), go: (st) => { st.partner = true; st.together = 0; st.memories += 1; fxG(st, 'people', 10); return 'Met someone'; }},
  ];
  // Markets by the state of the economy. Recessions come about once a decade and last a year or two.
  const nextEcon = (st) => { const v = roll(st); if (st.econ === 'recession') return v < 0.35 ? 'recession' : v < 0.75 ? 'boom' : 'normal'; if (st.econ === 'boom') return v < 0.1 ? 'recession' : v < 0.45 ? 'boom' : 'normal'; return v < 0.1 ? 'recession' : v < 0.3 ? 'boom' : 'normal'; };
  const marketFor = (st) => { const z = normG(st), m = st.mean; const r = st.econ === 'recession' ? -0.12 + 0.18 * z : st.econ === 'boom' ? m + 0.08 + 0.1 * z : m + 0.005 + 0.13 * z; return Math.max(-0.45, Math.min(0.45, r)); };
  function gameNew(o) {
    const pay = Math.round(o.pay || (o.job || 0) + 1200), costs = Math.round(Math.max(300, o.costs != null ? o.costs : pay - (o.job || 0)));
    return {v: 3, rs: (o.seed >>> 0) || 1, seed: o.seed >>> 0, age0: o.age, age: o.age, year: 0, cash: o.cash || 0, reserve: Math.max(0, Math.round(o.reserve || 0)), sloan: 0, sloanPay: 0, debtRate: 0.1,
      pay, costs, career: {kind: 'job'}, prevPay: pay, traded: false, studied: false, moved: false, home: o.home || 'family', homeVal: 0, homeDebt: 0,
      partner: o.partner !== false, together: 1, cohab: false, married: false, kids: [], econ: 'normal',
      biz: null, bizCount: 0, cos: 0, sold: 0, energy: 70, people: 60, skill: 2, fit: 0, off: 0, ei: 0, leanYr: -1,
      setbacks: 0, screwups: 0, burnouts: 0, folds: 0, debtYears: 0, recessions: 0, lost: 0, retSum: 0, path: [],
      memories: 0, target: o.target, mean: o.mean == null ? 0.045 : o.mean, maxYears: o.maxYears || 30, buys: (o.buys || []).slice(0, 6), bought: [], log: [], hand: null, done: false, freeAt: null};
  }
  // Four different moves for this year, plus "keep things as they are" (a Goals purchase can show up when it's affordable)
  const BIZ_MOVES = ['offer', 'price', 'channel', 'push', 'hire', 'partner', 'loangrow', 'portfolio', 'allin', 'sell'];
  const START_MOVES = ['validate', 'bizService', 'bizOnline', 'bizSoftware', 'buy'];
  // Kept each month at today's numbers: pay + business after tax − loan − living costs − student loan
  const monthlyKept = (st) => Math.round(st.pay + (st.biz ? st.biz.profit * share(st.biz) * 0.75 - st.biz.loan : 0) + (st.holdings || []).reduce((x, h) => x + h.profit * 0.75 - (h.loan || 0), 0) - st.costs - (st.sloan > 0 && st.career.kind !== 'school' ? st.sloanPay : 0));
  // Cards whose effect on monthly money is certain get a preview: "each month $X → $Y"
  const PREVIEW = ['partner', 'portfolio', 'sellhold', 'offer', 'rental', 'appr', 'college', 'uni', 'course', 'allin', 'sell', 'lean', 'upgrade', 'home', 'moveout', 'cohab', 'kid', 'backhome'];
  // Four different moves for this year, plus "keep things as they are" (a Goals purchase can show up when it's affordable).
  // When money is going backwards, one of the four is always a way out.
  function gameHand(st) {
    const card = (c) => { const o = {id: c.id, t: c.t, d: c.d(st)}; if (PREVIEW.includes(c.id)) { const cl = JSON.parse(JSON.stringify(st)); c.go(cl); const a = monthlyKept(st), b = monthlyKept(cl); if (Math.abs(b - a) >= 10) o.kept = [a, b]; } if (c.rescue) o.rescue = true; if (BIZ_MOVES.includes(c.id) || START_MOVES.includes(c.id) || c.id === 'sellhold') o.biz = true; return o; };
    const pool = CARDS.filter((c) => c.ok(st)).map(card);
    st.buys.forEach((b, i) => { if (!st.bought.includes(i) && b.cost <= st.cash * 0.6) pool.push({id: 'buy' + i, t: 'Buy the ' + b.name, d: '−' + fmt$(b.cost).slice(1) + '. Memories'}); });
    const hand = [], trouble = st.cash < 0 || monthlyKept(st) < 0;
    if (trouble) { const rs = pool.filter((c) => c.rescue || c.id === 'lean' || c.id === 'shifts'); if (rs.length) { const c = rs[Math.floor(roll(st) * rs.length)]; hand.push(c); pool.splice(pool.indexOf(c), 1); } }
    // v200: entrepreneurship comes first. With a business, two of the four are business moves (an offer to buy it is always shown);
    // without one, one way to start something is always there.
    const take = (ids, n) => { for (let i = 0; i < n; i++) { const opts = pool.filter((c) => ids.includes(c.id)); if (!opts.length) return; const c = opts.find((x) => x.id === 'offer') || opts[Math.floor(roll(st) * opts.length)]; hand.push(c); pool.splice(pool.indexOf(c), 1); } };
    if (st.biz) take(BIZ_MOVES, 2); else if (st.career.kind !== 'school') take(START_MOVES, 1);
    if ((st.holdings || []).length) take(['sellhold'], 0);
    while (hand.length < 4 && pool.length) hand.push(pool.splice(Math.floor(roll(st) * pool.length), 1)[0]);
    hand.push({id: STEADY.id, t: STEADY.t, d: STEADY.d()});
    return hand;
  }
  function gameStart(st0) { const st = JSON.parse(JSON.stringify(st0)); st.hand = gameHand(st); return st; }
  // The business's year: a first year that finds out if anyone buys, then a chance of closing (by age, type, skill, the economy)
  // and growth that depends on effort, energy and luck.
  function bizYear(st, entry) {
    const b = st.biz; if (!b) return; const B = BIZ[b.type];
    if (b.fresh) { b.fresh = false; const med = B.first[b.full ? 1 : 0] * (b.val ? 1.4 : 1); b.profit = Math.round(med * Math.exp(0.8 * normG(st)) * (0.8 + 0.04 * st.skill)); entry.biz = 'First year: ' + fmt$(b.profit) + '/mo profit'; }
    let h = (HAZ[Math.min(b.age, HAZ.length - 1)] - (b.age >= HAZ.length ? 0.03 : 0)) * B.haz * (st.econ === 'recession' ? 1.5 : 1) * (1 - 0.04 * st.skill) * (b.full ? 0.85 : 1) * (b.profit > 5000 ? 0.6 : 1) * (st.energy < 30 ? 1.3 : 1) * (st.mentor ? 0.85 : 1) * (b.val && b.age < 2 ? 0.6 : 1);
    if (b.profit <= 100 && b.age >= 1) h += 0.15;
    if (roll(st) < h) { const owed = loanLeft(b); if (owed) hit(st, owed * 0.5); st.folds++; st.path.push(B.name + ' closed at ' + (st.age + 1)); entry.biz = B.name + ' closed' + (owed ? ': you still owed ' + fmt$(owed * 0.5) + ' on the loan you guaranteed' : ''); entry.bad = true; st.setbacks++; const wasFull = b.full; st.biz = null; if (wasFull) { toJob(st, Math.max(2500, (st.prevPay || 2500) * 0.9)); st.off += 3; } return; }
    const scale = b.profit > 1500 ? 0.07 * Math.log(b.profit / 1500) : 0;   // bigger businesses grow slower
    const mu = b.type === 'bought' ? (b.push ? 0.06 : 0) + 0.004 * st.skill + (st.econ === 'recession' ? -0.12 : st.econ === 'boom' ? 0.04 : 0) : (b.full ? 0.16 : 0.03) + (b.push ? 0.12 : 0) + (b.staff ? 0.03 : 0) + (b.partner ? 0.08 : 0) + 0.01 * st.skill - scale + (st.econ === 'recession' ? -0.22 : st.econ === 'boom' ? 0.06 : 0) + (st.energy < 30 ? -0.15 : 0);
    let g = Math.exp(mu + B.sd * normG(st)); if (b.type === 'software' && roll(st) < 0.03) { g *= 5; entry.biz = 'It caught on: profit ×5'; }
    if (b.push && roll(st) < 0.2) { hit(st, 3000); entry.biz = 'The push flopped: another $3,000 gone'; st.screwups++; }
    b.profit = Math.round(Math.max(0, b.profit * g + (b.full && b.type !== 'bought' ? 150 : 0)));
    b.age++; b.push = false; if (b.loanYrs) { b.loanYrs--; if (!b.loanYrs) { b.loan = 0; entry.biz = (entry.biz ? entry.biz + ' · ' : '') + 'The loan is paid off'; } }
  }
  function gameStep(st0, cardId) {
    const st = JSON.parse(JSON.stringify(st0)); if (st.done) return st;
    st.off = 0; st.ei = 0; const pay0 = st.pay, lost0 = st.lost, cash0 = st.cash;
    st.econ = nextEcon(st); if (st.econ === 'recession') st.recessions++;
    const entry = {year: st.year + 1, age: st.age + 1, card: '', id: cardId, note: '', event: '', events: [], ret: 0, econ: st.econ};
    if (/^buy\d+$/.test(cardId)) { const i = +cardId.slice(3), b = st.buys[i]; st.cash -= b.cost; st.bought.push(i); st.memories += 1; entry.card = 'Bought the ' + b.name; }
    else if (cardId === 'steady') entry.card = STEADY.t;
    else { const c = CARDS.find((x) => x.id === cardId); if (c) { entry.card = c.t; const n = c.go(st); if (n) entry.note = n; } }
    // Life happens: each thing on its own chance. Running on empty always ends in burnout.
    const happen = (e, text) => { entry.events.push({t: text, bad: !!e.bad}); if (e.bad) st.setbacks++; };
    if (st.energy < 15) { const e = EVENTS.find((x) => x.id === 'burnout'); happen(e, e.go(st)); }
    EVENTS.forEach((e) => { if (e.id === 'burnout' && entry.events.some((x) => /Burned out/.test(x.t))) return; const p = e.p(st); if (p > 0 && roll(st) < p) happen(e, e.go(st)); });
    // Work moves on
    const c = st.career;
    if (c.kind === 'apprentice') { if (roll(st) < 0.88) { c.yr++; if (c.yr > 4) { st.career = {kind: 'trade'}; st.pay = J_TRADE; st.path.push('Red Seal at ' + (st.age + 1)); entry.events.push({t: 'Red Seal: ' + fmt$(J_TRADE) + ' a month', bad: false}); } else st.pay = Math.round(J_TRADE * (0.5 + 0.1 * c.yr)); } else { entry.events.push({t: 'Failed a level exam: repeat the year', bad: true}); st.setbacks++; } }
    else if (c.kind === 'school') { st.sloan += c.deg === 'uni' ? 7500 : 4000; c.yrs--; if (c.yrs <= 0) { st.sloanPay = Math.round(st.sloan / 114); const base = c.deg === 'uni' ? DEGREE : DIPLOMA; st.pay = Math.round(base * Math.exp(0.25 * normG(st))); st.career = {kind: 'pro', deg: c.deg}; st.path.push((c.deg === 'uni' ? 'Degree' : 'Diploma') + ' at ' + (st.age + 1)); entry.events.push({t: 'Graduated: first job pays ' + fmt$(st.pay) + ' a month', bad: false}); } }
    bizYear(st, entry);
    // Companies run by managers: slow, steady, the odd bad year; about 3% a year close (more in a recession)
    (st.holdings || []).slice().forEach((h) => { if (roll(st) < (st.econ === 'recession' ? 0.06 : 0.03)) { st.holdings = st.holdings.filter((x) => x !== h); st.folds++; st.setbacks++; entry.events.push({t: h.name + ' closed', bad: true}); st.path.push(h.name + ' closed at ' + (st.age + 1)); return; }
      h.profit = Math.round(h.profit * Math.exp(0.02 + 0.003 * st.skill + (st.econ === 'recession' ? -0.12 : st.econ === 'boom' ? 0.04 : 0) + 0.15 * normG(st))); h.age++; if (h.loanYrs) { h.loanYrs--; if (!h.loanYrs) h.loan = 0; } });
    if (st.offer && st.offer.at < st.year) st.offer = null;
    // No job, no business of your own, and the companies don't cover living: back to work
    if (st.career.kind === 'none' && !st.biz && holdIn(st) * 0.75 < st.costs * 0.8) { toJob(st, Math.max(2500, (st.prevPay || 2500) * 0.9)); st.off += 2; entry.events.push({t: 'Back to a job while the companies grow', bad: false}); }
    if (entry.biz) entry.events.push({t: entry.biz, bad: !!entry.bad});
    // Lifestyle creep: a third of every raise becomes spending, unless you cut costs this year
    if (st.pay > pay0 && pay0 > 0 && st.leanYr !== st.year + 1) st.costs = Math.round(st.costs + (st.pay - pay0) * 0.33);
    // Kids grow up
    st.kids = st.kids.map((k) => k + 1); const grown = st.kids.filter((k) => k >= 18).length; if (grown) { st.costs = Math.max(300, st.costs - 800 * grown); st.kids = st.kids.filter((k) => k < 18); }
    // A home: payments pay down the mortgage, the price moves with the economy (real terms)
    if (st.home === 'own') { st.homeDebt = Math.max(0, st.homeDebt - 14000); st.homeVal = Math.round(st.homeVal * (st.econ === 'recession' ? 0.94 : 1.01)); }
    if (st.partner) st.together++;
    // The money (v199: every part is kept on the year's entry, so he can see exactly where it went)
    const hits = st.lost - lost0;
    const off = Math.min(12, st.off), ei = Math.min(off, st.ei);
    const income = st.pay * (12 - off) + st.pay * 0.55 * ei;
    const bizIn = (st.biz ? st.biz.profit * share(st.biz) * 12 * 0.75 * (st.off >= 4 && st.biz.full ? 0.67 : 1) - st.biz.loan * 12 : 0) + (st.holdings || []).reduce((a, h) => a + h.profit * 12 * 0.75 - (h.loan || 0) * 12, 0);
    let net = Math.round(income + bizIn - st.costs * 12);
    // Students: Canada and BC student loans cover the gap (up to about $10k a year) at 0% interest (both since 2023)
    if (st.career.kind === 'school' && net < 0) { const cover = Math.min(-net, 10000); st.sloan += cover; net += cover; entry.loan = cover; }
    // After school: about 10 years of payments
    let sl = 0; if (st.sloan > 0 && st.career.kind !== 'school' && st.sloanPay) { sl = Math.min(st.sloan, st.sloanPay * 12); st.sloan -= sl; net -= sl; }
    entry.flow = {pay: Math.round(income), biz: Math.round(bizIn), living: Math.round(st.costs * 12), hits: Math.round(hits), sloan: Math.round(sl)};
    const r = marketFor(st); entry.ret = r; st.retSum += r;
    if (st.cash < 0) entry.interest = Math.round(-st.cash * st.debtRate);
    st.cash = st.cash > 0 ? st.cash * (1 + r) : st.cash * (1 + st.debtRate);
    if (net >= 0) st.cash += net; else hit(st, -net), (st.lost += net);
    if (st.cash < 0) st.debtYears++;
    // A business that can't pay you for two years gets closed: people go back to work before they go broke
    if (st.biz) { const ownerYr = st.biz.profit * 12 * 0.75 - st.biz.loan * 12; st.biz.thin = (st.biz.full ? ownerYr < st.costs * 12 * 0.6 : ownerYr < 0) && st.biz.age >= 2 ? (st.biz.thin || 0) + 1 : 0;
      if (st.biz.thin >= 2) { const B = BIZ[st.biz.type], owed = loanLeft(st.biz), back = st.biz.type === 'bought' ? Math.max(0, st.biz.profit * 12 * 1.5 - owed) : 0; st.cash += back - (back ? 0 : owed * 0.5); st.folds++; st.path.push(B.name + ' wound down at ' + (st.age + 1)); entry.events.push({t: 'The business couldn’t pay you: ' + (back ? 'sold it cheap for ' + fmt$(back) : 'you closed it'), bad: true}); st.setbacks++; const wasFull = st.biz.full; st.biz = null; if (wasFull) toJob(st, Math.max(2500, (st.prevPay || 2500) * 0.9)); } }
    // Debt you can't climb out of: a consumer proposal cuts it, and it costs you
    if (st.cash < -Math.max(30000, st.costs * 18) && !(st.propAt != null && st.year + 1 - st.propAt < 7)) { st.propAt = st.year + 1; st.cash = Math.round(st.cash * 0.35); st.proposals = (st.proposals || 0) + 1; fxG(st, 'people', -10); fxG(st, 'energy', -15); entry.events.push({t: 'Consumer proposal: most of the debt written off, credit wrecked for years', bad: true}); st.setbacks++; st.path.push('Consumer proposal at ' + (st.age + 1)); }
    // Energy and people drift
    // v200: a normal year gives some energy back; a business beside a job costs a little, a team or a partner gives it back
    fxG(st, 'energy', 6);
    if (st.biz && employed(st)) fxG(st, 'energy', -8); else if (st.biz) fxG(st, 'energy', -4 + Math.min(4, st.biz.staff * 2) + (st.biz.partner ? 3 : 0));
    if (st.kids.length) fxG(st, 'energy', -4);
    if (st.career.kind === 'school') fxG(st, 'energy', -4);
    fxG(st, 'people', -3); if (st.fit) st.fit--;
    // Life gets a little pricier every year (estimate: 1% real), unless you cut costs this year
    if (st.leanYr !== st.year + 1) st.costs = Math.round(st.costs * 1.01);
    st.year += 1; st.age += 1;
    Object.assign(entry, {cash: st.cash, reserve: st.reserve, net, pay: st.pay, costs: st.costs, bizProfit: st.biz ? st.biz.profit : 0, energy: st.energy, people: st.people, skill: st.skill, work: careerLabel(st)});
    entry.event = entry.events.map((e) => e.t).join(' · ');
    st.log.push(entry);
    if (st.cash + st.reserve >= st.target && st.freeAt == null) st.freeAt = st.age;
    if (st.freeAt != null || st.year >= st.maxYears) { st.done = true; st.hand = null; } else st.hand = gameHand(st);
    return st;
  }
  const gameWorth = (st) => st.cash + st.reserve + (st.home === 'own' ? st.homeVal - st.homeDebt : 0) + Math.max(0, bizVal(st) - loanLeft(st.biz)) + holdVal(st);
  const owned = (st) => (st.holdings || []).length + (st.biz && st.biz.profit > 0 ? 1 : 0);
  // A run's score, with every part shown. Freedom earlier is worth most; memories and people count; burnouts and debt cost.
  function gameScore(st) {
    const pct = Math.max(0, Math.min(100, (st.cash + st.reserve) / st.target * 100));
    const parts = [st.freeAt != null ? ['Free at ' + st.freeAt, 600 + 15 * (st.maxYears - st.year)] : [Math.round(pct) + '% of the way', Math.round(6 * pct)],
      ['Memories', 10 * st.memories], ['People', Math.round(st.people)]];
    if (owned(st)) parts.push(['Companies you own', 60 * owned(st)]);
    if (st.exits) parts.push(['Businesses sold', 50 * st.exits]);
    if (st.burnouts) parts.push(['Burnouts', -60 * st.burnouts]);
    if (st.cash < 0) parts.push(['Ended in debt', -50]);
    return {total: parts.reduce((a, p) => a + p[1], 0), parts};
  }
  // How a run went: the path, the moves, the turning points, the setbacks, and how much was luck
  function gameSummary(st) {
    const count = {}; st.log.forEach((e) => { const k = /^buy\d/.test(e.id) ? 'buyGoal' : e.id; count[k] = (count[k] || 0) + 1; });
    const moves = Object.entries(count).sort((a, b) => b[1] - a[1]);
    const n = st.log.length || 1, luck = st.retSum / n - st.mean;
    const worst = st.log.flatMap((e) => (e.events || []).filter((x) => x.bad).map((x) => ({age: e.age, t: x.t})));
    const story = st.path.slice();
    if (owned(st) || st.exits) story.push('At the end: ' + owned(st) + (owned(st) === 1 ? ' company' : ' companies') + ' owned' + (st.exits ? ', ' + st.exits + ' sold for ' + fmt$(st.sold) + ' in total' : '') + ', ' + st.bizCount + ' started');
    story.push(st.setbacks + (st.setbacks === 1 ? ' setback' : ' setbacks') + ', ' + st.screwups + (st.screwups === 1 ? ' screw-up' : ' screw-ups') + (st.burnouts ? ', ' + st.burnouts + (st.burnouts === 1 ? ' burnout' : ' burnouts') : '') + (st.recessions ? ', ' + st.recessions + ' recession ' + (st.recessions === 1 ? 'year' : 'years') : ''));
    story.push('Markets ' + (Math.abs(luck) < 0.005 ? 'about average' : (luck > 0 ? 'kind: +' : 'rough: −') + (Math.round(Math.abs(luck) * 1000) / 10) + ' points a year vs normal'));
    return {moves, luck, worst, story, lost: st.lost, debtYears: st.debtYears, worth: gameWorth(st), owned: owned(st), exits: st.exits || 0};
  }
  const CARD_NAMES = Object.fromEntries(CARDS.map((c) => [c.id, c.t]).concat([['buyGoal', 'Bought a goal'], ['steady', STEADY.t]]));

  // Simulator dates and spans (v141). One source for "when" and "how long", so the year, the span and the comparisons always agree.
  // m = whole months from now (Infinity = not within 100 years). The month a target is reached is this month + m.
  function reachDate(m, now) { const d = now || new Date(); return m === Infinity ? null : new Date(d.getFullYear(), d.getMonth() + m, 1); }
  function dur(m) {
    if (m === Infinity) return 'more than 100 years';
    if (!m) return 'this month';
    const y = Math.floor(m / 12), r = m % 12;
    const ys = y ? y + (y === 1 ? ' year' : ' years') : '', rs = r ? r + (r === 1 ? ' month' : ' months') : '';
    return ys && rs ? ys + ' ' + rs : ys || rs;
  }
  // How a choice moves the date: base and m are months from now
  function moveLabel(base, m) {
    if (base === Infinity && m === Infinity) return 'still not within 100 years';
    if (m === Infinity) return 'not within 100 years';
    if (base === Infinity) return 'gets you there';
    const d = base - m;
    return d === 0 ? 'same month' : dur(Math.abs(d)) + (d > 0 ? ' sooner' : ' later');
  }

  // ---------- Project William, Phase A1 (v141) ----------
  // Pure helpers for the day's three commitments, the minimum day, check-ins and the return protocol. Tested.
  const addD = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  // Three commitments suggested from the day's plan rows: Economics, body, food. Always editable before they are approved.
  function proposeThree(rows, kind, task, body, food) {
    const shiftDay = /^shift/.test(kind || '');
    const study = (rows || []).find((r) => r.type === 'study'), move = (rows || []).find((r) => r.type === 'move'), pack = (rows || []).find((r) => r.key === 'pack');
    const t = task ? String(task).replace(/^Late: /, '') : '';
    return [
      {id: 'c1', area: 'econ', text: 'Economics · ' + (t || (study ? 'next lesson' : '20 minutes')), at: study ? study.time : (shiftDay ? 'After work' : ''), status: null},
      {id: 'c2', area: 'body', text: body || (move ? move.what : shiftDay ? 'Stretch · 10 min' : 'Move · 45 min (gym, run or walk)'), at: move ? move.time : '', status: null},
      {id: 'c3', area: 'food', text: food || (shiftDay ? 'Eat before work, pack food and water' : 'Three real meals'), at: pack ? pack.time : '', status: null}
    ];
  }
  // The minimum day: food and water, one small study step (none when sick), sleep. Accountability stays: it still gets a check-in.
  function minimumDay(reason, bed) {
    return [
      {id: 'm1', area: 'food', text: 'Eat three times, drink water', at: '', status: null},
      reason === 'sick' ? {id: 'm2', area: 'rest', text: 'Rest. Economics waits until you’re better', at: '', status: null} : {id: 'm2', area: 'econ', text: 'Economics · 20 minutes, one small step', at: '', status: null},
      {id: 'm3', area: 'sleep', text: 'In bed by ' + (bed || 'your usual time'), at: '', status: null}
    ];
  }
  // A day counts as reported when it was checked in, or its commitments were approved, or any commitment has a status.
  const reported = (r) => !!r && (!!r.debrief_at || !!r.approved_at || (r.commitments || []).some((c) => c && c.status));
  // Return protocol: days with nothing reported since the last reported day, up to yesterday. Shown from 3 days.
  function reportGap(days, t) {
    const rows = (days || []).filter((r) => r.date < t).sort((a, b) => (a.date < b.date ? -1 : 1));
    const last = [...rows].reverse().find(reported);
    if (!last) return {last: null, missing: 0, from: null, to: null, back: false};
    const from = addD(last.date, 1), to = addD(t, -1);
    let missing = 0; for (let d = from; d <= to; d = addD(d, 1)) missing++;
    return {last: last.date, missing, from: missing ? from : null, to: missing ? to : null, back: missing >= 3};
  }
  // Which day the check-in is for, by the hour: after midnight it is still last night's day (late shifts end at 00:30),
  // in the evening it is today, in the morning it offers yesterday until noon, then it rests.
  function checkinTarget(h, t) {
    if (h < 5) return {date: addD(t, -1), when: 'late'};
    if (h >= 19) return {date: t, when: 'evening'};
    if (h < 12) return {date: addD(t, -1), when: 'morning'};
    return null;
  }
  // Hours between bed and wake ("HH:MM"), across midnight
  function sleepHours(bed, wake) {
    if (!/^\d{1,2}:\d{2}$/.test(bed || '') || !/^\d{1,2}:\d{2}$/.test(wake || '')) return null;
    const m = (x) => { const [h, mm] = x.split(':').map(Number); return h * 60 + mm; };
    let d = m(wake) - m(bed); if (d <= 0) d += 1440;
    return Math.round(d / 6) / 10;
  }
  // Hard days in the window, their reasons, and how many followed a short night: counts from his own entries only
  function hardStats(days, t, n) {
    const from = addD(t, -(n || 30) + 1), rows = (days || []).filter((r) => r.date >= from && r.date <= t);
    const hard = rows.filter((r) => r.hard_day), reasons = {};
    hard.forEach((r) => { const k = r.hard_reason || 'none given'; reasons[k] = (reasons[k] || 0) + 1; });
    const withSleep = hard.map((r) => sleepHours(r.bed, r.wake)).filter((x) => x != null);
    return {days: rows.length, hard: hard.length, reasons, sleepKnown: withSleep.length, shortNight: withSleep.filter((x) => x < 6.5).length,
      reported: rows.filter(reported).length};
  }

  // ---------- Reminders (Project William A3, v142) ----------
  // (clockMin, above, turns "7:30 am" into minutes after midnight; words like "Before bed" give null)
  // The moment a plan time happens. On a late-shift day, times after midnight (before 5 am) belong to the next calendar day.
  function planMoment(date, min, kind) {
    const d = parse(date); const late = kind === 'shiftPM' && min < 300;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + (late ? 1 : 0), Math.floor(min / 60), min % 60, 0, 0);
  }
  const CLOSED = ['done', 'moved', 'conflict', 'rest'];
  // The day's reminders from its plan, its three and what's already done. Pure: the caller queues them.
  // o = {date, kind, rows, bed, three, day, task, cats, detail, now (ms), label}
  // Where a tapped reminder opens (v154: Life sections)
  const URLS = {workout: './?tab=life&sec=training', meals: './?tab=life&sec=nutrition', bedtime: './?tab=life&sec=recovery', weekly: './?tab=life&sec=review', study: './?tab=school'};
  function buildReminders(o) {
    const out = [], cats = o.cats || {}, day = o.day || {}, three = (day.commitments || o.three || []).filter((c) => !c.displaced);
    const closed = (area) => { const c = three.find((x) => x.area === area); return !!(c && CLOSED.includes(c.status)); };
    const add = (kind, key, min, title, body, meta, url) => {
      if (min == null || cats[kind] === false) return;
      const at = planMoment(o.date, min, o.kind);
      if (at.getTime() <= (o.now || Date.now()) + 60000) return;
      out.push({ref: o.date + ':' + kind + ':' + key, kind, at: at.toISOString(), title, body: o.detail === false ? '' : body, url: url || URLS[kind] || './?tab=today', meta: Object.assign({date: o.date}, meta || {})});
    };
    if (day.hard_day) { // a hard day keeps only the check-in and bedtime
      const bed = clockMin(o.bed);
      if (bed != null) add('bedtime', 'bed', bed - 45, 'Wind down · bed by ' + o.bed, 'Phone on the charger, outside the bedroom.', {check: 'none'});
      const rv = (o.rows || []).find((r) => r.key === 'review');
      add('checkin', 'review', rv ? clockMin(rv.time) : bed != null ? bed - 60 : null, 'How did today go? · 2 min', 'A hard day still gets a check-in. Blank stays “not reported”.', {check: 'debrief'});
      return out;
    }
    const rows = o.rows || [], wake = rows.find((r) => r.key === 'wake');
    if (!day.approved_at && wake) add('morning', 'three', clockMin(wake.time) != null ? clockMin(wake.time) + 10 : null, 'New day, new XP', (o.label || 'Today') + '. Set today’s three in one tap, then clear your 3 quests.', {check: 'approved'});
    if (!closed('econ')) rows.filter((r) => r.type === 'study').slice(0, 2).forEach((r) => add('study', r.key, clockMin(r.time) != null ? clockMin(r.time) - 10 : null, 'Economics in 10 minutes', o.task ? String(o.task).replace(/^Late: /, '') : 'The next lesson', {check: 'area', area: 'econ'}));
    const body = three.find((x) => x.area === 'body'), mv = rows.find((r) => r.type === 'move');
    const bmin = body && clockMin(body.at) != null ? clockMin(body.at) : mv ? clockMin(mv.time) : null;
    if (!closed('body')) add('workout', 'move', bmin != null ? bmin - 5 : null, body ? body.text : mv ? mv.what : 'Move', 'In 5 minutes.', {check: 'area', area: 'body'});
    const pack = rows.find((r) => r.key === 'pack');
    if (pack && !closed('food')) add('meals', 'pack', clockMin(pack.time), pack.what, 'A real meal before you leave, dinner and water for the break.', {check: 'area', area: 'food'});
    const bed = clockMin(o.bed);
    if (bed != null) add('bedtime', 'bed', bed - 45, 'Wind down · bed by ' + o.bed, 'Phone on the charger, outside the bedroom.', {check: 'none'});
    const rv = rows.find((r) => r.key === 'review');
    add('checkin', 'review', rv ? clockMin(rv.time) : bed != null ? bed - 60 : null, 'How did today go? · 2 min', 'Done, partly, missed or moved. Blank stays “not reported”.', {check: 'debrief'});
    if (parse(o.date).getDay() === 0) add('weekly', 'review', 18 * 60, 'Your wins this week', 'See what you got done, then pick one change for next week.', {check: 'none'});
    return out.sort((a, b) => (a.at < b.at ? -1 : 1));
  }

  // ---------- Training (Project William Phase B, v144) ----------
  // The program is a sequence, not weekdays: the next session follows the last one logged, whenever that was.
  function nextStep(logs, seq) {
    const last = (logs || []).filter((w) => w.kind === 'strength' && seq.includes(w.step)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created_at || '') < (b.created_at || '') ? -1 : 1)).pop();
    return last ? seq[(seq.indexOf(last.step) + 1) % seq.length] : seq[0];
  }
  // Double progression: same weight until every set reaches the top of the range, then add a step and go back to the bottom.
  // Two sessions in a row with a set under the bottom: take 10% off. No history: no number, a cue instead.
  const r5 = (x) => Math.max(0, Math.round(x / 5) * 5);
  function suggest(name, lo, hi, inc, logs) {
    const hist = (logs || []).filter((w) => w.kind === 'strength').sort((a, b) => (a.date < b.date ? 1 : -1))
      .map((w) => (w.exercises || []).find((e) => e.name === name)).filter((e) => e && (e.sets || []).some((s) => s.reps > 0 && s.lb > 0));
    if (!hist.length) return {lb: null, reps: lo + '–' + hi, why: 'First time: pick a weight you could lift ' + (hi + 2) + ' times.'};
    const done = hist[0].sets.filter((s) => s.reps > 0 && s.lb > 0), lb = Math.max(...done.map((s) => s.lb));
    if (done.every((s) => s.reps >= hi)) return {lb: lb + inc, reps: lo + '–' + hi, why: 'All sets hit ' + hi + ' last time: add ' + inc + ' lb.'};
    const under = (e) => e && e.sets.some((s) => s.reps > 0 && s.reps < lo);
    if (under(hist[0]) && under(hist[1])) return {lb: r5(lb * 0.9), reps: lo + '–' + hi, why: 'Under ' + lo + ' reps twice: 10% lighter, build back up.'};
    return {lb, reps: lo + '–' + hi, why: 'Same weight: beat ' + done.map((s) => s.reps).join(', ') + '.'};
  }
  // Monday-to-Sunday counts of what was logged
  function weekCounts(logs, t) {
    const d = parse(t), mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const from = ymd(mon);
    const w = (logs || []).filter((x) => x.date >= from && x.date <= t);
    return {strength: w.filter((x) => x.kind === 'strength').length, cardio: w.filter((x) => x.kind === 'cardio').length, mobility: w.filter((x) => x.kind === 'mobility').length, from};
  }
  // What the body commitment should be today, by the day's shape and the week so far (targets: 4 strength, 2 runs)
  function bodyPlan(kind, next, wk) {
    if (kind === 'shiftAM' || kind === 'shift') return wk.cardio < 2 ? {text: 'Run · 20 min easy', kind: 'cardio'} : {text: 'Mobility · 10 min', kind: 'mobility'};
    if (wk.strength >= 4) return wk.cardio < 2 ? {text: 'Run · 20 min easy', kind: 'cardio'} : {text: 'Mobility · 10 min', kind: 'mobility'};
    return {text: next + (kind === 'shiftPM' ? ' · before work, about 75 min' : ' · about 75 min'), kind: 'strength'};
  }

  // ---------- Scheduling around shifts (Project William A2, v145) ----------
  const hm2min = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const min2clock = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return (h % 12 || 12) + ':' + String(mm).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
  const READY = 40, WIND = 30, NEED = 8.5 * 60;   // minutes to get up and out, minutes to wind down after work, sleep wanted
  // Tonight's bed time from tomorrow's shift (start − commute − 40 min − 8.5 h), never before today's shift is over
  // (end + commute + 30 min). Without a shift tomorrow, the plan's own bed time stands. Minutes count from today's midnight.
  function nightPlan(o) {
    const commute = o.commute || 0, planBed = clockMin(o.planBed);
    const end = o.today && o.today.end_time ? hm2min(o.today.end_time) : null, startT = o.today && o.today.start_time ? hm2min(o.today.start_time) : null;
    const endAbs = end == null ? null : end <= (startT == null ? 720 : startT) ? end + 1440 : end;   // a late shift ends after midnight
    const earliest = endAbs == null ? null : endAbs + commute + WIND;
    const tStart = o.tomorrow && o.tomorrow.start_time ? hm2min(o.tomorrow.start_time) : null;
    if (tStart == null) {
      if (planBed == null) return null;
      let bed = planBed < 300 ? planBed + 1440 : planBed; if (earliest != null && bed < earliest) bed = earliest;
      return {bed: min2clock(bed), wake: null, hours: null, short: false, why: ''};
    }
    const wake = tStart + 1440 - commute - READY;
    let bed = wake - NEED;
    const plan = planBed == null ? null : planBed < 300 ? planBed + 1440 : planBed;
    // A late start doesn't set tonight: only a shift that forces an earlier bed (or a short night) changes the plan
    if (plan != null && bed >= plan && !(earliest != null && wake - earliest < 7 * 60)) {
      let b2 = plan; if (earliest != null && b2 < earliest) b2 = earliest;
      return {bed: min2clock(b2), wake: null, hours: null, short: false, why: ''};
    }
    if (plan != null && plan < bed) bed = plan;            // never later than the plan already says
    if (earliest != null && bed < earliest) bed = earliest; // can't sleep before work is over
    const hours = Math.round((wake - bed) / 6) / 10;
    return {bed: min2clock(bed), wake: min2clock(wake), hours, short: hours < 7, why: 'Work at ' + min2clock(tStart) + ' tomorrow'};
  }
  // Short recoveries in the shifts ahead: a shift that ends, then another that starts, with under 7 hours to sleep in between
  function recoveryGaps(shifts, from, days, commute) {
    const real = (shifts || []).filter((s) => !s.extra && s.start_time && s.end_time).sort((a, b) => (a.date < b.date ? -1 : 1)), out = [];
    const until = (() => { const d = parse(from); d.setDate(d.getDate() + (days || 7)); return ymd(d); })();
    for (let i = 0; i < real.length - 1; i++) {
      const a = real[i], b = real[i + 1]; if (a.date < from || b.date > until) continue;
      const dd = Math.round((parse(b.date) - parse(a.date)) / 864e5); if (dd > 1) continue;
      const aS = hm2min(a.start_time), aE = hm2min(a.end_time), endAbs = aE <= aS ? aE + 1440 : aE;
      const startAbs = hm2min(b.start_time) + dd * 1440;
      const sleep = (startAbs - (commute || 0) - READY) - (endAbs + (commute || 0) + WIND);
      if (sleep < 7 * 60) out.push({from: a.date, to: b.date, hours: Math.max(0, Math.round(sleep / 6) / 10)});
    }
    return out;
  }


  // ---------- Weekly review (v150) ----------
  // Twelve areas for one Monday–Sunday week, from his own records only. Every area says whether the data is there:
  // state 'none' = not enough recorded to judge (never a failure), 'low' = recorded and short of the mark,
  // 'ok' / 'good' as recorded, 'info' = facts with no target (work). The private area is never an input.
  function weekReview(o) {
    const from = o.from, to = o.to, upto = o.today < to ? o.today : to;
    const inWk = (d) => !!d && d >= from && d <= to;
    const days = (o.days || []).filter((d) => inWk(d.date));
    const W = (o.workouts || []).filter((w) => inWk(w.date)), before = (k) => (o.workouts || []).some((w) => w.kind === k && w.date < from);
    const elapsed = Math.max(1, Math.round((parse(upto) - parse(from)) / 864e5) + 1);
    const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
    const hm = (m) => (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min');
    // Commitment results by area, from check-ins (missed is a recorded fact; conflict is a work clash, not a failure)
    const cm = {};
    days.forEach((d) => (d.commitments || []).filter((c) => !c.displaced || c.status).forEach((c) => {
      const a = cm[c.area] = cm[c.area] || {done: 0, partly: 0, missed: 0, conflict: 0, moved: 0, rest: 0, blank: 0};
      a[c.status || 'blank'] = (a[c.status || 'blank'] || 0) + 1;
    }));
    const cmOf = (a) => cm[a] || {done: 0, partly: 0, missed: 0, conflict: 0, moved: 0, rest: 0, blank: 0};
    const A = [];
    const add = (id, label, state, line, extra) => A.push(Object.assign({id, label, state, line}, extra || {}));

    // 1 Work and earnings
    const sh = (o.shifts || []).filter((x) => inWk(x.date)), hrs = sh.reduce((t, x) => t + (+x.pay_hours || +x.hours || 0), 0);
    const gross = sh.reduce((t, x) => t + (+x.gross_cad || 0), 0), paid = (o.pays || []).filter((p) => inWk(p.paid));
    const recv = paid.reduce((t, p) => t + (+p.net_cad || 0), 0);
    add('work', 'Work and earnings', 'info', sh.length ? plural(sh.length, 'shift') + ' · ' + Math.round(hrs * 10) / 10 + ' paid hours · about $' + Math.round(gross) + ' gross (estimate)' : 'No shifts this week',
      {sub: paid.length ? '$' + Math.round(recv) + ' received on payday' : 'No paycheque landed this week', n: sh.length});
    // 2 Economics
    const T = (o.tasks || []).filter((t) => /^econ/i.test(t.unit || ''));
    const doneWk = T.filter((t) => t.done && inWk(String(t.done_at || '').slice(0, 10))).length;
    const dueWk = T.filter((t) => inWk(t.date)).length, late = T.filter((t) => !t.done && t.date < upto).length, e = cmOf('econ');
    add('econ', 'Economics', !T.length && !e.done && !e.missed ? 'none' : late === 0 && doneWk >= Math.max(1, dueWk) ? 'good' : doneWk > 0 || e.done > 0 ? 'ok' : 'low',
      !T.length ? 'No Economics tasks on file' : plural(doneWk, 'task') + ' done' + (dueWk ? ' of ' + dueWk + ' due this week' : '') + (late ? ' · ' + late + ' behind' : ' · nothing behind'),
      {sub: e.missed ? plural(e.missed, 'study block') + ' missed' + (e.conflict ? ', ' + e.conflict + ' lost to shifts' : '') : e.conflict ? plural(e.conflict, 'block') + ' lost to shifts (not a failure)' : '', late, doneWk});
    // 3–5 Training
    const cnt = (k) => W.filter((w) => w.kind === k).length, b = cmOf('body');
    const st = cnt('strength'), ca = cnt('cardio'), mo = cnt('mobility');
    const judge = (n, good, k) => n >= good ? 'good' : n > 0 ? 'ok' : before(k) || b.missed ? 'low' : 'none';
    add('strength', 'Strength', judge(st, 3, 'strength'), st ? plural(st, 'session') + ': ' + W.filter((w) => w.kind === 'strength').map((w) => w.step).join(', ') : before('strength') ? 'No sessions logged' : 'Nothing logged yet', {n: st});
    const mins = W.filter((w) => w.kind === 'cardio').reduce((t, w) => t + (+w.minutes || 0), 0);
    add('cardio', 'Cardio', judge(ca, 2, 'cardio'), ca ? plural(ca, 'run') + (mins ? ' · ' + mins + ' min' : '') : before('cardio') ? 'No runs logged' : 'Nothing logged yet', {n: ca});
    add('mobility', 'Mobility', judge(mo, 2, 'mobility'), mo ? plural(mo, 'session') : 'Nothing logged', {n: mo});
    // 6 Nutrition
    const ck = (o.cooked || []).filter((c) => inWk(c.date)), f = cmOf('food');
    add('food', 'Nutrition', ck.length >= 2 || f.done >= 4 ? 'good' : ck.length || f.done ? 'ok' : f.missed ? 'low' : 'none',
      (ck.length ? 'Cooked ' + plural(ck.length, 'time') : 'Nothing cooked logged') + (f.done + f.missed ? ' · meals on plan ' + f.done + ' of ' + (f.done + f.partly + f.missed) + ' days' : ''), {n: ck.length});
    // 7 Sleep
    const nights = days.map((d) => sleepHours(d.bed, d.wake)).filter((h) => h != null);
    const avg = nights.length ? Math.round(nights.reduce((t, h) => t + h, 0) / nights.length * 10) / 10 : null, short = nights.filter((h) => h < 7).length;
    add('sleep', 'Sleep and recovery', nights.length < 3 ? 'none' : avg >= 7.5 && short <= 1 ? 'good' : avg >= 6.5 ? 'ok' : 'low',
      nights.length < 3 ? (nights.length ? 'Only ' + plural(nights.length, 'night') + ' logged: not enough to judge' : 'No nights logged') : 'About ' + avg + ' h a night over ' + nights.length + ' nights' + (short ? ' · ' + short + ' under 7 h' : ''), {avg, short, n: nights.length});
    // 8 Recreational screen time
    const sc = days.filter((d) => d.screen_social_min != null || d.screen_total_min != null);
    const scAvg = sc.length ? Math.round(sc.reduce((t, d) => t + (d.screen_social_min != null ? +d.screen_social_min : +d.screen_total_min), 0) / sc.length) : null;
    add('screen', 'Screen time', sc.length < 3 ? 'none' : scAvg <= 90 ? 'good' : scAvg <= 180 ? 'ok' : 'low',
      sc.length < 3 ? (sc.length ? 'Only ' + plural(sc.length, 'day') + ' logged' : 'Not logged') : 'About ' + hm(scAvg) + ' a day on ' + (sc.some((d) => d.screen_social_min != null) ? 'social and entertainment' : 'the phone') + ' (' + sc.length + ' days)', {avg: scAvg});
    // 9 Independent income
    const ev = ((o.founder && o.founder.evidence) || []).filter((x) => inWk(x.date)), out = (o.outreach || []).filter((r) => inWk(r.date));
    const contacted = out.reduce((t, r) => t + (+r.contacted || 0), 0), replies = out.reduce((t, r) => t + (+r.replies || 0), 0);
    add('income', 'Independent income', ev.length >= 3 || contacted >= 10 ? 'good' : ev.length || contacted ? 'ok' : 'none',
      [ev.length ? plural(ev.length, 'piece') + ' of founder evidence' : '', contacted ? contacted + ' contacted, ' + plural(replies, 'reply', 'replies') : ''].filter(Boolean).join(' · ') || 'Nothing recorded', {n: ev.length + contacted});
    // 10 Experiences and social life
    const ex = (o.explore || []).filter((x) => inWk(x.date)), social = ex.filter((x) => x.connected === true).length;
    add('social', 'Experiences and people', ex.length >= 2 || social >= 1 ? 'good' : ex.length ? 'ok' : 'none',
      ex.length ? ex.map((x) => x.name).join(', ') + (social ? ' · felt connected ' + plural(social, 'time') : '') : 'Nothing logged', {n: ex.length, social});
    // 11 Wellbeing
    const en = days.filter((d) => d.energy != null).map((d) => +d.energy), hard = days.filter((d) => d.hard_day);
    const eAvg = en.length ? Math.round(en.reduce((t, v) => t + v, 0) / en.length * 10) / 10 : null;
    add('wellbeing', 'Wellbeing', en.length < 3 ? 'none' : eAvg >= 3.5 && hard.length <= 1 ? 'good' : eAvg >= 2.5 ? 'ok' : 'low',
      (en.length < 3 ? (en.length ? 'Energy logged ' + plural(en.length, 'day') : 'No check-ins with energy') : 'Energy about ' + eAvg + ' of 5') + (hard.length ? ' · ' + plural(hard.length, 'hard day') + (hard.some((d) => d.hard_reason) ? ' (' + [...new Set(hard.map((d) => d.hard_reason).filter(Boolean))].join(', ') + ')' : '') : ''), {avg: eAvg, hard: hard.length});
    // 12 Accountability: the check-ins themselves, and what was done of what was approved
    const rep = days.filter((d) => d.debrief_at || (d.commitments || []).some((c) => c.status)).length;
    const all = Object.values(cm).reduce((t, a) => ({done: t.done + a.done, partly: t.partly + a.partly, missed: t.missed + a.missed, conflict: t.conflict + a.conflict}), {done: 0, partly: 0, missed: 0, conflict: 0});
    const judged = all.done + all.partly + all.missed, rate = judged ? (all.done + all.partly / 2) / judged : null;
    add('follow', 'Follow-through', rep < 3 ? 'none' : rate >= 0.7 ? 'good' : rate >= 0.4 ? 'ok' : 'low',
      'Checked in ' + rep + ' of ' + elapsed + ' days' + (judged ? ' · ' + all.done + ' done, ' + all.partly + ' partly, ' + all.missed + ' missed' : '') + (all.conflict ? ' · ' + all.conflict + ' work clashes' : ''), {rep, rate, conflict: all.conflict});

    const by = (id) => A.find((a) => a.id === id);
    // Accomplishments: concrete, from good/ok areas
    const wins = [];
    if (st >= 1) wins.push(plural(st, 'strength session') + ' done');
    if (doneWk) wins.push('Economics: ' + plural(doneWk, 'task') + ' finished');
    if (ck.length) wins.push('Cooked ' + plural(ck.length, 'time'));
    if (ex.length) wins.push('Tried or did: ' + ex.map((x) => x.name).join(', '));
    if (ev.length) wins.push(plural(ev.length, 'real piece', 'real pieces') + ' of founder evidence');
    if (sh.length) wins.push('Worked ' + plural(sh.length, 'shift'));
    if (avg != null && avg >= 7.5 && nights.length >= 3) wins.push('Slept about ' + avg + ' h a night');
    // Obstacles: recorded ones only
    const obstacles = [];
    if (late) obstacles.push('Economics is ' + plural(late, 'task') + ' behind');
    if (all.conflict) obstacles.push(plural(all.conflict, 'commitment') + ' pushed out by work (work clashes, not failures)');
    if (hard.length) obstacles.push(plural(hard.length, 'hard day'));
    if (short >= 2) obstacles.push(plural(short, 'night') + ' under 7 hours');
    if (all.missed) obstacles.push(plural(all.missed, 'commitment') + ' missed');
    // Observations: this week's own facts side by side; nothing is called a pattern
    const obs = [];
    const shiftDays = new Set(sh.map((x) => x.date));
    const missDays = days.filter((d) => (d.commitments || []).some((c) => c.status === 'missed'));
    if (missDays.length >= 2) { const n = missDays.filter((d) => shiftDays.has(d.date)).length; obs.push(n + ' of ' + missDays.length + ' days with a missed commitment were shift days.'); }
    if (sh.length >= 4 && st === 0) obs.push('A heavy work week (' + plural(sh.length, 'shift') + ') and no strength session: the week may have had no room, not no effort.');
    if (rep < elapsed - 2) obs.push(plural(elapsed - rep, 'day') + ' weren’t checked in, so this review only sees part of the week.');
    const none = A.filter((a) => a.state === 'none').map((a) => a.label.toLowerCase());
    // Up to three priorities for next week, most important first, each one concrete
    const ORDER = ['econ', 'sleep', 'follow', 'strength', 'food', 'social', 'cardio', 'income', 'screen', 'mobility', 'wellbeing'];
    const ACT = {
      econ: () => late ? 'Economics: clear the ' + plural(late, 'late task') + ' first, in two sessions on your two freest days' : 'Economics: keep the pace, every planned block',
      sleep: () => by('sleep').state === 'none' ? 'Log bed and wake time on at least 5 mornings (10 seconds each)' : 'Protect sleep: in bed by the time Today gives, at least 5 nights',
      follow: () => by('follow').state === 'none' ? 'Check in on at least 5 evenings (2 minutes each), so next week’s review can see the week' : 'Approve fewer, smaller commitments and finish them',
      strength: () => 'Strength: 3 sessions, following the sequence (next up first)',
      food: () => 'Cook once on your day off: one batch from Food › Recipes',
      social: () => 'One social thing: a recurring one from Things to do (the same one twice builds familiarity)',
      cardio: () => 'Two 20-minute runs', income: () => 'Founder: one real conversation with someone who has a problem you could solve',
      screen: () => 'Pick one evening slot and use Instead of scrolling there', mobility: () => '10 minutes of mobility after two shifts', wellbeing: () => 'Plan one easy, restful evening on purpose'
    };
    const pri = late ? [{id: 'econ', text: ACT.econ()}] : [];   // a deadline with work behind always comes first
    ['low', 'none'].forEach((s) => ORDER.forEach((id) => { const a = by(id); if (pri.length < 3 && a && a.state === s && (s === 'low' || ['sleep', 'follow'].includes(id)) && !pri.some((p) => p.id === id)) pri.push({id, text: ACT[id]()}); }));
    ['ok'].forEach((s) => ORDER.forEach((id) => { const a = by(id); if (pri.length < 3 && a && a.state === s && !pri.some((p) => p.id === id)) pri.push({id, text: ACT[id]()}); }));
    const good = A.filter((a) => a.state === 'good').length, low = A.filter((a) => a.state === 'low').length;
    const summary = A.filter((a) => a.state === 'none').length >= 7 ? 'A quiet week on record: most of it wasn’t logged, so this is a starting point, not a verdict.'
      : good >= low + 3 ? 'A solid week: ' + plural(good, 'area') + ' went well.' : low > good ? 'A hard week on paper: ' + plural(low, 'area') + ' fell short. Next week, fewer things, done properly.'
      : 'A mixed week: some things moved, some didn’t.';
    return {from, to, areas: A, wins, obstacles, observations: obs, missing: none, priorities: pri, summary, reported: rep, elapsed};
  }

  // ---------- Daily briefing (v151) ----------
  // Answers the day's seven questions from today's records only (shift, the three, tonight's bed, late tasks, last
  // sessions). Nothing here claims a habit or a pattern: "behind" and "neglected" are plain day counts from his logs,
  // and an area never logged is only mentioned as "not logged yet", once. Times are minutes after midnight.
  function briefing(o) {
    const t = o.today, now = o.now, sh = o.shift || null, hard = !!o.hard, cm = (o.commitments || []).filter((c) => !c.displaced);
    const since = (d) => (d ? Math.round((parse(t) - parse(d)) / 864e5) : null);
    const st = sh && sh.start_time ? hm2min(sh.start_time) : null; let en = sh && sh.end_time ? hm2min(sh.end_time) : null;
    if (en != null && st != null && en <= st) en += 1440;
    const commute = o.commute || 0, open = cm.filter((c) => c.status !== 'done' && c.status !== 'conflict' && c.status !== 'moved' && c.status !== 'rest');
    const rows = [];
    const first = (() => { const econ = open.find((c) => c.area === 'econ'); return o.lateEcon && econ ? econ : open[0] || null; })();
    // 1 What matters most
    const ACT = {econ: 'study', body: 'workout', food: 'meal'};
    rows.push({k: 'today', act: !hard && first ? ACT[first.area] : null, title: 'What matters', text: hard ? 'A hard day: the minimum, and a check-in tonight. That counts.'
      : (sh && st != null ? 'Work ' + min2clock(st) + '–' + min2clock(en) + '. ' : 'No shift today. ') + (first ? 'Most important: ' + first.text.replace(/ · .*$/, '') + '.' : cm.length ? 'Your three are done.' : 'Set today’s three.')});
    // 2 What to do next: only when it adds something. (v198: the three ask to be approved themselves, and the
    // most important thing is already the line above with its own button, so neither is repeated here.)
    let next = null;
    if (!o.approved && !hard) next = null;
    else if (st != null && now >= st && now < en) next = 'At work until ' + min2clock(en) + '. After: ' + (open.length ? open[0].text.replace(/ · .*$/, '') : 'eat, then wind down') + '.';
    else if (st != null && now < st && st - now <= 90) next = 'Get ready for work: eat now, pack food and water, leave by ' + min2clock(st - commute - 5) + '.';
    else if (!first) next = 'Everything on today’s list is done. Anything more is extra; rest counts.';
    if (next) rows.push({k: 'next', title: 'Next', text: next, act: null});
    // 3 Behind: day counts from his own logs
    const behind = [];
    if (o.lateEcon) behind.push('Economics: ' + o.lateEcon + (o.lateEcon === 1 ? ' task' : ' tasks') + ' late');
    const ds = since(o.lastStrength); if (ds != null && ds >= 5) behind.push('No strength session in ' + ds + ' days');
    if (o.everCheckedIn && !o.checkedInLast3) behind.push('No check-in in the last 3 days');
    if (behind.length) rows.push({k: 'behind', title: 'Behind', items: behind, act: o.lateEcon ? 'study' : ds != null && ds >= 5 ? 'workout' : null});
    // 4 Conflicts
    const cf = [];
    if (st != null) cm.forEach((c) => { const m = clockMin(c.at) != null ? clockMin(c.at) : hm2min(c.at); if (m != null && c.status !== 'done' && ((m >= st - commute && m < en) || (m + 1440 >= st && m + 1440 < en))) cf.push(c.text.replace(/ · .*$/, '') + ' at ' + c.at + ' falls inside your shift'); });
    (o.gaps || []).slice(0, 2).forEach((g) => cf.push('Back-to-back shifts (' + g.from + ' → ' + g.to + '): about ' + g.hours + ' h to sleep'));
    if (o.night && o.night.short) cf.push('Tonight: only ' + o.night.hours + ' h before tomorrow’s start');
    if (cf.length) rows.push({k: 'conflicts', title: 'Watch out', items: cf, act: o.night && o.night.short ? 'winddown' : null});
    // 5 Neglected: one area at most, lightly
    if (!hard) {
      const dx = since(o.lastExperience), dc = since(o.lastCooked), df = since(o.lastFounder);
      const ng = dx == null ? 'Nothing social or new logged yet. Things to do in Life has two picks for you.'
        : dx >= 14 ? 'Nothing social or new in ' + dx + ' days. One thing this week, even small.'
        : dc != null && dc >= 7 ? 'You haven’t cooked in ' + dc + ' days. Your next day off is a good time.'
        : df != null && df >= 14 ? 'No founder evidence in ' + df + ' days. One real conversation would move it.' : null;
      if (ng) rows.push({k: 'neglect', title: 'Don’t let slide', text: ng, act: dx == null || dx >= 14 ? 'experience' : dc != null && dc >= 7 ? 'meal' : 'founder'});
    }
    // 6 Realistic capacity: waking time left, minus the shift, the commute and an hour and a half for meals and getting ready
    const bedM = o.night && o.night.bedMin != null ? o.night.bedMin : 23 * 60;
    const from = Math.max(now, 7 * 60), bedAbs = bedM < 300 ? bedM + 1440 : bedM;
    let free = bedAbs - from;
    if (st != null) free -= Math.max(0, Math.min(en, bedAbs) - Math.max(st - commute, from)) + (now < en ? commute : 0);
    free = Math.max(0, Math.round((free - (free > 240 ? 90 : 30)) / 30) / 2);   // meals and getting ready
    const tired = o.sleepLast != null && o.sleepLast < 6.5;
    // v198: only shown when it's a warning; the free-time row below already says when there's room
    if (hard || tired || free < 2) rows.push({k: 'capacity', title: 'Realistic', text: hard ? 'Today is for the minimum.' : 'About ' + free + ' h of your own time left' + (tired ? ', after a ' + o.sleepLast + '-hour night: the three, nothing more.' : free < 2 ? ': enough for one thing, done properly.' : free < 4 ? ': the three, then stop.' : ': room for the three and something you enjoy.'), hours: free});
    // Work this week (employment and projected earnings; the gross is an estimate until the cheque lands)
    // v198: no Work row: today's shift is in What matters and the plan, the week's earnings are on Money
    // When you can relax: after the last thing still open, until wind-down
    {
      const wind = o.night && o.night.bedMin != null ? (o.night.bedMin < 300 ? o.night.bedMin + 1440 : o.night.bedMin) - 45 : 22 * 60 + 15;
      const times = open.map((c) => clockMin(c.at)).filter((m) => m != null);
      let from = times.length ? Math.max(Math.max(...times) + 60, now) : null;
      if (st != null && en != null && now < en) from = Math.max(from || 0, en + commute + 15);
      // A shift still to come today: the free time that matters is the gap before it
      const pre = times.filter((m) => st != null && m < st), ga = Math.max(now, pre.length ? Math.max(...pre) + 60 : now), gb = st != null ? st - commute - 30 : null;
      const beforeWork = !hard && st != null && now < st ? (gb - ga >= 30 ? 'Before work: about ' + min2clock(ga) + ' to ' + min2clock(gb) + (open.length ? ', once the list is done.' : '.') : 'Not much today: work fills the evening. Rest counts after it.') : null;
      const text = hard ? 'All evening. Rest is the plan today.' : beforeWork ? beforeWork
        : !open.length && cm.length ? 'Now. Today’s list is done; the rest of the day is yours until wind-down at ' + min2clock(wind) + '.'
        : from != null && from < wind ? 'From about ' + min2clock(from) + ' until wind-down at ' + min2clock(wind) + ', once the list is done.'
        : open.length ? 'Once the ' + open.length + (open.length === 1 ? ' thing' : ' things') + ' left are done.' : null;
      if (text) rows.push({k: 'relax', title: 'Free time', text});
    }
    // Screen time against his own target (only when he set one and logged yesterday)
    const overScreen = o.screenTarget && o.screenYesterday != null && o.screenYesterday > o.screenTarget ? o.screenYesterday - o.screenTarget : 0;
    // 7 What not to do
    const no = [];
    if (hard) no.push('Catching up. Not today.');
    if (tired || (o.night && o.night.short)) no.push('Hard training: mobility at most');
    if (o.lateEcon && !hard) no.push('New projects or founder research before one late Economics task is done');
    if (!hard && st != null && free < 3) no.push('Extra plans: work and the three are the day');
    if (overScreen && !no.some((x) => /Scrolling/.test(x))) no.push('Scrolling on autopilot: yesterday was ' + overScreen + ' min over your target');
    if (no.length) rows.push({k: 'not', title: 'Not today', items: no.slice(0, 3), act: overScreen ? 'instead' : null});
    if (o.coach) rows.push({k: 'coach', title: 'Try', text: o.coach.text, act: o.coach.act || null});
    if (o.priorities && o.priorities.length) rows.push({k: 'week', title: 'This week', items: o.priorities.slice(0, 3), act: 'review'});
    return {rows, free};
  }

  // ---------- Experiences: what fits the coming week (v152) ----------
  // places: [{id, name, slots?: [{dow: [0-6], at: 'HH:MM', min}], window?: {from, to, dows?}, season?: [from, to],
  //   social: 1-3, rec: bool, cost: 0|1, energy: 1-3, outdoor: bool, tags: []}]. A place with neither slots nor a window
  // has no known time: it's offered as "this week, check times". Shifts block their time plus the commute and 30 minutes.
  function pickExperiences(o) {
    const out = [], log = o.log || [], nowM = o.nowMin || 0, commute = o.commute || 0, want = o.want || 'any';
    const no = new Set(log.filter((x) => x.again === false).map((x) => x.id)), again = new Set(log.filter((x) => x.again === true).map((x) => x.id));
    const tried = new Set(log.map((x) => x.id));
    const taste = {};   // what he's enjoyed, by tag: average enjoyment minus the middle
    log.forEach((x) => { const p = (o.places || []).find((q) => q.id === x.id); if (!p || !x.enjoyed) return; (p.tags || []).forEach((t) => { const a = taste[t] = taste[t] || {n: 0, s: 0}; a.n++; a.s += x.enjoyed - 2.5; }); });
    const busy = (date) => (o.shifts || []).filter((x) => !x.extra && x.start_time && x.end_time).flatMap((x) => {
      const st = hm2min(x.start_time), en0 = hm2min(x.end_time), en = en0 <= st ? en0 + 1440 : en0, off = Math.round((parse(x.date) - parse(date)) / 864e5) * 1440;
      return [[st + off - commute - 30, en + off + commute + 30]];
    });
    const free = (date, a, b) => busy(date).every(([x, y]) => b <= x || a >= y);
    for (let i = 0; i < (o.days || 7); i++) {
      const d = parse(o.today); d.setDate(d.getDate() + i); const date = ymd(d), dow = d.getDay();
      (o.places || []).forEach((p) => {
        if (no.has(p.id) || (p.season && (date < p.season[0] || date > p.season[1]))) return;
        const add = (at, min, exact) => {
          if (i === 0 && at != null && at < nowM + 30) return;
          if (at != null && !free(date, at, at + min)) return;
          if (at == null && busy(date).length && (o.days || 7) > 1) return;   // unknown time: only on days without a shift
          const why = [];
          let sc = 0;
          if (want === 'social') sc += p.social * 1.5; else if (want === 'solo') sc += (4 - p.social) * 1.5; else sc += p.social * 0.5;
          if (p.rec && want !== 'solo') { sc += 2; why.push('recurring: the same faces each time'); }
          if (again.has(p.id)) { sc += 2; why.push('you said you’d go again'); } else if (!tried.has(p.id)) { sc += 1; why.push('new to you'); }
          (p.tags || []).forEach((t) => { if (taste[t] && taste[t].n) sc += taste[t].s / taste[t].n; });
          if (o.energy != null && o.energy <= 2 && p.energy >= 3) { sc -= 3; why.push('heavy for a low-energy day'); }
          if (p.far) { sc -= 1; why.push('needs a ride'); }
          if (p.cost && !o.budget) { sc -= 1; why.push('costs money: no fun budget set'); }
          if (p.outdoor && o.wxBad && o.wxBad[date]) { sc -= 2; why.push('forecast: ' + o.wxBad[date]); }
          if (!exact) sc -= 1.5;
          sc -= i * 0.15;
          out.push({id: p.id, name: p.name, date, at: at == null ? null : min2clock(at), exact: !!exact, score: Math.round(sc * 10) / 10, why});
        };
        if (p.slots) p.slots.forEach((sl) => { if (sl.dow.includes(dow)) add(hm2min(sl.at), sl.min || 60, true); });
        else if (p.window) {
          if (p.window.dows && !p.window.dows.includes(dow)) return;
          const len = p.window.min || 90;
          for (let m = Math.max(p.window.from, i === 0 ? Math.ceil((nowM + 30) / 30) * 30 : 0); m + len <= p.window.to; m += 30) if (free(date, m, m + len)) { add(m, len, false); break; }
        } else if (i < 7 && dow === (parse(o.today).getDay() + 1) % 7) add(null, 60, false);   // no known times: offered once
      });
    }
    // Best occurrence per place, then the best places
    const best = {};
    out.forEach((x) => { if (!best[x.id] || x.score > best[x.id].score) best[x.id] = x; });
    const interests = Object.entries(taste).filter(([, a]) => a.n >= 1).map(([t, a]) => ({tag: t, n: a.n, avg: Math.round((a.s / a.n + 2.5) * 10) / 10})).sort((a, b) => b.avg - a.avg);
    return {picks: Object.values(best).sort((a, b) => b.score - a.score).slice(0, o.limit || 4), interests};
  }

  // ---------- Training records (v155) ----------
  // Estimated one-rep max (Epley), only for sets of 1–12 reps with a weight; used to compare sets, not as a max to test
  const e1rm = (lb, reps) => (lb > 0 && reps > 0 && reps <= 12 ? Math.round(lb * (1 + reps / 30)) : 0);
  // Best set per exercise across strength sessions: by estimated max, plus the heaviest weight and the most reps at it
  function prs(logs) {
    const out = {};
    (logs || []).filter((w) => w.kind === 'strength').slice().sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((w) => (w.exercises || []).forEach((ex) => (ex.sets || []).forEach((st) => {
      const e = e1rm(+st.lb, +st.reps), o = out[ex.name] = out[ex.name] || {name: ex.name, e1: 0, lb: 0, reps: 0, date: null, sessions: 0, last: null};
      if (e > o.e1) Object.assign(o, {e1: e, lb: +st.lb, reps: +st.reps, date: w.date});
    })));
    (logs || []).filter((w) => w.kind === 'strength').forEach((w) => (w.exercises || []).forEach((ex) => { const o = out[ex.name]; if (o) { o.sessions++; if (!o.last || w.date > o.last) o.last = w.date; } }));
    return out;
  }
  // Which sets in a new session beat the record from before it
  function newPrs(prevLogs, exercises) {
    const best = prs(prevLogs), hit = [];
    (exercises || []).forEach((ex) => { const top = (ex.sets || []).reduce((m, st) => Math.max(m, e1rm(+st.lb, +st.reps)), 0); const was = best[ex.name] ? best[ex.name].e1 : 0; if (top && was && top > was) hit.push({name: ex.name, e1: top, was}); });
    return hit;
  }
  // Top-set estimated max per session for one exercise, oldest first (the strength line)
  function liftTrend(logs, name) {
    return (logs || []).filter((w) => w.kind === 'strength').map((w) => { const ex = (w.exercises || []).find((e) => e.name === name); const top = ex ? (ex.sets || []).reduce((m, st) => Math.max(m, e1rm(+st.lb, +st.reps)), 0) : 0; return top ? {date: w.date, e1: top} : null; }).filter(Boolean).sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  // Rest from the program's text: '3 min' 180, '2–3 min' 150, '90 s' 90
  function restSec(t) { const m = /(\d+)(?:\s*[–-]\s*(\d+))?\s*(min|s)/.exec(t || ''); if (!m) return 90; const a = +m[1], b = m[2] ? +m[2] : a; return Math.round((a + b) / 2 * (m[3] === 'min' ? 60 : 1)); }

  // ---------- Coaching that adapts (v157) ----------
  // Off until there's enough to go on: at least 7 checked-in days in the last 14. Then, when the same commitment was
  // missed 3+ times (work clashes don't count), it suggests a different approach instead of a louder reminder.
  // Returns {ready, reported, text?, act?, area?}.
  function coach(o) {
    const t = o.today, from = (() => { const d = parse(t); d.setDate(d.getDate() - 14); return ymd(d); })();
    const days = (o.days || []).filter((d) => d.date >= from && d.date < t && (d.debrief_at || (d.commitments || []).some((c) => c.status)));
    if (days.length < 7) return {ready: false, reported: days.length};
    const shiftDays = new Set((o.shifts || []).filter((s) => !s.extra).map((s) => s.date));
    const miss = (area) => days.filter((d) => (d.commitments || []).some((c) => c.area === area && c.status === 'missed'));
    const onShift = (list) => list.filter((d) => shiftDays.has(d.date)).length;
    const pick = [['econ', 'study'], ['body', 'workout'], ['food', 'meal']].map(([a, act]) => ({a, act, m: miss(a)})).filter((x) => x.m.length >= 3).sort((x, y) => y.m.length - x.m.length)[0];
    if (pick) {
      const sh = onShift(pick.m) >= Math.ceil(pick.m.length / 2), n = pick.m.length;
      const text = {
        econ: sh ? 'Economics was missed ' + n + ' times in two weeks, mostly on shift days. Do it before work on those days: 20 minutes, then stop.' : 'Economics was missed ' + n + ' times in two weeks. Make the block smaller and earlier: 20 minutes right after waking, before the phone.',
        body: sh ? 'Training was missed ' + n + ' times, mostly on shift days. On shift days, plan mobility only; lift on days off.' : 'Training was missed ' + n + ' times. Pick a fixed time on your next day off and treat it like a shift.',
        food: sh ? 'Meals slipped ' + n + ' times, mostly on shift days. Cook one batch on your day off so shift days are grab and go.' : 'Meals slipped ' + n + ' times. Choose tomorrow’s food tonight instead of deciding when hungry.'
      }[pick.a];
      return {ready: true, reported: days.length, text, act: pick.act, area: pick.a,
        observation: {econ: 'Economics', body: 'Training', food: 'Meals'}[pick.a] + ' missed ' + n + ' times in the last 14 days' + (sh ? ', mostly on shift days' : ''),
        evidence: n + ' misses out of ' + days.length + ' checked-in days (work clashes not counted). A short stretch: a trial, not a pattern.',
        change: text.replace(/^[^.]*\.\s*/, '')};
    }
    const sc = (o.days || []).filter((d) => d.date >= from && d.screen_social_min != null).slice(-7);
    if (o.screenTarget && sc.length >= 5 && sc.filter((d) => d.screen_social_min > o.screenTarget).length >= 4) return {ready: true, reported: days.length, text: 'Screen time went over your target on ' + sc.filter((d) => d.screen_social_min > o.screenTarget).length + ' of the last ' + sc.length + ' days. Change the setting, not the willpower: phone charging outside the bedroom tonight.', act: 'instead', area: 'screen'};
    return {ready: true, reported: days.length};
  }

  // ---------- Independent income, honestly (v158) ----------
  // Revenue isn't independence. Per month: revenue − business costs = profit; a set-aside for tax (his own rate, an
  // estimate) comes off profit; what's left is income he could actually live on. Sustained = average of the last 3
  // full-or-current months; stability = how many of the last 6 months had any. Compared with the job's take-home.
  function independence(o) {
    const t = o.today, mk = (d) => d.slice(0, 7), months = [];
    for (let i = 5; i >= 0; i--) { const d = parse(t); d.setDate(1); d.setMonth(d.getMonth() - i); months.push(ymd(d).slice(0, 7)); }
    const rate = Math.max(0, Math.min(60, o.taxRate == null ? 25 : +o.taxRate)) / 100;
    const rows = months.map((m) => {
      const rev = (o.revenue || []).filter((x) => x.date && mk(x.date) === m).reduce((a, x) => a + (+x.amount || 0), 0);
      const cost = (o.costs || []).filter((x) => x.date && mk(x.date) === m).reduce((a, x) => a + (+x.amount || 0), 0);
      const profit = rev - cost, tax = profit > 0 ? Math.round(profit * rate) : 0;
      return {m, rev, cost, profit, tax, avail: profit - tax};
    });
    const last3 = rows.slice(-3), avg3 = Math.round(last3.reduce((a, r) => a + r.avail, 0) / 3);
    const positive = rows.filter((r) => r.avail > 0).length;
    const stability = positive === 0 ? 'none' : positive >= 6 ? 'steady' : positive >= 3 && last3.every((r) => r.avail > 0) ? 'building' : 'irregular';
    return {months: rows, avg3, positive, stability, share: o.jobMonthly ? Math.max(0, Math.round(avg3 / o.jobMonthly * 100)) : null, rate: Math.round(rate * 100)};
  }
  // ---------- Opportunity check (v158) ----------
  // Weighs one idea against his situation. Demand comes only from his own logged conversations and commitments,
  // never from an assumption; revenue potential is his own price × customers, labelled as an estimate.
  function opportunity(o) {
    const f = [], add = (k, label, v, why) => f.push({k, label, v, why});   // v: 2 strong, 1 some, 0 weak, null unknown
    add('skills', 'Your skills', o.skills === 'yes' ? 2 : o.skills === 'some' ? 1 : o.skills === 'no' ? 0 : null, o.skills === 'no' ? 'You’d have to learn the core skill first.' : '');
    const conv = o.conversations || 0, com = o.commitments || 0;
    add('demand', 'Real demand', com > 0 ? 2 : conv >= 3 ? 1 : 0, com > 0 ? com + ' commitment' + (com > 1 ? 's' : '') + ' logged.' : conv + ' conversation' + (conv === 1 ? '' : 's') + ' logged, no commitment yet.');
    const cost = o.cost == null || o.cost === '' ? null : +o.cost;
    add('money', 'Money to start', cost == null ? null : cost <= 100 ? 2 : o.savings != null && cost <= o.savings * 0.1 ? 1 : 0, cost == null ? '' : '$' + cost + ' to start' + (o.savings != null ? ' (savings about $' + Math.round(o.savings) + ')' : '') + '.');
    const hrs = o.hours == null || o.hours === '' ? null : +o.hours, have = o.hoursFree || null;
    add('time', 'Your time', hrs == null ? null : have == null ? (hrs <= 5 ? 1 : 0) : hrs <= have ? 2 : hrs <= have * 2 ? 1 : 0, hrs == null ? '' : hrs + ' h a week needed' + (have ? ' (about ' + have + ' h free)' : '') + '.');
    add('remote', 'Works if you move', o.remote === 'yes' ? 2 : o.remote === 'partly' ? 1 : o.remote === 'no' ? 0 : null, o.mobile && o.remote === 'no' ? 'Tied to here: it ends when you move.' : '');
    add('complexity', 'Simple to start', o.complexity === 'low' ? 2 : o.complexity === 'med' ? 1 : o.complexity === 'high' ? 0 : null, '');
    add('interest', 'Technology / systems', o.tech === true ? 2 : o.tech === false ? 1 : null, '');
    const monthly = o.price && o.customers ? Math.round(+o.price * +o.customers) : null;
    add('revenue', 'Revenue potential', monthly == null ? null : o.jobMonthly && monthly >= o.jobMonthly ? 2 : monthly >= 500 ? 1 : 0, monthly == null ? '' : '$' + monthly + ' a month at your own price and customer guess (estimate).');
    const known = f.filter((x) => x.v != null), score = known.length ? Math.round(known.reduce((a, x) => a + x.v, 0) / (known.length * 2) * 100) : null;
    const unknown = f.filter((x) => x.v == null).map((x) => x.label);
    const weakest = known.filter((x) => x.v === 0).map((x) => x.k);
    const NEXT = {demand: conv < 3 ? 'Talk to ' + (3 - conv) + ' more people who have the problem. Ask about the last time it happened.' : 'Ask one of them for a small commitment: a deposit or a pre-order.',
      skills: 'Do one small version for free or cheap to find out what you’d need to learn.', money: 'Find a version you could start for under $100.',
      time: 'Shrink it to something that fits your free hours, or wait for a quieter month.', remote: 'Decide whether it’s worth doing only until you move, or find a version that works online.',
      complexity: 'Cut it down to the smallest thing someone would pay for.', revenue: 'Check the price: ask 3 people what they pay now for the problem.'};
    const next = weakest.includes('demand') || !known.some((x) => x.k === 'demand' && x.v === 2) ? NEXT.demand : weakest.length ? NEXT[weakest[0]] : 'Strong on paper. The proof is a payment: ask for one.';
    return {factors: f, score, unknown, weakest, next, monthly};
  }

  // ---------- What an activity actually completes (v162) ----------
  // An activity is evidence for a commitment, not a tick: one cooked meal isn't "three meals", one Economics task isn't
  // "Unit 2 + Response 4", mobility isn't an Upper A unless he accepts the swap. Returns the commitment's new fields,
  // {offer} when the evidence is a substitute he has to approve, or null when nothing changes.
  function econNeed(text) {
    const m = /(\d+)\s+(tasks|lessons|assignments|responses)/i.exec(text || ''); if (m) return +m[1];
    const body = String(text || '').replace(/^.*?·\s*/, '');
    return /\d+\s*min|next lesson|one small step/i.test(body) ? 1 : Math.max(1, body.split(/\s\+\s|,\s| and /).filter((x) => x.trim()).length);
  }
  function applyEvidence(c, ev) {
    if (!c || c.status === 'done') return null;
    const t = String(c.text || '');
    if (ev.area === 'body') {
      const accept = [];
      if (/\b(Upper|Lower) [AB]\b|strength|lift/i.test(t)) accept.push('strength');
      if (/\brun\b|cardio/i.test(t)) accept.push('cardio');
      if (/mobility|stretch/i.test(t)) accept.push('mobility');
      if (!accept.length || /gym, run or walk|\bmove\b/i.test(t)) return {status: 'done', offer: null};
      return accept.includes(ev.kind) ? {status: 'done', offer: null} : {offer: {kind: ev.kind}};
    }
    if (ev.area === 'food') {
      const multi = /three|\b3\b|breakfast|lunch|pack|meals/i.test(t);
      return multi ? (c.status === 'partly' ? null : {status: 'partly'}) : {status: 'done'};
    }
    if (ev.area === 'econ') {
      const need = econNeed(t), prog = (c.prog || 0) + 1;
      return {prog, status: prog >= need ? 'done' : 'partly'};
    }
    return {status: 'done'};
  }
  // ---------- Recovery, in context (v162) ----------
  // Sleep safeguards first (unchanged), then energy, recent training, accumulated short nights and a long physical
  // shift. Returns {level: normal | lighter | mobility | rest, why}. Each rule says what it's based on.
  function recoveryAdjust(o) {
    const recent = (o.strengthDates || []).filter((d) => d < o.today && d >= addD(o.today, -4)).sort();
    if (o.shortAhead) return {level: 'mobility', why: 'short night ahead'};
    if (o.sleepLast != null && o.sleepLast < 6) return {level: 'mobility', why: 'slept ' + o.sleepLast + ' h'};
    if ((o.shortNights || 0) >= 3) return {level: 'mobility', why: o.shortNights + ' short nights in the last 4'};
    if (recent.includes(addD(o.today, -1)) && recent.includes(addD(o.today, -2))) return {level: 'rest', why: 'lifted the last two days'};
    if (recent.length >= 3) return {level: 'lighter', why: recent.length + ' sessions in 4 days'};
    if (o.energy != null && o.energy <= 2) return {level: 'lighter', why: 'energy ' + o.energy + ' of 5 last night'};
    if (o.shiftYesterday != null && o.shiftYesterday >= 9) return {level: 'lighter', why: 'long shift yesterday'};
    return {level: 'normal', why: ''};
  }
  // ---------- Coaching experiments (v162) ----------
  // A trial of one change for one area. Compares the miss rate in the 14 days before it started with the days since
  // (work clashes excluded). Says "too early" or "not enough check-ins" instead of a verdict when samples are small.
  function experimentResult(x, days, today) {
    const end = addD(x.start, x.days || 14), upto = today < end ? today : end;
    const rate = (from, to) => { let n = 0, m = 0; (days || []).forEach((d) => { if (d.date < from || d.date >= to) return; (d.commitments || []).forEach((c) => { if (c.area !== x.area || !['done', 'partly', 'missed'].includes(c.status)) return; n++; if (c.status === 'missed') m++; }); }); return {n, missed: m, rate: n ? m / n : null}; };
    const before = rate(addD(x.start, -14), x.start), during = rate(x.start, upto);
    const over = today >= end, enough = before.n >= 5 && during.n >= 5;
    let change = 'unclear';
    if (enough) change = during.rate < before.rate - 0.15 ? 'better' : during.rate > before.rate + 0.15 ? 'worse' : 'same';
    return {before, during, over, enough, change, daysLeft: Math.max(0, Math.round((parse(end) - parse(today)) / 864e5)), day: Math.min(x.days || 14, Math.round((parse(today) - parse(x.start)) / 864e5) + 1)};
  }

  // v163: one principle a day, the same all day (counted from the date itself, so every device agrees)
  // ── School pace (v169): what finishing by a target date takes, against what the last two weeks actually did ──
  // left: open tasks; doneDates: 'YYYY-MM-DD...' of finished tasks; target/today: 'YYYY-MM-DD'. Pure.
  function studyPace(left, doneDates, target, today) {
    const day = 864e5, t0 = parse(today), days = Math.max(0, Math.round((parse(target) - t0) / day));
    const from = ymd(new Date(t0.getTime() - 14 * day));
    const recent = (doneDates || []).filter((d) => d && String(d).slice(0, 10) > from && String(d).slice(0, 10) <= today).length;
    const weeks = days / 7, need = left <= 0 ? 0 : weeks > 0 ? Math.ceil(left / weeks) : Infinity, perWeek = recent / 2;
    const finish = perWeek > 0 ? ymd(new Date(t0.getTime() + Math.ceil(left / perWeek * 7) * day)) : null;
    return {left, days, need, recent, perWeek, finish, ok: left <= 0 || (need !== Infinity && perWeek >= need)};
  }

  // ── Company economics (v169): revenue → profit → your share → paid out vs kept in the company. Illustrative, before personal tax ──
  // revenue a year; margin = after-tax net margin of the company; own = your ownership share; dist = share of profit paid out.
  function bizEcon(o) {
    const revenue = Math.max(0, +o.revenue || 0), margin = +o.margin || 0, own = Math.min(1, Math.max(0, +o.own || 0)), dist = Math.min(1, Math.max(0, +o.dist || 0));
    const profit = revenue * margin, yours = profit * own;
    return {revenue, profit, yours, toYou: yours * dist, keptCo: profit * (1 - dist), keptYours: yours * (1 - dist),
      value: Math.max(0, yours) * Math.max(0, +o.multiple || 0)};
  }

  // ── Three kinds of freedom (v169), all against one yearly lifestyle cost ──
  // income: recurring income after personal tax covers the lifestyle. capital: the portfolio alone, at a withdrawal rate, covers it.
  // operational: the companies run without you (a yes/no he sets from the Founder owner path, never computed from money).
  function freedoms(o) {
    const life = Math.max(0, +o.lifestyle || 0), inc = Math.max(0, +o.incomeAfterTax || 0), port = Math.max(0, +o.portfolio || 0), wr = +o.wr || 0.04;
    const cover = (v) => (life ? v / life : v > 0 ? Infinity : 1);
    return {
      income: {have: inc, cover: cover(inc), ok: inc >= life},
      capital: {have: port * wr, need: life / wr, cover: cover(port * wr), ok: port * wr >= life},
      operational: {ok: !!o.opsFree},
    };
  }

  // ── Net worth vs what you can spend (v169). Business equity already includes the cash a company keeps: retained profit is not added again ──
  function worth(o) {
    const n = (k) => Math.max(0, +o[k] || 0);
    const liquid = n('cash') + n('portfolio'), locked = n('equity') + n('realEstate') + n('other');
    return {liquid, locked, debts: n('liabilities'), total: liquid + locked - n('liabilities')};
  }

  function principleOfDay(list, date) {
    const L = (list || []).filter(Boolean); if (!L.length) return null;
    const n = Math.round(parse(date).getTime() / 864e5); return L[((n % L.length) + L.length) % L.length];
  }
  // v163: the owner path. Founder stages 0–4 build the first company, 5–6 grow it to replace the job;

  // ---------- Level Up (v179): his life as a game, scored only from his own records ----------
  // XP per real thing done; small losses for missed commitments and going over his own screen target.
  // Never below the start of the highest level reached: a bad day can sting, it can't take a level away.
  const XP = {phoneHour: 5, phoneCap: 6, outdoor: 20, jackpot: 50, privateDay: 15, privateSlip: -30, sauna: 5, hottub: 2, cold: 5, readMin: 1, readPage: 2, readCap: 40, meditate: 10, journal: 10, pound: 25, walk: 10, skin: 10, sleepScore: 20, comeback: 50, combo: 0.1, comboMax: 5, eventMult: 1, bounty: 150, coop: 150, hard: 50, green: 50, red: 20, meal: 10, mealCap: 50, quickGym: 50, whoop: 10, goal: 200, boss: 150, strength: 50, cardio: 30, mobility: 15, boxMin: 2, boxCap: 60, econ: 30, cooked: 20, frenchMin: 1, frenchCap: 40, experience: 25, checkin: 10, done: 10, partly: 5, missed: -5, sleep: 15, screenOk: 15, screenOver: -10, shift: 20, evidence: 25, quests: 30, weekly: 100};
  const RANKS = [[1, 'Rookie'], [3, 'Grinder'], [5, 'Contender'], [8, 'Starter'], [12, 'Veteran'], [16, 'All-Star'], [20, 'Captain'], [25, 'Legend'], [30, 'Hall of Famer']];
  const lvStart = (L) => 75 * (L - 1) * L; // level 2 at 150, 3 at 450, 4 at 900, 10 at 6,750
  function levelOf(xp) {
    let L = 1; while (lvStart(L + 1) <= xp) L++;
    const from = lvStart(L), to = lvStart(L + 1), rank = RANKS.filter((r) => r[0] <= L).pop()[1];
    return {level: L, rank, from, to, into: xp - from, need: to - from, pct: (xp - from) / (to - from)};
  }
  // Nine skills, each levelled on its own (a third of the main curve: skill level 2 at 50 XP)
  const SKILLS = [['strength', 'Strength'], ['endurance', 'Endurance'], ['boxing', 'Boxing'], ['smarts', 'Smarts'], ['mind', 'Mind'], ['french', 'French'], ['health', 'Health'], ['discipline', 'Discipline'], ['social', 'Social'], ['hustle', 'Hustle']];
  const skStart = (L) => 25 * (L - 1) * L;
  function skillOf(xp) { let L = 1; while (skStart(L + 1) <= xp) L++; const from = skStart(L), to = skStart(L + 1); return {level: L, xp, pct: (xp - from) / (to - from), to}; }
  // Boxing rank by total minutes boxed
  const BOX_RANKS = [[0, 'Rookie'], [60, 'Amateur'], [300, 'Golden Gloves'], [900, 'Contender'], [2000, 'Pro'], [4000, 'Champion']];
  function boxRank(min) { let i = 0; BOX_RANKS.forEach((r, k) => { if (min >= r[0]) i = k; }); const nx = BOX_RANKS[i + 1]; return {rank: BOX_RANKS[i][1], tier: i, min, next: nx ? {rank: nx[1], min: nx[0]} : null}; }
  // Weekly challenges: each one done in a Monday–Sunday week is +100, dated the day it was reached
  const WEEKLY = [['lifts', '4 lifts', 4], ['cardio', '2 runs or boxing sessions', 2], ['checkins', '5 check-ins', 5], ['french', '60 min of French', 60], ['sauna', '4 saunas', 4, 30]];

  // Personal goals (v181): his own targets. Reached = the first record on or after the day he set it; +200 XP.
  const paceTxt = (sec) => Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0') + ' /km';
  function targetStatus(t, o) {
    const from = t.created || '0000', W = (o.workouts || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const first = (list) => (list.find((x) => x.ok && x.date >= from) || {}).date || null;
    if (t.type === 'lift') {
      const L = LIFT_STD.find((x) => x[1] === t.lift) || [t.lift]; const rows = W.filter((w) => w.kind === 'strength').map((w) => { const ex = (w.exercises || []).find((e) => e.name === L[0]); const top = ex ? (ex.sets || []).reduce((m, st) => Math.max(m, e1rm(+st.lb, +st.reps)), 0) : 0; return {date: w.date, v: top, ok: top >= +t.lb}; });
      const have = Math.round(rows.reduce((m, r) => Math.max(m, r.v), 0));
      return {label: t.lift + ' ' + t.lb + ' lb (est. max)', have: have + ' lb', pct: Math.min(1, have / +t.lb), date: first(rows), skill: 'strength'};
    }
    if (t.type === 'pace') {
      const rows = W.filter((w) => w.kind === 'cardio' && +w.km >= (+t.km || 1) && +w.minutes).map((w) => { const p = +w.minutes * 60 / +w.km; return {date: w.date, v: p, ok: p <= +t.sec}; });
      const best = rows.length ? Math.min(...rows.map((r) => r.v)) : null;
      return {label: paceTxt(+t.sec) + ' over ' + (+t.km || 1) + ' km', have: best ? paceTxt(best) : '—', pct: best ? Math.min(1, +t.sec / best) : 0, date: first(rows), skill: 'endurance'};
    }
    if (t.type === 'distance') {
      const rows = W.filter((w) => w.kind === 'cardio' && +w.km).map((w) => ({date: w.date, v: +w.km, ok: +w.km >= +t.km}));
      const best = rows.reduce((m, r) => Math.max(m, r.v), 0);
      return {label: 'Run ' + t.km + ' km', have: best ? best + ' km' : '—', pct: Math.min(1, best / +t.km), date: first(rows), skill: 'endurance'};
    }
    if (t.type === 'weight') {
      const rows = (o.days || []).filter((d) => d.weight_kg != null).sort((a, b) => (a.date < b.date ? -1 : 1)).map((d) => ({date: d.date, v: +d.weight_kg * 2.20462, ok: +d.weight_kg * 2.20462 >= +t.lb}));
      const last = rows.length ? rows[rows.length - 1].v : null, start = t.startLb || (rows.length ? rows[0].v : null);
      return {label: 'Weigh ' + t.lb + ' lb', have: last ? Math.round(last * 10) / 10 + ' lb' : '—', pct: last && start && +t.lb > start ? Math.max(0, Math.min(1, (last - start) / (+t.lb - start))) : last >= +t.lb ? 1 : 0, date: first(rows), skill: 'health'};
    }
    if (t.type === 'boxing') {
      let tot = 0; const rows = (o.boxing || []).slice().sort((a, b) => (a.d < b.d ? -1 : 1)).map((r) => { tot += +r.min || 0; return {date: r.d, ok: tot >= +t.min}; });
      return {label: 'Box ' + t.min + ' min in total', have: tot + ' min', pct: Math.min(1, tot / +t.min), date: first(rows), skill: 'boxing'};
    }
    return {label: t.what || 'Goal', have: t.done ? 'Done' : 'Not yet', pct: t.done ? 1 : 0, date: t.done || null, skill: 'discipline'};
  }

  // Run rank (v181): best pace over runs of 1 km or more. Rough tiers for recreational runners, men.
  const RUN_TIERS = [420, 375, 330, 300, 270, 240]; // seconds per km for Bronze … Champion
  function runRank(workouts) {
    const P = (workouts || []).filter((w) => w.kind === 'cardio' && +w.km >= 1 && +w.minutes).map((w) => +w.minutes * 60 / +w.km);
    if (!P.length) return {rank: 'Not run yet', tier: -1, have: null, next: null};
    const b = Math.min(...P); let t = -1; RUN_TIERS.forEach((sec, i) => { if (b <= sec) t = i; });
    return {rank: t < 0 ? 'Rookie' : TIERS[t], tier: t, have: paceTxt(b), next: t < RUN_TIERS.length - 1 ? {rank: TIERS[t + 1], pace: paceTxt(RUN_TIERS[t + 1])} : null};
  }

  // Quick log (v182): one sentence, typed or spoken, into entries. Plain rules, no AI and no server: anything it
  // can't read is left out and shown back to him before saving. Pounds for weight; minutes and km for the rest.
  function parseQuick(text) {
    const out = [], parts = String(text || '').toLowerCase().replace(/(\d)\s*k\b/g, '$1 km').split(/\.(?!\d)|[;!?\n]|,(?!\d)|\band then\b|\bthen\b|\balso\b|\band\b(?=\s+(?:i|ran|did|had|ate|boxed|lifted|went|weigh|my|whoop|strain|recovery|french|cooked|then))/);
    const num = (re, t) => { const m = re.exec(t); return m ? +m[1] : null; };
    const minOf = (t) => { if (/half an? hour/.test(t)) return 30; if (/\ban hour and a half\b/.test(t)) return 90; if (/\ban? hour\b/.test(t) && !/\d\s*(h|hr|hour)/.test(t)) return 60 + (num(/(\d+)\s*min/, t) || 0); const h = num(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/, t), m = num(/(\d+)\s*(?:min|mins|minute|minutes)\b/, t); return h || m ? Math.round((h || 0) * 60 + (m || 0)) : null; };
    parts.map((x) => x.trim()).filter(Boolean).forEach((t) => {
      const strain = num(/strain\D{0,12}(\d+(?:\.\d+)?)/, t), rec = num(/recovery\D{0,12}(\d+)/, t), wsl = num(/sleep (?:score|performance)\D{0,12}(\d+)/, t) ?? (/whoop/.test(t) ? num(/sleep\D{0,12}(\d+)\s*%/, t) : null);
      const rhr = num(/(?:resting heart rate|resting hr|rhr|heart rate)\D{0,12}(\d{2,3})/, t), hrv = num(/hrv\D{0,12}(\d{1,3})/, t);
      if ([strain, rec, wsl, rhr, hrv].some((v) => v != null)) { let w = out.find((x) => x.kind === 'whoop'); if (!w) { w = {kind: 'whoop', strain: null, recovery: null, sleep: null, rhr: null, hrv: null}; out.push(w); } [['strain', strain], ['recovery', rec], ['sleep', wsl], ['rhr', rhr], ['hrv', hrv]].forEach(([k, v]) => { if (v != null) w[k] = v; }); return; }
      if (/\b(weigh|weighed|weight)\b/.test(t)) { const lb = num(/(\d{2,3}(?:\.\d)?)\s*(?:lb|lbs|pounds)?/, t); if (lb) { out.push({kind: 'weight', lb: /kg|kilo/.test(t) ? Math.round(lb * 2.20462 * 10) / 10 : lb}); return; } }
      if (/\b(box|boxed|boxing|shadowbox\w*|bag|pads|sparr\w*|jab club)\b/.test(t)) { const m = minOf(t) || (num(/(\d+)\s*rounds?/, t) ? num(/(\d+)\s*rounds?/, t) * 3 : null); if (m) out.push({kind: 'boxing', min: m, type: /jab club/.test(t) ? 'Jab Club' : /bag/.test(t) ? 'Bag' : /pads/.test(t) ? 'Pads' : /sparr/.test(t) ? 'Sparring' : 'Shadowboxing'}); return; }
      if (/\b(ran|run|running|jog\w*)\b/.test(t)) { const km = num(/(\d+(?:\.\d+)?)\s*km/, t), m = minOf(t); if (m || km) out.push({kind: 'run', km, min: m}); return; }
      if (/\bfrench\b/.test(t)) { const m = minOf(t); if (m) out.push({kind: 'french', min: m, skill: /speak|talk|convers|call/.test(t) ? 'speak' : /read/.test(t) ? 'read' : /listen/.test(t) ? 'listen' : /writ/.test(t) ? 'write' : 'gram'}); return; }
      if (/\b(read|reading)\b/.test(t)) { const pages = num(/(\d+)\s*pages?/, t), m = minOf(t), bk = /\b(?:of|from)\s+(.+?)(?:\s+for\b|\s+\d|$)/.exec(t); if (pages || m) { out.push({kind: 'read', min: m, pages, book: bk ? bk[1].trim().slice(0, 60) : null}); return; } }
      if (/\b(meditat\w*|breathwork)\b/.test(t)) { out.push({kind: 'meditate', min: minOf(t) || 10}); return; }
      if (/\b(journal\w*|wrote in my journal)\b/.test(t)) { out.push({kind: 'journal'}); return; }
      if (/\b(gym|lift|lifted|lifting|workout|worked out|trained|upper|lower|chest|back day|leg day|legs)\b/.test(t)) { out.push({kind: 'gym', min: minOf(t)}); return; }
      if (/\b(skin\s?care|skincare|washed (my )?face|face wash|moisturi[sz]\w*|sunscreen|spf)\b/.test(t)) { out.push({kind: 'skin', am: /morning|\bam\b/.test(t), pm: /night|\bpm\b|evening/.test(t)}); return; }
      if (/\bphone\b/.test(t) && /\b(free|away|off|another room|other room|no phone)\b/.test(t)) { const m = minOf(t); if (m) { out.push({kind: 'phonefree', min: m}); return; } }
      if (/\bsauna\b/.test(t)) { out.push({kind: 'sauna', min: minOf(t)}); if (!/hot ?tub|cold/.test(t)) return; }
      if (/\bhot ?tub\b/.test(t)) { out.push({kind: 'hottub', min: minOf(t)}); if (!/cold/.test(t)) return; }
      if (/\b(cold plunge|ice bath|cold shower)\b/.test(t)) { out.push({kind: 'cold', min: minOf(t)}); return; }
      if (/\b(ski|skied|skiing|snowboard\w*|hike|hiked|hiking|snowshoe\w*)\b/.test(t)) { out.push({kind: 'outdoor', what: /ski/.test(t) ? 'Ski day' : /snowboard/.test(t) ? 'Snowboarding' : /snowshoe/.test(t) ? 'Snowshoeing' : 'Hike', min: minOf(t)}); return; }
      if (/\b(walk|walked|hike|hiked)\b/.test(t)) { out.push({kind: 'walk', min: minOf(t) || 20}); return; }
      if (/\b(skipp\w*|jump ?rope|rope)\b/.test(t)) { out.push({kind: 'rope', min: minOf(t) || 10}); return; }
      if (/\b(stretch\w*|mobility|yoga)\b/.test(t)) { out.push({kind: 'mobility', min: minOf(t)}); return; }
      const ate = /\b(ate|eat|eaten|had|drank|breakfast|lunch|dinner|snack|shake|meal)\b/.exec(t);
      if (ate) { const what = t.replace(/^(i\s+)?(just\s+)?(ate|had|drank|eaten)\s+/, '').trim(); if (what) out.push({kind: 'meal', what: what.slice(0, 120)}); }
    });
    return out;
  }
  function xpEvents(o) {
    const E = [], add = (date, xp, text, kind, skill) => { if (date && xp) E.push({date, xp, text, kind, skill}); };
    const upto = o.today || '9999';
    (o.workouts || []).forEach((w) => {
      if (w.kind === 'strength') add(w.date, XP.strength, 'Lifted' + (w.step ? ': ' + w.step : ''), 'body', 'strength');
      else if (w.kind === 'cardio') add(w.date, XP.cardio, 'Ran' + (w.minutes ? ' ' + w.minutes + ' min' : ''), 'body', 'endurance');
      else if (w.kind === 'mobility') add(w.date, XP.mobility, 'Mobility', 'body', 'endurance');
    });
    const rec = {}; (o.quick || []).filter((q) => ['sauna', 'hottub', 'cold'].includes(q.kind)).forEach((q) => { (rec[q.d] = rec[q.d] || new Set()).add(q.kind); });
    Object.keys(rec).forEach((d) => rec[d].forEach((k) => add(d, XP[k], k === 'sauna' ? 'Sauna' : k === 'hottub' ? 'Hot tub' : 'Cold plunge', 'health', 'health')));
    (o.quick || []).forEach((q) => { if (q.kind === 'walk') add(q.d, XP.walk, 'Walk ' + (q.min || 20) + ' min outside', 'outside', 'endurance'); if (q.kind === 'outdoor') add(q.d, XP.outdoor, (q.what || 'Day outside') + (q.min ? ' ' + q.min + ' min' : ''), 'outside', 'endurance'); });
    (o.quick || []).forEach((q) => { if (q.kind === 'rope') add(q.d, Math.min(40, (q.min || 10) * 2), 'Skipping rope ' + (q.min || 10) + ' min', 'body', 'endurance'); });
    const sk = {}; (o.skin || []).forEach((r) => { sk[r.d] = (sk[r.d] || 0) + 1; }); Object.keys(sk).forEach((d) => add(d, Math.min(2, sk[d]) * XP.skin, 'Skincare' + (sk[d] > 1 ? ' (morning and night)' : ''), 'health', 'health'));
    (o.quick || []).forEach((q) => { if (q.kind === 'gym') add(q.d, XP.quickGym, 'Gym session' + (q.min ? ' ' + q.min + ' min' : '') + ' (quick log)', 'body', 'strength'); else if (q.kind === 'mobility') add(q.d, XP.mobility, 'Mobility (quick log)', 'body', 'endurance'); });
    const rd = {}; (o.reads || []).forEach((r) => { const x = rd[r.d] = rd[r.d] || {xp: 0, min: 0, pages: 0, books: []}; x.xp += r.min ? r.min * XP.readMin : (r.pages || 0) * XP.readPage; x.min += +r.min || 0; x.pages += +r.pages || 0; if (r.book && !x.books.includes(r.book)) x.books.push(r.book); });
    Object.keys(rd).forEach((d) => { const x = rd[d]; add(d, Math.min(XP.readCap, Math.round(x.xp)), 'Read ' + [x.min && x.min + ' min', x.pages && x.pages + ' pages'].filter(Boolean).join(', ') + (x.books.length ? ' · ' + x.books.join(', ') : ''), 'brain', 'mind'); });
    const pf = {}; (o.phonefree || []).forEach((r) => { pf[r.d] = (pf[r.d] || 0) + (+r.min || 0); });
    Object.keys(pf).forEach((d) => { const h = Math.min(XP.phoneCap, Math.floor(pf[d] / 60)); if (h) add(d, h * XP.phoneHour, 'Phone away ' + h + ' h', 'phone', 'discipline'); });
    const slips = new Set(o.privateSlips || []);
    [...new Set(o.privateDays || [])].filter((d) => !slips.has(d)).forEach((d) => add(d, XP.privateDay, 'Private goal kept', 'discipline', 'discipline'));
    slips.forEach((d) => add(d, XP.privateSlip, 'Private goal: slipped', 'loss', 'discipline'));
    (o.mind || []).forEach((m) => add(m.d, m.kind === 'journal' ? XP.journal : XP.meditate, m.kind === 'journal' ? 'Journaled' : 'Meditated ' + (m.min || 10) + ' min', 'brain', 'mind'));
    const ml = {}; (o.meals || []).forEach((m) => { (ml[m.d] = ml[m.d] || []).push(m.what); });
    Object.keys(ml).forEach((d) => add(d, Math.min(XP.mealCap, ml[d].length * XP.meal), 'Ate ' + ml[d].length + ' logged meal' + (ml[d].length > 1 ? 's' : ''), 'health', 'health'));
    (o.whoop || []).forEach((w) => { add(w.d, XP.whoop, 'Whoop numbers in' + (w.recovery != null ? ' (recovery ' + w.recovery + '%)' : ''), 'discipline', 'health'); if (w.sleep != null && w.sleep >= 80) add(w.d, XP.sleepScore, 'Whoop sleep score ' + w.sleep + '%', 'health', 'health'); });
    const bx = {}; (o.boxing || []).forEach((r) => { const k = r.d; bx[k] = bx[k] || {m: 0, kinds: []}; bx[k].m += +r.min || 0; if (r.kind && !bx[k].kinds.includes(r.kind)) bx[k].kinds.push(r.kind); });
    Object.keys(bx).forEach((d) => add(d, Math.min(XP.boxCap, Math.round(bx[d].m * XP.boxMin)), 'Boxed ' + bx[d].m + ' min' + (bx[d].kinds.length ? ' (' + bx[d].kinds.join(', ') + ')' : ''), 'body', 'boxing'));
    (o.tasks || []).filter((t) => t.done && /^econ/i.test(t.unit || '')).forEach((t) => add(String(t.done_at || '').slice(0, 10), XP.econ, 'Economics: ' + (t.title || t.text || 'task done'), 'brain', 'smarts'));
    (o.cooked || []).forEach((c) => add(c.date, XP.cooked, 'Cooked a meal', 'health', 'health'));
    const fr = {}; (o.french || []).forEach((r) => { fr[r.d] = (fr[r.d] || 0) + (+r.m || 0); });
    Object.keys(fr).forEach((d) => add(d, Math.min(XP.frenchCap, Math.round(fr[d] * XP.frenchMin)), 'French ' + fr[d] + ' min', 'brain', 'french'));
    (o.explore || []).forEach((x) => add(x.date, XP.experience, (x.name || 'Something new'), 'social', 'social'));
    (o.shifts || []).filter((x) => x.date < upto || x.date === upto && o.now && x.end && o.now >= x.end).forEach((x) => add(x.date, XP.shift, 'Worked a shift', 'work', 'hustle'));
    (o.evidence || []).forEach((x) => add(x.date, XP.evidence, 'Business: ' + (x.text ? String(x.text).slice(0, 60) : x.kind || 'evidence'), 'work', 'hustle'));
    const pass = new Set(o.passes || []);
    pass.forEach((d) => add(d, 1, 'Day off: pass used', 'rest', 'health'));
    (o.days || []).filter((d) => d.date <= upto).forEach((d) => {
      const off = pass.has(d.date), cs = (d.commitments || []).filter((c) => c.status && !(off && c.status === 'missed'));
      if (d.debrief_at || cs.length) add(d.date, XP.checkin, 'Checked in', 'discipline', 'discipline');
      const n = (st) => cs.filter((c) => c.status === st).length;
      if (n('done')) add(d.date, n('done') * XP.done, n('done') + ' commitment' + (n('done') > 1 ? 's' : '') + ' done', 'discipline', 'discipline');
      if (n('partly')) add(d.date, n('partly') * XP.partly, n('partly') + ' partly done', 'discipline', 'discipline');
      if (n('missed')) add(d.date, n('missed') * XP.missed, n('missed') + ' missed', 'loss', 'discipline');
      const h = sleepHours(d.bed, d.wake); if (h != null && h >= 7.5) add(d.date, XP.sleep, 'Slept ' + h + ' h', 'health', 'health');
      const sc = d.screen_social_min != null ? +d.screen_social_min : d.screen_total_min != null ? +d.screen_total_min : null;
      if (o.target && sc != null && !(off && sc > o.target)) add(d.date, sc <= o.target ? XP.screenOk : XP.screenOver, sc <= o.target ? 'Phone under your limit' : 'Phone over your limit', sc <= o.target ? 'discipline' : 'loss', 'discipline');
    });
    (o.targets || []).forEach((t) => { const st = targetStatus(t, o); if (st.date) add(st.date, XP.goal, 'Goal reached: ' + st.label, 'goal', st.skill); });
    // Boss fights: beat your own record. A new best on a ranked lift, your longest run, your longest boxing session.
    bossWins(o).forEach((b) => add(b.date, XP.boss, 'Boss defeated: ' + b.text, 'boss', b.skill));
    // Daily quests: check in + move your body + train your brain, all on one day = bonus
    const byD = {}; E.forEach((e) => { (byD[e.date] = byD[e.date] || []).push(e); });
    Object.keys(byD).forEach((d) => { const q = dailyQuests(byD[d]); if (q.every((x) => x.done)) add(d, XP.quests, 'Daily quests cleared', 'bonus', 'discipline'); });
    // Weekly challenges
    const wk = {}; E.slice().sort((x, y) => (x.date < y.date ? -1 : 1)).forEach((e) => {
      const w = weekOf(e.date), c = wk[w] = wk[w] || {lifts: 0, cardio: 0, checkins: 0, french: 0, sauna: 0, hit: {}};
      if (e.skill === 'strength') c.lifts++;
      if (e.skill === 'boxing' || /^Ran/.test(e.text)) c.cardio++;
      if (e.text === 'Checked in') c.checkins++;
      if (/^Sauna/.test(e.text)) c.sauna++;
      if (e.skill === 'french') c.french += +(/(\d+) min/.exec(e.text) || [0, 0])[1];
      WEEKLY.forEach(([id, label, need, wxp]) => { if (!c.hit[id] && c[id] >= need) { c.hit[id] = e.date; add(e.date, wxp || XP.weekly, 'Weekly challenge: ' + label, 'bonus', id === 'lifts' ? 'strength' : id === 'cardio' ? 'endurance' : id === 'french' ? 'french' : id === 'sauna' ? 'health' : 'discipline'); } });
    });
    // Sleep boss: a Monday–Sunday week with 5+ nights logged averaging 8 h or more
    const wkN = {}; (o.days || []).forEach((d) => { const h = sleepHours(d.bed, d.wake); if (h != null) { const w = weekOf(d.date); (wkN[w] = wkN[w] || []).push([d.date, h]); } });
    Object.keys(wkN).forEach((w) => { const L = wkN[w].sort(); if (L.length >= 5) { const avg = L.reduce((t, x) => t + x[1], 0) / L.length; if (avg >= 8) add(L[L.length - 1][0], XP.boss, 'Boss defeated: Sleep boss (' + Math.round(avg * 10) / 10 + ' h a night)', 'boss', 'health'); } });
    // Gain season: each new pound above his first weigh-in (since tracking began) is +25, once per pound
    const wts = (o.days || []).filter((d) => d.weight_kg != null).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (wts.length) { const start = +wts[0].weight_kg * 2.20462; let best = Math.floor(start); wts.forEach((d) => { const lb = Math.floor(+d.weight_kg * 2.20462); if (lb > best) { add(d.date, (lb - best) * XP.pound, '+' + (lb - best) + ' lb on the scale (' + lb + ' lb)', 'health', 'health'); best = lb; } }); }
    layers(E, o, add);
    return E.filter((e) => e.date <= upto).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : y.xp - x.xp));
  }

  // Records to beat. Each entry: when it was beaten (only after a first record existed).
  function bossWins(o) {
    const out = [], best = {};
    const W = (o.workouts || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    W.forEach((w) => {
      if (w.kind === 'strength') (w.exercises || []).forEach((ex) => {
        const L = LIFT_STD.find((x) => x[0] === ex.name); if (!L) return;
        const top = (ex.sets || []).reduce((m, st) => Math.max(m, e1rm(+st.lb, +st.reps)), 0); if (!top) return;
        const k = 'lift:' + L[1]; if (best[k] && top > best[k] + 0.5) out.push({date: w.date, text: L[1] + ' record (' + Math.round(top) + ' lb est.)', skill: 'strength'});
        best[k] = Math.max(best[k] || 0, top);
      });
      if (w.kind === 'cardio' && +w.km >= 1 && +w.minutes) { const p = +w.minutes * 60 / +w.km; if (best.pace && p < best.pace - 1) out.push({date: w.date, text: 'Fastest pace (' + paceTxt(p) + ')', skill: 'endurance'}); best.pace = Math.min(best.pace || 1e9, p); }
      if (w.kind === 'cardio' && +w.minutes) { if (best.run && +w.minutes > best.run) out.push({date: w.date, text: 'Longest run (' + w.minutes + ' min)', skill: 'endurance'}); best.run = Math.max(best.run || 0, +w.minutes); }
    });
    const bx = {}; (o.boxing || []).forEach((r) => { bx[r.d] = (bx[r.d] || 0) + (+r.min || 0); });
    Object.keys(bx).sort().forEach((d) => { if (best.box && bx[d] > best.box) out.push({date: d, text: 'Longest boxing day (' + bx[d] + ' min)', skill: 'boxing'}); best.box = Math.max(best.box || 0, bx[d]); });
    return out;
  }
  // The bosses standing now: your current records, and what beats them
  function bosses(o) {
    const P = prs(o.workouts || []), B = [];
    LIFT_STD.forEach(([name, label]) => { const p = P[name]; if (p && p.e1) B.push({id: 'lift:' + label, name: label + ' record', record: Math.round(p.e1) + ' lb est. max', beat: 'Any set that beats ' + Math.round(p.e1) + ' lb estimated (e.g. ' + (Math.ceil((p.e1 + 1) / 1.1667 / 5) * 5) + ' lb × 5)', skill: 'strength'}); });
    const runs = (o.workouts || []).filter((w) => w.kind === 'cardio' && +w.minutes).map((w) => +w.minutes);
    const paces = (o.workouts || []).filter((w) => w.kind === 'cardio' && +w.km >= 1 && +w.minutes).map((w) => +w.minutes * 60 / +w.km);
    if (paces.length) B.push({id: 'pace', name: 'Fastest pace', record: paceTxt(Math.min(...paces)), beat: 'Run 1 km or more faster than ' + paceTxt(Math.min(...paces)), skill: 'endurance'});
    if (runs.length) B.push({id: 'run', name: 'Longest run', record: Math.max(...runs) + ' min', beat: 'Run ' + (Math.max(...runs) + 1) + ' min or more', skill: 'endurance'});
    const bx = {}; (o.boxing || []).forEach((r) => { bx[r.d] = (bx[r.d] || 0) + (+r.min || 0); });
    const bm = Object.values(bx); if (bm.length) B.push({id: 'box', name: 'Longest boxing day', record: Math.max(...bm) + ' min', beat: 'Box ' + (Math.max(...bm) + 1) + ' min in a day', skill: 'boxing'});
    return B;
  }
  // Coins: 1 for every 10 XP earned (losses don't take coins), minus what he spent in the shop
  function lootFor(e) { return 2 + hash('loot:' + e.date + e.text) % 4; } // 2–5 coins
  // Chest after a workout, run, boxing or rope session: about one in five, 1–3 coins, fixed by the entry itself
  function chestFor(e) { if (e.kind !== 'body') return 0; const h = hash('chest:' + e.date + e.text); return h % 5 === 0 ? 1 + (h >>> 4) % 3 : 0; }
  // Coins (v186, his rule): 1 for every completed thing, 2 for a training session, 3 for a big one (boss, goal,
  // weekly challenge, bounty, co-op, all daily quests). Losses never take coins. A normal good week ≈ 50 = a day off.
  function coinFor(e) {
    if (!(e.xp > 0) || e.kind === 'rest') return 0;
    if (e.kind === 'boss' || e.kind === 'goal' || /^Weekly (challenge|bounty)|^Co-op|^Daily quests|^Hard mode/.test(e.text)) return 3;
    if (/^Quest jackpot/.test(e.text)) return 15;
    if (e.kind === 'body' && /^Lifted|^Ran|^Boxed|^Gym session/.test(e.text)) return 2;
    if (e.kind === 'outside') return 2;
    if (e.kind === 'phone') return Math.round(e.xp / XP.phoneHour); // 1 coin an hour
    if (e.kind === 'bonus') return 0; // combos, comebacks, double XP: XP only
    return 1;
  }
  function coins(events, spent) {
    const loot = events.filter((e) => e.kind === 'boss').reduce((t, e) => t + lootFor(e), 0) + events.reduce((t, e) => t + chestFor(e), 0);
    const earned = events.reduce((t, e) => t + coinFor(e), 0) + loot, used = (spent || []).reduce((t, x) => t + (+x.coins || 0), 0);
    return {earned, used, left: earned - used, loot};
  }

  // Seasons (v180): Season 1 runs until 1 February 2027, then each calendar month is a season. Season tiers by XP
  // earned in the season, scaled to its length (a 30-day season: Bronze 500 … Champion 7,000). Finished seasons pay coins.
  const S1_END = '2027-02-01', SEASON_TIERS = [['Bronze', 500], ['Silver', 1200], ['Gold', 2200], ['Platinum', 3500], ['Diamond', 5000], ['Champion', 7000]];
  function seasonOf(d) {
    if (d < S1_END) return {n: 1, name: 'Season 1', from: '2000-01-01', to: S1_END, days: null};
    const x = parse(d), y = x.getFullYear(), m = x.getMonth();
    const n = 2 + (y - 2027) * 12 + m - 1, from = ymd(new Date(y, m, 1)), to = ymd(new Date(y, m + 1, 1));
    return {n, name: 'Season ' + n + ' · ' + new Date(y, m, 1).toLocaleDateString('en-CA', {month: 'long'}), from, to, days: Math.round((parse(to) - parse(from)) / 864e5)};
  }
  function seasonTier(xp, days) {
    const k = (days || 30) / 30; let t = -1; SEASON_TIERS.forEach(([, need], i) => { if (xp >= need * k) t = i; });
    const nx = SEASON_TIERS[t + 1];
    return {tier: t, rank: t < 0 ? 'Unranked' : SEASON_TIERS[t][0], next: nx ? {rank: nx[0], xp: Math.ceil(nx[1] * k)} : null};
  }
  function seasons(events, today) {
    const cur = seasonOf(today), firstDay = events.length ? events.reduce((m, e) => (e.date < m ? e.date : m), today) : today;
    const len = (S) => S.days || Math.max(30, Math.round((parse(S.to) - parse(S.n === 1 ? firstDay : S.from)) / 864e5));
    const sum = (S) => events.filter((e) => e.date >= S.from && e.date < S.to).reduce((t, e) => t + e.xp, 0);
    const past = [];
    if (cur.n > 1) { let d = firstDay; const seen = {}; while (d < cur.from) { const S = seasonOf(d); if (!seen[S.n]) { seen[S.n] = 1; const xp = sum(S), T = seasonTier(xp, len(S)); past.push(Object.assign({name: S.name, xp, coins: T.tier >= 0 ? 5 * (T.tier + 1) : 0}, T)); } d = S.to; } }
    const xp = sum(cur), T = seasonTier(xp, len(cur));
    return {current: Object.assign({name: cur.name, xp, daysLeft: daysUntil(cur.to, today), ends: cur.to}, T), past, coins: past.reduce((t, x) => t + x.coins, 0)};
  }

  // Wraps (v181): a month or a year in numbers, from the same events. Nothing judged; only what happened.
  function wrap(events, from, to, o) {
    const E = events.filter((e) => e.date >= from && e.date < to), pos = E.filter((e) => e.xp > 0);
    const byDay = {}; E.forEach((e) => { byDay[e.date] = (byDay[e.date] || 0) + e.xp; });
    const best = Object.keys(byDay).sort((a, b) => byDay[b] - byDay[a])[0] || null;
    const lvA = xpRun(events.filter((e) => e.date < from)).lv.level, lvB = xpRun(events.filter((e) => e.date < to)).lv.level;
    const cnt = (re) => E.filter((e) => re.test(e.text)).length, mins = (skill) => E.filter((e) => e.skill === skill && e.kind !== 'boss' && e.kind !== 'bonus').reduce((t, e) => t + +((/(\d+) min/.exec(e.text) || [0, 0])[1]), 0);
    const sk = {}; pos.forEach((e) => { if (e.skill) sk[e.skill] = (sk[e.skill] || 0) + e.xp; });
    const topSkill = Object.keys(sk).sort((a, b) => sk[b] - sk[a])[0] || null;
    const boxMin = (o && o.boxing || []).filter((r) => r.d >= from && r.d < to).reduce((t, r) => t + (+r.min || 0), 0);
    return {
      xp: E.reduce((t, e) => t + e.xp, 0), earned: pos.reduce((t, e) => t + e.xp, 0), activeDays: Object.keys(byDay).length,
      levelFrom: lvA, levelTo: lvB, bestDay: best ? {date: best, xp: byDay[best]} : null,
      lifts: cnt(/^Lifted/), runs: cnt(/^Ran/), boxMin, frenchMin: mins('french'), econ: cnt(/^Economics/), cooked: cnt(/^Cooked/),
      checkins: cnt(/^Checked in$/), bosses: E.filter((e) => e.kind === 'boss').map((e) => e.text.replace('Boss defeated: ', '')),
      quests: cnt(/^Daily quests/), challenges: cnt(/^Weekly challenge/), experiences: E.filter((e) => e.kind === 'social').map((e) => e.text),
      topSkill: topSkill ? (SKILLS.find((x) => x[0] === topSkill) || [topSkill, topSkill])[1] : null
    };
  }

  // ---------- Level Up 4 (v183): layers on top of the day's own XP ----------
  // A day "counts" at 100 XP or more. Combo: each counting day in a row adds 10% to that day's positive XP (max +50%);
  // a quiet day only resets it. Comeback: the first counting day after 2+ quiet days, +50. Events: one day in seven,
  // picked from the date itself (same on every device): double XP. Recovery: a green Whoop day (67%+) with a boss beaten
  // = +50; a red day (under 34%) with mobility or an easy run = +20 (less than training on a good day, so it never pays
  // to sleep badly). Hard mode weeks: double challenge targets, +50 more each. Co-op: a weekly quest he ticks, +150.
  // Bounty: one weekly target from his weakest form stat, +150.
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const EVENTS_DAY = [['double', 'Double XP day', 'Everything you do today is worth twice the XP.'], ['bossrush', 'Boss rush', 'Beat a record today for double the boss XP.'], ['social', 'Get out there', 'Something new or social today is worth triple.']];
  function dayEvent(d) { const h = hash('hq:' + d); return h % 7 === 3 ? EVENTS_DAY[(h >>> 8) % EVENTS_DAY.length] : null; }
  const BOUNTY = {strength: ['3 lifts this week', (c) => c.lifts >= 3], brains: ['60 min of French or reading, or 3 Economics tasks', (c) => c.french + c.read >= 60 || c.econ >= 3], health: ['4 nights of 7.5 h or 4 cooked or logged meals in a day', (c) => c.sleep >= 4 || c.mealDay], discipline: ['6 check-ins', (c) => c.checkins >= 6], social: ['2 new or social things', (c) => c.social >= 2]};
  function bountyFor(o, week) { const prev = ymd(new Date(parse(week).getTime() - 864e5)); const S = lifeStats(Object.assign({}, o, {today: prev})); const low = S.slice().sort((a, b) => a.v - b.v)[0]; return Object.assign({stat: low.id, label: low.label}, {text: BOUNTY[low.id][0], test: BOUNTY[low.id][1]}); }
  function weekCounts2(E, week) {
    const W = E.filter((e) => weekOf(e.date) === week), meals = {};
    W.filter((e) => /^Ate \d+/.test(e.text)).forEach((e) => { meals[e.date] = +(/^Ate (\d+)/.exec(e.text)[1]); });
    return {lifts: W.filter((e) => e.skill === 'strength' && e.kind === 'body').length, french: W.filter((e) => e.skill === 'french' && e.kind === 'brain').reduce((t, e) => t + +((/(\d+) min/.exec(e.text) || [0, 0])[1]), 0), econ: W.filter((e) => /^Economics/.test(e.text)).length, read: W.filter((e) => e.skill === 'mind' && /^Read/.test(e.text)).reduce((t, e) => t + +((/(\d+) min/.exec(e.text) || [0, 0])[1]), 0),
      sleep: W.filter((e) => /^Slept/.test(e.text)).length, mealDay: Object.values(meals).some((n) => n >= 4) || W.filter((e) => /^Cooked/.test(e.text)).length >= 4, checkins: W.filter((e) => e.text === 'Checked in').length, social: W.filter((e) => e.kind === 'social').length};
  }
  function layers(E, o, add) {
    const base = {}; E.forEach((e) => { base[e.date] = (base[e.date] || 0) + e.xp; });
    const pos = {}; E.forEach((e) => { if (e.xp > 0) pos[e.date] = (pos[e.date] || 0) + e.xp; });
    const days = Object.keys(base).sort(); let combo = 0, last = null;
    days.forEach((d) => {
      const good = base[d] >= 100, gap = last ? Math.round((parse(d) - parse(last)) / 864e5) : 0;
      if (good) {
        if (last && gap >= 3) add(d, XP.comeback, 'Comeback bonus', 'bonus', 'discipline');
        combo = last && gap === 1 && combo > 0 ? combo + 1 : 1;
        const m = Math.min(XP.comboMax, combo - 1) * XP.combo; if (m > 0) add(d, Math.round(pos[d] * m), 'Combo ×' + (1 + m).toFixed(1), 'bonus', 'discipline');
        last = d;
      } else if (last && gap >= 1) combo = 0;
      const ev = dayEvent(d);
      if (ev && ev[0] === 'double') add(d, pos[d] || 0, 'Double XP day', 'bonus', 'discipline');
      if (ev && ev[0] === 'bossrush') { const b = E.filter((e) => e.date === d && e.kind === 'boss').length; if (b) add(d, b * XP.boss, 'Boss rush bonus', 'bonus', 'strength'); }
      if (ev && ev[0] === 'social') { const b = E.filter((e) => e.date === d && e.kind === 'social').reduce((t, e) => t + e.xp, 0); if (b) add(d, b * 2, 'Get out there bonus', 'bonus', 'social'); }
    });
    (o.whoop || []).forEach((w) => {
      const dayE = E.filter((e) => e.date === w.d);
      if (w.recovery != null && w.recovery >= 67 && dayE.some((e) => e.kind === 'boss')) add(w.d, XP.green, 'Green day: went for it', 'bonus', 'strength');
      if (w.recovery != null && w.recovery < 34 && dayE.some((e) => /Mobility|^Ran/.test(e.text))) add(w.d, XP.red, 'Red day: recovered smart', 'bonus', 'health');
    });
    const weeks = [...new Set(E.map((e) => weekOf(e.date)))];
    weeks.forEach((wk) => {
      const c = weekCounts2(E, wk), B = bountyFor(o, wk), end = ymd(new Date(parse(wk).getTime() + 6 * 864e5));
      const lastDay = E.filter((e) => weekOf(e.date) === wk).map((e) => e.date).sort().pop();
      const qd = new Set(E.filter((e) => e.text === 'Daily quests cleared' && weekOf(e.date) === wk).map((e) => e.date)); if (qd.size >= 7) add(end, XP.jackpot, 'Quest jackpot: all 7 days cleared', 'bonus', 'discipline');
      if (B.test(c)) add(lastDay, XP.bounty, 'Weekly bounty: ' + B.text, 'bonus', B.stat === 'brains' ? 'smarts' : B.stat);
      if ((o.coop || []).includes(wk)) add(end < (o.today || end) ? end : (o.today || end), XP.coop, 'Co-op quest done', 'bonus', 'social');
      if ((o.hard || []).includes(wk)) { const P = weeklyProgress(E, wk, 2); P.filter((p) => p.done).forEach(() => add(lastDay, XP.hard, 'Hard mode challenge', 'bonus', 'discipline')); }
    });
  }
  // Check-in streak (shields fill a missed day), titles, prestige
  function streak(o) {
    const ck = new Set((o.days || []).filter((d) => d.debrief_at || (d.commitments || []).some((c) => c.status)).map((d) => d.date));
    (o.shields || []).forEach((d) => ck.add(d));
    let d = o.today, n = 0; if (!ck.has(d)) d = ymd(new Date(parse(d).getTime() - 864e5));
    while (ck.has(d)) { n++; d = ymd(new Date(parse(d).getTime() - 864e5)); }
    const y = ymd(new Date(parse(o.today).getTime() - 864e5)), y2 = ymd(new Date(parse(o.today).getTime() - 2 * 864e5));
    return {n, shieldable: !ck.has(y) && ck.has(y2) ? y : null};
  }
  const TITLES = [['rookie', 'Rookie', () => true], ['early', 'Early Riser', (x) => x.sleep7 >= 7], ['iron', 'Iron Will', (x) => x.streak >= 14], ['grinder', 'The Grinder', (x) => x.level >= 5], ['boxer', 'Southpaw Soul', (x) => x.boxMin >= 300], ['beast', 'Gym Rat', (x) => x.lifts >= 20],
    ['scholar', 'Scholar', (x) => x.econ >= 10], ['parleur', 'Le Parleur', (x) => x.french >= 300], ['slayer', 'Boss Slayer', (x) => x.bosses >= 5], ['explorer', 'Explorer', (x) => x.social >= 5], ['bookworm', 'Bookworm', (x) => x.readMin >= 300], ['captain', 'Captain', (x) => x.level >= 20]];
  function titles(x) { return TITLES.map(([id, name, f]) => ({id, name, got: !!f(x)})); }
  function dailyQuests(dayEvents) {
    const has = (f) => (dayEvents || []).some(f);
    return [
      {id: 'check', label: 'Check in tonight', done: has((e) => e.text === 'Checked in')},
      {id: 'body', label: 'Move your body: lift, run, box, mobility or get outside', done: has((e) => e.kind === 'body' || e.kind === 'outside')},
      {id: 'brain', label: 'Train your brain: French, reading or Economics', done: has((e) => e.kind === 'brain')}
    ];
  }
  function weeklyProgress(events, week, mult) {
    const W = events.filter((e) => weekOf(e.date) === week), c = {lifts: 0, cardio: 0, checkins: 0, french: 0, sauna: 0};
    W.forEach((e) => { if (/^Sauna/.test(e.text)) c.sauna++; if (e.skill === 'strength' && e.kind === 'body') c.lifts++; if (e.skill === 'boxing' || /^Ran/.test(e.text)) c.cardio++; if (e.text === 'Checked in') c.checkins++; if (e.skill === 'french' && e.kind === 'brain') c.french += +(/(\d+) min/.exec(e.text) || [0, 0])[1]; });
    const k = mult || 1; return WEEKLY.map(([id, label, need, wxp]) => ({id, label: k > 1 ? label.replace(/\d+/, (v) => String(v * k)) : label, need: need * k, have: c[id], done: c[id] >= need * k, xp: wxp || XP.weekly}));
  }
  function skillLevels(events) {
    const t = {}; events.forEach((e) => { if (e.skill) t[e.skill] = (t[e.skill] || 0) + e.xp; });
    return SKILLS.map(([id, label]) => Object.assign({id, label}, skillOf(Math.max(0, t[id] || 0))));
  }
  // Runs the events day by day: total, the floor (start of the highest level reached), XP per day and per week
  // Level trials (v196, his rule): XP alone can't level him up. To go from level L to L+1 he also needs, since his
  // last level-up, enough of each kind of real work: lifts, cardio (run, boxing, rope), mind (French, reading,
  // Economics, meditation) and check-ins. Targets grow every few levels. Extra XP banks until the trial is done.
  const TRIAL = [['lift', 'Lifts', 2, 4, (e) => e.skill === 'strength' && e.kind === 'body'], ['cardio', 'Runs, boxing or rope', 1, 6, (e) => /^Ran|^Boxed|^Skipping rope/.test(e.text)], ['mind', 'French, reading or Economics', 2, 4, (e) => e.kind === 'brain'], ['check', 'Check-ins', 2, 4, (e) => e.text === 'Checked in']];
  function trialFor(L) { return TRIAL.map(([id, label, base, every]) => ({id, label, need: base + Math.floor((L - 1) / every)})); }
  function xpRun(events) {
    let total = 0, best = 0, level = 1, cnt = {}; const byDay = {}, byWeek = {}, ups = [];
    const days = [...new Set(events.map((e) => e.date))].sort();
    // Work weeks (he asked): every 3 shifts worked since the last level-up take 1 off each trial target, never below 1
    const eased = (r) => Math.max(1, r.need - Math.floor((cnt.shift || 0) / 3));
    const met = () => trialFor(level).every((r) => (cnt[r.id] || 0) >= eased(r));
    days.forEach((d) => {
      const E = events.filter((e) => e.date === d), dayXp = E.reduce((t, e) => t + e.xp, 0);
      E.forEach((e) => { TRIAL.forEach(([id, , , , f]) => { if (f(e)) cnt[id] = (cnt[id] || 0) + 1; }); if (e.text === 'Worked a shift') cnt.shift = (cnt.shift || 0) + 1; });
      total = Math.max(lvStart(level), total + dayXp); best = Math.max(best, total);
      byDay[d] = dayXp; const w = weekOf(d); byWeek[w] = (byWeek[w] || 0) + dayXp;
      while (total >= lvStart(level + 1) && met()) { level++; ups.push({date: d, level}); cnt = {}; }
    });
    const from = lvStart(level), to = lvStart(level + 1), rank = RANKS.filter((r) => r[0] <= level).pop()[1];
    const trial = trialFor(level).map((r) => { const need = eased(r); return Object.assign(r, {full: r.need, need, have: cnt[r.id] || 0, done: (cnt[r.id] || 0) >= need}); });
    trial.shifts = cnt.shift || 0;
    const lv = {level, rank, from, to, into: Math.min(total, to) - from, need: to - from, pct: Math.min(1, (total - from) / (to - from)), ready: total >= to, banked: Math.max(0, total - to), trial};
    return {total, byDay, byWeek, ups, lv};
  }
  // BitLife-style bars, 0–100, from the last 14 days
  function lifeStats(o) {
    const pl = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
    const from = addDaysIso(o.today, -13), inW = (d) => d && d >= from && d <= o.today, cl = (v) => Math.max(0, Math.min(100, Math.round(v)));
    const W = (o.workouts || []).filter((w) => inW(w.date)), n = (k) => W.filter((w) => w.kind === k).length;
    const econ = (o.tasks || []).filter((t) => t.done && /^econ/i.test(t.unit || '') && inW(String(t.done_at || '').slice(0, 10))).length;
    const frMin = (o.french || []).filter((r) => inW(r.d)).reduce((t, r) => t + (+r.m || 0), 0);
    const days = (o.days || []).filter((d) => inW(d.date));
    const nights = days.map((d) => sleepHours(d.bed, d.wake)).filter((h) => h != null), avg = nights.length ? nights.reduce((t, h) => t + h, 0) / nights.length : null;
    const cooked = (o.cooked || []).filter((c) => inW(c.date)).length;
    const ck = days.filter((d) => d.debrief_at || (d.commitments || []).some((c) => c.status)).length;
    const sc = days.map((d) => (d.screen_social_min != null ? +d.screen_social_min : d.screen_total_min != null ? +d.screen_total_min : null)).filter((v) => v != null);
    const under = o.target ? sc.filter((v) => v <= o.target).length : 0;
    const ex = (o.explore || []).filter((x) => inW(x.date)).length;
    return [
      {id: 'strength', label: 'Strength', v: cl(n('strength') * 12 + n('cardio') * 5 + n('mobility') * 2), how: pl(n('strength'), 'lift') + ', ' + pl(n('cardio'), 'run') + ' in 14 days'},
      {id: 'brains', label: 'Smarts', v: cl(econ * 10 + frMin / 6), how: pl(econ, 'Economics task') + ', ' + frMin + ' min of French'},
      {id: 'health', label: 'Health', v: cl((avg == null ? 0 : (avg - 5) / 3 * 70) + cooked * 5), how: (avg == null ? 'Sleep —' : 'Sleep ' + Math.round(avg * 10) / 10 + ' h a night') + ', ' + pl(cooked, 'meal') + ' cooked'},
      {id: 'discipline', label: 'Discipline', v: cl(ck / 14 * 60 + (o.target ? under / 14 * 40 : 0)), how: pl(ck, 'check-in') + (o.target ? ', ' + pl(under, 'day') + ' under your phone limit' : ', no phone limit set')},
      {id: 'social', label: 'Social', v: cl(ex * 20), how: pl(ex, 'experience') + ' logged'}
    ];
  }
  function addDaysIso(d, n) { const x = parse(d); x.setDate(x.getDate() + n); return ymd(x); }
  // Personal records and badges, from the same events
  function gameBests(run, events, o) {
    const wkCount = {}; (o.workouts || []).filter((w) => w.kind === 'strength').forEach((w) => { const k = weekOf(w.date); wkCount[k] = (wkCount[k] || 0) + 1; });
    const ckDays = new Set((o.days || []).filter((d) => d.debrief_at || (d.commitments || []).some((c) => c.status)).map((d) => d.date));
    let runLen = 0, longest = 0; [...ckDays].sort().forEach((d, i, a) => { runLen = i && addDaysIso(a[i - 1], 1) === d ? runLen + 1 : 1; longest = Math.max(longest, runLen); });
    const max = (obj) => Object.values(obj).reduce((m, v) => Math.max(m, v), 0);
    const count = (k) => events.filter((e) => e.kind === k).length, has = (re) => events.some((e) => re.test(e.text));
    const frTotal = (o.french || []).reduce((t, r) => t + (+r.m || 0), 0), econ = events.filter((e) => /^Economics/.test(e.text)).length;
    const B = [
      ['first-lift', 'First lift', has(/^Lifted/)], ['four-week', '4 lifts in one week', max(wkCount) >= 4], ['econ10', '10 Economics tasks', econ >= 10],
      ['fr100', '100 min of French', frTotal >= 100], ['ck7', '7 check-ins in a row', longest >= 7], ['cook', 'First meal cooked', has(/^Cooked/)],
      ['explore', 'Tried something new', count('social') > 0], ['skin7', 'Skincare 7 days in a row', (() => { const D = [...new Set((o.skin || []).map((r) => r.d))].sort(); let r = 0, m = 0; D.forEach((d, i) => { r = i && addDaysIso(D[i - 1], 1) === d ? r + 1 : 1; m = Math.max(m, r); }); return m >= 7; })()], ['rope', 'Picked up the rope', has(/^Skipping rope/)], ['read1', 'Opened a book', has(/^Read /)], ['mind5', 'Five mind sessions', events.filter((e) => e.skill === 'mind').length >= 5], ['sleep', 'A 7.5 h night', has(/^Slept/)], ['box1', 'First boxing session', count('body') && events.some((e) => e.skill === 'boxing')], ['box300', 'Golden Gloves (300 min boxed)', (o.boxing || []).reduce((t, r) => t + (+r.min || 0), 0) >= 300], ['quests', 'Cleared the daily quests', has(/^Daily quests/)], ['weekly', 'Beat a weekly challenge', has(/^Weekly challenge/)], ['allweekly', 'All 4 weekly challenges in one week', Object.values(events.filter((e) => /^Weekly challenge/.test(e.text)).reduce((m, e) => { const w = weekOf(e.date); m[w] = (m[w] || 0) + 1; return m; }, {})).some((v) => v >= 4)], ['lv5', 'Reached level 5', run.lv.level >= 5], ['lv10', 'Reached level 10', run.lv.level >= 10], ['lv20', 'Captain (level 20)', run.lv.level >= 20]
    ].map(([id, label, got]) => ({id, label, got}));
    return {bestDay: max(run.byDay), bestWeek: max(run.byWeek), mostLifts: max(wkCount), longestCheckins: longest, badges: B};
  }

  // Lift ranks (v179): estimated one-rep max ÷ bodyweight against rough tiers from common free-weight strength
  // standards for men. Rules of thumb, not a test: the Smith machine reads a little easier than a barbell.
  const TIERS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Champion'];
  const LIFT_STD = [
    ['Smith machine bench press', 'Bench', [0.5, 0.75, 1, 1.25, 1.5, 2]],
    ['Smith machine squat', 'Squat', [0.75, 1, 1.25, 1.5, 2, 2.5]],
    ['Barbell overhead press', 'Overhead press', [0.35, 0.5, 0.65, 0.8, 1, 1.2]],
    ['Barbell hip thrust', 'Hip thrust', [0.75, 1.25, 1.75, 2.25, 2.75, 3.25]],
    ['Lat pulldown', 'Lat pulldown', [0.5, 0.7, 0.9, 1.1, 1.3, 1.5]]
  ];
  function liftRanks(logs, bwLb) {
    const P = prs(logs);
    return LIFT_STD.map(([name, label, mult]) => {
      const p = P[name], e1 = p ? Math.round(p.e1) : 0;
      if (!bwLb || !e1) return {name, label, e1, tier: -1, rank: e1 ? 'Unranked' : 'Not lifted yet', next: null};
      const r = e1 / bwLb; let t = -1; mult.forEach((m, i) => { if (r >= m) t = i; });
      const nx = t < mult.length - 1 ? {rank: TIERS[t + 1], lb: Math.ceil(mult[t + 1] * bwLb / 5) * 5} : null;
      return {name, label, e1, ratio: Math.round(r * 100) / 100, tier: t, rank: t < 0 ? 'Rookie' : TIERS[t], next: nx};
    });
  }
  // Systemize, Acquire and Compound come after and aren't measured yet.
  const OWNER = ['Build', 'Grow', 'Systemize', 'Acquire', 'Compound'];
  function ownerPhase(stage, replaced) { if (replaced) return 2; return (stage || 0) >= 5 ? 1 : 0; }
  window.HQ_CALC = {compute, ymd, parse, weekOf, payPeriod, netRate, pickNext, planStates, daysUntil, grow, monthsTo, reachDate, dur, moveLabel, proposeThree, minimumDay, reported, reportGap, checkinTarget, sleepHours, hardStats, clockMin, planMoment, buildReminders, nextStep, suggest, weekCounts, bodyPlan, nightPlan, recoveryGaps, weekReview, briefing, pickExperiences, e1rm, prs, newPrs, liftTrend, restSec, coach, independence, opportunity, applyEvidence, econNeed, recoveryAdjust, experimentResult, principleOfDay, studyPace, bizEcon, freedoms, worth, ownerPhase, OWNER, simRate, simPath, simAt, simReach, simNeed, simRange, simPays, simRun, runReach, company, companyCap, loanPay, owner, firstAt, rng, gameNew, gameStart, gameStep, gameScore, gameSummary, gameWorth, careerLabel, monthlyKept, bizStage, CARD_NAMES, G, XP, RANKS, lvStart, levelOf, xpEvents, xpRun, lifeStats, gameBests, TIERS, LIFT_STD, liftRanks, SKILLS, skillOf, skillLevels, BOX_RANKS, boxRank, WEEKLY, dailyQuests, weeklyProgress, bossWins, bosses, coins, seasonOf, seasonTier, seasons, SEASON_TIERS, wrap, targetStatus, paceTxt, RUN_TIERS, runRank, parseQuick, dayEvent, bountyFor, weekCounts2, streak, titles, lootFor, chestFor, coinFor, hash, TRIAL, trialFor};
})();
