// Weekly review (v150). Opens from Life, and from the Sunday reminder (./?tab=life&review=1).
// The numbers come from calc.weekReview() (tested); this file only lays them out and keeps his reflection.
// Runs only in his own signed-in browser: no scheduled job builds or reads it, and the private area is never an input.
// State: settings.reviews = {[monday]: {good, hard, change, priorities: [text], at}} (last 26 weeks kept).
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null, autoOpened = false;
  const set = (k) => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === k); return (s && s.value) || null; };
  const fmt = (d, o) => K().parse(d).toLocaleDateString('en-CA', o || {month: 'short', day: 'numeric'});

  // Sunday reviews the week ending today; Monday to Saturday default to the last full week
  function weekFor(offset) {
    const t = K().ymd(new Date()), mon = K().parse(K().weekOf(t));
    if (new Date().getDay() !== 0) mon.setDate(mon.getDate() - 7);
    mon.setDate(mon.getDate() + 7 * (offset || 0));
    const sun = new Date(mon); sun.setDate(sun.getDate() + 6);
    return {from: K().ymd(mon), to: K().ymd(sun), today: t};
  }
  function build(wk) {
    const D = ctx.D;
    return K().weekReview(Object.assign({}, wk, {
      shifts: D.shifts, pays: D.paycheques, tasks: D.tasks, workouts: D.workouts, days: D.days, outreach: D.outreach,
      cooked: (set('food') || {}).cooked, explore: (set('explore') || {}).log, founder: set('founder')
    }));
  }
  const STATE = {good: 'Went well', ok: 'Some', low: 'Fell short', none: 'Not logged', info: ''};

  // host: render inline (Life › Review, since v154); without one it opens as a sheet
  function view(offset, host) {
    const U = window.HQ_UI, wk = weekFor(offset), R = build(wk), saved = (set('reviews') || {})[wk.from] || {};
    let sh = null; const close = () => { if (sh) sh.close(); };
    const w = el('div', 'rv');
    const hd = el('header', 'rv-hd');
    hd.append(el('p', 'rv-k', offset === 1 ? 'This week so far' : 'Your week'), (() => { const t = el('div', 'rv-title', fmt(R.from, {month: 'long', day: 'numeric'}) + ' – ' + fmt(R.to, {month: 'long', day: 'numeric'})); t.setAttribute('role', 'heading'); t.setAttribute('aria-level', '2'); return t; })(), el('p', 'rv-sum', R.summary));
    const nav = el('div', 'pw-chips');
    [[-1, 'Week before'], [0, 'Last full week'], [1, 'This week so far']].filter(([o]) => !(new Date().getDay() === 0 && o === 1)).forEach(([o, l]) => { const b = btn(l, 'pw-chip', () => { close(); if (host) view(o, host); else open(o); }); b.setAttribute('aria-pressed', String(o === (offset || 0))); nav.append(b); });
    hd.append(nav); w.append(hd);

    // The twelve areas: a dot, the area, one line of what happened
    const g = el('div', 'rv-areas');
    R.areas.forEach((a) => {
      const r = el('div', 'rv-a is-' + a.state);
      const top = el('div', 'rv-at'); top.append(el('i', 'rv-dot'), el('span', 'rv-al', a.label)); if (STATE[a.state]) top.append(el('span', 'rv-as', STATE[a.state]));
      r.append(top, el('p', 'rv-l', a.line)); if (a.sub) r.append(el('p', 'rv-s', a.sub));
      g.append(r);
    });
    w.append(g);
    const two = el('div', 'rv-two');
    const list = (title, items, empty) => { const s = el('section', 'rv-sec'); s.append(el('h3', 'rv-h', title)); if (items.length) { const ul = el('ul', 'rv-ul'); items.forEach((t) => ul.append(el('li', '', t))); s.append(ul); } else s.append(el('p', 'rv-s', empty)); return s; };
    two.append(list('What you did', R.wins, 'Nothing recorded this week. That’s information too.'), list('What got in the way', R.obstacles, 'Nothing recorded got in the way.'));
    w.append(two);
    if (R.observations.length || R.missing.length) {
      const items = R.observations.slice();
      if (R.missing.length) items.push('Not enough recorded to judge: ' + R.missing.join(', ') + '. That’s missing data, not a bad week.');
      const s = list('Worth noticing', items, ''); s.append(el('p', 'rv-fine', 'From this week only. Patterns need several weeks of check-ins before HQ will call anything a pattern.')); w.append(s);
    }
    // Next week: up to three, chosen with one tap
    const pick = new Set(saved.priorities || R.priorities.map((p) => p.text));
    const ps = el('section', 'rv-sec rv-next'); ps.append(el('h3', 'rv-h', 'Next week: up to three'));
    const pl = el('div', 'rv-pl');
    const paint = () => { pl.replaceChildren(); R.priorities.concat((saved.priorities || []).filter((t) => !R.priorities.some((p) => p.text === t)).map((text) => ({text}))).forEach((p, i) => { const b = btn((i + 1) + '. ' + p.text, 'rv-p', () => { if (pick.has(p.text)) pick.delete(p.text); else if (pick.size < 3) pick.add(p.text); paint(); }); b.setAttribute('aria-pressed', String(pick.has(p.text))); pl.append(b); }); };
    paint(); ps.append(pl); w.append(ps);
    // Reflection: three short prompts, all optional
    // v163: his own daily lines from the check-in come first, then his three questions (plus what got in the way, as before)
    const closer = (ctx.D.days || []).filter((d) => d.date >= wk.from && d.date <= wk.to && d.closer).sort((a, b) => a.date.localeCompare(b.date));
    if (closer.length) { const s2 = el('section', 'rv-sec rv-closer'); s2.append(el('h3', 'rv-h', 'Closer to the life you want')); const ul = el('ul', 'rv-ul'); closer.forEach((d) => { const li = el('li'); li.append(el('b', '', fmt(d.date, {weekday: 'short'}) + ' '), document.createTextNode(d.closer)); ul.append(li); }); s2.append(ul); w.append(s2); }
    const rf = el('section', 'rv-sec'); rf.append(el('h3', 'rv-h', 'In your words'));
    rf.append(U.field('What meaningful progress did I make?', 'good', 'textarea', saved.good || '', {rows: 2}), U.field('What did I enjoy about my life this week?', 'enjoy', 'textarea', saved.enjoy || '', {rows: 2}),
      U.field('What should I improve next week?', 'change', 'textarea', saved.change || '', {rows: 2}), U.field('What got in the way? (optional)', 'hard', 'textarea', saved.hard || '', {rows: 2}));
    rf.append(el('p', 'rv-fine', 'All optional. Progress counts even when the week didn’t go to plan.'));
    w.append(rf);
    const past = Object.entries(set('reviews') || {}).filter(([k]) => k !== wk.from).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 4);
    if (past.length) { const s = el('section', 'rv-sec'); s.append(el('h3', 'rv-h', 'Earlier weeks')); const ul = el('ul', 'rv-ul'); past.forEach(([k, v]) => ul.append(el('li', '', fmt(k) + ': ' + (v.change || (v.priorities || [])[0] || 'reviewed')))); s.append(ul); w.append(s); }

    const saveBtn = btn(saved.at ? 'Save changes' : 'Save the review', 'btn primary', async () => {
      const v = U.values(rf), all = Object.assign({}, set('reviews') || {});
      all[wk.from] = {good: v.good || null, enjoy: v.enjoy || null, hard: v.hard || null, change: v.change || null, priorities: [...pick].slice(0, 3), at: new Date().toISOString()};
      Object.keys(all).sort().slice(0, -26).forEach((k) => delete all[k]);
      const s = ctx.D.settings.find((x) => x.key === 'reviews'), before = s ? s.value : null;
      if (s) s.value = all; else ctx.D.settings.push({key: 'reviews', value: all});
      const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'reviews', value: all}, {onConflict: 'user_id,key'});
      if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); return; }
      close(); ctx.toast('Saved. Your three for next week are on Today.'); if (window.HQ_LIFE) window.HQ_LIFE.redraw();
    });
    if (host) { const f = el('div', 'rv-save'); f.append(saveBtn); w.append(f); host.replaceChildren(w); return null; }
    sh = U.sheet('Weekly review', w, {wide: true, noFocus: true, actions: [saveBtn]});
    return sh;
  }
  function open(offset) { if (!ctx) return; if (window.HQ_LIFEOS) window.HQ_LIFEOS.go('review', offset || 0); else view(offset || 0); }


  // ---------- Coaching experiments (v162) ----------
  // One change tried for 14 days, started only from his tap. Shows the observation, the evidence, the change, the
  // trial period, then the result (calc.experimentResult) and asks him: keep, change or stop. Small samples say so.
  const EXP = () => (set('experiments') || []);
  async function saveExp(list) {
    const s = ctx.D.settings.find((x) => x.key === 'experiments'), before = s ? s.value : null;
    if (s) s.value = list; else ctx.D.settings.push({key: 'experiments', value: list});
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'experiments', value: list}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); return false; }
    if (window.HQ_LIFE) window.HQ_LIFE.redraw(); return true;
  }
  function startExperiment(c) {
    if (EXP().some((x) => x.status === 'running' && x.area === c.area)) { ctx.toast('A trial for this is already running.'); return; }
    saveExp(EXP().concat([{id: Date.now().toString(36), area: c.area, observation: c.observation, evidence: c.evidence, change: c.change || c.text, start: K().ymd(new Date()), days: 14, status: 'running'}]))
      .then((ok) => ok && ctx.toast('Two-week trial started. HQ will show how it went.'));
  }
  function experimentsBlock() {
    const list = EXP().filter((x) => x.status === 'running' || (x.status !== 'running' && x.decided && K().ymd(new Date()) <= K().ymd(new Date(Date.parse(x.decided) + 14 * 864e5))));
    if (!list.length) return null;
    const w = el('section', 'rv-sec rv-exp'); w.append(el('h3', 'rv-h', 'Trying something different'));
    list.forEach((x) => {
      const R = K().experimentResult(x, ctx.D.days || [], K().ymd(new Date())), c = el('div', 'rv-x');
      c.append(el('p', 'rv-s', 'Noticed: ' + x.observation + '.'), el('p', 'rv-s', 'Based on: ' + x.evidence), el('p', 'rv-l', 'The change: ' + x.change));
      if (x.status === 'running') {
        c.append(el('p', 'rv-s', R.over ? 'The two weeks are up.' : 'Day ' + R.day + ' of ' + (x.days || 14) + '.'));
        if (R.over) {
          c.append(el('p', 'rv-l', !R.enough ? 'Not enough check-ins to tell (' + R.during.n + ' during, ' + R.before.n + ' before). That’s missing data, not a result.'
            : 'Missed ' + R.during.missed + ' of ' + R.during.n + ' during, against ' + R.before.missed + ' of ' + R.before.n + ' in the two weeks before: ' + ({better: 'better', worse: 'worse', same: 'about the same'})[R.change] + '. A small sample: treat it as a hint.'));
          const f = el('div', 'pw-f');
          const decide = (st) => () => saveExp(EXP().map((y) => (y.id === x.id ? Object.assign({}, y, {status: st, decided: new Date().toISOString(), result: R.change, before: R.before, during: R.during}) : y)));
          f.append(btn('Keep it', 'btn primary', decide('kept')), btn('Change it', 'btn', decide('modified')), btn('Stop it', 'btn', decide('dropped')));
          c.append(f);
        } else c.append(btn('Stop early', 'link', () => saveExp(EXP().map((y) => (y.id === x.id ? Object.assign({}, y, {status: 'dropped', decided: new Date().toISOString(), result: 'stopped early'}) : y)))));
      } else c.append(el('p', 'rv-s', ({kept: 'You kept it.', modified: 'You’re changing it.', dropped: 'You stopped it.'})[x.status] + (x.result && x.result !== 'stopped early' ? ' Result: ' + x.result + '.' : '')));
      w.append(c);
    });
    return w;
  }
  // The small card in Life that leads to it
  function card() {
    const wk = weekFor(0), done = (set('reviews') || {})[wk.from], sun = new Date().getDay() === 0;
    const c = el('section', 'pw-sec rv-card');
    const h = el('div', 'pw-h'); h.append(el('h3', 'pw-h3', 'Weekly review')); c.append(h);
    c.append(el('p', 'pw-p', done ? 'Reviewed ' + fmt(wk.from) + ' – ' + fmt(wk.to) + '.' + (done.change ? ' This week: ' + done.change : '') : (sun ? 'Your week is ready to look back on. About 5 minutes.' : 'Last week (' + fmt(wk.from) + ' – ' + fmt(wk.to) + ') hasn’t been reviewed.')));
    const f = el('div', 'pw-f'); f.append(btn(done ? 'Open it' : 'Review the week', done ? 'btn' : 'btn primary', () => open(0)), btn('This week so far', 'link', () => open(1))); c.append(f);
    return c;
  }
  // The priorities he picked for this week, for Today and the briefing
  function current() {
    const all = set('reviews') || {}, mon = K().weekOf(K().ymd(new Date()));
    const prev = K().parse(mon); prev.setDate(prev.getDate() - 7);
    const r = all[K().ymd(prev)];
    return r ? r.priorities || [] : [];
  }

  window.HQ_REVIEW = {
    render(c) {
      ctx = c;
      if (!autoOpened && window.HQ_OPEN_REVIEW && c.D && c.D.days) { autoOpened = true; window.HQ_OPEN_REVIEW = false; setTimeout(() => open(0), 300); }
    },
    card: () => (ctx ? card() : el('div')), open, current, startExperiment, experimentsBlock: () => (ctx ? experimentsBlock() : null), running: () => (ctx ? EXP().filter((x) => x.status === 'running') : []), inline: (offset, host) => view(offset || 0, host), status() { const wk = weekFor(0); return {done: !!((set('reviews') || {})[wk.from]), from: wk.from, to: wk.to, sunday: new Date().getDay() === 0}; }
  };
})();
