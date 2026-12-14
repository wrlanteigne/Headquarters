// Simulator Lab (v166): three ways to play with the future beside the Money simulator in Goals › Simulator.
//   Life game   — each round is a year: pick one of three cards, then the market and life happen. Seeded, replayable (calc.game*).
//   Drag        — drag goal photos onto a big timeline and watch the money line bend and the freedom year move (calc.simRun).
//   Worth later — everyday choices turned into what future you gets, with numbers that count up (calc.simRun).
// Arithmetic only: nothing goes to the plan, the accounts or Supabase. Inputs and runs live on this device in `hq_lab`.
(function () {
  const K = () => window.HQ_CALC;
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  const btn = (t, c, fn) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const money = (v) => (v < 0 ? '−' : '') + '$' + Math.round(Math.abs(v)).toLocaleString('en-CA');
  const big = (v) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e6 ? s + '$' + (Math.round(a / 1e5) / 10) + 'M' : a >= 1e4 ? s + '$' + Math.round(a / 1e3) + 'k' : money(v); };
  const still = () => document.body.classList.contains('no-motion') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const phone = () => window.matchMedia && window.matchMedia('(max-width: 899px)').matches;

  let S = null;
  const load = () => {
    if (S) return S;
    try { const w = JSON.parse(localStorage.getItem('hq_lab') || 'null') || {}; S = {game: w.game || null, runs: Array.isArray(w.runs) ? w.runs.slice(0, 5) : [], drag: Array.isArray(w.drag) ? w.drag.slice(0, 12) : [], worth: w.worth && typeof w.worth === 'object' && !Array.isArray(w.worth) ? w.worth : {}, horizon: w.horizon || 20}; } catch (e) { S = {game: null, runs: [], drag: [], worth: {}, horizon: 20}; }
    return S;
  };
  const keep = () => { try { localStorage.setItem('hq_lab', JSON.stringify(S)); } catch (e) { /* private mode: not remembered */ } };

  // A number that counts to its new value (instant when motion is reduced)
  function counter(node, fmt) {
    let cur = 0, raf = 0;
    return (to) => {
      cancelAnimationFrame(raf);
      if (still() || !isFinite(to) || !isFinite(cur)) { cur = to; node.textContent = fmt(to); return; }
      const from = cur, t0 = performance.now(), dur = 650;
      const step = (now) => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); cur = from + (to - from) * e; node.textContent = fmt(cur); if (p < 1) raf = requestAnimationFrame(step); else cur = to; };
      raf = requestAnimationFrame(step);
    };
  }

  // A small line chart: lines, a target line, years or ages along the bottom
  function chart(fig, o) {
    const ph = phone(), W = ph ? 440 : 900, H = ph ? 240 : 260, L = ph ? 48 : 60, R = ph ? 12 : 20, Tp = 18, B = 26, n = o.n;
    const vals = []; o.series.forEach((s) => s.pts.forEach((p) => vals.push(p[1])));
    const near = o.target && Math.max(...vals) >= o.target * 0.4; if (near) vals.push(o.target); else vals.push(Math.max(...vals) * 1.15);
    const mn = Math.min(0, ...vals), mx = Math.max(1000, ...vals);
    const nice = (x) => { const q = Math.pow(10, Math.floor(Math.log10(x))), m = x / q; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * q; };
    const stp = nice((mx - mn) / 4), top = Math.ceil(mx / stp) * stp, bot = Math.floor(mn / stp) * stp;
    const X = (k) => L + k / n * (W - L - R), Y = (v) => Tp + (1 - (v - bot) / (top - bot)) * (H - Tp - B);
    let g = '';
    for (let v = bot; v <= top * 1.001 + 1e-9; v += stp) g += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="yl" x="' + (L - 10) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + (v ? big(v) : '$0') + '</text>';
    const every = Math.max(1, Math.round((n / 12) / (ph ? 4 : 8)));
    for (let i = 0; i * 12 <= n; i += every) g += '<text class="xl" x="' + X(i * 12).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + esc(o.xl(i)) + '</text>';
    if (near) g += '<line class="tgt" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(o.target).toFixed(1) + '" y2="' + Y(o.target).toFixed(1) + '"/>';
    o.series.forEach((s) => { g += '<path class="lb-ln ' + (s.cls || '') + '" d="' + s.pts.map(([k, v], i) => (i ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ') + '"/>'; });
    fig.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Chart') + '">' + g + '</svg>';
  }

  // ═════════ Life game ═════════
  function gameSim(host, X) {
    const st = load(), C = K(), tg = X.target();
    const age0 = X.born ? X.Y0 - X.born : 20, ageGuess = !X.born, pace = Math.max(100, X.paceNow || 300);
    const fresh = (seed) => C.gameStart(C.gameNew({seed, age: age0, cash: X.start, job: pace, target: tg.amount, mean: C.simRate(X.plan()), buys: X.buys}));
    const wrap = el('div', 'lg-wrap'); host.append(wrap);
    const pctTo = (g) => Math.max(0, Math.min(100, g.cash / g.target * 100));
    const newSeed = () => (Math.floor(Math.random() * 4294967295) >>> 0) || 1;

    const intro = () => {
      const p = el('div', 'panel lg-intro');
      p.append(el('p', 'gq-sm-eye', 'Life game'), el('h2', 'lg-h', 'Play your next 30 years.'),
        el('p', 'lg-p', 'Each round is a year. Pick one of three cards. Then the market moves and life happens. Reach ' + tg.name + ' (' + big(tg.amount) + ') as young as you can, and collect memories on the way.'),
        el('p', 'lg-fine', 'You start where you are: age ' + age0 + (ageGuess ? ' (a guess: add your birth year in Settings › About you)' : '') + ', ' + money(X.start) + ' invested, about ' + money(pace) + ' a month going in. Markets swing around ' + (Math.round(C.simRate(X.plan()) * 1000) / 10) + '% a year on average' + (X.plan().real ? ', after inflation' : '') + '. A game, not a forecast.'));
      p.append(btn('Start', 'btn primary lg-go', () => { st.game = fresh(newSeed()); keep(); draw(); }));
      if (st.runs.length) {
        const r = el('div', 'lg-runs'); r.append(el('p', 'gq-sm-gt', 'Your runs'));
        st.runs.forEach((x) => { const row = el('div', 'gq-sm-wr'); row.append(el('span', 'gq-sm-wk', x.freeAt != null ? 'Free at ' + x.freeAt : 'Not free by ' + x.endAge), el('span', 'lb-when', x.memories + (x.memories === 1 ? ' memory · ' : ' memories · ') + x.path)); r.append(row); });
        p.append(r);
      }
      return p;
    };

    const stats = (g) => {
      const s = el('div', 'panel lg-stats');
      const cellS = (k, v, cls) => { const c = el('div', 'lg-stat' + (cls ? ' ' + cls : '')); c.append(el('small', '', k), el('b', '', v)); return c; };
      const fr = el('div', 'lg-stat lg-free'), bar = el('div', 'lg-bar'), fill = el('i'); fill.style.width = pctTo(g).toFixed(1) + '%'; bar.append(fill);
      fr.append(el('small', '', 'Toward ' + tg.name), bar, el('span', 'lg-pct', Math.round(pctTo(g)) + '%'));
      s.append(cellS('Age', String(g.age), 'lg-age'), cellS('Invested', big(g.cash)), cellS('Business', g.bizOn ? money(g.biz) + '/mo' : 'None yet'), cellS('Memories', String(g.memories)), fr);
      return s;
    };

    const saveRun = (g) => {
      const path = g.log.map((e) => e.card).filter((t) => !/easy/i.test(t)).slice(0, 2).join(', ') || 'steady';
      st.runs.unshift({freeAt: g.freeAt, endAge: g.age, memories: g.memories, path: path.length > 60 ? path.slice(0, 57) + '…' : path});
      st.runs = st.runs.slice(0, 5);
    };

    const end = (g) => {
      const p = el('div', 'panel lg-end');
      p.append(el('p', 'gq-sm-eye', 'Run over'), el('h2', 'lg-h', g.freeAt != null ? 'Free at ' + g.freeAt + '.' : 'At ' + g.age + ' you have ' + big(g.cash) + '.'),
        el('p', 'lg-p', (g.freeAt != null ? 'You reached ' + tg.name + ' in ' + g.year + ' years' : 'Not quite ' + tg.name + ' yet') + (g.bizOn ? ', with a business making ' + money(g.biz) + ' a month' + (g.cos ? ' and ' + g.cos + (g.cos === 1 ? ' company bought' : ' companies bought') : '') : '') + '. ' + g.memories + (g.memories === 1 ? ' memory' : ' memories') + ' along the way.'));
      const tl = el('ol', 'lg-tl'); g.log.forEach((e) => { const li = el('li'); li.append(el('b', '', String(e.age)), el('span', '', e.card + (e.event ? ' · ' + e.event : '') + ' · markets ' + (e.ret >= 0 ? '+' : '−') + Math.abs(Math.round(e.ret * 100)) + '%')); tl.append(li); });
      const more = el('details', 'lg-more'); more.append(el('summary', '', 'The whole run, year by year'), tl);
      const again = el('div', 'gq-sm-chips lg-again');
      again.append(btn('Play again', 'btn primary', () => { st.game = fresh(newSeed()); keep(); draw(); }), btn('Same luck, other choices', 'gq-sm-chip', () => { st.game = fresh(g.seed); keep(); draw(); }), btn('Back', 'gq-sm-chip', () => { st.game = null; keep(); draw(); }));
      p.append(more, again);
      return p;
    };

    const play = (g) => {
      const box = el('div', 'lg-play');
      box.append(stats(g));
      const last = g.log[g.log.length - 1];
      if (last && !g.done) {
        const r = el('div', 'panel lg-year');
        r.append(el('p', 'gq-sm-eye', 'Age ' + last.age + ' · what happened'));
        const lines = el('div', 'lg-lines');
        const line = (t, cls) => lines.append(el('p', 'lg-line' + (cls ? ' ' + cls : ''), t));
        line(last.card + (last.note ? ': ' + last.note : ''));
        if (last.event) line(last.event, 'lg-ev');
        line((last.ret >= 0 ? 'Markets up ' : 'Markets down ') + Math.abs(Math.round(last.ret * 100)) + '%', last.ret >= 0 ? 'up' : 'dn');
        r.append(lines); box.append(r);
      }
      if (!g.done) {
        const h = el('div', 'lg-hand-h'); h.append(el('h3', 'gq-h3', 'Age ' + (g.age + 1) + ': choose one'), btn('Quit run', 'lb-x', () => { st.game = null; keep(); draw(); }));
        const hand = el('div', 'lg-hand');
        g.hand.forEach((c, i) => {
          const b = el('button', 'lg-card'); b.type = 'button'; b.style.setProperty('--i', i);
          b.append(el('span', 'lg-ct', c.t), el('span', 'lg-cd', c.d));
          b.addEventListener('click', () => { if (hand.classList.contains('is-busy')) return; hand.classList.add('is-busy'); b.classList.add('is-picked'); setTimeout(() => { st.game = C.gameStep(g, c.id); if (st.game.done) saveRun(st.game); keep(); draw(); }, still() ? 0 : 240); });
          hand.append(b);
        });
        box.append(h, hand);
      } else box.append(end(g));
      if (g.log.length) {
        const cp = el('div', 'panel gq-sm-chart'), fig = el('figure', 'gq-sm-fig'), hd = el('div', 'gq-sm-h'); hd.append(el('h3', 'gq-h3', 'Your run'), el('span', 'gq-sm-hr', g.cash >= tg.amount * 0.4 ? 'Dashed: ' + tg.name : big(g.cash) + ' of ' + big(tg.amount))); cp.append(hd, fig);
        const pts = [[0, X.start]].concat(g.log.map((e) => [e.year * 12, e.cash]));
        chart(fig, {n: Math.max(10, g.year) * 12, series: [{pts, cls: 's1'}], target: tg.amount, xl: (i) => 'Age ' + (g.age0 + i), label: 'Invested money by age in this run'});
        box.append(cp);
      }
      return box;
    };

    const draw = () => {
      if (st.game && st.game.target !== tg.amount) { st.game = null; keep(); }
      wrap.replaceChildren(st.game ? play(st.game) : intro());
    };
    draw(); return draw;
  }

  // ═════════ Drag your future ═════════
  const TRAY = [
    {id: 'trip', name: 'Big trip', cost: 6000},
    {id: 'car', name: 'A car', cost: 30000},
    {id: 'off', name: 'A year off', cost: 0, pause: 12},
    {id: 'wed', name: 'Wedding', cost: 25000},
    {id: 'win', name: 'Windfall', cost: -20000},
  ];
  function dragSim(host, X) {
    const st = load(), C = K(), tg = X.target(), YEARS = 40, n = YEARS * 12;
    const items = () => (X.buys || []).map((b, i) => ({id: 'g' + i, name: b.name, cost: b.cost, img: b.img})).concat(TRAY);
    const panel = el('div', 'panel dr');
    const head = el('div', 'dr-head'), eye = el('p', 'gq-sm-eye', tg.name + ' · ' + big(tg.amount)), yr = el('b', 'dr-yr'), sub = el('p', 'dr-sub');
    head.append(eye, yr, sub);
    const tray = el('div', 'dr-tray'), trayT = el('p', 'gq-sm-gt', 'Drag onto the timeline, or tap to drop one in');
    const stage = el('div', 'dr-stage'), fig = el('div', 'dr-fig'), pins = el('div', 'dr-pins'), bin = el('div', 'dr-bin', 'Drop here to remove');
    stage.append(fig, pins);
    const foot = el('div', 'dr-foot');
    panel.append(head, trayT, tray, stage, bin, foot);
    host.append(panel, el('p', 'gq-sm-fine', 'Built on your Money sim (monthly amount, raise, business profit, growth, today’s dollars). A purchase comes out of your investments that year; a year off stops the job saving. Tap a pin to see what it costs you in time. Arithmetic, not advice.'));
    let yrMode = 'year';
    const yrCount = counter(yr, (v) => (!isFinite(v) ? 'Not yet' : yrMode === 'money' ? big(v) : String(Math.round(v))));
    const uid = () => Math.random().toString(36).slice(2, 8);
    const evOf = (list) => list.map((d) => d.pause ? {at: X.toYear(d.year), months: d.pause, pause: true} : {at: Math.max(1, X.toYear(d.year)), lump: -d.cost});
    const withList = (list) => Object.assign({}, X.plan(), {events: evOf(list)});

    let G = null;
    const draw = () => {
      const ph = phone(), W = ph ? 440 : 1000, H = ph ? 300 : 360, L = ph ? 44 : 58, R = ph ? 10 : 18, Tp = 20, B = 26;
      const base = C.simRun(X.plan(), n, 3), withE = C.simRun(withList(st.drag), n, 3);
      const vals = base.map((p) => p[1]).concat(withE.map((p) => p[1])), showT = Math.max(...vals) >= tg.amount * 0.4; if (showT) vals.push(tg.amount);
      const mx = Math.max(1000, ...vals) * 1.05, mn = Math.min(0, ...vals);
      const Xp = (k) => L + k / n * (W - L - R), Yp = (v) => Tp + (1 - (v - mn) / (mx - mn)) * (H - Tp - B);
      G = {W, H, Xp, Yp, toK: (px) => Math.max(0, Math.min(n, (px - L) / (W - L - R) * n))};
      let g = showT ? '<line class="tgt" x1="' + L + '" x2="' + (W - R) + '" y1="' + Yp(tg.amount).toFixed(1) + '" y2="' + Yp(tg.amount).toFixed(1) + '"/>' : '';
      { const span = mx - mn, q = Math.pow(10, Math.floor(Math.log10(span / 3))), stp = [1, 2, 2.5, 5, 10].map((m) => m * q).find((v) => span / v <= 4) || q * 10;
        for (let v = Math.ceil(mn / stp) * stp; v <= mx; v += stp) g += '<text class="xl dr-yl" x="' + (L - 8) + '" y="' + (Yp(v) + 4).toFixed(1) + '" text-anchor="end">' + (v ? big(v) : '$0') + '</text><line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + Yp(v).toFixed(1) + '" y2="' + Yp(v).toFixed(1) + '"/>'; }
      for (let i = 0; i <= YEARS; i += ph ? 10 : 5) g += '<line class="gl" x1="' + Xp(i * 12).toFixed(1) + '" x2="' + Xp(i * 12).toFixed(1) + '" y1="' + Tp + '" y2="' + (H - B) + '"/><text class="xl" x="' + Xp(i * 12).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + (X.Y0 + i) + '</text>';
      const path = (a) => a.map(([k, v], i) => (i ? 'L' : 'M') + Xp(k).toFixed(1) + ' ' + Yp(v).toFixed(1)).join(' ');
      g += '<path class="lb-ln s0" d="' + path(base) + '"/><path class="dr-area" d="' + path(withE) + ' L' + Xp(n).toFixed(1) + ' ' + Yp(mn).toFixed(1) + ' L' + Xp(0) + ' ' + Yp(mn).toFixed(1) + 'z"/><path class="lb-ln s1" d="' + path(withE) + '"/>';
      const m1 = C.runReach(withList(st.drag), tg.amount), m0 = C.runReach(X.plan(), tg.amount);
      if (m1 <= n) g += '<line class="dr-free" x1="' + Xp(m1).toFixed(1) + '" x2="' + Xp(m1).toFixed(1) + '" y1="' + Tp + '" y2="' + (H - B) + '"/><circle class="mk sel" cx="' + Xp(m1).toFixed(1) + '" cy="' + Yp(tg.amount).toFixed(1) + '" r="6"/>';
      fig.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Your money over 40 years with the goals you placed">' + g + '</svg>';
      // Within the 40 years shown: the year you reach the stop. Further out: what you'd have in the last year, so the number always moves.
      const inView = m1 <= n;
      if (inView) {
        eye.textContent = tg.name + ' · ' + big(tg.amount);
        yrCount(X.yearAt(m1)); yrMode = 'year';
        const d = m0 === Infinity ? null : m1 - m0;
        sub.textContent = st.drag.length ? (d === 0 ? 'the same year as without them' : d == null ? 'sooner than without them' : X.span(Math.abs(d)) + (d > 0 ? ' later' : ' sooner') + ' than without them') : 'the year you reach it. Drag something onto the line and watch it move';
      } else {
        const endV = withE[withE.length - 1][1], endB = base[base.length - 1][1];
        eye.textContent = 'Your money in ' + (X.Y0 + YEARS);
        yrMode = 'money'; yrCount(endV);
        sub.textContent = st.drag.length ? (Math.round(endB - endV) === 0 ? 'the same as without them' : big(Math.abs(endB - endV)) + (endB > endV ? ' less' : ' more') + ' than without them') + ' · ' + tg.name + ' is further out than ' + (X.Y0 + YEARS) : tg.name + ' is further out than ' + (X.Y0 + YEARS) + '. Drag something onto the line and watch this move';
      }
      const spent = st.drag.reduce((a, x) => a + Math.max(0, x.cost), 0), low = C.simRun(withList(st.drag), 1200).low;
      foot.replaceChildren(...[['On the line', String(st.drag.length)], ['Spent', big(spent)], ['Lowest point', low < 0 ? big(-low) + ' short' : 'Never short']].map(([k, v]) => { const c = el('div', 'dr-stat' + (k === 'Lowest point' && low < 0 ? ' dn' : '')); c.append(el('small', '', k), el('b', '', v)); return c; }));
      placePins(withE);
    };
    // Pins: a photo (or a label) on the line at its year. Drag sideways to move, drop on the bin to remove, tap for its cost in time.
    // (v175) Pins are kept and moved, not rebuilt: rebuilding removed the pin under the finger mid-drag, which ended the drag after one year.
    const placePins = (withE) => {
      const have = new Map([...pins.children].map((p) => [p.dataset.id, p]));
      st.drag.forEach((d) => {
        let p = have.get(d.id);
        if (p && p._d !== d) { p.remove(); p = null; }
        if (!p) {
          p = el('button', 'dr-pin' + (d.img ? ' has-img' : '')); p.type = 'button'; p.dataset.id = d.id; p._d = d;
          if (d.img) { const im = el('img'); im.src = d.img; im.alt = ''; im.referrerPolicy = 'no-referrer'; im.draggable = false; p.append(im); }
          p.append(el('span', 'dr-pl'));
          p.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); d.year = Math.max(X.Y0, Math.min(X.Y0 + YEARS, d.year + (e.key === 'ArrowRight' ? 1 : -1))); keep(); draw(); }
            else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); st.drag = st.drag.filter((x) => x !== d); keep(); draw(); }
          });
          drag(p, d, false);
          pins.append(p);
        }
        have.delete(d.id);
        p.querySelector('.dr-pl').textContent = d.name + ' · ' + d.year;
        const k = X.toYear(d.year), pt = withE.reduce((a, x) => (Math.abs(x[0] - k) < Math.abs(a[0] - k) ? x : a), withE[0]);
        p.style.left = (G.Xp(k) / G.W * 100) + '%'; p.style.top = (G.Yp(pt[1]) / G.H * 100) + '%'; p.dataset.x = G.Xp(k) / G.W;
        p.setAttribute('aria-label', d.name + ' in ' + d.year + '. Drag or use the arrow keys to move it; Delete removes it');
      });
      have.forEach((p) => p.remove());
      // Pins close together climb in levels so none hides another (about 90px apart on screen)
      const w = stage.getBoundingClientRect().width || 900, lv = [];
      [...pins.children].sort((a, b) => a.dataset.x - b.dataset.x).forEach((p) => {
        const x = p.dataset.x * w; let l = 0; while (lv[l] != null && x - lv[l] < 90) l++; lv[l] = x; p.style.setProperty('--lv', l);
      });
    };
    const yearAtPx = (clientX) => { const sr = stage.getBoundingClientRect(), k = G.toK((clientX - sr.left) / sr.width * G.W); return Math.max(X.Y0, Math.min(X.Y0 + YEARS, X.Y0 + Math.round((k + X.M0) / 12))); };
    // One drag handler for tray cards (new) and pins (existing)
    const drag = (node, item, isNew) => {
      node.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        const r0 = {x: e.clientX, y: e.clientY}; let moved = false, ghost = null, live = isNew ? null : item, raf = 0;
        try { node.setPointerCapture(e.pointerId); } catch (err) { /* old browser */ }
        const move = (ev) => {
          if (!moved && Math.hypot(ev.clientX - r0.x, ev.clientY - r0.y) < 6) return;
          if (!moved) { moved = true; panel.classList.add('is-dragging'); if (isNew) { ghost = node.cloneNode(true); ghost.classList.add('dr-ghost'); document.body.append(ghost); } }
          ev.preventDefault();
          if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; }
          const sr = stage.getBoundingClientRect(), over = ev.clientX >= sr.left && ev.clientX <= sr.right && ev.clientY >= sr.top - 30 && ev.clientY <= sr.bottom;
          const br = bin.getBoundingClientRect(); bin.classList.toggle('is-over', !isNew && ev.clientY >= br.top - 10);
          if (over) {
            const year = yearAtPx(ev.clientX);
            if (isNew && !live && st.drag.length < 12) { live = {id: uid(), name: item.name, cost: item.cost || 0, pause: item.pause || 0, img: item.img || null, year}; st.drag.push(live); if (ghost) ghost.classList.add('is-in'); }
            if (live && live.year !== year) { live.year = year; cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
          }
        };
        const up = (ev) => {
          window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
          panel.classList.remove('is-dragging'); if (ghost) ghost.remove(); bin.classList.remove('is-over');
          if (!moved) {
            if (isNew) { if (st.drag.length < 12) { st.drag.push({id: uid(), name: item.name, cost: item.cost || 0, pause: item.pause || 0, img: item.img || null, year: X.Y0 + 5}); keep(); draw(); } }
            else showCost(item);
            return;
          }
          const br = bin.getBoundingClientRect();
          if (!isNew && ev.clientY >= br.top - 10) st.drag = st.drag.filter((x) => x !== item);
          keep(); draw();
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      });
    };
    // Tap a pin: what it costs in time, and a remove button
    const showCost = (d) => {
      const m0 = C.runReach(withList(st.drag.filter((x) => x !== d)), tg.amount), m1 = C.runReach(withList(st.drag), tg.amount);
      const diff = m0 === Infinity || m1 === Infinity ? null : m1 - m0;
      const pop = el('div', 'dr-pop'); pop.setAttribute('role', 'status');
      pop.append(el('b', '', d.name + ' in ' + d.year), el('span', '', d.pause ? d.pause + ' months without job saving' : d.cost < 0 ? big(-d.cost) + ' coming in' : big(d.cost)), el('span', 'dr-popd', diff == null ? '' : diff === 0 ? 'Doesn’t move ' + tg.name : 'Moves ' + tg.name + ' ' + X.span(Math.abs(diff)) + (diff > 0 ? ' later' : ' sooner')));
      const acts = el('div', 'dr-popa'); acts.append(btn('Remove', 'lb-x', () => { st.drag = st.drag.filter((x) => x !== d); keep(); pop.remove(); draw(); }), btn('Close', 'lb-x', () => pop.remove())); pop.append(acts);
      panel.querySelectorAll('.dr-pop').forEach((x) => x.remove()); head.append(pop);
    };
    tray.append(...items().map((it) => {
      const c = el('button', 'dr-card' + (it.img ? ' has-img' : '')); c.type = 'button';
      if (it.img) { const im = el('img'); im.src = it.img; im.alt = ''; im.referrerPolicy = 'no-referrer'; im.draggable = false; im.loading = 'lazy'; im.addEventListener('error', () => { im.remove(); c.classList.remove('has-img'); }); c.append(im); }
      const tx = el('span', 'dr-ct'); tx.append(el('b', '', it.name), el('small', '', it.pause ? it.pause + ' months off' : it.cost < 0 ? '+' + big(-it.cost) : big(it.cost))); c.append(tx);
      c.setAttribute('aria-label', 'Add ' + it.name + ' to the timeline'); drag(c, it, true); return c;
    }));
    draw(); return draw;
  }

  // ═════════ What's it worth later ═════════
  const HABITS = [
    {id: 'takeout', t: 'Cook instead of takeout', amt: 18, per: 2, unit: 'week', d: (a, p) => 'Skip a ' + money(a) + ' takeout, ' + p + '× a week'},
    {id: 'coffee', t: 'Coffee at home', amt: 6, per: 5, unit: 'week', d: (a, p) => 'A ' + money(a) + ' coffee, ' + p + '× a week'},
    {id: 'shift', t: 'An extra shift', amt: 170, per: 1, unit: 'month', d: (a, p) => p + ' extra shift' + (p > 1 ? 's' : '') + ' a month, about ' + money(a) + ' each after tax'},
    {id: 'invest', t: 'A little every week', amt: 25, per: 1, unit: 'week', d: (a) => money(a) + ' invested every week'},
    {id: 'sub', t: 'Cancel a subscription', amt: 20, per: 1, unit: 'month', d: (a) => 'A ' + money(a) + ' a month subscription, gone'},
    {id: 'sell', t: 'Sell what you don’t use', amt: 300, per: 1, unit: 'once', d: (a) => money(a) + ' once, invested'},
  ];
  function worthSim(host, X) {
    const st = load(), C = K(), tg = X.target();
    HABITS.forEach((h) => { if (!st.worth[h.id]) st.worth[h.id] = {on: false, amt: h.amt, per: h.per}; });
    // The shift starts at what a shift really leaves him (9 paid hours at his net rate from logged cheques), unless he has changed it
    if (X.shiftNet && !st.worth.shift.set && st.worth.shift.amt === 170) st.worth.shift.amt = X.shiftNet;
    const monthly = (h) => { const w = st.worth[h.id]; return h.unit === 'week' ? w.amt * w.per * 52 / 12 : h.unit === 'month' ? w.amt * w.per : 0; };
    const once = (h) => (h.unit === 'once' ? st.worth[h.id].amt : 0);
    const P = X.plan();
    const worthOf = (add, lump, months) => C.simRun({start: 0, add, g: P.g, real: P.real, infl: 0.025, events: lump ? [{at: 1, lump}] : []}, months).slice(-1)[0][1];

    const top = el('div', 'panel wo-top'), eye = el('p', 'gq-sm-eye', 'Future you gets'), num = el('b', 'wo-num', '$0'), sub = el('p', 'wo-sub'), hz = el('div', 'gq-sm-chips wo-hz'), extra = el('p', 'wo-extra');
    top.append(eye, num, sub, hz, extra);
    const grid = el('div', 'wo-grid');
    host.append(top, grid, el('p', 'gq-sm-fine', 'Every amount is invested at your Money sim’s growth, ' + (P.real ? 'in today’s dollars' : 'in future dollars') + '. ' + (X.shiftNet ? 'The shift starts at 9 paid hours at your take-home rate from logged cheques; change it if a shift leaves you more or less.' : 'The shift amount is a guess: set it to what a shift actually leaves you.') + ' Arithmetic, not advice.'));
    const count = counter(num, (v) => money(v));
    const HZ = [[10, 'In 10 years'], [20, 'In 20 years'], [30, 'In 30 years']];
    if (X.born && 65 - (X.Y0 - X.born) > 30) HZ.push([65 - (X.Y0 - X.born), 'At 65']);
    if (!HZ.some((h) => h[0] === st.horizon)) st.horizon = 20;
    const draw = () => {
      const on = HABITS.filter((h) => st.worth[h.id].on), add = on.reduce((a, h) => a + monthly(h), 0), lump = on.reduce((a, h) => a + once(h), 0);
      const months = st.horizon * 12, total = on.length ? worthOf(add, lump, months) : 0;
      count(total);
      const put = add * months + lump;
      sub.textContent = on.length ? 'from ' + money(add) + ' a month' + (lump ? ' and ' + money(lump) + ' once' : '') + '. You put in ' + big(put) + '; growth adds ' + big(Math.max(0, total - put)) + '.' : 'Tap the choices below to see what they add up to.';
      hz.replaceChildren(...HZ.map(([y, t]) => { const b = btn(t, 'gq-sm-chip', () => { st.horizon = y; keep(); draw(); }); b.setAttribute('aria-pressed', String(st.horizon === y)); return b; }));
      const m0 = C.runReach(P, tg.amount), m1 = on.length ? C.runReach(Object.assign({}, P, {add: P.add + add, events: lump ? [{at: 1, lump}] : []}), tg.amount) : m0;
      extra.textContent = !on.length || m1 > 720 ? '' : m0 !== Infinity && m1 !== Infinity && m0 > m1 ? 'Added to your plan, ' + tg.name + ' comes ' + X.span(m0 - m1) + ' sooner, in ' + X.yearAt(m1) + '.' : m0 === Infinity && m1 !== Infinity ? 'Added to your plan, it gets you to ' + tg.name + ' by ' + X.yearAt(m1) + '.' : '';
      grid.replaceChildren(...HABITS.map((h) => {
        const w = st.worth[h.id], t = el('div', 'wo-tile' + (w.on ? ' is-on' : ''));
        const main = el('button', 'wo-main'); main.type = 'button'; main.setAttribute('aria-pressed', String(w.on));
        main.append(el('span', 'wo-t', h.t), el('span', 'wo-d', h.d(w.amt, w.per)), el('b', 'wo-v', '= ' + big(worthOf(monthly(h), once(h), months)) + ' later'));
        main.addEventListener('click', () => { w.on = !w.on; keep(); draw(); });
        const adj = el('div', 'wo-adj'), sz = h.amt >= 100 ? 10 : 1;
        const step = (lab, aria, f) => { const b = btn(lab, 'wo-step', () => { f(); keep(); draw(); }); b.setAttribute('aria-label', aria); return b; };
        adj.append(step('−', 'Less', () => { w.amt = Math.max(sz, w.amt - sz); w.set = true; }), el('span', 'wo-amt', money(w.amt)), step('+', 'More', () => { w.amt += sz; w.set = true; }));
        if (h.unit !== 'once' && h.id !== 'invest' && h.id !== 'sub') adj.append(el('i', 'wo-sep'), step('−', 'Fewer times', () => { w.per = Math.max(1, w.per - 1); }), el('span', 'wo-amt', w.per + '×'), step('+', 'More times', () => { w.per = Math.min(h.unit === 'week' ? 7 : 8, w.per + 1); }));
        t.append(main, adj); return t;
      }));
    };
    draw(); return draw;
  }

  const SIMS = {game: gameSim, drag: dragSim, worth: worthSim};
  function mount(kind, host, X) { host.replaceChildren(); const f = SIMS[kind]; return f ? f(host, X) : null; }
  window.HQ_LAB = {mount, TABS: [['money', 'Money'], ['game', 'Life game'], ['drag', 'Drag your future'], ['worth', 'Worth later']]};
})();
