// Training (v155): Life › Training, and the gym mode that logs a session one exercise at a time.
// The program, data layer and LiftLog import stay in body.js (HQ_BODY); records and trends come from calc (tested).
// Gym mode: steppers for weight and reps, a tick per set that starts the rest timer (vibrates when rest is over),
// the screen kept awake, and every tap saved on the phone (hq_wk) so a locked screen or a reload resumes where you were.
// A session saves to `workouts` exactly as before: {kind: 'strength', step, exercises: [{name, sets: [{lb, reps}]}], note, minutes}.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, a) => { const e = document.createElementNS(NS, tag); Object.entries(a || {}).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const K = () => window.HQ_CALC, B = () => window.HQ_BODY;
  const KEY = 'hq_wk';
  let ctx = null, ui = null, tick = null, wake = null;

  const today = () => K().ymd(new Date());
  const dayName = (s) => K().parse(s).toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'});
  const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.step && Date.now() - d.startedAt < 12 * 3600e3 ? d : null; } catch (e) { return null; } };
  const keep = (d) => { try { if (d) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY); } catch (e) { /* storage full or off */ } };
  const lastOf = (name) => B().logs().filter((w) => w.kind === 'strength').sort((a, b) => (a.date < b.date ? 1 : -1)).map((w) => ({date: w.date, ex: (w.exercises || []).find((e) => e.name === name)})).find((x) => x.ex);

  // ---------- gym mode ----------
  function fresh(step) {
    const P = B().program[step], L = B().logs();
    return {step, startedAt: Date.now(), i: 0, note: '', restEnd: null, ex: P.map(([name, sets, lo, hi, inc, rest]) => {
      const sg = K().suggest(name, lo, hi, inc, L);
      return {name, lo, hi, rest, inc, sg: sg.lb || null, why: sg.why || '', sets: Array.from({length: sets}, () => ({lb: sg.lb || '', reps: '', done: false}))};
    })};
  }
  function start(step) {
    if (!ctx) return;
    let d = load();
    if (!d || d.step !== step) d = fresh(step);
    keep(d); open(d);
  }
  async function stayAwake(on) {
    try { if (on && 'wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } if (!on && wake) { await wake.release(); wake = null; } } catch (e) { wake = null; }
  }
  function close(keepDraft) {
    clearInterval(tick); tick = null; stayAwake(false);
    if (ui) { ui.remove(); ui = null; document.body.classList.remove('wk-on'); }
    if (!keepDraft) keep(null);
    if (window.HQ_LIFE) window.HQ_LIFE.redraw();
  }
  function open(d) {
    if (ui) ui.remove();
    ui = el('div', 'wk-mode'); ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-label', 'Workout: ' + d.step);
    document.body.append(ui); document.body.classList.add('wk-on');
    stayAwake(true);
    draw(d);
    clearInterval(tick); tick = setInterval(() => restTick(d), 500);
  }
  function stepper(val, step, label, onChange, mode, hint) {
    const w = el('div', 'wk-st');
    const inp = el('input', 'wk-in'); inp.type = 'number'; inp.inputMode = mode; inp.value = val === '' || val == null ? '' : String(val); inp.setAttribute('aria-label', label); inp.step = String(step); if (hint) inp.placeholder = hint;
    const set = (v) => { inp.value = v; onChange(v === '' ? '' : +v); };
    const m = btn('−', 'wk-sb', () => set(Math.max(0, (+inp.value || 0) - step))); m.setAttribute('aria-label', 'Less ' + label);
    const p = btn('+', 'wk-sb', () => set((+inp.value || 0) + step)); p.setAttribute('aria-label', 'More ' + label);
    inp.addEventListener('change', () => onChange(inp.value === '' ? '' : +inp.value));
    w.append(m, inp, p); return w;
  }
  function draw(d) {
    if (!ui) return;
    const ex = d.ex[d.i], n = d.ex.length, doneSets = d.ex.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0), allSets = d.ex.reduce((t, e) => t + e.sets.length, 0);
    const top = el('header', 'wk-top');
    top.append(btn('Close', 'wk-x', () => close(true)));
    const pr = el('div', 'wk-pr'); pr.append(el('span', '', d.step + ' · ' + (d.i + 1) + ' of ' + n));
    const bar = el('i', 'wk-bar'); const fill = el('b'); fill.style.width = Math.round(doneSets / Math.max(1, allSets) * 100) + '%'; bar.append(fill); pr.append(bar);
    top.append(pr, btn('Finish', 'wk-fin', () => summary(d)));
    const main = el('main', 'wk-main');
    main.append(el('div', 'wk-name', ex.name), el('p', 'wk-target', ex.sets.length + ' sets × ' + ex.lo + '–' + ex.hi + ' reps · rest ' + ex.rest));
    const adj = window.HQ_LIFE && window.HQ_LIFE.recovery ? window.HQ_LIFE.recovery() : {level: 'normal'};
    if (adj.level !== 'normal') main.append(el('p', 'wk-sug', adj.level === 'lighter' ? 'Lighter today (' + adj.why + '): drop the last set and stop 2 reps short.' : 'Today was meant for ' + (adj.level === 'rest' ? 'rest' : 'mobility') + ' (' + adj.why + '). Keep it easy if you train.'));
    if (ex.sg) main.append(el('p', 'wk-sug', 'Suggested ' + ex.sg + ' lb. ' + ex.why));
    const lt = lastOf(ex.name);
    main.append(el('p', 'wk-last', lt ? 'Last time (' + dayName(lt.date) + '): ' + lt.ex.sets.map((s) => (s.lb ? s.lb + '×' : '') + s.reps).join(', ') : 'First time logging this one: pick a weight you could do ' + (ex.hi + 2) + ' times.'));
    const ol = el('ol', 'wk-sets');
    const hd = el('li', 'wk-sh'); hd.setAttribute('aria-hidden', 'true'); hd.append(el('span', '', '#'), el('span', '', 'Weight, lb'), el('span', '', 'Reps'), el('span', '', 'Done')); ol.append(hd);
    ex.sets.forEach((s, j) => {
      const li = el('li', 'wk-set' + (s.done ? ' is-done' : ''));
      li.append(el('span', 'wk-sn', String(j + 1)),
        stepper(s.lb, 5, 'set ' + (j + 1) + ' pounds', (v) => { s.lb = v; keep(d); }, 'decimal'),
        stepper(s.reps, 1, 'set ' + (j + 1) + ' reps', (v) => { s.reps = v; keep(d); }, 'numeric', ex.lo + '–' + ex.hi));
      const ok = btn('', 'wk-ok', () => {
        s.done = !s.done;
        if (s.done && (s.reps === '' || s.reps == null)) s.reps = ex.lo;
        if (s.done && j + 1 < ex.sets.length && (ex.sets[j + 1].lb === '' || ex.sets[j + 1].lb == null)) ex.sets[j + 1].lb = s.lb;
        d.restEnd = s.done ? Date.now() + K().restSec(ex.rest) * 1000 : null; d.restFor = ex.name;
        keep(d); draw(d);
      });
      ok.setAttribute('aria-label', (s.done ? 'Undo set ' : 'Done: set ') + (j + 1)); ok.setAttribute('aria-pressed', String(s.done));
      li.append(ok); ol.append(li);
    });
    main.append(ol);
    const more = el('div', 'wk-more');
    more.append(btn('+ Add a set', 'wk-link', () => { const l = ex.sets[ex.sets.length - 1]; ex.sets.push({lb: l ? l.lb : '', reps: '', done: false}); keep(d); draw(d); }));
    if (ex.sets.length > 1 && !ex.sets[ex.sets.length - 1].done) more.append(btn('Remove last set', 'wk-link', () => { ex.sets.pop(); keep(d); draw(d); }));
    main.append(more);
    const foot = el('footer', 'wk-foot');
    const rest = el('div', 'wk-rest'); rest.id = 'wk-rest'; foot.append(rest);
    const nav = el('div', 'wk-nav');
    const prev = btn('← Previous', 'wk-nb', () => { d.i = Math.max(0, d.i - 1); keep(d); draw(d); }); prev.disabled = d.i === 0;
    const allDone = ex.sets.every((s) => s.done);
    const nx = d.i < n - 1 ? btn('Next: ' + d.ex[d.i + 1].name.replace(/ \(.*\)$/, ''), 'wk-nb wk-nb-next' + (allDone ? ' is-ready' : ''), () => { d.i++; keep(d); draw(d); main.scrollTop = 0; })
      : btn('Finish workout', 'wk-nb wk-nb-next' + (allDone ? ' is-ready' : ''), () => summary(d));
    nav.append(prev, nx); foot.append(nav);
    ui.replaceChildren(top, main, foot);
    restTick(d);
  }
  function restTick(d) {
    const r = document.getElementById('wk-rest'); if (!r) return;
    if (!d.restEnd) { r.replaceChildren(); r.className = 'wk-rest'; return; }
    const left = Math.round((d.restEnd - Date.now()) / 1000);
    if (left <= 0) {
      if (!r.classList.contains('is-over')) { try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* none */ } }
      r.className = 'wk-rest is-over'; r.replaceChildren(el('span', '', 'Rest over: next set'), btn('Dismiss', 'wk-link', () => { d.restEnd = null; keep(d); restTick(d); }));
      return;
    }
    r.className = 'wk-rest is-on';
    const t = el('b', 'wk-clock', Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
    r.replaceChildren(el('span', '', 'Rest'), t, btn('+30 s', 'wk-link', () => { d.restEnd += 30000; keep(d); restTick(d); }), btn('Skip', 'wk-link', () => { d.restEnd = null; keep(d); restTick(d); }));
  }
  function summary(d) {
    const exercises = d.ex.map((e) => ({name: e.name, sets: e.sets.filter((s) => +s.reps > 0 && (s.done || s.lb !== '')).filter((s) => s.done).map((s) => ({lb: +s.lb || 0, reps: +s.reps}))})).filter((e) => e.sets.length);
    const sets = exercises.reduce((t, e) => t + e.sets.length, 0), vol = exercises.reduce((t, e) => t + e.sets.reduce((u, s) => u + s.lb * s.reps, 0), 0);
    const mins = Math.max(1, Math.round((Date.now() - d.startedAt) / 60000)), hits = K().newPrs(B().logs(), exercises);
    const w = el('main', 'wk-main wk-sum');
    w.append(el('p', 'lo-k', d.step + ' · ' + dayName(today())), el('div', 'wk-name', sets ? sets + ' sets done' : 'No sets ticked yet'));
    const g = el('div', 'wk-stats');
    [[String(exercises.length), 'exercises'], [Math.round(vol).toLocaleString('en-CA'), 'lb moved'], [mins + ' min', 'so far']].forEach(([v, l]) => { const b = el('div'); b.append(el('b', '', v), el('span', '', l)); g.append(b); });
    w.append(g);
    if (hits.length) { const ul = el('ul', 'wk-prs'); hits.forEach((h) => ul.append(el('li', '', 'New best: ' + h.name + ' (estimated max ' + h.e1 + ' lb, was ' + h.was + ')'))); w.append(ul); }
    const skipped = d.ex.filter((e) => !e.sets.some((s) => s.done)).map((e) => e.name);
    if (skipped.length && sets) w.append(el('p', 'wk-last', 'Not done: ' + skipped.join(', ') + '. That’s fine: next time picks up from what you logged.'));
    const note = el('textarea', 'wk-note'); note.rows = 2; note.placeholder = 'How did it feel? (optional)'; note.value = d.note || ''; note.addEventListener('input', () => { d.note = note.value; keep(d); });
    w.append(note);
    const foot = el('footer', 'wk-foot'), nav = el('div', 'wk-nav');
    nav.append(btn('← Back', 'wk-nb', () => draw(d)), btn('Save workout', 'wk-nb wk-nb-next is-ready', async (e) => {
      if (!sets) { ctx.toast('Tick at least one set first.'); return; }
      e.target.disabled = true;
      const ok = await B().insert({kind: 'strength', step: d.step, exercises, minutes: mins, note: (d.note || '').trim() || null}, d.step + ' saved' + (hits.length ? ' · ' + hits.length + (hits.length === 1 ? ' new best' : ' new bests') : '') + '. Next: ' + B().seq[(B().seq.indexOf(d.step) + 1) % B().seq.length] + '.');
      if (ok) close(false); else e.target.disabled = false;
    }));
    foot.append(nav);
    const top = el('header', 'wk-top'); top.append(btn('Close', 'wk-x', () => close(true)), el('div', 'wk-pr', 'Finish'), el('span'));
    ui.replaceChildren(top, w, foot);
  }

  // ---------- Life › Training ----------
  function trend(points) {
    const W = 200, H = 44, s = svg('svg', {viewBox: '0 0 ' + W + ' ' + H, class: 'tr-line', 'aria-hidden': 'true'});
    if (points.length < 2) { s.append(svg('circle', {cx: W - 6, cy: H / 2, r: 3.5, class: 'tr-dot'})); return s; }
    const lo = Math.min(...points.map((p) => p.e1)), hi = Math.max(...points.map((p) => p.e1)), span = hi - lo || 1;
    const xy = points.map((p, i) => [6 + i * (W - 12) / (points.length - 1), H - 6 - (p.e1 - lo) / span * (H - 12)]);
    s.append(svg('polyline', {points: xy.map((q) => q.join(',')).join(' '), class: 'tr-path'}));
    const l = xy[xy.length - 1]; s.append(svg('circle', {cx: l[0], cy: l[1], r: 3.5, class: 'tr-dot'}));
    return s;
  }
  function panel() {
    const w = el('div', 'lo-sec tr'), L = B().logs(), n = B().next(), t = today(), wk = K().weekCounts(L, t), d = load();
    if (d) {
      const rb = el('div', 'tr-resume'), done = d.ex.reduce((x, e) => x + e.sets.filter((s) => s.done).length, 0);
      rb.append(el('span', '', d.step + ' in progress · ' + done + (done === 1 ? ' set' : ' sets') + ' done'), btn('Resume', 'btn primary', () => open(d)), btn('Discard', 'wk-link', () => { keep(null); window.HQ_LIFE.redraw(); }));
      w.append(rb);
    }
    // The next session
    const hero = el('section', 'lo-hero tr-hero');
    const kind = (() => { try { return window.HQ_PLAN.build(t).kind; } catch (e) { return null; } })(), plan = B().today(kind);
    hero.append(el('p', 'lo-k', 'Next session'), el('div', 'lo-title', n), el('p', 'lo-lead', B().program[n].length + ' exercises · about 75 minutes' + (plan && plan.text && !/^[A-Z][a-z]+ [AB]/.test(plan.text) ? ' · today: ' + plan.text.toLowerCase() : plan && /before work/.test(plan.text) ? ' · today: before work' : '')));
    const acts = el('div', 'tr-acts');
    acts.append(btn('Start ' + n, 'btn primary tr-start', () => start(n)), btn('Log a run', 'btn', () => B().logRun()), btn('Mobility done', 'btn', () => B().mobility()));
    hero.append(acts);
    const other = el('div', 'tr-other'); other.append(el('span', 'lo-meta', 'Or start:'));
    B().seq.filter((s) => s !== n).forEach((s) => other.append(btn(s, 'pw-chip', () => { keep(null); start(s); })));
    hero.append(other);
    w.append(hero);
    // What the session holds, with today's suggestions
    const plan2 = el('section', 'lo-block');
    plan2.append(el('h3', 'lo-h', 'Today’s numbers'));
    const ol = el('ol', 'tr-plan');
    B().program[n].forEach(([name, sets, lo, hi, inc, rest]) => {
      const sg = K().suggest(name, lo, hi, inc, L), li = el('li');
      li.append(el('span', 'tr-pn', name), el('span', 'tr-ps', sets + ' × ' + lo + '–' + hi), el('span', 'tr-pw', sg.lb ? sg.lb + ' lb' : '—'));
      if (sg.why) li.title = sg.why;
      ol.append(li);
    });
    plan2.append(ol, el('p', 'lo-meta', 'Weights follow double progression: once every set reaches the top of the range, the weight goes up and the reps start again at the bottom.'));
    // This week and recovery
    const two = el('section', 'lo-block lo-two');
    const a = el('div'); a.append(el('h3', 'lo-h', 'This week'));
    const row = (label, have, want) => { const r = el('div', 'tr-wk'); r.append(el('span', '', label)); const dots = el('div', 'lo-dots'); for (let i = 0; i < want; i++) dots.append(el('i', i < have ? 'on' : '')); r.append(dots, el('span', 'lo-meta', have + ' of ' + want)); return r; };
    a.append(row('Strength', wk.strength, 4), row('Runs', wk.cardio, 2), row('Mobility', wk.mobility, 3));
    const b = el('div'); b.append(el('h3', 'lo-h', 'Recovery'));
    const nb = window.HQ_LIFE && window.HQ_LIFE.night(t), lastS = L.filter((x) => x.kind === 'strength').map((x) => x.date).sort().pop();
    const rec = [], adj = window.HQ_LIFE && window.HQ_LIFE.recovery ? window.HQ_LIFE.recovery() : {level: 'normal'};
    if (adj.level === 'lighter') rec.push('Go lighter today (' + adj.why + '): same exercises, one set fewer each, and stop 2 reps short of failure.');
    if (adj.level === 'rest') rec.push('Rest today (' + adj.why + '): a 20-minute walk instead.');
    if (adj.level === 'mobility' && !(nb && nb.short)) rec.push('Mobility today (' + adj.why + '). Lift tomorrow.');
    if (nb && nb.short) rec.push('Short night ahead: mobility today, strength tomorrow.');
    if (wk.strength >= 4) rec.push('Four strength sessions this week: a run or rest is the better choice now.');
    if (lastS === t) rec.push('Already trained today. Eat well and sleep: that’s when the progress happens.');
    if (lastS && lastS !== t) { const g = Math.round((K().parse(t) - K().parse(lastS)) / 864e5); rec.push(g >= 5 ? 'Five days or more since the last session: start a little lighter than suggested if you feel stiff.' : 'Last session ' + (g === 1 ? 'yesterday' : g + ' days ago') + '.'); }
    if (!rec.length) rec.push('Nothing logged yet: the first session sets the starting weights.');
    const rl = el('ul', 'lo-list'); rec.forEach((x) => rl.append(el('li', '', x))); b.append(rl);
    two.append(a, b);
    w.append(plan2, two);
    // Strength development and records
    const P = K().prs(L), mains = [...new Set(B().seq.map((s) => B().program[s][0][0]).concat(B().seq.map((s) => B().program[s][1][0])))];
    const st = el('section', 'lo-block'); st.append(el('h3', 'lo-h', 'Strength'));
    const lifts = mains.filter((m) => P[m]);
    if (!lifts.length) st.append(el('p', 'lo-meta', 'Progress lines and records appear after your first logged session.'));
    else {
      const g = el('div', 'tr-lifts');
      lifts.forEach((m) => { const c = el('div', 'tr-lift'); c.append(el('span', 'tr-ln', m.replace(/ \(.*\)$/, '')), trend(K().liftTrend(L, m)), el('span', 'lo-meta', 'Best ' + P[m].lb + ' × ' + P[m].reps + ' · est. ' + P[m].e1 + ' lb')); g.append(c); });
      st.append(g, el('p', 'lo-meta', 'Lines show the estimated max from your best set each session: a way to compare sets, not a weight to try.'));
    }
    const recs = Object.values(P).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 8);
    if (recs.length) { const ul = el('ul', 'tr-recs'); recs.forEach((r) => { const li = el('li'); li.append(el('span', '', r.name), el('b', '', r.lb + ' lb × ' + r.reps), el('span', 'lo-meta', dayName(r.date))); ul.append(li); }); st.append(el('span', 'pw-q', 'Records'), ul); }
    w.append(st);
    // History
    const hi = el('section', 'lo-block'); hi.append(el('h3', 'lo-h', 'History'));
    const H = L.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : (x.created_at || '') < (y.created_at || '') ? 1 : -1)).slice(0, 14);
    if (!H.length) hi.append(el('p', 'lo-meta', 'Nothing logged yet.'));
    H.forEach((x) => {
      const det = el('details', 'tr-h'), sm = el('summary');
      const what = x.kind === 'strength' ? x.step + ' · ' + (x.exercises || []).length + ' exercises · ' + (x.exercises || []).reduce((q, e) => q + (e.sets || []).length, 0) + ' sets' : x.kind === 'cardio' ? 'Run' + (x.minutes ? ' · ' + x.minutes + ' min' : '') + (x.km ? ' · ' + x.km + ' km' : '') : 'Mobility' + (x.minutes ? ' · ' + x.minutes + ' min' : '');
      sm.append(el('span', 'tr-hd', dayName(x.date)), el('span', '', what)); det.append(sm);
      if (x.kind === 'strength') { const ul = el('ul', 'tr-hx'); (x.exercises || []).forEach((e) => { const li = el('li'); li.append(el('span', '', e.name), el('span', 'lo-meta', (e.sets || []).map((s) => (s.lb ? s.lb + '×' : '') + s.reps).join(', '))); ul.append(li); }); det.append(ul); }
      if (x.note) det.append(el('p', 'lo-meta', x.note));
      hi.append(det);
    });
    w.append(hi);
    const mob = el('details', 'lo-block tr-mob'); mob.append(el('summary', 'lo-h', 'Mobility routine · 10 minutes'));
    const ml = el('ol', 'lo-list'); B().mobilityList.forEach((m) => ml.append(el('li', '', m))); mob.append(ml); w.append(mob);
    const ic = B().importCard(); if (ic) w.append(ic);
    return w;
  }

  window.HQ_WORKOUT = {render(c) { ctx = c; }, start, panel: () => (ctx && B() ? panel() : el('div')), inProgress: () => load()};
})();
