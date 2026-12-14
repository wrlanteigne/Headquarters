// Project William, Phase A1 (v141): Today's three, the check-in, the morning numbers, Hard day, the return protocol,
// and the Life tab (check-in history, sleep, screen time, weight, the profile).
// Data: day_log (one row per day) and settings.profile. The logic lives in calc.js (proposeThree, minimumDay, reportGap,
// checkinTarget, sleepHours, hardStats) and is tested. Nothing is guessed: what isn't entered stays "not reported".
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null;
  const draft = {}; // unsaved check-in choices, by date, so a background refresh never wipes them

  // Missed (it didn't happen), Work clash (a shift took the time: not a failure), Moved (you chose to reschedule it), Rest (planned rest)
  const STAT = [['done', 'Done'], ['partly', 'Partly'], ['missed', 'Missed'], ['conflict', 'Work clash'], ['moved', 'Moved'], ['rest', 'Rest']];
  const HARD = [['exhausted', 'Exhausted'], ['sick', 'Sick'], ['schedule', 'Schedule clash'], ['sleep', 'Slept badly'], ['low', 'Low mood'], ['notfeeling', 'Not feeling it'], ['unsure', 'Not sure']];
  const BLOCK = [['time', 'Ran out of time'], ['tired', 'Tired'], ['phone', 'Phone'], ['notfeeling', 'Didn’t feel like it'], ['toomuch', 'Plan was too much'], ['shift', 'Shift ran over']];
  const BACK = [['busy', 'Busy with shifts'], ['lost', 'Lost track'], ['avoid', 'Didn’t want to look'], ['toomuch', 'Too much to fill in'], ['low', 'Felt low'], ['away', 'Away'], ['unsure', 'Not sure']];
  const label = (list, k) => { const f = list.find((x) => x[0] === k); return f ? f[1] : k === 'restart' ? 'Restart after a break' : k; };
  const STATUS = {said: 'You said', data: 'From your data', assumed: 'Assumed', target: 'Target', missing: 'Missing'};

  const today = () => K().ymd(new Date());
  const addDays = (s, n) => { const d = K().parse(s); d.setDate(d.getDate() + n); return K().ymd(d); };
  const nice = (s) => K().parse(s).toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'});
  const days = () => (ctx && ctx.D.days) || [];
  const row = (date) => days().find((r) => r.date === date) || null;
  const nowIso = () => new Date().toISOString();
  const store = {get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }};

  // Save part of a day's row. The screen changes first; a failed save puts it back and says so.
  async function save(date, patch, msg) {
    const D = ctx.D; if (!D.days) D.days = [];
    let r = row(date); const before = r ? JSON.parse(JSON.stringify(r)) : null;
    if (!r) { r = {date, commitments: [], hard_day: false}; D.days.push(r); }
    const at = nowIso();
    Object.assign(r, patch, {updated_at: at});
    draw();
    const {error} = await ctx.sb.from('day_log').upsert(Object.assign({user_id: ctx.user.id, date}, patch, {updated_at: at}), {onConflict: 'user_id,date'});
    if (error) {
      if (before) { Object.keys(r).forEach((k) => delete r[k]); Object.assign(r, before); } else D.days.splice(D.days.indexOf(r), 1);
      ctx.toast('Not saved: ' + error.message); draw(); return false;
    }
    if (msg) ctx.toast(msg);
    // Reminders follow at once: done, moved or clashed items drop out of the queue (the server also re-checks at send time)
    try { if (window.HQ_NOTIFY) window.HQ_NOTIFY.sync(false); } catch (e) { /* the save itself succeeded */ }
    return true;
  }

  // ---------- Today ----------
  function plan() { try { return window.HQ_PLAN.build(); } catch (e) { return {kind: 'off', plan: {bed: ''}, rows: []}; } }
  function firstTask() { try { const t = window.HQ_PLAN.openTasks(today()); return t[0] ? t[0].task : ''; } catch (e) { return ''; } }
  // Tonight's bed time from tomorrow's shift and the commute on file (calc.nightPlan); used by Today, Hard day and reminders
  function commuteMin() { const f = profile().find((x) => x.id === 'commute'); return f && +f.min >= 0 ? +f.min : 0; }
  function night(d) {
    const P = (() => { try { return window.HQ_PLAN.build(d); } catch (e) { return null; } })(); if (!P) return null;
    const sh = ((ctx && ctx.D.shifts) || []).filter((s) => !s.extra);
    return K().nightPlan({planBed: P.plan && P.plan.bed, today: sh.find((s) => s.date === d), tomorrow: sh.find((s) => s.date === addDays(d, 1)), commute: commuteMin()});
  }
  function headsUp(t) {
    const gaps = K().recoveryGaps((ctx && ctx.D.shifts) || [], t, 7, commuteMin());
    if (!gaps.length) return null;
    const c = el('div', 'panel pw-card pw-warn'), h = el('div', 'td-h pw-h'); h.append(el('h2', '', 'Short recovery ahead')); c.append(h);
    gaps.forEach((g) => c.append(el('p', 'pw-p', nice(g.from) + ' shift, then ' + nice(g.to) + ': about ' + g.hours + ' hours to sleep. Ask to swap one if you can; if not, ' + nice(g.to) + ' becomes a minimum day.')));
    return c;
  }
  // The briefing (v151): calc.briefing() answers the day's questions; this gathers its inputs from what's loaded
  function threeList(t, r, P) {
    return (r && (r.approved_at || r.hard_day)) ? (r.commitments || []) : (draft['three' + t] || (draft['three' + t] = K().proposeThree(P.rows, P.kind, firstTask(), bodyText(P.kind), foodText(P.kind))));
  }
  // What a briefing row's button does: straight to the thing, never creating anything on its own
  const clockTxt = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); if (!m) return ''; const h = +m[1]; return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' am' : ' pm'); };
  const actBtn = (label, fn) => btn(label + ' →', 'pw-act', fn);
  let lastCoach = null;
  const ACTS = {
    study: () => { const task = firstTask(); const L = window.HQ_SCHOOL && window.HQ_SCHOOL.links().find((l) => l.course === 'econ');
      return actBtn('Start studying', () => { if (window.HQ_FOCUS) window.HQ_FOCUS.open({key: 'econ:' + (task || 'next'), what: 'Economics' + (task ? ' · ' + String(task).replace(/^Late: /, '') : ''), mins: 25}, today()); if (L) window.open(L.url, '_blank', 'noopener'); }); },
    workout: () => { const wip = window.HQ_WORKOUT && window.HQ_WORKOUT.inProgress(), n = window.HQ_BODY && window.HQ_BODY.info() ? window.HQ_BODY.info().next : null; if (!n || !window.HQ_WORKOUT) return null;
      return actBtn(wip ? 'Resume ' + wip.step : 'Start ' + n, () => window.HQ_WORKOUT.start(wip ? wip.step : n)); },
    meal: () => actBtn('What to eat', () => { if (window.HQ_FOOD) window.HQ_FOOD.setView('today'); window.HQ_LIFEOS && window.HQ_LIFEOS.go('nutrition'); }),
    experience: () => actBtn('Things to do', () => window.HQ_LIFEOS && window.HQ_LIFEOS.go('experiences')),
    founder: () => actBtn('Open the Founder journey', () => { const b = document.querySelector('.tab[data-tab="ideas"]'); if (b) b.click(); }),
    instead: () => actBtn('Instead of scrolling', () => window.HQ_EXPLORE && window.HQ_EXPLORE.instead()),
    winddown: () => actBtn('Wind-down plan', () => window.HQ_LIFEOS && window.HQ_LIFEOS.go('recovery')),
    review: () => actBtn('This week', () => window.HQ_LIFEOS && window.HQ_LIFEOS.go('review')),
    trial: () => (lastCoach ? actBtn('Try it for 2 weeks', () => window.HQ_REVIEW && window.HQ_REVIEW.startExperiment(lastCoach)) : null),
    approve: () => null
  };
  function briefCard(t, r, P) {
    const D = ctx.D, S = (k) => { const s = (D.settings || []).find((x) => x.key === k); return (s && s.value) || {}; };
    const last = (arr) => (arr || []).map((x) => x.date).filter(Boolean).sort().pop() || null;
    const sh = (D.shifts || []).filter((s) => !s.extra), nb = night(t), now = new Date();
    const d3 = addDays(t, -3), done = days().filter((d) => d.debrief_at);
    const B = K().briefing({
      today: t, now: now.getHours() * 60 + now.getMinutes(), approved: !!(r && r.approved_at), hard: !!(r && r.hard_day),
      shift: sh.find((s) => s.date === t), commute: commuteMin(), commitments: threeList(t, r, P),
      lateEcon: (D.tasks || []).filter((x) => /^econ/i.test(x.unit || '') && !x.done && x.date < t).length,
      lastStrength: last((D.workouts || []).filter((w) => w.kind === 'strength')),
      everCheckedIn: done.length > 0, checkedInLast3: done.some((d) => d.date >= d3 && d.date < t),
      night: nb ? Object.assign({}, nb, {bedMin: K().clockMin(nb.bed)}) : null,
      gaps: K().recoveryGaps(D.shifts || [], t, 7, commuteMin()).map((g) => ({from: nice(g.from), to: nice(g.to), hours: g.hours})),
      sleepLast: r ? K().sleepHours(r.bed, r.wake) : null,
      lastExperience: last(S('explore').log), lastCooked: last(S('food').cooked), lastFounder: last(S('founder').evidence),
      priorities: window.HQ_REVIEW ? window.HQ_REVIEW.current() : [],
      work: (() => { const wk = K().weekOf(t), end = addDays(wk, 6), ws = sh.filter((s) => s.date >= wk && s.date <= end), nx = sh.filter((s) => s.date > t || (s.date === t && s.start_time && K().clockMin(s.start_time) == null)).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
        const nx2 = sh.filter((s) => s.date > t).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
        return {n: ws.length, gross: ws.reduce((x, s) => x + (+s.gross_cad || 0), 0), next: nx2 ? K().parse(nx2.date).toLocaleDateString('en-CA', {weekday: 'short'}) + (nx2.start_time ? ' ' + clockTxt(nx2.start_time) : '') : null}; })(),
      screenTarget: (S('discipline') || {}).target || null,
      screenYesterday: (() => { const y = days().find((d) => d.date === addDays(t, -1)); return y ? (y.screen_social_min != null ? +y.screen_social_min : y.screen_total_min != null ? +y.screen_total_min : null) : null; })(),
      coach: (() => { const run = window.HQ_REVIEW ? window.HQ_REVIEW.running() : []; if (run.length) { const x = run[0], R = K().experimentResult(x, days(), t); return {text: (R.over ? 'Your two-week trial is up: see how it went. ' : 'Trying, day ' + R.day + ' of ' + (x.days || 14) + ': ') + x.change, act: 'review'}; }
        const c = K().coach({today: t, days: days(), shifts: D.shifts || [], screenTarget: (S('discipline') || {}).target || null}); if (c.ready && c.text) { lastCoach = c; return Object.assign({}, c, {act: c.area && c.area !== 'screen' ? 'trial' : c.act}); } return null; })()
    });
    const c = el('div', 'panel pw-card pw-brief'), h = el('div', 'td-h pw-h'); h.append(el('h2', '', 'Briefing')); c.append(h);
    const dl = el('dl', 'pw-bl'), usedActs = new Set();
    B.rows.forEach((x) => {
      const dt = el('dt', 'pw-bk is-' + x.k, x.title), dd = el('dd', 'pw-bv');
      if (x.items) { if (x.items.length === 1) dd.append(el('span', '', x.items[0])); else { const ul = el('ul'); x.items.forEach((i) => ul.append(el('li', '', i))); dd.append(ul); } } else dd.append(el('span', '', x.text));
      const a = x.act && !usedActs.has(x.act) && ACTS[x.act] && ACTS[x.act](t, r, P); if (a) { usedActs.add(x.act); dd.append(a); }   // one button per action
      dl.append(dt, dd);
    });
    c.append(dl);
    // v163: one guiding principle a day, quiet, under the briefing. A tap opens the manifesto.
    const pr = window.HQ_MANIFESTO && window.HQ_MANIFESTO.today(t);
    if (pr) { const p = btn('', 'pw-why', () => { if (window.HQ_TABS && window.HQ_TABS.vision) window.HQ_TABS.vision(); }); p.append(el('span', 'pw-why-k', 'Principle'), el('span', 'pw-why-t', pr)); p.setAttribute('aria-label', 'Principle for today: ' + pr + '. Open the manifesto'); c.append(p); }
    return c;
  }
  // Recovery in context (v162): sleep first, then energy, recent lifting, short nights and a long shift (calc.recoveryAdjust)
  function recovery() {
    const t = today(), tr = row(t), y = row(addDays(t, -1)), D = ctx.D;
    const ys = ((D.shifts) || []).find((s) => s.date === addDays(t, -1) && !s.extra);
    const nights = [0, 1, 2, 3].map((i) => row(addDays(t, -i))).map((r) => (r ? K().sleepHours(r.bed, r.wake) : null)).filter((h) => h != null);
    const nb = night(t);
    return K().recoveryAdjust({today: t, shortAhead: !!(nb && nb.short), sleepLast: tr ? K().sleepHours(tr.bed, tr.wake) : null, energy: y && y.energy != null ? +y.energy : null,
      strengthDates: ((D.workouts) || []).filter((w) => w.kind === 'strength').map((w) => w.date), shortNights: nights.filter((h) => h < 7).length,
      shiftYesterday: ys ? (+ys.hours || +ys.pay_hours || null) : null});
  }
  function foodText(kind) { try { if (!window.HQ_FOOD) return null; const f = window.HQ_FOOD.today(kind), b = bodyText(kind); return /^(Upper|Lower) [AB]/.test(b || '') && f.length < 70 ? f + ' · protein after training' : f; } catch (e) { return null; } }
  function bodyText(kind) { try { const nb = night(today()); if (nb && nb.short) return 'Mobility · 10 min (short night ahead: save the energy)';
      const adj = recovery(); if (adj.level === 'mobility') return 'Mobility or an easy 20-min run (' + adj.why + ': lift tomorrow)';
      if (adj.level === 'rest') return 'Rest: a 20-minute walk (' + adj.why + ')';
      const b = window.HQ_BODY && window.HQ_BODY.today(kind); if (!b) return null;
      return adj.level === 'lighter' && /^(Upper|Lower) [AB]/.test(b.text) ? b.text + ' · go lighter (' + adj.why + ')' : b.text; } catch (e) { return null; } }
  function lateTasks() { return ((ctx && ctx.D.tasks) || []).filter((r) => !r.done && r.date < today()).length; }

  function card(title, sub, cls) {
    const c = el('div', 'panel pw-card' + (cls ? ' ' + cls : '')), h = el('div', 'td-h pw-h');
    h.append(el('h2', '', title)); c.append(h);
    if (sub) c.append(el('p', 'pw-sub', sub));
    return {c, h};
  }
  function chips(list, sel, multi, onPick) {
    const w = el('div', 'pw-chips');
    list.forEach(([k, l]) => {
      const on = multi ? sel.has(k) : sel === k;
      const b = btn(l, 'pw-chip', () => onPick(k)); b.setAttribute('aria-pressed', String(on)); w.append(b);
    });
    return w;
  }

  function threeCard(t, r, P) {
    const approved = !!(r && r.approved_at), hard = !!(r && r.hard_day);
    const all = threeList(t, r, P);
    const list = all.filter((x) => !x.displaced), kept = all.filter((x) => x.displaced);
    const {c, h} = card(hard ? 'Hard day' : 'Today’s three',
      hard ? (r.hard_reason ? label(HARD, r.hard_reason) + ' · ' : '') + 'The minimum, and a check-in tonight.' : approved ? '' : 'Suggested from today’s plan. Tap one to change it, then approve.');
    if (approved && !hard) h.append(btn('Hard day', 'link pw-hl', () => hardSheet(t, P)));
    if (hard) h.append(btn('Back to the normal day', 'link pw-hl', () => save(t, {hard_day: false, hard_reason: null, approved_at: null, commitments: []})));
    const nb = night(t);
    if (nb && nb.wake) c.append(el('p', 'pw-sub' + (nb.short ? ' pw-bad' : ''), 'Tonight: bed by ' + nb.bed + ' · ' + nb.why.toLowerCase() + ', up ' + nb.wake + ' · ' + nb.hours + ' h' + (nb.short ? '. Not enough: food and sleep first today.' : '.')));
    const ul = el('ul', 'pw-three');
    list.forEach((it, i) => {
      const li = el('li', 'pw-c' + (it.status === 'done' ? ' is-done' : ''));
      const dot = btn('', 'pw-dot'); dot.setAttribute('aria-label', (it.status === 'done' ? 'Not done: ' : 'Done: ') + it.text);
      dot.disabled = !approved;
      dot.addEventListener('click', () => {
        const cs = list.map((x, j) => (j === i ? Object.assign({}, x, {status: x.status === 'done' ? null : 'done'}) : x)).concat(kept);
        save(t, {commitments: cs});
      });
      const tx = btn('', 'pw-ct'); tx.append(el('span', 'pw-cn', it.text)); if (it.at) tx.append(el('span', 'pw-ca', it.at));
      tx.addEventListener('click', () => editSheet(t, list, i, approved, kept));
      li.append(dot, tx);
      if (it.offer && it.status !== 'done') {
        const KIND = {mobility: 'Mobility', cardio: 'A run', strength: 'A strength session'};
        const of = el('div', 'pw-offer'); of.append(el('span', 'pw-sub', (KIND[it.offer.kind] || 'Something else') + ' logged instead. Count it for this?'));
        const pick = (st) => () => save(t, {commitments: list.map((x, j) => (j === i ? Object.assign({}, x, {status: st, offer: null}) : x)).concat(kept)});
        of.append(btn('Done', 'pw-chip', pick('done')), btn('Partly', 'pw-chip', pick('partly')), btn('No', 'pw-chip', () => save(t, {commitments: list.map((x, j) => (j === i ? Object.assign({}, x, {offer: null}) : x)).concat(kept)})));
        li.append(of);
      }
      ul.append(li);
    });
    c.append(ul);
    // This week's priorities (from the weekly review) can take the third slot before approving: one tap, nothing automatic
    const pr = window.HQ_REVIEW ? window.HQ_REVIEW.current() : [];
    if (!approved && !hard && pr.length) {
      const AREA = (x) => (/econom/i.test(x) ? 'econ' : /strength|train|lift|run|mobility/i.test(x) ? 'body' : /cook|meal|eat/i.test(x) ? 'food' : /sleep|bed/i.test(x) ? 'sleep' : /social|things to do|people/i.test(x) ? 'social' : /founder|conversation/i.test(x) ? 'founder' : 'other');
      const cur = draft['three' + t] || [];
      const free = pr.filter((x) => !cur.some((c) => c.text === x));
      if (free.length) {
        const pw = el('div', 'pw-prio'); pw.append(el('span', 'pw-sub', 'From this week’s priorities:'));
        free.slice(0, 2).forEach((x) => pw.append(btn(x.length > 60 ? x.slice(0, 58) + '…' : x, 'pw-chip', () => { const list = (draft['three' + t] || []).slice(); list[Math.min(2, list.length - 1)] = {id: 'c3', area: AREA(x), text: x, at: '', status: null}; draft['three' + t] = list; draw(); })));
        c.append(pw);
      }
    }
    // The day changed after the three were set (a shift was added, moved or removed): suggest a new three, and ask first
    if (approved && !hard && r.mode && P.kind && r.mode !== P.kind) {
      const ch = el('div', 'pw-chg');
      ch.append(el('p', 'pw-p', 'Your day changed after you set these: it is now “' + ((P.plan && P.plan.label) || P.kind) + '”. Want a new three that fit it? What the shift pushes out is recorded as a work clash, not a miss.'));
      const fb = el('div', 'pw-f');
      fb.append(btn('Use a new three', 'btn primary', () => {
        // Keep what's done; fill the rest from the new plan, skipping areas already done; what the shift pushed out is a work clash
        const done = list.filter((x) => x.status === 'done'), areas = new Set(done.map((x) => x.area));
        const fresh = K().proposeThree(P.rows, P.kind, firstTask(), bodyText(P.kind), foodText(P.kind)).filter((x) => !areas.has(x.area)).slice(0, Math.max(1, 3 - done.length)).map((x, j) => Object.assign({}, x, {id: 'n' + Date.now() + j}));
        const out = list.filter((x) => x.status !== 'done').map((x) => Object.assign({}, x, {status: 'conflict', displaced: true}));
        save(t, {mode: P.kind, commitments: done.concat(fresh, kept, out)}, 'New three for the new day.');
      }), btn('Keep mine', 'btn', () => save(t, {mode: P.kind})));
      ch.append(fb); c.append(ch);
    }
    // A training commitment that isn't done yet gets its logging button right here
    const bc = list.find((x) => x.area === 'body' && x.status !== 'done');
    if (approved && !hard && bc && window.HQ_BODY) { const isRun = /^Run/.test(bc.text), isMob = /^Mobility/.test(bc.text); if (!isMob) { const lf = el('div', 'pw-f'); lf.append(btn(isRun ? 'Log the run' : 'Log the workout', 'btn', () => (isRun ? window.HQ_BODY.logRun() : window.HQ_BODY.logNext()))); c.append(lf); } }
    // The urge to scroll: one tap to something real, sized to the minutes you have
    if (window.HQ_EXPLORE) { const ib = el('div', 'pw-f pw-inst'); ib.append(btn('Instead of scrolling', 'btn', () => window.HQ_EXPLORE.instead())); c.append(ib); }
    if (kept.length) c.append(el('p', 'pw-sub', 'Pushed out by a shift today: ' + kept.map((x) => x.text).join(' · ') + '. Recorded as a work clash.'));
    if (!approved && !hard) {
      const f = el('div', 'pw-f');
      f.append(btn('Looks right', 'btn primary', () => { delete draft['three' + t]; save(t, {mode: P.kind, commitments: list, approved_at: nowIso()}, 'Today’s three are set.'); }),
        btn('Hard day', 'btn', () => hardSheet(t, P)));
      c.append(f);
    }
    return c;
  }
  function editSheet(t, list, i, approved, kept) {
    const U = window.HQ_UI, w = el('div'), f = U.field('Commitment', 'text', 'text', list[i].text), a = U.field('When (optional)', 'at', 'text', list[i].at || '');
    w.append(f, a);
    let sh;
    const done = (cs) => { sh.close(); if (approved) save(t, {commitments: cs.concat(kept || [])}); else { draft['three' + t] = cs; draw(); } };
    sh = U.sheet('Change it', w, {actions: [
      btn('Remove', 'btn', () => done(list.filter((_, j) => j !== i))),
      btn('Save', 'btn primary', () => { const v = U.values(w); if (!v.text) return; done(list.map((x, j) => (j === i ? Object.assign({}, x, {text: v.text, at: v.at}) : x))); })
    ]});
  }
  function hardSheet(t, P) {
    const U = window.HQ_UI, w = el('div', 'pw-sheet');
    let reason = null;
    w.append(el('p', 'pw-sub', 'Today shrinks to the minimum: food and water, one small step for Economics, sleep. You still check in tonight. Nothing else counts against you.'),
      el('p', 'pw-q', 'What’s going on? (optional)'));
    const holder = el('div'); w.append(holder);
    const paint = () => holder.replaceChildren(chips(HARD, reason, false, (k) => { reason = reason === k ? null : k; paint(); }));
    paint();
    let sh;
    sh = U.sheet('Hard day', w, {noFocus: true, actions: [btn('Make it a hard day', 'btn primary', () => {
      sh.close();
      const nb = night(t); save(t, {hard_day: true, hard_reason: reason, mode: P.kind, commitments: K().minimumDay(reason, (nb && nb.bed) || (P.plan && P.plan.bed)), approved_at: nowIso()}, 'Hard day. Just the minimum today.');
    })]});
  }

  function checkinCard(date, when, r) {
    // st holds only what was tapped here; anything not tapped shows (and saves) the status already on the commitment
    const d = draft['ci' + date] || (draft['ci' + date] = {st: {}, bl: new Set((r && r.blockers) || []), en: (r && r.energy) || null, ph: r ? r.phone_out : null, note: (r && r.note) || '', closer: (r && r.closer) || ''});
    const morning = when === 'morning';
    const {c, h} = card(morning ? 'Yesterday isn’t checked in' : 'How did today go?', 'About two minutes. Anything left blank stays “not reported”, never “done”.', 'pw-ci');
    if (morning) h.append(btn('Not now', 'link pw-hl', () => { store.set('hq_pw_skip_ci_' + date, '1'); draw(); }));
    (r && r.commitments || []).forEach((cm) => {
      const g = el('div', 'pw-row'); g.append(el('div', 'pw-rl', cm.text));
      const seg = el('div', 'pw-seg pw-seg6'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', cm.text);
      const cur = () => (cm.id in d.st ? d.st[cm.id] : cm.status || null);
      STAT.forEach(([k, l]) => { const b = btn(l, 'pw-s pw-s-' + k, () => { d.st[cm.id] = cur() === k ? null : k; draw(); }); b.setAttribute('aria-pressed', String(cur() === k)); seg.append(b); });
      g.append(seg); c.append(g);
    });
    if (!(r && r.commitments && r.commitments.length)) c.append(el('p', 'pw-sub', 'No commitments were set for this day. Energy and a line are still worth a few seconds.'));
    c.append(el('p', 'pw-q', 'What got in the way? (optional)'), chips(BLOCK, d.bl, true, (k) => { if (d.bl.has(k)) d.bl.delete(k); else d.bl.add(k); draw(); }));
    const en = el('div', 'pw-en'); en.append(el('span', 'pw-q', 'Energy'));
    const eg = el('div', 'pw-seg'); eg.setAttribute('role', 'group'); eg.setAttribute('aria-label', 'Energy, 1 to 5');
    [1, 2, 3, 4, 5].forEach((n) => { const b = btn(String(n), 'pw-s pw-n', () => { d.en = d.en === n ? null : n; draw(); }); b.setAttribute('aria-pressed', String(d.en === n)); eg.append(b); });
    en.append(eg); c.append(en);
    const nl = el('label', 'pw-line'); const ni = el('input'); ni.type = 'text'; ni.maxLength = 200; ni.placeholder = 'One honest line (optional)'; ni.value = d.note; ni.addEventListener('input', () => { d.note = ni.value; });
    nl.append(ni); c.append(nl);
    // v163: one optional reflection, in his own words
    const cl = el('label', 'pw-line pw-closer'); cl.append(el('span', 'pw-q', morning ? 'What did I do yesterday that brought me closer to the life I want? (optional)' : 'What did I do today that brought me closer to the life I want? (optional)'));
    const ci = el('textarea'); ci.rows = 2; ci.maxLength = 500; ci.placeholder = 'Small counts.'; ci.value = d.closer; ci.addEventListener('input', () => { d.closer = ci.value; });
    cl.append(ci); c.append(cl);
    if (!morning) {
      const pl = el('label', 'pw-chk'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!d.ph; cb.addEventListener('change', () => { d.ph = cb.checked; });
      pl.append(cb, el('span', '', 'Phone charging outside the bedroom tonight')); c.append(pl);
    }
    const f = el('div', 'pw-f');
    f.append(btn('Save check-in', 'btn primary', async () => {
      const cs = (r && r.commitments || []).map((x) => Object.assign({}, x, {status: x.id in d.st ? d.st[x.id] : x.status || null}));
      const ok = await save(date, {commitments: cs, blockers: [...d.bl], energy: d.en, note: d.note.trim() || null, closer: (d.closer || '').trim() || null, phone_out: morning ? (r ? r.phone_out : null) : !!d.ph, debrief_at: nowIso()}, 'Checked in.');
      if (ok) delete draft['ci' + date];
    }));
    c.append(f);
    return c;
  }

  const hm = (v) => { v = String(v || '').trim(); if (!v) return null; const m = v.match(/^(\d{1,2})(?::(\d{1,2}))?$/); if (!m) return NaN; const h = +m[1], mm = +(m[2] || 0); return mm > 59 ? NaN : h * 60 + mm; };
  function numbersCard(t, r) {
    const {c, h} = card('This morning', 'Ten seconds. Skip anything you don’t know.', 'pw-num');
    h.append(btn('Skip today', 'link pw-hl', () => { store.set('hq_pw_skip_n_' + t, '1'); draw(); }));
    const y = row(addDays(t, -1));
    const g = el('div', 'pw-grid');
    const f = (lab, name, type, val, ph) => { const l = el('label', 'pw-fld'); l.append(el('span', '', lab)); const i = el('input'); i.type = type; i.name = name; if (val != null) i.value = val; if (ph) i.placeholder = ph; if (type === 'number') { i.step = '0.1'; i.inputMode = 'decimal'; } l.append(i); g.append(l); return i; };
    const bed = f('Bed last night', 'bed', 'time', r && r.bed), wake = f('Up this morning', 'wake', 'time', r && r.wake);
    const st = f('Screen time yesterday', 'st', 'text', y && y.screen_total_min != null ? Math.floor(y.screen_total_min / 60) + ':' + String(y.screen_total_min % 60).padStart(2, '0') : '', 'h:mm');
    const ss = f('Of it social', 'ss', 'text', y && y.screen_social_min != null ? Math.floor(y.screen_social_min / 60) + ':' + String(y.screen_social_min % 60).padStart(2, '0') : '', 'h:mm');
    // Weight once a week is enough for a trend: the field shows only when nothing was logged in the last 6 days
    const wkg = days().some((x) => x.weight_kg != null && x.date >= addDays(t, -6) && x.date < t);
    const kg = wkg ? null : f('Weight, kg (weekly)', 'kg', 'number', r && r.weight_kg, 'kg');
    [st, ss].forEach((i) => { i.inputMode = 'numeric'; });
    c.append(g);
    const n = days().filter((x) => x.screen_total_min != null).length;
    c.append(el('p', 'pw-sub', 'Screen time: Settings › Screen Time on your iPhone. Weight: once a week, same way each time. ' + (n < 7 ? 'Baseline: ' + n + ' of 7 days entered.' : 'Baseline done; keep entering it to see the trend.')));
    const fo = el('div', 'pw-f');
    fo.append(btn('Save', 'btn primary', async () => {
      const a = hm(st.value), b = hm(ss.value), w = kg && kg.value ? +kg.value : (r && r.weight_kg != null ? +r.weight_kg : null);
      if (Number.isNaN(a) || Number.isNaN(b)) { ctx.toast('Screen time looks like 3:20 (hours:minutes).'); return; }
      if (w != null && (w < 30 || w > 200)) { ctx.toast('That weight looks off: kilograms, please.'); return; }
      if (a != null && b != null && b > a) { ctx.toast('Social can’t be more than the total.'); return; }
      const ok = await save(t, {bed: bed.value || null, wake: wake.value || null, weight_kg: w});
      if (ok && (a != null || b != null)) await save(addDays(t, -1), {screen_total_min: a, screen_social_min: b});
      if (ok) ctx.toast('Saved.');
    }));
    c.append(fo);
    return c;
  }

  function returnCard(t, g, P) {
    const d = draft['back' + t] || (draft['back' + t] = {why: null});
    const {c} = card('Welcome back', null, 'pw-back');
    c.append(el('p', 'pw-p', 'Nothing was reported from ' + nice(g.from) + ' to ' + nice(g.to) + ' (' + g.missing + ' days). Those days stay in your history as not reported. Nothing was deleted, and none of it is waiting on today’s list.'));
    const late = lateTasks();
    if (late) c.append(el('p', 'pw-sub', late + (late === 1 ? ' late school task is' : ' late school tasks are') + ' parked in School. Pick them up from there when you’re ready; they aren’t added to today.'));
    c.append(el('p', 'pw-q', 'What got in the way? (optional, it helps find what to change)'), chips(BACK, d.why, false, (k) => { d.why = d.why === k ? null : k; draw(); }));
    const f = el('div', 'pw-f');
    f.append(btn('Restart with a light day', 'btn primary', () => { delete draft['back' + t]; save(t, {return_reason: d.why, return_at: nowIso(), hard_day: true, hard_reason: 'restart', mode: P.kind, commitments: K().minimumDay('restart', P.plan && P.plan.bed), approved_at: nowIso()}, 'Light day. One step at a time.'); }),
      btn('Normal day', 'btn', () => { delete draft['back' + t]; save(t, {return_reason: d.why, return_at: nowIso()}); }));
    c.append(f);
    return c;
  }

  function renderToday() {
    const root = document.getElementById('pw-today'); if (!root || !ctx) return;
    const t = today(), hr = new Date().getHours(), r = row(t), P = plan(), parts = [];
    const g = K().reportGap(days(), t);
    if (g.back && !(r && r.return_at)) parts.push(returnCard(t, g, P));
    const tg = K().checkinTarget(hr, t);
    let ci = null;
    if (tg) {
      const tr = row(tg.date);
      const due = !(tr && tr.debrief_at) && (tg.when === 'evening' || (tr && tr.approved_at)) && !(tg.when === 'morning' && store.get('hq_pw_skip_ci_' + tg.date));
      if (due) ci = checkinCard(tg.date, tg.when, tr);
    }
    if (ci && tg.when !== 'evening') parts.push(ci);
    if (ci && tg.when === 'evening') parts.push(ci);
    try { parts.push(briefCard(t, r, P)); } catch (e) { const hu = headsUp(t); if (hu) parts.push(hu); }
    parts.push(threeCard(t, r, P));
    if (hr >= 4 && hr < 15 && !(r && (r.bed || r.wake)) && !store.get('hq_pw_skip_n_' + t)) {
      // v173: in the morning it's a card; from noon it folds to one line, so the afternoon starts with what matters
      if (hr < 12) parts.push(numbersCard(t, r));
      else { const d = document.createElement('details'); d.className = 'panel pw-card pw-fold'; const sm = document.createElement('summary'); sm.textContent = 'This morning’s numbers aren’t logged · add them'; d.append(sm, numbersCard(t, r)); parts.push(d); }
    }
    root.replaceChildren(...parts);
    const tv = document.getElementById('today'); if (tv) tv.classList.toggle('pw-hard', !!(r && r.hard_day));
  }

  // ---------- Life tab ----------
  function profile() { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === 'profile'); return (s && Array.isArray(s.value)) ? s.value : []; }
  async function saveProfile(list) {
    const D = ctx.D, s = D.settings.find((x) => x.key === 'profile'), before = s ? s.value : null;
    if (s) s.value = list; else D.settings.push({key: 'profile', value: list});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'profile', value: list}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); draw(); return; }
    ctx.toast('Saved.');
  }
  function factSheet(i) {
    const U = window.HQ_UI, list = profile(), f = i == null ? {id: 'f' + Date.now(), area: 'You', k: '', v: '', s: 'said'} : list[i];
    const w = el('div');
    w.append(U.field('What', 'k', 'text', f.k), U.field('Value', 'v', 'textarea', f.v, {rows: 3}),
      U.field('Area', 'area', 'select', null, {options: ['You', 'Body', 'Food', 'Sleep', 'Screen', 'Work', 'School', 'Business', 'Life'].map((a) => [a, a])}),
      U.field('This is', 's', 'select', null, {options: Object.entries(STATUS)}));
    w.querySelector('[name=area]').value = f.area; w.querySelector('[name=s]').value = f.s;
    let sh;
    const acts = [btn('Save', 'btn primary', () => { const v = U.values(w); if (!v.k) return; sh.close(); const nf = Object.assign({}, f, v, {s: v.v ? (v.s === 'missing' ? 'said' : v.s) : 'missing'}); const nl = list.slice(); if (i == null) nl.push(nf); else nl[i] = nf; saveProfile(nl); })];
    if (i != null) acts.unshift(btn('Remove', 'btn', () => { sh.close(); saveProfile(list.filter((_, j) => j !== i)); }));
    sh = U.sheet(i == null ? 'Add a fact' : 'Correct it', w, {actions: acts});
  }

  // Pieces of Life, used by lifeos.js (the Life workspace since v154) and Settings › About you
  function stripSection() {
    const t = today(), all = days();
    // Check-ins, last 14 days
    const s14 = el('section', 'pw-sec'); s14.append(el('h3', 'pw-h3', 'Last 14 days'));
    const strip = el('ol', 'pw-strip');
    for (let i = 13; i >= 0; i--) {
      const d = addDays(t, -i), r = all.find((x) => x.date === d), rep = K().reported(r);
      const st = r && r.hard_day ? 'hard' : r && r.debrief_at ? 'in' : rep ? 'set' : d === t ? 'today' : 'none';
      const li = el('li', 'pw-d pw-d-' + st);
      li.title = nice(d) + ': ' + ({hard: 'hard day', in: 'checked in', set: 'set, not checked in', today: 'today', none: 'not reported'})[st];
      li.append(el('span', 'pw-dw', K().parse(d).toLocaleDateString('en-CA', {weekday: 'narrow'})), el('i', 'pw-dm'), el('span', 'pw-dd', String(+d.slice(8))));
      strip.append(li);
    }
    s14.append(strip);
    const hs = K().hardStats(all, t, 14);
    const key = el('p', 'pw-sub', 'Filled: checked in · Ring: set but not checked in · H: hard day · Empty: not reported');
    s14.append(key);
    const lines = [];
    lines.push('Reported on ' + hs.reported + ' of the last 14 days.');
    if (hs.hard) lines.push(hs.hard + (hs.hard === 1 ? ' hard day' : ' hard days') + ': ' + Object.entries(hs.reasons).map(([k, n]) => label(HARD, k) + (n > 1 ? ' ×' + n : '')).join(', ') + '.');
    const h30 = K().hardStats(all, t, 30);
    if (h30.hard >= 3 && h30.sleepKnown >= 3) lines.push(h30.shortNight + ' of the ' + h30.sleepKnown + ' hard days with sleep entered came after a night under 6.5 hours. That is a link in your entries, not proof of a cause.');
    const bl = {}; all.filter((r) => r.date >= addDays(t, -29)).forEach((r) => (r.blockers || []).forEach((b) => { bl[b] = (bl[b] || 0) + 1; }));
    const top = Object.entries(bl).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 3) lines.push('Picked most often when something slipped (30 days): ' + label(BLOCK, top[0]) + ', ' + top[1] + ' times.');
    lines.forEach((l) => s14.append(el('p', 'pw-p', l)));
    return s14;
  }
  function numsSection() {
    const t = today(), all = days();
    // Sleep, screen, weight: plain numbers from entries
    const nums = el('section', 'pw-sec pw-nums');
    const sl = all.filter((r) => r.date > addDays(t, -7)).map((r) => K().sleepHours(r.bed, r.wake)).filter((x) => x != null);
    const ph = all.filter((r) => r.date > addDays(t, -7) && r.phone_out != null);
    const sc = all.filter((r) => r.screen_total_min != null).slice(-7);
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const hmS = (m) => Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0');
    const box = (k, v, s) => { const b = el('div', 'pw-nb'); b.append(el('span', 'pw-nk', k), el('b', 'pw-nv', v), el('span', 'pw-ns', s)); return b; };
    nums.append(
      box('Sleep · 7 nights', sl.length ? (Math.round(avg(sl) * 10) / 10) + ' h' : '—', sl.length ? 'average of ' + sl.length + ' entered' + (ph.length ? ' · phone outside ' + ph.filter((r) => r.phone_out).length + ' of ' + ph.length : '') : 'enter bed and wake in the morning'),
      box('Screen time', sc.length ? hmS(avg(sc.map((r) => r.screen_total_min))) : '—', sc.length ? (sc.length < 7 ? 'baseline ' + sc.length + ' of 7 days' : 'average, last 7 entered') + (sc.some((r) => r.screen_social_min != null) ? ' · social ' + hmS(avg(sc.filter((r) => r.screen_social_min != null).map((r) => r.screen_social_min))) : '') : 'baseline: 7 days of entries'),
      (() => {
        const w = all.filter((r) => r.weight_kg != null), last = w[w.length - 1];
        const g0 = ((ctx.D.gym) || []).filter((r) => r.bodyweight_lbs).slice(-1)[0];
        const pr = profile().find((f) => f.id === 'weight');
        return box('Weight', last ? (+last.weight_kg).toFixed(1) + ' kg' : '62 kg', last ? w.length + ' morning weigh-in' + (w.length === 1 ? '' : 's') + ', latest ' + nice(last.date) : 'self-reported' + (g0 ? ' · logged ' + (g0.bodyweight_lbs * 0.4536).toFixed(1) + ' kg on ' + nice(g0.date) : '') + (pr ? '' : ''));
      })());
    return nums;
  }
  function profileSection() {
    // Profile
    const sp = el('section', 'pw-sec'); const hh = el('div', 'pw-h'); hh.append(el('h3', 'pw-h3', 'Profile'), btn('Add a fact', 'link pw-hl', () => factSheet(null))); sp.append(hh);
    sp.append(el('p', 'pw-sub', 'Everything HQ plans from. Tap a line to correct it. Each one says where it comes from.'));
    const list = profile(), areas = [...new Set(list.map((f) => f.area))];
    const miss = list.filter((f) => f.s === 'missing');
    if (miss.length) sp.append(el('p', 'pw-p pw-miss', 'Missing: ' + miss.map((f) => f.k).join(' · ')));
    areas.forEach((a) => {
      const g = el('div', 'pw-pg'); g.append(el('h4', 'pw-pa', a));
      const ul = el('ul', 'pw-facts');
      list.forEach((f, i) => {
        if (f.area !== a) return;
        const li = el('li'), b = btn('', 'pw-fact');
        b.append(el('span', 'pw-fk', f.k), el('span', 'pw-fv', f.v || 'Missing · tap to add'), el('span', 'pw-fs pw-fs-' + f.s, STATUS[f.s] || f.s));
        b.addEventListener('click', () => factSheet(i)); li.append(b); ul.append(li);
      });
      g.append(ul); sp.append(g);
    });
    return sp;
  }
  function renderLife() { if (window.HQ_LIFEOS) window.HQ_LIFEOS.draw(); }

  function draw() {
    try { renderToday(); } catch (e) { console.error(e); } try { renderLife(); } catch (e) { console.error(e); }
    // Reminders and About you live in Settings since v154: refresh it when it's the page on screen
    try { const st = document.getElementById('settings'); if (st && !st.hidden && window.HQ_PREFS) window.HQ_PREFS.render(ctx); } catch (e) { console.error(e); }
  }
  // Close one area's commitment on a day (a logged workout closes 'body'). Only touches an approved, open commitment.
  // v162: an activity is evidence, not a tick. calc.applyEvidence decides what it satisfies: done, partly, or an offer
  // to count a substitute (mobility for a strength session) that he approves on Today. A string is an explicit status.
  async function markArea(date, area, ev) {
    const r = row(date); if (!r || !r.approved_at) return null;
    const cs = r.commitments || [], i = cs.findIndex((c) => c.area === area && !c.displaced && c.status !== 'done');
    if (i < 0) return null;
    const patch = typeof ev === 'string' ? {status: ev} : K().applyEvidence(cs[i], Object.assign({area}, ev || {}));
    if (!patch) return null;
    if (patch.offer) patch.offer = Object.assign({at: nowIso()}, patch.offer);
    await save(date, {commitments: cs.map((c, j) => (j === i ? Object.assign({}, c, patch, patch.status ? {offer: null} : {}) : c))});
    return patch;
  }
  // Add something to today from elsewhere (a founder action, a priority). Only ever from a tap: before the three are
  // approved it takes the third slot in the suggestion; after, it's added as one more commitment for today.
  async function addToToday(text, area) {
    const t = today(), r = row(t), item = {id: 'x' + Date.now().toString(36), area: area || 'other', text, at: '', status: null};
    if (r && (r.approved_at || r.hard_day)) { await save(t, {commitments: (r.commitments || []).concat([item])}, 'Added to today.'); return; }
    const P = plan(), list = threeList(t, r, P).slice(); list[Math.min(2, Math.max(0, list.length - 1))] = Object.assign(item, {id: 'c3'}); draft['three' + t] = list; draw();
    ctx.toast('In today’s three. Approve it on Today.');
  }
  window.HQ_LIFE = {redraw: draw, markArea, night, recovery: () => recovery(), addToToday, stripSection, numsSection, profileSection, commute: () => commuteMin(), render(c) { ctx = c; if (!ctx.D.days) ctx.D.days = []; draw(); }};
})();
