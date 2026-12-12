// Life workspace (v154). One compact overview and dedicated sections instead of one long page:
// Overview · Training · Nutrition · Recovery · Discipline · Experiences · Review, and Private (discreet, at the end).
// Sections reuse the modules that own them (body.js, food.js, explore.js, review.js, vault.js, life.js); this file owns
// the navigation, the overview, Recovery and Discipline. Links: ?tab=life&sec=<id> (app.js sets window.HQ_LIFE_SEC).
// The section is remembered on the device (hq_life_sec), except Private, which never reopens by itself.
// The overview never shows anything from Private.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, a) => { const e = document.createElementNS(NS, tag); Object.entries(a || {}).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const K = () => window.HQ_CALC;
  const SECS = [['overview', 'Overview'], ['training', 'Training'], ['nutrition', 'Nutrition'], ['recovery', 'Recovery'], ['discipline', 'Discipline'], ['experiences', 'Experiences'], ['review', 'Review']];
  let ctx = null, sec = null, reviewOffset = 0;

  const today = () => K().ymd(new Date());
  const addDays = (s, n) => { const d = K().parse(s); d.setDate(d.getDate() + n); return K().ymd(d); };
  const dayName = (s) => K().parse(s).toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'});
  const days = () => (ctx && ctx.D.days) || [];
  const set = (k) => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === k); return (s && s.value) || null; };
  const shifts = () => ((ctx && ctx.D.shifts) || []).filter((s) => !s.extra);
  const shiftOn = (d) => shifts().find((s) => s.date === d) || null;
  const clock = (hm) => { if (!hm) return ''; const [h, m] = String(hm).split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
  const hmin = (m) => (m == null ? '—' : m >= 60 ? Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0') : Math.round(m) + ' min');
  const store = {get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* none */ } }};

  function current() {
    if (window.HQ_LIFE_SEC) { sec = window.HQ_LIFE_SEC; window.HQ_LIFE_SEC = null; }
    if (!sec) sec = store.get('hq_life_sec') || 'overview';
    if (!SECS.some(([k]) => k === sec) && sec !== 'private') sec = 'overview';
    return sec;
  }
  // Go to a section (from the nav, a tile, a reminder or another tab)
  function go(s, arg) {
    sec = s; if (s === 'review') reviewOffset = arg || 0;
    if (s !== 'private') store.set('hq_life_sec', s);
    const life = document.getElementById('life'), tab = document.querySelector('.tab[data-tab="life"]');
    if (life && life.hidden && tab) tab.click(); else draw();
    const top = document.getElementById('life-root'); if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({block: 'start'});
  }

  // ---------- small visualisations ----------
  // Bars for the last n days: value per day or null (not logged, drawn as an outline), optional target line
  function bars(vals, o) {
    const n = vals.length, W = o.w || 280, H = o.h || 64, gap = 4, bw = (W - gap * (n - 1)) / n, max = Math.max(o.max || 0, ...vals.filter((v) => v != null), o.target || 0) || 1;
    const s = svg('svg', {viewBox: '0 0 ' + W + ' ' + (H + 14), class: 'lo-bars', role: 'img', 'aria-label': o.label || ''});
    vals.forEach((v, i) => {
      const x = i * (bw + gap);
      if (v == null) s.append(svg('rect', {x: x + 0.5, y: H - 6.5, width: bw - 1, height: 6, rx: 2, class: 'lo-bar-none'}));
      else { const h = Math.max(3, v / max * (H - 4)); s.append(svg('rect', {x, y: H - h, width: bw, height: h, rx: 2.5, class: 'lo-bar' + (o.warn && o.warn(v) ? ' is-warn' : '')})); }
      if (o.labels) { const t = svg('text', {x: x + bw / 2, y: H + 12, 'text-anchor': 'middle', class: 'lo-bar-l'}); t.textContent = o.labels[i]; s.append(t); }
    });
    if (o.target) { const y = H - o.target / max * (H - 4); s.append(svg('line', {x1: 0, x2: W, y1: y, y2: y, class: 'lo-bar-t'})); }
    return s;
  }
  const lastN = (n, f) => Array.from({length: n}, (_, i) => { const d = addDays(today(), i - n + 1); return f(d, days().find((r) => r.date === d)); });
  const wkLetters = (n) => Array.from({length: n}, (_, i) => K().parse(addDays(today(), i - n + 1)).toLocaleDateString('en-CA', {weekday: 'narrow'}));

  // ---------- the overview ----------
  function tile(cls, kicker, go2) {
    const t = el('section', 'lo-t ' + cls);
    if (kicker) { const k = el('div', 'lo-tk'); k.append(el('span', '', kicker)); if (go2) { const a = btn(go2[0] + ' →', 'lo-go', () => go(go2[1])); k.append(a); } t.append(k); }
    return t;
  }
  function attention(ctxData) {
    const out = [], {t, body, night, rev} = ctxData;
    if (rev && !rev.done && (rev.sunday || new Date().getDay() === 1)) out.push(['Your week is ready to look back on', 'review']);
    if (night && night.short) out.push(['Short night ahead: about ' + night.hours + ' h before tomorrow’s start', 'recovery']);
    const slept = days().filter((r) => r.bed && r.wake);
    if (slept.length && !slept.some((r) => r.date >= addDays(t, -2))) out.push(['Sleep hasn’t been logged for 3 mornings', 'recovery']);
    if (body && body.last) { const g = Math.round((K().parse(t) - K().parse(body.last.date)) / 864e5); if (g >= 5) out.push(['No strength session in ' + g + ' days: ' + body.next + ' is next', 'training']); }
    const ex = ((set('explore') || {}).log || []).map((x) => x.date).sort().pop();
    if (ex && Math.round((K().parse(t) - K().parse(ex)) / 864e5) >= 14) out.push(['Nothing new or social in two weeks', 'experiences']);
    return out.slice(0, 3);
  }
  function overview() {
    const t = today(), sh = shiftOn(t), P = (() => { try { return window.HQ_PLAN.build(t); } catch (e) { return null; } })();
    const kind = P && P.kind, body = window.HQ_BODY && window.HQ_BODY.info(), night = window.HQ_LIFE && window.HQ_LIFE.night(t);
    const rev = window.HQ_REVIEW && window.HQ_REVIEW.status();
    const w = el('div', 'lo-ov');
    // The day in one line
    const hd = el('header', 'lo-hd');
    hd.append(el('p', 'lo-k', K().parse(t).toLocaleDateString('en-CA', {weekday: 'long', month: 'long', day: 'numeric'})),
      el('div', 'lo-title', (sh ? 'Work ' + clock(sh.start_time) + ' to ' + clock(sh.end_time) + '.' : 'A day off.') + (body ? ' ' + body.next + ' is your next session.' : '')));
    w.append(hd);
    const att = attention({t, body, night, rev});
    if (att.length) { const a = el('ul', 'lo-att'); att.forEach(([txt, s]) => { const li = el('li'); li.append(btn(txt, 'lo-att-b', () => go(s))); a.append(li); }); w.append(a); }
    const g = el('div', 'lo-grid');

    // Training: the next session
    if (body) {
      const tr = tile('lo-train', 'Next session', ['Training', 'training']);
      tr.append(el('div', 'lo-big', body.next));
      const ex = body.exercises || [];
      tr.append(el('p', 'lo-meta', ex.length + ' exercises · about 75 min' + (body.last ? ' · last: ' + body.last.step + ', ' + dayName(body.last.date) : ' · nothing logged yet')));
      const ul = el('ul', 'lo-ex'); ex.slice(0, 4).forEach(([n, s, lo, hi]) => { const li = el('li'); li.append(el('span', '', n), el('span', 'lo-exs', s + ' × ' + lo + '–' + hi)); ul.append(li); });
      if (ex.length > 4) ul.append(el('li', 'lo-more', '+ ' + (ex.length - 4) + ' more'));
      tr.append(ul);
      const ft = el('div', 'lo-tf');
      const dots = el('div', 'lo-dots'); dots.setAttribute('aria-label', body.week.strength + ' of 4 strength sessions this week');
      for (let i = 0; i < 4; i++) dots.append(el('i', i < body.week.strength ? 'on' : ''));
      ft.append(dots, el('span', 'lo-meta', body.week.strength + ' of 4 this week · ' + body.week.cardio + (body.week.cardio === 1 ? ' run' : ' runs') + ' · ' + body.week.mobility + ' mobility'));
      const wip = window.HQ_WORKOUT && window.HQ_WORKOUT.inProgress();
      ft.append(btn(wip ? 'Resume ' + wip.step : 'Start ' + body.next, 'btn primary', () => { go('training'); setTimeout(() => window.HQ_WORKOUT ? window.HQ_WORKOUT.start(wip ? wip.step : body.next) : window.HQ_BODY.logNext(), 50); }));
      tr.append(ft); g.append(tr);
    }
    // Recovery: tonight and the last 7 nights
    {
      const rc = tile('lo-rec', 'Tonight', ['Recovery', 'recovery']);
      const bed = night && night.bed;
      rc.append(el('div', 'lo-big', bed ? 'Bed by ' + bed : 'No bedtime set'));
      const tom = shiftOn(addDays(t, 1));
      rc.append(el('p', 'lo-meta', night && night.wake ? 'Up ' + night.wake + ' for ' + clock(tom && tom.start_time) + ' · ' + night.hours + ' h' + (night.short ? ': short' : '') : tom ? 'Tomorrow: work ' + clock(tom.start_time) : 'No shift tomorrow'));
      const sl = lastN(7, (d) => { const r = days().find((x) => x.date === addDays(d, 0)); return r ? K().sleepHours(r.bed, r.wake) : null; });
      rc.append(bars(sl, {w: 260, h: 52, target: 7.5, max: 10, labels: wkLetters(7), warn: (v) => v < 7, label: 'Sleep, last 7 nights'}));
      const k = sl.filter((v) => v != null);
      rc.append(el('p', 'lo-meta', k.length ? 'About ' + (Math.round(k.reduce((a, b) => a + b, 0) / k.length * 10) / 10) + ' h a night · ' + k.length + ' of 7 logged' : 'No nights logged yet: bed and wake, 10 seconds each morning'));
      g.append(rc);
    }
    // Nutrition
    {
      const nu = tile('lo-food', 'Eating today', ['Nutrition', 'nutrition']);
      const line = window.HQ_FOOD ? window.HQ_FOOD.today(kind).replace(/^Food:\s*/, '') : '';
      nu.append(el('div', 'lo-mid', line.charAt(0).toUpperCase() + line.slice(1)));
      const ck = ((set('food') || {}).cooked || []).filter((c) => c.date >= K().weekCounts([], t).from).length;
      nu.append(el('p', 'lo-meta', (ck ? 'Cooked ' + ck + (ck === 1 ? ' time' : ' times') + ' this week' : 'Nothing cooked yet this week') + ' · protein 110–135 g a day'));
      g.append(nu);
    }
    // Discipline: screen time and follow-through
    {
      const di = tile('lo-disc', 'Screen time', ['Discipline', 'discipline']);
      const v = lastN(7, (d, r) => (r ? (r.screen_social_min != null ? +r.screen_social_min : r.screen_total_min != null ? +r.screen_total_min : null) : null));
      const k = v.filter((x) => x != null), target = (set('discipline') || {}).target || null;
      di.append(el('div', 'lo-big', k.length ? hmin(k.reduce((a, b) => a + b, 0) / k.length) : 'Not logged'));
      di.append(el('p', 'lo-meta', k.length ? 'a day, ' + (days().some((r) => r.screen_social_min != null) ? 'social and entertainment' : 'on the phone') + ' · ' + k.length + ' of 7 days' + (target ? ' · target ' + hmin(target) : '') : 'Enter yesterday’s screen time each morning on Today'));
      di.append(bars(v, {w: 260, h: 40, target, labels: wkLetters(7), warn: target ? (x) => x > target : null, label: 'Screen time, last 7 days'}));
      const wk = K().weekCounts([], t).from, cs = days().filter((r) => r.date >= wk).flatMap((r) => (r.commitments || []).filter((c) => !c.displaced));
      const done = cs.filter((c) => c.status === 'done').length, judged = cs.filter((c) => ['done', 'partly', 'missed'].includes(c.status)).length;
      di.append(el('p', 'lo-meta', judged ? 'Follow-through this week: ' + done + ' of ' + judged + ' done' : 'No commitments checked in this week yet'));
      g.append(di);
    }
    // Body: weight and strength
    {
      const bo = tile('lo-body', 'Body', null);
      const wts = days().filter((r) => r.weight_kg != null).sort((a, b) => (a.date < b.date ? -1 : 1)), last = wts[wts.length - 1];
      const first30 = wts.find((r) => r.date >= addDays(t, -30));
      bo.append(last ? el('div', 'lo-big', (+last.weight_kg).toFixed(1) + ' kg') : el('p', 'lo-mid', 'No weigh-in yet'));
      bo.append(el('p', 'lo-meta', last ? (first30 && first30 !== last ? ((+last.weight_kg - +first30.weight_kg) >= 0 ? '+' : '') + (+last.weight_kg - +first30.weight_kg).toFixed(1) + ' kg since ' + dayName(first30.date) : 'Weigh in once a week to see a trend') : 'Weekly weigh-in on Today (mornings)'));
      const logs = (body && body.logs || []).filter((x) => x.kind === 'strength' && x.date >= addDays(t, -30));
      let best = null; logs.forEach((s) => (s.exercises || []).forEach((e) => (e.sets || []).forEach((st) => { const e1 = st.lb * (1 + st.reps / 30); if (st.lb && (!best || e1 > best.e1)) best = {name: e.name, lb: st.lb, reps: st.reps, e1}; })));
      bo.append(el('p', 'lo-meta', logs.length + (logs.length === 1 ? ' strength session' : ' strength sessions') + ' in 30 days' + (best ? ' · heaviest: ' + best.name.replace(/ \(.*\)$/, '') + ' ' + best.lb + ' lb × ' + best.reps : '')));
      g.append(bo);
    }
    // Experiences: with a photograph
    {
      const ex = tile('lo-exp', 'Living', ['Things to do', 'experiences']);
      const L = (set('explore') || {}).log || [], now = new Date();
      let pick = null;
      try { pick = K().pickExperiences({places: window.HQ_EXPLORE.places, log: L, today: t, nowMin: now.getHours() * 60 + now.getMinutes(), days: 7, want: 'any', shifts: ctx.D.shifts || [], commute: window.HQ_LIFE.commute(), budget: false, limit: 1}).picks[0]; } catch (e) { pick = null; }
      const img = el('img', 'lo-photo'); img.src = 'img/goals/dusk-peaks.webp'; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; ex.prepend(img);
      const when = pick ? (pick.date === t ? 'Today' : K().daysUntil(pick.date) === 1 ? 'Tomorrow' : K().parse(pick.date).toLocaleDateString('en-CA', {weekday: 'long'})) + (pick.at ? ', ' + pick.at : '') : '';
      ex.append(el('div', 'lo-big', pick ? pick.name : 'Find something to do'), el('p', 'lo-meta', pick ? when + ' · ' + (pick.why[0] || 'fits around your shifts') : 'Things to do lists what fits around your shifts.'));
      const lastE = L.slice().sort((a, b) => (a.date < b.date ? -1 : 1)).pop();
      if (lastE) ex.append(el('p', 'lo-meta', 'Last: ' + lastE.name + ', ' + dayName(lastE.date) + (lastE.enjoyed ? ' · ' + ['', 'not really', 'okay', 'liked it', 'loved it'][lastE.enjoyed] : '')));
      g.append(ex);
    }
    // This week: the review and the priorities chosen in it
    {
      const rv = tile('lo-wk', 'This week', ['Review', 'review']);
      const pr = window.HQ_REVIEW ? window.HQ_REVIEW.current() : [];
      if (pr.length) { const ol = el('ol', 'lo-pr'); pr.forEach((p) => ol.append(el('li', '', p))); rv.append(ol); } else rv.append(el('p', 'lo-mid', 'No priorities set for this week.'));
      rv.append(el('p', 'lo-meta', rev && rev.done ? 'Last week is reviewed.' : 'Last week isn’t reviewed yet. About 5 minutes.'));
      g.append(rv);
    }
    w.append(g);
    const tl = testLink(); if (tl) w.append(tl);
    return w;
  }

  // ---------- Recovery ----------
  function recovery() {
    const t = today(), w = el('div', 'lo-sec lo-recv'), night = window.HQ_LIFE.night(t), tom = shiftOn(addDays(t, 1)), sh = shiftOn(t);
    const hero = el('section', 'lo-hero');
    hero.append(el('p', 'lo-k', 'Tonight'), el('div', 'lo-title', night && night.bed ? 'In bed by ' + night.bed + '.' : 'No bedtime set for tonight.'),
      el('p', 'lo-lead', night && night.wake ? 'Up at ' + night.wake + ' for your ' + clock(tom && tom.start_time) + ' start: about ' + night.hours + ' hours of sleep' + (night.short ? ', which is short. Keep tomorrow light.' : '.') : tom ? 'Tomorrow you start at ' + clock(tom.start_time) + ': no early wake needed.' : 'No shift tomorrow. Keep a normal bedtime so the next early start isn’t a shock.'));
    if (sh) hero.append(el('p', 'lo-meta', 'Today: work ' + clock(sh.start_time) + ' to ' + clock(sh.end_time) + '. Bedtime is never set before you could be home and wound down.'));
    w.append(hero);
    // The next 7 days: shifts and the sleep each night allows
    const ah = el('section', 'lo-block'); ah.append(el('h3', 'lo-h', 'The next week'));
    const gaps = K().recoveryGaps(ctx.D.shifts || [], t, 7, window.HQ_LIFE.commute()), gapTo = new Set(gaps.map((x) => x.to));
    const ul = el('ul', 'lo-days');
    for (let i = 0; i < 7; i++) {
      const d = addDays(t, i), s = shiftOn(d), n = window.HQ_LIFE.night(addDays(d, -1));
      const li = el('li', s ? 'is-work' : 'is-off');
      li.append(el('span', 'lo-dd', i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dayName(d)), el('span', 'lo-ds', s ? clock(s.start_time) + '–' + clock(s.end_time) : 'Off'),
        el('span', 'lo-dn' + (n && n.short ? ' is-short' : ''), n && n.wake ? n.hours + ' h the night before' + (n.short ? ': short' : '') : ''));
      if (gapTo.has(d)) li.append(el('span', 'lo-flag', 'Back-to-back'));
      ul.append(li);
    }
    ah.append(ul);
    if (!shifts().some((s) => s.date >= t)) ah.append(el('p', 'lo-meta', 'No upcoming shifts entered. Add them in Money or by telling Claude, and this fills in.'));
    w.append(ah);
    // Sleep history
    const hi = el('section', 'lo-block'); hi.append(el('h3', 'lo-h', 'The last two weeks'));
    const sl = lastN(14, (d, r) => (r ? K().sleepHours(r.bed, r.wake) : null)), k = sl.filter((v) => v != null);
    hi.append(bars(sl, {w: 560, h: 90, target: 7.5, max: 10, labels: Array.from({length: 14}, (_, i) => String(+addDays(t, i - 13).slice(8))), warn: (v) => v < 7, label: 'Sleep, last 14 nights'}));
    hi.append(el('p', 'lo-meta', k.length ? 'Average ' + (Math.round(k.reduce((a, b) => a + b, 0) / k.length * 10) / 10) + ' h over ' + k.length + ' logged nights · ' + sl.filter((v) => v != null && v < 7).length + ' under 7 h · the line is 7.5 h. Empty marks are nights not logged, not bad nights.' : 'Nothing logged yet. Each morning on Today: when you went to bed and got up. That’s all this needs.'));
    w.append(hi);
    // What to do about it
    const rcm = [];
    if (night && night.short) rcm.push('Tonight is short: tomorrow’s training becomes 10 minutes of mobility, and the day shrinks to the minimum.');
    if (gaps.length) rcm.push('Back-to-back shifts this week: ask to swap one if you can. If not, the day after the short night is a minimum day.');
    if (k.length >= 4 && k.reduce((a, b) => a + b, 0) / k.length < 7) rcm.push('Your logged average is under 7 hours. Move bedtime 30 minutes earlier for a week before changing anything else.');
    const bt = window.HQ_BODY && window.HQ_BODY.today(window.HQ_PLAN ? window.HQ_PLAN.build(t).kind : null);
    if (bt) rcm.push('Training today: ' + bt.text + '.');
    const rs = el('section', 'lo-block lo-two');
    const a = el('div'); a.append(el('h3', 'lo-h', 'Recovery')); const ra = el('ul', 'lo-list'); (rcm.length ? rcm : ['Nothing to adjust right now. Keep the bedtime.']).forEach((x) => ra.append(el('li', '', x))); a.append(ra);
    const b = el('div'); b.append(el('h3', 'lo-h', 'Wind-down, 45 minutes before bed'));
    const rb = el('ol', 'lo-list'); ['Pack tomorrow’s food and clothes', 'Phone on the charger outside the bedroom', 'Lights down, screens off', 'Shower, then read or stretch'].forEach((x) => rb.append(el('li', '', x))); b.append(rb);
    b.append(el('p', 'lo-meta', 'The bedtime reminder comes 45 minutes before. Change reminders in Settings › Notifications.'));
    rs.append(a, b); w.append(rs);
    return w;
  }

  // ---------- Discipline ----------
  const BOUNDS = ['Phone charges outside the bedroom', 'No social media before noon', 'No phone at meals', 'Phone in another room while studying', 'No screens in bed'];
  async function saveDisc(patch) {
    const D = ctx.D, v = Object.assign({target: null, bounds: []}, set('discipline') || {}, patch), s = D.settings.find((x) => x.key === 'discipline'), before = s ? s.value : null;
    if (s) s.value = v; else D.settings.push({key: 'discipline', value: v});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'discipline', value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); draw(); }
  }
  function discipline() {
    const t = today(), w = el('div', 'lo-sec lo-dis'), cfg = Object.assign({target: null, bounds: []}, set('discipline') || {});
    const v = lastN(14, (d, r) => (r ? (r.screen_social_min != null ? +r.screen_social_min : r.screen_total_min != null ? +r.screen_total_min : null) : null)), k = v.filter((x) => x != null);
    const avg = k.length ? k.reduce((a, b) => a + b, 0) / k.length : null, first = v.slice(0, 7).filter((x) => x != null), second = v.slice(7).filter((x) => x != null);
    const hero = el('section', 'lo-hero');
    hero.append(el('p', 'lo-k', 'Screen time, recreational'), el('div', 'lo-title', avg != null ? hmin(avg) + ' a day.' : 'Not logged yet.'));
    hero.append(el('p', 'lo-lead', avg == null ? 'Each morning on Today, enter yesterday’s total and the social part from Settings › Screen Time on your iPhone. After 7 days this shows a baseline.'
      : first.length >= 3 && second.length >= 3 ? 'Last 7 days ' + hmin(second.reduce((a, b) => a + b, 0) / second.length) + ' a day, the week before ' + hmin(first.reduce((a, b) => a + b, 0) / first.length) + '. Based on ' + k.length + ' logged days of 14.' : k.length + ' of 14 days logged: not enough yet to compare weeks.'));
    hero.append(bars(v, {w: 560, h: 90, target: cfg.target, labels: Array.from({length: 14}, (_, i) => String(+addDays(t, i - 13).slice(8))), warn: cfg.target ? (x) => x > cfg.target : null, label: 'Screen time, last 14 days'}));
    // Target
    const tg = el('div', 'lo-row'); tg.append(el('span', 'lo-meta', 'Daily target'));
    const ch = el('div', 'pw-chips'); [[60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h']].forEach(([m, l]) => { const b = btn(l, 'pw-chip', () => saveDisc({target: cfg.target === m ? null : m})); b.setAttribute('aria-pressed', String(cfg.target === m)); ch.append(b); });
    tg.append(ch); hero.append(tg);
    w.append(hero);
    // Boundaries and alternatives
    const two = el('section', 'lo-block lo-two');
    const a = el('div'); a.append(el('h3', 'lo-h', 'Your boundaries'), el('p', 'lo-meta', 'Tap the ones you’re keeping. HQ can’t see or block apps on your phone: these are yours to keep, and Screen Time’s own limits can back them up.'));
    const bl = el('div', 'lo-bounds'); BOUNDS.forEach((x) => { const on = cfg.bounds.includes(x); const b = btn(x, 'rv-p', () => saveDisc({bounds: on ? cfg.bounds.filter((y) => y !== x) : cfg.bounds.concat([x])})); b.setAttribute('aria-pressed', String(on)); bl.append(b); }); a.append(bl);
    const b = el('div'); b.append(el('h3', 'lo-h', 'Instead of scrolling'), el('p', 'lo-meta', 'Something real for the minutes you have.'));
    b.append(btn('Show me something to do', 'btn', () => window.HQ_EXPLORE && window.HQ_EXPLORE.instead()), btn('Things to do in Whistler →', 'lo-go', () => go('experiences')));
    two.append(a, b); w.append(two);
    // Commitment history and what the entries show
    const hs = window.HQ_LIFE.stripSection(); hs.classList.add('lo-block'); w.append(hs);
    const nb = el('p', 'lo-meta'); nb.append(document.createTextNode('Every Sunday the weekly review puts this together with the rest of your week. '), btn('Open the review →', 'lo-go', () => go('review'))); w.append(nb);
    return w;
  }


  // ---------- Project William testing checklist (temporary, v159) ----------
  // Real-world checks, kept out of the daily commitments. Results stay in settings.pwtest for Claude to read and fix
  // friction from. "Looks done" hints come from his own records; he still confirms. Dismiss removes it.
  const TESTS = [
    ['morning', 'Morning: approve today’s three', 'On Today, tap “Looks right” (or change one first).', () => days().some((d) => d.approved_at)],
    ['checkin', 'Evening check-in', 'Mark how each of the three went, at night.', () => days().some((d) => d.debrief_at)],
    ['push', 'A reminder arrives on your iPhone', 'Settings › Notifications: Turn on, Send a test, then wait for a real one with the phone locked.', () => false],
    ['gym', 'A full gym session in gym mode', 'Life › Training › Start. Tick every set, then Save.', () => ((ctx.D.workouts) || []).some((w) => w.kind === 'strength' && w.minutes)],
    ['draft', 'Workout comes back after closing HQ', 'Mid-workout, close HQ completely, reopen: Training should say Resume.', () => false],
    ['meal', 'Cook a recipe from Nutrition', 'Follow the steps on your phone in the kitchen, then “I cooked it”.', () => (((set('food') || {}).cooked) || []).length > 0],
    ['screen', 'Log screen time three mornings', 'Each morning on Today: yesterday’s total and social time.', () => days().filter((d) => d.screen_total_min != null).length >= 3],
    ['shift', 'An unexpected shift change', 'Add or move a shift: Today should ask before changing your three, and reminders should follow.', () => false],
    ['review', 'The Sunday weekly review', 'Open it from the Sunday reminder or Life › Review, pick priorities, save.', () => Object.keys(set('reviews') || {}).length > 0],
    ['experience', 'Plan an experience', 'Life › Experiences: add one to your calendar, then log it after.', () => (((set('explore') || {}).log) || []).length > 0],
    ['founder', 'One Founder action', 'Ideas: write down a problem, or log a conversation.', () => (((set('founder') || {}).evidence) || []).length > 0]
  ];
  async function saveTest(patch) {
    const D = ctx.D, v = Object.assign({dismissed: false, items: {}}, set('pwtest') || {}, patch), s = D.settings.find((x) => x.key === 'pwtest'), before = s ? s.value : null;
    if (s) s.value = v; else D.settings.push({key: 'pwtest', value: v});
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'pwtest', value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); }
    return !error;
  }
  function testSheet() {
    const U = window.HQ_UI, T = Object.assign({items: {}}, set('pwtest') || {}), w = el('div', 'pt');
    w.append(el('p', 'lo-meta', 'Temporary. Not part of your day: do these when they come up naturally. Problems you note here are what gets fixed next.'));
    const ul = el('ul', 'pt-list');
    TESTS.forEach(([id, name, how, hint]) => {
      const it = T.items[id] || {}, li = el('li', 'pt-i' + (it.s ? ' is-' + it.s : ''));
      const top = el('div', 'pt-top'); top.append(el('b', '', name)); if (!it.s && (() => { try { return hint(); } catch (e) { return false; } })()) top.append(el('span', 'pt-hint', 'Looks done'));
      li.append(top, el('p', 'lo-meta', how));
      const row = el('div', 'pt-acts'), note = el('input', 'vt-in'); note.placeholder = 'What went wrong or felt slow?'; note.value = it.note || ''; note.hidden = it.s !== 'issue';
      const mark = (s2) => async () => { const items = Object.assign({}, (set('pwtest') || {}).items || {}); items[id] = {s: s2, note: s2 === 'issue' ? note.value.trim() || null : null, date: today()}; if (await saveTest({items})) { sh.close(); testSheet(); } };
      const ok = btn('Works', 'pw-chip', mark('ok')); ok.setAttribute('aria-pressed', String(it.s === 'ok'));
      const bad = btn('Problem', 'pw-chip', () => { if (note.hidden) { note.hidden = false; note.focus(); } else mark('issue')(); }); bad.setAttribute('aria-pressed', String(it.s === 'issue'));
      note.addEventListener('keydown', (e) => { if (e.key === 'Enter') mark('issue')(); });
      row.append(ok, bad); li.append(row, note); ul.append(li);
    });
    w.append(ul);
    const done = TESTS.filter(([id]) => T.items[id] && T.items[id].s).length;
    let sh; sh = U.sheet('Testing checklist · ' + done + ' of ' + TESTS.length, w, {noFocus: true, actions: [btn('Remove the checklist', 'btn', async () => { if (await saveTest({dismissed: true})) { sh.close(); draw(); ctx.toast('Checklist removed. Your notes are kept.'); } })]});
  }
  function testLink() {
    const T = set('pwtest') || {}; if (T.dismissed) return null;
    const done = TESTS.filter(([id]) => T.items && T.items[id] && T.items[id].s).length, issues = TESTS.filter(([id]) => T.items && T.items[id] && T.items[id].s === 'issue').length;
    const b = btn('Testing checklist (temporary) · ' + done + ' of ' + TESTS.length + ' tried' + (issues ? ' · ' + issues + (issues === 1 ? ' problem' : ' problems') + ' noted' : ''), 'lo-go pt-link', testSheet);
    return b;
  }
  // ---------- the workspace ----------
  function nav(cur) {
    const n = el('nav', 'lo-nav'); n.setAttribute('aria-label', 'Life sections'); n.dataset.noswipe = '';
    SECS.forEach(([k, l]) => { const b = btn(l, 'lo-ni', () => go(k)); if (k === cur) b.setAttribute('aria-current', 'page'); n.append(b); });
    const p = btn('', 'lo-ni lo-priv', () => go('private')); p.setAttribute('aria-label', 'Private');
    const ic = svg('svg', {viewBox: '0 0 24 24', 'aria-hidden': 'true'}); ic.append(svg('rect', {x: 5, y: 11, width: 14, height: 9, rx: 2}), svg('path', {d: 'M8 11V8a4 4 0 0 1 8 0v3'})); p.append(ic, el('span', '', 'Private'));
    if (cur === 'private') p.setAttribute('aria-current', 'page');
    n.append(p);
    return n;
  }
  function body(cur) {
    if (cur === 'overview') return overview();
    if (cur === 'training') return window.HQ_WORKOUT ? window.HQ_WORKOUT.panel() : (() => { const w = el('div', 'lo-sec'); if (window.HQ_BODY) w.append(window.HQ_BODY.panel()); return w; })();
    if (cur === 'nutrition') { const w = el('div', 'lo-sec lo-nut'); setTimeout(() => window.HQ_FOOD && window.HQ_FOOD.mount(w), 0); return w; }
    if (cur === 'recovery') return recovery();
    if (cur === 'discipline') return discipline();
    if (cur === 'experiences') { const w = el('div', 'lo-sec'); if (window.HQ_EXPLORE) w.append(...window.HQ_EXPLORE.panels()); return w; }
    if (cur === 'review') { const w = el('div', 'lo-sec lo-rv'), inner = el('div'); const xb = window.HQ_REVIEW && window.HQ_REVIEW.experimentsBlock(); if (xb) w.append(xb); w.append(inner); setTimeout(() => window.HQ_REVIEW && window.HQ_REVIEW.inline(reviewOffset, inner), 0); return w; }
    if (cur === 'private') { const w = el('div', 'lo-sec'); if (window.HQ_VAULT) w.append(window.HQ_VAULT.panel()); return w; }
    return overview();
  }
  function draw() {
    const root = document.getElementById('life-root'); if (!root || !ctx) return;
    if (document.getElementById('life').hidden) return;
    // Don't redraw under the person's fingers: an open sheet, or typing in this page
    if (root.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const cur = current(), keepX = (root.querySelector('.lo-nav') || {}).scrollLeft || 0;
    let b; try { b = body(cur); } catch (e) { console.error(e); b = el('p', 'lo-meta', 'This section couldn’t be drawn. The rest of HQ is fine.'); }
    const n = nav(cur);
    root.replaceChildren(n, b);
    root.dataset.sec = cur;
    n.scrollLeft = keepX; const on = n.querySelector('[aria-current]'); if (on && (on.offsetLeft < n.scrollLeft || on.offsetLeft + on.offsetWidth > n.scrollLeft + n.clientWidth)) on.scrollIntoView({inline: 'center', block: 'nearest'});
  }
  window.HQ_LIFEOS = {render(c) { ctx = c; }, draw, go, current: () => sec};
})();
