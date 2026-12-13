// Simulator Lab (v165): four more sims beside the Money simulator in Goals › Simulator.
// Company (a company month by month, then Build → Grow → Acquire), Life (events on your own timeline), Compare (up to three plans
// raced on one chart) and Crash (a market fall in any year). Arithmetic only: nothing is saved to the plan, the accounts or Supabase.
// Everything typed here is remembered on this device in `hq_lab`. The maths lives in calc.js (simRun, company, owner; tested).
(function () {
  const K = () => window.HQ_CALC;
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  const btn = (t, c, fn) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const money = (v) => (v < 0 ? '−' : '') + '$' + Math.round(Math.abs(v)).toLocaleString('en-CA');
  const big = (v) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e6 ? s + '$' + (Math.round(a / 1e5) / 10) + 'M' : a >= 1e4 ? s + '$' + Math.round(a / 1e3) + 'k' : money(v); };

  const DEF = {
    co: {model: 'plans', price: 300, cust0: 0, perMonth: 1, churn: 0.04, fixed: 400, varPct: 0.1, keep: 0.5, acqProfit: 60000, mult: 3, down: 0.3, maxCos: 5, buy: true},
    life: {born: 0, events: []},
    plans: [],
    crash: {year: 0, drop: 0.4, rec: 4, keepGoing: true},
  };
  let S = null;
  const load = () => { if (S) return S; try { const w = JSON.parse(localStorage.getItem('hq_lab') || 'null') || {}; S = {co: Object.assign({}, DEF.co, w.co), life: Object.assign({}, DEF.life, w.life), plans: Array.isArray(w.plans) ? w.plans.slice(0, 3) : [], crash: Object.assign({}, DEF.crash, w.crash)}; } catch (e) { S = JSON.parse(JSON.stringify(DEF)); } return S; };
  const keep = () => { try { localStorage.setItem('hq_lab', JSON.stringify(S)); } catch (e) { /* private mode: not remembered */ } };

  // ── Shared pieces ──
  // A slider bound to obj[key]; the thumb follows the finger while dragging and snaps to the value when let go (as in the Money sim)
  function slider(label, min, max, step, obj, key, fmt, redraw, toV, fromV) {
    toV = toV || ((v) => v); fromV = fromV || ((v) => v);
    const w = el('div', 'gq-sm-in'), top = el('div', 'gq-sm-it'), v = el('b'), r = el('input');
    r.type = 'range'; r.min = min; r.max = max; r.step = step; r.setAttribute('aria-label', label);
    top.append(el('span', '', label), v); w.append(top, r);
    let held = false;
    const show = () => { v.textContent = fmt(obj[key]); r.setAttribute('aria-valuetext', fmt(obj[key])); if (!held) r.value = fromV(obj[key]); r.style.setProperty('--p', ((r.value - min) / (max - min) * 100) + '%'); };
    r.addEventListener('input', () => { held = true; obj[key] = toV(+r.value); keep(); redraw(); });
    r.addEventListener('change', () => { held = false; show(); });
    r.addEventListener('blur', () => { if (held) { held = false; show(); } });
    w.show = show; return w;
  }
  const toAdd = (p) => (p <= 50 ? Math.round(p / 50 * 1000 / 25) * 25 : Math.round((1000 + Math.pow((p - 50) / 50, 2) * 19000) / 50) * 50);
  const fromAdd = (v) => (v <= 1000 ? v / 1000 * 50 : 50 + Math.sqrt((v - 1000) / 19000) * 50);
  const group = (title, ...kids) => { const g = el('div', 'gq-sm-grp'); g.append(el('p', 'gq-sm-gt', title), ...kids); return g; };
  const chipRow = (items) => { const w = el('div', 'gq-sm-chips'); items.forEach((b) => w.append(b)); return w; };
  const pct = (v) => Math.round(v * 100) + '%';
  const panel = (cls) => el('div', 'panel ' + cls);

  // One chart for every sim: several lines, optional markers and vertical lines, years (or ages) along the bottom
  function chart(fig, o) {
    const ph = window.matchMedia && window.matchMedia('(max-width: 899px)').matches, W = ph ? 440 : 900, H = ph ? 270 : 300, L = ph ? 48 : 60, R = ph ? 12 : 20, Tp = 22, B = 28, n = o.n;
    const vals = []; o.series.forEach((s) => s.pts.forEach((p) => vals.push(p[1]))); (o.hlines || []).forEach((h) => vals.push(h.v));
    const mn = Math.min(0, ...vals), mx = Math.max(1000, ...vals);
    const nice = (x) => { const q = Math.pow(10, Math.floor(Math.log10(x))), m = x / q; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * q; };
    const stp = nice((mx - mn) / 4), top = Math.ceil(mx / stp) * stp, bot = Math.floor(mn / stp) * stp;
    const X = (k) => L + k / n * (W - L - R), Y = (v) => Tp + (1 - (v - bot) / (top - bot)) * (H - Tp - B);
    let g = '';
    for (let v = bot; v <= top * 1.001 + 1e-9; v += stp) g += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="yl" x="' + (L - 10) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + (v ? big(v) : '$0') + '</text>';
    const yrs = n / 12, every = ph ? (yrs <= 12 ? 4 : yrs <= 30 ? 10 : 20) : yrs <= 12 ? 2 : yrs <= 35 ? 5 : 10;
    for (let yr = o.Y0 + 1; 12 * (yr - o.Y0) - o.M0 <= n; yr++) { if ((yr - o.Y0) % every) continue; g += '<text class="xl" x="' + X(12 * (yr - o.Y0) - o.M0).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + (o.born ? 'Age ' + (yr - o.born) : yr) + '</text>'; }
    (o.shade || []).forEach((s) => { g += '<rect class="lb-shade" x="' + X(s.from).toFixed(1) + '" y="' + Tp + '" width="' + Math.max(1, X(s.to) - X(s.from)).toFixed(1) + '" height="' + (H - Tp - B) + '"/>'; });
    (o.hlines || []).forEach((h) => { g += '<line class="tgt" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(h.v).toFixed(1) + '" y2="' + Y(h.v).toFixed(1) + '"/>' + (h.label ? '<text class="lb-hl" x="' + (W - R) + '" y="' + (Y(h.v) - 6).toFixed(1) + '" text-anchor="end">' + esc(h.label) + '</text>' : ''); });
    let vl = 0; (o.vlines || []).forEach((v) => { if (v.k < 0 || v.k > n) return; const x = X(v.k); g += '<line class="bz" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + Tp + '" y2="' + (H - B) + '"/>' + (v.label ? '<text class="bzl" x="' + (x + 5).toFixed(1) + '" y="' + (Tp + 11 + (vl++ % 3) * 14) + '">' + esc(v.label) + '</text>' : ''); });
    o.series.forEach((s) => { const d = s.pts.map(([k, v], i) => (i ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' '); g += '<path class="lb-ln ' + (s.cls || '') + '" d="' + d + '"/>'; });
    (o.marks || []).forEach((m) => { if (m.k > n || m.k === Infinity) return; g += '<circle class="mk' + (m.sel ? ' sel' : '') + '" cx="' + X(m.k).toFixed(1) + '" cy="' + Y(m.v).toFixed(1) + '" r="' + (m.sel ? 5.5 : 4) + '"/>' + (m.label ? '<text class="ml' + (m.sel ? ' sel' : '') + '" x="' + (X(m.k) + (X(m.k) > W - 160 ? -8 : 8)).toFixed(1) + '" y="' + (Y(m.v) + 18).toFixed(1) + '" text-anchor="' + (X(m.k) > W - 160 ? 'end' : 'start') + '">' + esc(m.label) + '</text>' : ''); });
    fig.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Chart') + '">' + g + '</svg>';
  }
  const legend = (items) => { const p = el('p', 'gq-sm-leg'); items.forEach(([cls, t]) => p.append(el('i', 'lb-key ' + cls), el('span', '', t))); return p; };
  const answer = () => { const a = el('div', 'gq-sm-ans'); a.eye = el('p', 'gq-sm-eye'); a.big = el('b', 'gq-sm-yr'); a.sub = el('p', 'gq-sm-sub'); a.cells = el('div', 'gq-sm-range'); a.line = el('p', 'gq-sm-line'); a.append(a.eye, a.big, a.sub, a.cells, a.line); return a; };
  const cell = (k, v) => { const c = el('span'); c.append(el('small', '', k), el('b', '', v)); return c; };
  const shell = (ctl, ans) => { const h = panel('gq-sm-head lb-head'); h.append(ctl, ans); return h; };

  // ── Company builder ──
  const MODELS = {
    plans: {t: 'Monthly plans', price: 300, perMonth: 1, churn: 0.04, fixed: 400, varPct: 0.1, unit: 'a month per customer'},
    product: {t: 'Digital product', price: 25, perMonth: 60, churn: 1, fixed: 150, varPct: 0.15, unit: 'a sale'},
    projects: {t: 'Projects', price: 2500, perMonth: 1, churn: 1, fixed: 300, varPct: 0.25, unit: 'a project'},
  };
  function companySim(host, X) {
    const c = load().co, C = K();
    const ctl = el('div', 'gq-sm-ctl'), ans = answer();
    const modelChips = Object.entries(MODELS).map(([k, m]) => btn(m.t, 'gq-sm-chip', () => { Object.assign(c, {model: k, price: m.price, perMonth: m.perMonth, churn: m.churn, fixed: m.fixed, varPct: m.varPct}); keep(); draw(); }));
    const recurring = () => c.churn < 1;
    const sPrice = slider('Price', 5, 100, 0.5, c, 'price', (v) => money(v) + ' ' + (recurring() ? 'a month' : MODELS[c.model] ? MODELS[c.model].unit : 'a sale'), () => draw(), toAdd, fromAdd);
    const sNew = slider('New customers a month', 0, 200, 1, c, 'perMonth', (v) => String(v), () => draw());
    const sChurn = slider('Customers who leave each month', 0, 20, 0.5, c, 'churn', (v) => (v >= 1 ? 'Every sale is new' : (Math.round(v * 1000) / 10) + '%'), () => draw(), (v) => v / 100, (v) => Math.min(20, v * 100));
    const sFixed = slider('Costs a month', 0, 100, 0.5, c, 'fixed', money, () => draw(), toAdd, fromAdd);
    const sVar = slider('Costs per sale', 0, 60, 1, c, 'varPct', pct, () => draw(), (v) => v / 100, (v) => Math.round(v * 100));
    const buyT = btn('', 'gq-sm-chip gq-sm-tog', () => { c.buy = !c.buy; keep(); draw(); });
    const sKeep = slider('Profit kept to buy companies', 0, 90, 5, c, 'keep', pct, () => draw(), (v) => v / 100, (v) => Math.round(v * 100));
    const sAcq = slider('Buy companies making, a year', 10000, 300000, 5000, c, 'acqProfit', money, () => draw());
    const sMult = slider('Price, times their yearly profit', 1.5, 6, 0.5, c, 'mult', (v) => v + '×', () => draw());
    const sDown = slider('Down payment', 10, 100, 5, c, 'down', pct, () => draw(), (v) => v / 100, (v) => Math.round(v * 100));
    const sMax = slider('Most companies', 2, 12, 1, c, 'maxCos', String, () => draw());
    const buyBox = el('div', 'lb-sub'); buyBox.append(sKeep, sAcq, sMult, sDown, sMax);
    ctl.append(group('Build: the first company', chipRow(modelChips), sPrice, sNew, sChurn, sFixed, sVar),
      group('Acquire: buy more with its profit', chipRow([buyT]), buyBox, el('p', 'gq-sm-how', 'The rest of each price is paid from that company’s own profit, as a seller loan at 8% over 5 years.')));
    const chartP = panel('gq-sm-chart'), cHead = el('div', 'gq-sm-h'), fig = el('figure', 'gq-sm-fig');
    chartP.append(cHead, fig, legend([['s1', 'What your companies pay you, a month'], ['s0', 'Your job, a month']]));
    const tl = panel('gq-sm-what'), tlH = el('div', 'gq-sm-h'), tlL = el('div', 'gq-sm-wl'); tlH.append(el('h3', 'gq-h3', 'How it unfolds')); tl.append(tlH, tlL);
    const fine = el('p', 'gq-sm-fine', 'All of this is your own estimate. Small private companies often sell for about 2 to 4 times their yearly profit (a rule of thumb that varies a lot). Seller loans at 8% over 5 years, no taxes, no growth of bought companies, and profit only counts when it is positive. A sim to think with, not a forecast.');
    host.append(shell(ctl, ans), chartP, tl, fine);

    const draw = () => {
      [sPrice, sNew, sChurn, sFixed, sVar, sKeep, sAcq, sMult, sDown, sMax].forEach((s) => s.show());
      modelChips.forEach((b, i) => b.setAttribute('aria-pressed', String(Object.keys(MODELS)[i] === c.model)));
      buyT.textContent = c.buy ? 'Buying companies: on' : 'Buying companies: off'; buyT.setAttribute('aria-pressed', String(!!c.buy)); buyBox.hidden = !c.buy;
      const n = 180, co = {price: c.price, cust0: c.cust0, perMonth: c.perMonth, churn: c.churn, fixed: c.fixed, varPct: c.varPct};
      const r = C.owner({co, keep: c.buy ? c.keep : 0, acqProfit: c.buy ? c.acqProfit : 0, mult: c.mult, down: c.down, noteRate: 0.08, noteYears: 5, maxCos: c.maxCos}, n);
      const job = X.jobMonthly || 0, rows = r.rows, y10 = rows[119];
      const repl = job ? C.firstAt(rows, 'yours', job) : Infinity, firstProfit = C.firstAt(rows, 'total', 1);
      ans.eye.textContent = 'In ten years';
      ans.big.textContent = money(Math.max(0, y10.yours));
      ans.sub.textContent = 'a month to you, from ' + y10.cos + (y10.cos === 1 ? ' company' : ' companies');
      ans.cells.replaceChildren(cell('Replaces your job', repl === Infinity ? 'Not in 15 years' : String(X.yearAt(repl))), cell('First profit', firstProfit === Infinity ? 'Never' : String(X.yearAt(firstProfit))), cell(recurring() ? 'Customers settle at' : 'Sales a month', recurring() ? String(Math.round(C.companyCap(co))) : String(c.perMonth)));
      const cap = C.companyCap(co), steady = recurring() ? cap * c.price * (1 - c.varPct) - c.fixed : c.perMonth * c.price * (1 - c.varPct) - c.fixed;
      ans.line.textContent = (steady <= 0 ? 'At these numbers the first company never makes a profit: raise the price, keep customers longer or cut costs. ' : 'The first company levels off around ' + money(steady) + ' profit a month. ') + (c.buy && r.buys.length ? 'Each company costs about ' + big(r.price) + ' (' + big(r.down) + ' down).' : '');
      const pts = rows.filter((x) => x.k % 3 === 0).map((x) => [x.k, Math.max(0, x.yours)]); pts.unshift([0, 0]);
      chart(fig, {n, Y0: X.Y0, M0: X.M0, series: [{pts, cls: 's1'}], hlines: job ? [{v: job, label: 'Your job'}] : [], vlines: r.buys.map((k, i) => ({k, label: 'Company ' + (i + 2)})), marks: repl !== Infinity ? [{k: repl, v: job, label: 'Job replaced', sel: true}] : [], label: 'What your companies would pay you each month over 15 years'});
      cHead.replaceChildren(el('h3', 'gq-h3', 'Your companies, ' + X.Y0 + ' to ' + (X.Y0 + 15)), el('span', 'gq-sm-hr', money(Math.max(0, rows[n - 1].yours)) + ' a month in ' + (X.Y0 + 15)));
      const ev = [];
      if (firstProfit !== Infinity) ev.push([X.monthAt(firstProfit), 'The first company makes a profit']);
      r.buys.forEach((k, i) => ev.push([X.monthAt(k), 'Buy company ' + (i + 2) + ' (' + big(r.down) + ' down)']));
      r.buys.forEach((k, i) => { if (k + 60 <= n) ev.push([X.monthAt(k + 60), 'Company ' + (i + 2) + '’s loan is paid off: its whole profit is yours']); });
      if (repl !== Infinity) ev.push([X.monthAt(repl), 'What you pay yourself passes your job']);
      ev.sort((a, b) => new Date(a[0]) - new Date(b[0]));
      tlL.replaceChildren(...(ev.length ? ev.slice(0, 10) : [['', 'Nothing happens yet at these numbers.']]).map(([d, t]) => { const r2 = el('div', 'gq-sm-wr'); r2.append(el('span', 'gq-sm-wk', t), el('span', 'lb-when', d)); return r2; }));
    };
    draw(); return draw;
  }

  // ── Life timeline ──
  const KINDS = {
    buy: {t: 'Buy something', amount: 20000, sign: -1, unit: 'one time'},
    off: {t: 'Time off saving', months: 12},
    raise: {t: 'Raise or new job', amount: 300, unit: 'more a month'},
    windfall: {t: 'Windfall', amount: 50000, sign: 1, unit: 'one time'},
  };
  function lifeSim(host, X) {
    const L = load().life, C = K();
    if (!L.born) L.born = X.born || X.Y0 - 20;
    const ctl = el('div', 'gq-sm-ctl'), ans = answer();
    const sBorn = slider('Born in', X.Y0 - 70, X.Y0 - 14, 1, L, 'born', String, () => draw());
    const list = el('div', 'lb-evs');
    const add = (kind, preset) => { if (L.events.length >= 8) return; const k = KINDS[kind]; L.events.push(Object.assign({id: Math.random().toString(36).slice(2, 8), kind, year: X.Y0 + 3, amount: k.amount || 0, months: k.months || 0, label: k.t}, preset || {})); keep(); rebuild(); };
    const adders = Object.entries(KINDS).map(([k, v]) => btn('+ ' + v.t, 'gq-sm-chip', () => add(k)));
    const goalsChips = (X.buys || []).slice(0, 6).map((b) => btn('+ ' + b.name, 'gq-sm-chip lb-goal', () => add('buy', {amount: Math.round(b.cost), label: b.name})));
    ctl.append(group('You', sBorn), group('Life events', chipRow(adders), goalsChips.length ? el('p', 'gq-sm-how', 'Or one from your Goals:') : el('span'), goalsChips.length ? chipRow(goalsChips) : el('span'), list));
    const chartP = panel('gq-sm-chart'), cHead = el('div', 'gq-sm-h'), fig = el('figure', 'gq-sm-fig');
    chartP.append(cHead, fig, legend([['s1', 'With these events'], ['s0', 'Your plan as it is']]));
    const fine = el('p', 'gq-sm-fine', 'Built on your Money sim (monthly amount, raise, business profit, growth and dollars). A purchase comes out of your investments in that year; time off stops the job saving (business profit carries on); a raise adds to every month after. No taxes. A sim, not advice.');
    host.append(shell(ctl, ans), chartP, fine);
    const evRow = (e) => {
      const k = KINDS[e.kind], w = el('div', 'lb-ev'), hd = el('div', 'lb-evh'), nm = el('input', 'lb-evn'); nm.value = e.label; nm.maxLength = 40; nm.setAttribute('aria-label', 'Event name');
      nm.addEventListener('input', () => { e.label = nm.value; keep(); draw(); });
      hd.append(nm, btn('Remove', 'lb-x', () => { L.events = L.events.filter((x) => x !== e); keep(); rebuild(); }));
      w.append(hd, slider('Year', X.Y0, X.Y0 + 50, 1, e, 'year', (v) => v + ' · age ' + (v - L.born), () => draw()));
      if (e.kind === 'off') w.append(slider('How long', 1, 36, 1, e, 'months', (v) => v + (v === 1 ? ' month' : ' months'), () => draw()));
      else w.append(slider(e.kind === 'raise' ? 'More a month' : 'Amount', 0, 100, 0.5, e, 'amount', (v) => money(v) + (e.kind === 'raise' ? ' a month' : ''), () => draw(), e.kind === 'raise' ? toAdd : (p) => Math.round(Math.pow(p / 100, 2) * 2000000 / 1000) * 1000, e.kind === 'raise' ? fromAdd : (v) => Math.sqrt(v / 2000000) * 100));
      w.dataset.kind = e.kind; return w;
    };
    const rebuild = () => { list.replaceChildren(...L.events.map(evRow)); if (!L.events.length) list.append(el('p', 'gq-sm-how', 'Add what you expect: the move, a car, a year at school, selling a company. See what each does to your road.')); draw(); };
    const draw = () => {
      sBorn.show(); list.querySelectorAll('.gq-sm-in').forEach((s) => s.show && s.show());
      const base = X.plan(), tg = X.target(), to = (y) => X.toYear(y);
      const events = L.events.map((e) => e.kind === 'off' ? {at: to(e.year), months: e.months, pause: true} : e.kind === 'raise' ? {at: to(e.year), add: e.amount} : {at: Math.max(1, to(e.year)), lump: (KINDS[e.kind].sign || 1) * e.amount});
      const withE = Object.assign({}, base, {events});
      const m0 = C.runReach(base, tg.amount), m1 = C.runReach(withE, tg.amount);
      const age = (m) => (m === Infinity ? '—' : String(X.yearAt(m) - L.born));
      ans.eye.textContent = tg.name + ' · ' + big(tg.amount);
      ans.big.textContent = m1 === Infinity ? 'Not yet' : 'Age ' + age(m1);
      ans.sub.textContent = m1 === Infinity ? 'Not within 100 years with these events' : 'in ' + X.yearAt(m1) + (m1 === m0 ? ', the same as without them' : '');
      const diff = m0 === Infinity || m1 === Infinity ? null : m1 - m0;
      ans.cells.replaceChildren(cell('Without events', m0 === Infinity ? 'Not yet' : 'Age ' + age(m0)), cell('With events', m1 === Infinity ? 'Not yet' : 'Age ' + age(m1)), cell('Difference', diff == null ? '—' : diff === 0 ? 'None' : X.span(Math.abs(diff)) + (diff > 0 ? ' later' : ' sooner')));
      const run = C.simRun(withE, 1200), low = run.low;
      ans.line.textContent = low < 0 ? 'Careful: at the lowest point you would be ' + big(-low) + ' short. That purchase is bigger than what would be invested by then: move it later, save for it separately, or plan a loan.' : L.events.length ? 'Every purchase also costs what that money would have grown into: that is why a ' + big(20000) + ' car can move the date by more than the price.' : '';
      const yrs = Math.max(15, Math.min(60, (m1 === Infinity ? 480 : Math.max(m0 === Infinity ? 0 : m0, m1)) / 12 + 4)), n = Math.round(yrs) * 12;
      const p0 = C.simRun(base, n, 3), p1 = C.simRun(withE, n, 3);
      chart(fig, {n, Y0: X.Y0, M0: X.M0, born: L.born, series: [{pts: p0, cls: 's0'}, {pts: p1, cls: 's1'}], hlines: [{v: tg.amount, label: tg.name}], vlines: L.events.map((e) => ({k: to(e.year), label: e.label})), marks: m1 <= n ? [{k: m1, v: tg.amount, sel: true}] : [], label: 'Your money by age, with and without your life events'});
      cHead.replaceChildren(el('h3', 'gq-h3', 'Your money by age'), el('span', 'gq-sm-hr', 'Age ' + (X.Y0 - L.born) + ' to ' + (X.Y0 - L.born + Math.round(yrs))));
    };
    rebuild(); return draw;
  }

  // ── Compare: up to three plans raced on one chart ──
  function compareSim(host, X) {
    const st = load(), C = K();
    const ctl = el('div', 'gq-sm-ctl'), ans = answer(), slots = el('div', 'lb-plans');
    const saveB = btn('Save my current Money plan', 'gq-sm-chip gq-sm-reset', () => { if (st.plans.length >= 3) return; const s = X.simState(); st.plans.push({id: Math.random().toString(36).slice(2, 8), name: 'Plan ' + 'ABC'[st.plans.length], s: {add: s.add, g: s.g, r: s.r, biz: s.biz || 0, bizY: s.bizY, real: s.real}}); keep(); rebuild(); });
    ctl.append(group('Your plans', el('p', 'gq-sm-how', 'Set up a plan in Money, save it here, change Money and save again. Up to three.'), chipRow([saveB]), slots));
    const chartP = panel('gq-sm-chart'), cHead = el('div', 'gq-sm-h'), fig = el('figure', 'gq-sm-fig'), leg = el('div');
    chartP.append(cHead, fig, leg);
    const tbl = panel('gq-sm-what'), tH = el('div', 'gq-sm-h'), tL = el('div', 'gq-sm-wl'); tH.append(el('h3', 'gq-h3', 'Side by side')); tbl.append(tH, tL);
    host.append(shell(ctl, ans), chartP, tbl, el('p', 'gq-sm-fine', 'Each plan uses the same start (your TFSA today) and the stop picked in Money. Saved on this device only. Arithmetic, not advice.'));
    const P = (s) => X.plan({add: s.add, g: s.g, r: s.r, biz: s.biz || 0, bizAt: X.toYear(s.bizY || X.Y0 + 2), real: s.real !== false});
    const desc = (s) => money(s.add) + ' a month' + (s.r ? ', +' + pct(s.r) + ' a year' : '') + (s.biz ? ', business ' + money(s.biz) + ' from ' + s.bizY : '') + ', ' + (Math.round(s.g * 1000) / 10) + '% growth';
    const rebuild = () => {
      saveB.hidden = st.plans.length >= 3;
      slots.replaceChildren(...st.plans.map((p, i) => {
        const w = el('div', 'lb-plan s' + (i + 1)), nm = el('input', 'lb-evn'); nm.value = p.name; nm.maxLength = 24; nm.setAttribute('aria-label', 'Plan name');
        nm.addEventListener('input', () => { p.name = nm.value; keep(); draw(); });
        const hd = el('div', 'lb-evh'); hd.append(el('i', 'lb-key s' + (i + 1)), nm, btn('Use in Money', 'lb-x', () => X.usePlan(p.s)), btn('Remove', 'lb-x', () => { st.plans = st.plans.filter((x) => x !== p); keep(); rebuild(); }));
        w.append(hd, el('p', 'gq-sm-how', desc(p.s))); return w;
      }));
      if (!st.plans.length) slots.append(el('p', 'gq-sm-how', 'No plans saved yet.'));
      draw();
    };
    const draw = () => {
      const tg = X.target(), plans = st.plans.map((p, i) => ({p, i, o: P(p.s)})).map((x) => Object.assign(x, {m: C.runReach(x.o, tg.amount)}));
      const best = plans.filter((x) => x.m !== Infinity).sort((a, b) => a.m - b.m)[0];
      ans.eye.textContent = tg.name + ' · ' + big(tg.amount);
      if (!plans.length) { ans.big.textContent = '—'; ans.sub.textContent = 'Save a plan to start racing'; ans.cells.replaceChildren(); ans.line.textContent = ''; }
      else {
        ans.big.textContent = best ? best.p.name : 'None yet'; ans.sub.textContent = best ? 'gets there first, in ' + X.yearAt(best.m) : 'No plan gets there within 100 years';
        ans.cells.replaceChildren(...plans.map((x) => cell(x.p.name, x.m === Infinity ? 'Not yet' : String(X.yearAt(x.m)))));
        const ys = plans.map((x) => x.m).filter((m) => m !== Infinity);
        ans.line.textContent = ys.length > 1 ? 'The spread between the soonest and the latest: ' + X.span(Math.max(...ys) - Math.min(...ys)) + '.' : '';
      }
      const far = Math.max(15, Math.min(60, ...plans.map((x) => (x.m === Infinity ? 40 : x.m / 12 + 3)), 15)), n = Math.round(far) * 12;
      const cur = X.plan();
      chart(fig, {n, Y0: X.Y0, M0: X.M0, series: [{pts: C.simRun(cur, n, 3), cls: 's0'}, ...plans.map((x) => ({pts: C.simRun(x.o, n, 3), cls: 's' + (x.i + 1)}))], hlines: [{v: tg.amount, label: tg.name}], marks: plans.filter((x) => x.m <= n).map((x) => ({k: x.m, v: tg.amount, sel: best && x === best})), label: 'Saved plans raced against each other'});
      cHead.replaceChildren(el('h3', 'gq-h3', 'The race'), el('span', 'gq-sm-hr', X.Y0 + ' to ' + (X.Y0 + Math.round(far))));
      leg.replaceChildren(legend([['s0', 'Money sim now'], ...plans.map((x) => ['s' + (x.i + 1), x.p.name])]));
      const rows = [['Reaches ' + tg.name, (x) => (x.m === Infinity ? 'Not yet' : String(X.yearAt(x.m)))], ['In 10 years', (x) => big(C.simRun(x.o, 120).slice(-1)[0][1])], ['In 20 years', (x) => big(C.simRun(x.o, 240).slice(-1)[0][1])], ['Then it pays, a month', (x) => money(C.simPays(C.simRun(x.o, 240).slice(-1)[0][1]))]];
      tL.replaceChildren(...(plans.length ? rows.map(([k, f]) => { const r = el('div', 'gq-sm-wr lb-row'); r.append(el('span', 'gq-sm-wk', k)); const v = el('span', 'lb-cols'); plans.forEach((x) => v.append(el('b', 's' + (x.i + 1), f(x)))); r.append(v); return r; }) : [el('p', 'gq-sm-how', 'Nothing to compare yet.')]));
    };
    rebuild(); return draw;
  }

  // ── Crash test ──
  const CRASHES = [['Roughly 2008', 0.5, 5], ['Roughly 2000', 0.45, 7], ['Roughly 2020', 0.34, 0.5], ['A bad year', 0.2, 1]];
  function crashSim(host, X) {
    const c = load().crash, C = K();
    if (!c.year || c.year < X.Y0) c.year = X.Y0 + 5;
    const ctl = el('div', 'gq-sm-ctl'), ans = answer();
    const presets = CRASHES.map(([t, d, r]) => btn(t + ' · −' + Math.round(d * 100) + '%', 'gq-sm-chip', () => { c.drop = d; c.rec = r; keep(); draw(); }));
    const sYear = slider('The crash hits in', X.Y0, X.Y0 + 40, 1, c, 'year', String, () => draw());
    const sDrop = slider('It falls by', 5, 70, 1, c, 'drop', (v) => '−' + Math.round(v * 100) + '%', () => draw(), (v) => v / 100, (v) => Math.round(v * 100));
    const sRec = slider('Back to its old path after', 0.5, 12, 0.5, c, 'rec', (v) => (v < 1 ? Math.round(v * 12) + ' months' : v + (v === 1 ? ' year' : ' years')), () => draw());
    const goT = btn('', 'gq-sm-chip gq-sm-tog', () => { c.keepGoing = !c.keepGoing; keep(); draw(); });
    ctl.append(group('The crash', chipRow(presets), sYear, sDrop, sRec), group('What you do', chipRow([goT]), el('p', 'gq-sm-how', 'Keep investing, or stop until it has recovered. Money put in while prices are down buys more.')));
    const chartP = panel('gq-sm-chart'), cHead = el('div', 'gq-sm-h'), fig = el('figure', 'gq-sm-fig');
    chartP.append(cHead, fig, legend([['s1', 'With the crash'], ['s0', 'Without it']]));
    host.append(shell(ctl, ans), chartP, el('p', 'gq-sm-fine', 'The presets are rough, rounded shapes of past falls in big stock indexes, not exact history, and the next one will look different. The market climbs back to its old trend over the recovery, then grows as before. Built on your Money sim. Arithmetic, not advice.'));
    const draw = () => {
      [sYear, sDrop, sRec].forEach((s) => s.show());
      presets.forEach((b, i) => b.setAttribute('aria-pressed', String(CRASHES[i][1] === c.drop && CRASHES[i][2] === c.rec)));
      goT.textContent = c.keepGoing ? 'I keep investing' : 'I stop until it recovers'; goT.setAttribute('aria-pressed', String(!!c.keepGoing));
      const base = X.plan(), tg = X.target(), at = Math.max(1, X.toYear(c.year)), rec = Math.max(1, Math.round(c.rec * 12));
      const hit = Object.assign({}, base, {crash: {at, drop: c.drop, rec}, events: c.keepGoing ? [] : [{at, months: rec, pause: true}]});
      const m0 = C.runReach(base, tg.amount), m1 = C.runReach(hit, tg.amount);
      const n = Math.max(15 * 12, Math.min(720, (m1 === Infinity ? 480 : Math.max(m1, at + rec)) + 36));
      const p0 = C.simRun(base, n, 1), p1 = C.simRun(hit, n, 1);
      const lostAt = p0[at][1] - p1[at][1];
      const backK = (() => { for (let k = at + 1; k <= n; k++) if (p1[k][1] >= p0[k][1] - 1) return k; return Infinity; })();
      ans.eye.textContent = 'A −' + Math.round(c.drop * 100) + '% crash in ' + c.year;
      ans.big.textContent = '−' + big(lostAt);
      ans.sub.textContent = 'gone on paper the day it hits (of ' + big(p0[at][1]) + ')';
      const d = m0 === Infinity || m1 === Infinity ? null : m1 - m0;
      ans.cells.replaceChildren(cell(tg.name, m1 === Infinity ? 'Not yet' : String(X.yearAt(m1))), cell('Without the crash', m0 === Infinity ? 'Not yet' : String(X.yearAt(m0))), cell('Back on track', backK === Infinity ? 'Not in view' : String(X.yearAt(backK))));
      ans.line.textContent = d == null ? '' : (d <= 0 ? (c.keepGoing ? 'Because you kept investing through the dip, you get there ' + (d === 0 ? 'at the same time.' : X.span(-d) + ' sooner than without the crash: everything bought low grew back.') : 'You still get there on time.') : 'It moves ' + tg.name + ' by ' + X.span(d) + '.' + (c.keepGoing ? '' : ' Try “I keep investing” to see the difference staying in makes.'));
      chart(fig, {n, Y0: X.Y0, M0: X.M0, series: [{pts: p0.filter((x) => x[0] % 3 === 0), cls: 's0'}, {pts: p1.filter((x) => x[0] % 3 === 0), cls: 's1'}], hlines: [{v: tg.amount, label: tg.name}], shade: [{from: at, to: Math.min(n, at + rec)}], marks: m1 <= n ? [{k: m1, v: tg.amount, sel: true}] : [], label: 'Your money with and without a market crash'});
      cHead.replaceChildren(el('h3', 'gq-h3', 'Through the crash'), el('span', 'gq-sm-hr', 'Shaded: the fall and the recovery'));
    };
    draw(); return draw;
  }

  const SIMS = {company: companySim, life: lifeSim, compare: compareSim, crash: crashSim};
  // Draw a sim into host. X is the Money sim's context from tabs.js (plan(), target(), dates, the job's monthly take-home, Goals purchases).
  function mount(kind, host, X) { host.replaceChildren(); const f = SIMS[kind]; return f ? f(host, X) : null; }
  window.HQ_LAB = {mount, TABS: [['money', 'Money'], ['company', 'Company'], ['life', 'Life'], ['compare', 'Compare'], ['crash', 'Crash']]};
})();
