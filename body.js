// Training (Project William Phase B, v144). A four-session upper/lower program run as a sequence (a missed day moves
// the next session, it doesn't break the week), logging in pounds, next-weight suggestions by double progression
// (calc.suggest), runs and mobility. Built around the gym and preferences on file: barbells, dumbbells, Smith machine,
// cables, leg extension; no back squat, deadlift, barbell bench, pull-ups, barbell row, skull crushers or dips;
// 4–8 reps on the big lifts with long rests. Logs live in the workouts table.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null;

  // [name, sets, low reps, high reps, add (lb), rest]
  const PROGRAM = {
    'Upper A': [['Smith machine bench press', 4, 5, 7, 5, '3 min'], ['Seated cable row', 4, 6, 8, 5, '2–3 min'], ['Barbell overhead press', 3, 5, 7, 5, '3 min'], ['Lat pulldown', 3, 6, 8, 5, '2 min'], ['Cable fly', 3, 8, 12, 5, '90 s'], ['Barbell curl', 3, 6, 8, 5, '90 s'], ['Cable triceps pushdown', 3, 8, 12, 5, '90 s']],
    'Lower A': [['Smith machine squat', 4, 5, 7, 10, '3 min'], ['Back extension (weighted)', 3, 8, 10, 5, '2 min'], ['Dumbbell Bulgarian split squat (each leg)', 3, 6, 8, 5, '2 min'], ['Seated leg extension', 3, 8, 12, 5, '90 s'], ['Smith machine calf raise', 4, 8, 12, 10, '90 s'], ['Cable crunch', 3, 10, 12, 5, '60 s']],
    'Upper B': [['Incline Smith machine press', 4, 6, 8, 5, '2–3 min'], ['One-arm dumbbell row', 4, 6, 8, 5, '2 min'], ['Seated dumbbell shoulder press', 3, 6, 8, 5, '2 min'], ['Close-grip lat pulldown', 3, 8, 10, 5, '2 min'], ['Dumbbell lateral raise', 3, 10, 15, 5, '60 s'], ['Incline dumbbell curl', 3, 8, 10, 5, '90 s'], ['Overhead cable triceps extension', 3, 8, 12, 5, '90 s']],
    'Lower B': [['Barbell hip thrust', 4, 6, 8, 10, '2–3 min'], ['Smith machine close-stance squat', 3, 6, 8, 10, '2–3 min'], ['Dumbbell walking lunge (each leg)', 3, 8, 10, 5, '2 min'], ['Seated leg extension', 3, 8, 12, 5, '90 s'], ['Leg curl (machine or cable)', 3, 8, 12, 5, '90 s'], ['Smith machine calf raise', 4, 8, 12, 10, '90 s'], ['Hanging knee raise', 3, 10, 12, 0, '60 s']]
  };
  const SEQ = Object.keys(PROGRAM);
  const MOBILITY = ['Couch stretch · 45 s each side', 'Standing hamstring stretch · 45 s each side', 'Thoracic opener on a foam roller · 1 min', 'Doorway chest stretch · 30 s × 2', 'Deep squat hold · 1 min', 'Child’s pose · 1 min'];

  const today = () => K().ymd(new Date());
  const logs = () => (ctx && ctx.D.workouts) || [];
  const next = () => K().nextStep(logs(), SEQ);

  async function insert(row, msg) {
    const r = Object.assign({user_id: ctx.user.id, date: today()}, row);
    const {data, error} = await ctx.sb.from('workouts').insert(r).select().single();
    if (error) { ctx.toast('Not saved: ' + error.message); return false; }
    ctx.D.workouts = logs().concat([data]);
    // A logged session closes today's body commitment, if there is one
    if (window.HQ_LIFE && window.HQ_LIFE.markArea) await window.HQ_LIFE.markArea(today(), 'body', {kind: row.kind});
    ctx.toast(msg); draw(); return true;
  }

  function logSheet(step) {
    const U = window.HQ_UI, w = el('div', 'bd-log'), rows = [];
    w.append(el('p', 'pw-sub', 'Fill what you did. Leave a set blank if you skipped it. Weights in pounds.'));
    PROGRAM[step].forEach(([name, sets, lo, hi, inc, rest]) => {
      const sg = K().suggest(name, lo, hi, inc, logs());
      const ex = el('div', 'bd-ex'); ex.append(el('div', 'bd-en', name), el('div', 'pw-sub', sets + ' × ' + lo + '–' + hi + ' · rest ' + rest + (sg.lb ? ' · ' + sg.lb + ' lb' : '') + '. ' + sg.why));
      const g = el('div', 'bd-sets'), ins = [];
      for (let i = 0; i < sets; i++) {
        const r = el('div', 'bd-set'); r.append(el('span', 'bd-sn', String(i + 1)));
        const lb = el('input'); lb.type = 'number'; lb.inputMode = 'decimal'; lb.step = '2.5'; lb.placeholder = 'lb'; lb.setAttribute('aria-label', name + ' set ' + (i + 1) + ' pounds'); if (sg.lb) lb.value = sg.lb;
        const rp = el('input'); rp.type = 'number'; rp.inputMode = 'numeric'; rp.placeholder = 'reps'; rp.setAttribute('aria-label', name + ' set ' + (i + 1) + ' reps');
        r.append(lb, el('span', 'bd-x', '×'), rp); g.append(r); ins.push([lb, rp]);
      }
      ex.append(g); w.append(ex); rows.push([name, ins]);
    });
    const ft = el('label', 'pw-line'); const fi = el('input'); fi.type = 'text'; fi.placeholder = 'How did it feel? (optional)'; ft.append(fi); w.append(ft);
    let sh;
    sh = U.sheet(step, w, {noFocus: true, actions: [btn('Save session', 'btn primary', async () => {
      const exercises = rows.map(([name, ins]) => ({name, sets: ins.map(([a, b]) => ({lb: +a.value || 0, reps: +b.value || 0})).filter((s) => s.reps > 0)})).filter((e) => e.sets.length);
      if (!exercises.length) { ctx.toast('Add reps to at least one set.'); return; }
      if (await insert({kind: 'strength', step, exercises, note: fi.value.trim() || null}, step + ' saved. Next: ' + SEQ[(SEQ.indexOf(step) + 1) % SEQ.length] + '.')) sh.close();
    })]});
  }
  function cardioSheet() {
    const U = window.HQ_UI, w = el('div'); w.append(U.field('Minutes', 'min', 'number', 20), U.field('Distance in km (optional)', 'km', 'number', ''), U.field('How it felt, 1 easy to 5 all-out (optional)', 'feel', 'number', ''));
    let sh; sh = U.sheet('Log a run', w, {actions: [btn('Save', 'btn primary', async () => {
      const v = U.values(w); const m = +v.min; if (!(m > 0)) { ctx.toast('Minutes, please.'); return; }
      if (await insert({kind: 'cardio', minutes: m, km: v.km ? +v.km : null, feel: v.feel ? Math.min(5, Math.max(1, +v.feel)) : null}, 'Run saved.')) sh.close();
    })]});
  }

  // ---------- Life › Training ----------
  function panel() {
    const w = el('section', 'pw-sec bd'), t = today(), wk = K().weekCounts(logs(), t), n = next();
    const h = el('div', 'pw-h'); h.append(el('h3', 'pw-h3', 'Training')); w.append(h);
    w.append(el('p', 'pw-p', 'This week: ' + wk.strength + ' of 4 strength · ' + wk.cardio + ' of 2 runs · ' + wk.mobility + ' mobility. The program runs in order, so a missed day just moves the next session.'));
    const c = el('div', 'panel bd-next');
    const ch = el('div', 'pw-h'); ch.append(el('h4', 'bd-t', 'Next: ' + n), el('span', 'pw-sub', 'about 75 min')); c.append(ch);
    const ul = el('ol', 'bd-list');
    PROGRAM[n].forEach(([name, sets, lo, hi, inc]) => { const s = K().suggest(name, lo, hi, inc, logs()); const li = el('li'); li.append(el('span', 'bd-en', name), el('span', 'bd-sg', sets + ' × ' + lo + '–' + hi + (s.lb ? ' · ' + s.lb + ' lb' : ''))); ul.append(li); });
    c.append(ul);
    const f = el('div', 'pw-f'); f.append(btn('Log ' + n, 'btn primary', () => logSheet(n)), btn('Log a run', 'btn', cardioSheet), btn('Mobility done', 'btn', () => insert({kind: 'mobility', minutes: 10}, 'Mobility saved.')));
    c.append(f); w.append(c);
    const L = (() => { try { return localStorage.getItem('hq_liftlog_imported') ? null : liftlog(); } catch (e) { return null; } })();
    if (L && (L.sessions.length || L.weights.length)) {
      const lc = el('div', 'pw-chg'); lc.append(el('p', 'pw-p', 'LiftLog history on this device: ' + L.sessions.length + ' sessions, ' + L.runs.length + ' runs, ' + L.weights.length + ' bodyweights. Bring it into HQ once, so nothing is logged twice.'));
      const lb = btn('Bring LiftLog history in', 'btn', () => importLiftlog(lb)); const lf = el('div', 'pw-f'); lf.append(lb); lc.append(lf); w.append(lc);
    }
    const mob = el('details', 'bd-mob'); mob.append(el('summary', '', 'Mobility, 10 minutes'));
    const ml = el('ul', 'bd-list'); MOBILITY.forEach((m) => ml.append(el('li', '', m))); mob.append(ml); w.append(mob);
    const recent = logs().slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
    if (recent.length) {
      const rl = el('ul', 'nt-list');
      recent.forEach((r) => { const li = el('li'); li.append(el('span', 'nt-t', K().parse(r.date).toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'})), el('span', 'nt-n', r.kind === 'strength' ? r.step + ' · ' + (r.exercises || []).length + ' exercises' : r.kind === 'cardio' ? 'Run · ' + r.minutes + ' min' + (r.km ? ' · ' + r.km + ' km' : '') : 'Mobility'), el('span', 'nt-s', '')); rl.append(li); });
      w.append(el('span', 'pw-q', 'Recent'), rl);
    }
    return w;
  }

  // LiftLog (retired Dec 2026) kept its log in this browser's storage on the same site. Bring what's there into HQ once,
  // on the device that has it: sessions keep LiftLog's exercise names; bodyweights go to days that have no weight yet.
  const LL_NAMES = {"smith-bench": "Smith machine bench press", "pulldown-wide": "Lat pulldown (wide grip, heavy)", "ohp": "Barbell overhead press", "cable-row": "Seated cable row", "bb-curl": "Barbell curl", "oh-tri": "Overhead cable triceps extension", "smith-squat": "Smith machine squat", "rdl": "Barbell Romanian deadlift", "leg-press": "Leg press", "leg-ext": "Seated leg extension", "back-ext": "Back extensions", "calf-standing": "Standing calf raise", "incline-smith": "Incline Smith machine press", "cable-fly": "Cable fly machine", "smith-shoulder": "Seated Smith machine shoulder press", "lat-raise": "Lateral raises", "pulldown-close": "Lat pulldown (close/neutral grip)", "row-wide": "Wide-grip seated cable row", "row-single": "Single-arm cable row (each arm)", "face-pull": "Face pulls", "ez-curl": "EZ-bar curl", "hammer-rope": "Cable rope hammer curl", "bss": "Bulgarian split squat (each leg)", "seated-curl": "Seated leg curl"};
  const LL_DAY = {mon: 'Upper', tue: 'Lower', wed: 'Run', thu: 'Push', fri: 'Pull', sat: 'Legs', sun: 'Rest'};
  function liftlog() {
    let raw = null; try { raw = localStorage.getItem('liftlog.v1'); } catch (e) { return null; }
    if (!raw) return null;
    let docs = {}; try { docs = JSON.parse(raw) || {}; } catch (e) { return null; }
    const sessions = [], weights = [], runs = [];
    Object.entries(docs).forEach(([k, v]) => {
      if (!v || typeof v !== 'object') return;
      if (k.startsWith('w-') && v.date && v.ex) {
        const exercises = Object.entries(v.ex).map(([id, sets]) => ({name: LL_NAMES[id] || id, sets: (sets || []).filter((s) => s && s.kg != null && s.r > 0).map((s) => ({lb: +s.kg, reps: +s.r}))})).filter((e) => e.sets.length);
        if (exercises.length) sessions.push({date: v.date, kind: 'strength', step: 'LiftLog · ' + (LL_DAY[v.session] || v.session || 'session'), exercises, note: 'Imported from LiftLog'});
      }
      if (k.startsWith('d-') && v.date) {
        if (v.bw) weights.push({date: v.date, kg: v.bw < 100 ? +v.bw : Math.round(v.bw / 2.20462 * 10) / 10});
        if (v.run) runs.push({date: v.date, kind: 'cardio', note: 'Imported from LiftLog (run ticked; no time recorded)'});
      }
    });
    return {sessions, weights, runs};
  }
  async function importLiftlog(b) {
    const L = liftlog(); if (!L) return;
    b.disabled = true; b.textContent = 'Bringing it in…';
    const have = new Set(logs().filter((w) => /LiftLog/.test(w.note || '')).map((w) => w.date + w.kind));
    const rows = L.sessions.concat(L.runs).filter((w) => !have.has(w.date + w.kind)).map((w) => Object.assign({user_id: ctx.user.id}, w));
    if (rows.length) {
      const {data, error} = await ctx.sb.from('workouts').insert(rows).select();
      if (error) { ctx.toast('Not saved: ' + error.message); b.disabled = false; b.textContent = 'Try again'; return; }
      ctx.D.workouts = logs().concat(data || []);
    }
    const days = ctx.D.days || [];
    const wrows = L.weights.filter((w) => !days.some((d) => d.date === w.date && d.weight_kg != null)).map((w) => ({user_id: ctx.user.id, date: w.date, weight_kg: w.kg}));
    if (wrows.length) {
      const {error} = await ctx.sb.from('day_log').upsert(wrows, {onConflict: 'user_id,date'});
      if (error) ctx.toast('Sessions saved; bodyweights not: ' + error.message);
      else wrows.forEach((w) => { const d = days.find((x) => x.date === w.date); if (d) d.weight_kg = w.weight_kg; else days.push({date: w.date, weight_kg: w.weight_kg, commitments: []}); });
    }
    try { localStorage.setItem('hq_liftlog_imported', new Date().toISOString()); } catch (e) { /* fine */ }
    ctx.toast('LiftLog brought in: ' + rows.length + ' sessions, ' + wrows.length + ' bodyweights. LiftLog’s own copy is untouched.');
    draw();
  }

  function draw() { if (window.HQ_LIFE && window.HQ_LIFE.redraw) window.HQ_LIFE.redraw(); }
  window.HQ_BODY = {
    render(c) { ctx = c; if (!ctx.D.workouts) ctx.D.workouts = []; },
    panel: () => (ctx ? panel() : el('div')),
    // Today's body commitment: next session on days with room, a run or mobility on early shifts or a full week
    today(kind) { if (!ctx) return null; return K().bodyPlan(kind, next(), K().weekCounts(logs(), today())); },
    logNext: () => (window.HQ_WORKOUT ? window.HQ_WORKOUT.start(next()) : logSheet(next())), logRun: cardioSheet,
    // For workout.js (v155): the program and the data layer
    program: PROGRAM, seq: SEQ, mobilityList: MOBILITY, insert: (row, msg) => insert(row, msg), logs: () => logs(), next: () => next(),
    importCard() { const L = (() => { try { return localStorage.getItem('hq_liftlog_imported') ? null : liftlog(); } catch (e) { return null; } })(); if (!(L && (L.sessions.length || L.weights.length))) return null; const lc = el('div', 'pw-chg'); lc.append(el('p', 'pw-p', 'LiftLog history on this device: ' + L.sessions.length + ' sessions, ' + L.runs.length + ' runs, ' + L.weights.length + ' bodyweights. Bring it into HQ once; LiftLog itself isn’t changed.')); const lb = btn('Bring LiftLog history in', 'btn', () => importLiftlog(lb)); const lf = el('div', 'pw-f'); lf.append(lb); lc.append(lf); return lc; },
    // For the Life overview: the next session, its exercises, this week's counts and the last strength session
    info() { if (!ctx) return null; const n = next(), L = logs(); return {next: n, exercises: PROGRAM[n], week: K().weekCounts(L, today()), last: L.filter((w) => w.kind === 'strength').sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null, logs: L}; },
    mobility: () => insert({kind: 'mobility', minutes: 10}, 'Mobility saved.')
  };
})();
