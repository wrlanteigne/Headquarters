// HQ_GAME (v179): Level Up, his life as a game. A BitLife-style profile scored only from his own records:
// XP for real things done, small losses for missed commitments and going over his own phone limit, levels with
// ranks (never lost once reached), five life-stat bars, lift ranks from Bronze to Champion, a week-vs-last-week
// scoreboard, a feed of what earned or cost XP, badges, personal bests, rewards he picks, and a boss fight
// (a date he sets). Maths in calc.js (xpEvents, xpRun, lifeStats, gameBests, liftRanks; tested).
// State: settings.game = {rewards: [{id, what, level, got}], boss: {name, date}}. Device: hq_game_seen (last level celebrated).
// Nothing from Private is ever an input.
(function () {
  'use strict';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null;
  const set = (k) => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === k); return (s && s.value) || null; };
  const state = () => Object.assign({rewards: [], boss: null}, set('game') || {});
  const today = () => K().ymd(new Date());
  const fmtDay = (d) => K().parse(d).toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'});
  const n = (v) => Math.round(v).toLocaleString('en-CA');
  const store = {get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } }};

  async function save(patch, msg) {
    const D = ctx.D, s = D.settings.find((x) => x.key === 'game'), before = s ? s.value : null, v = Object.assign(state(), patch);
    if (s) s.value = v; else D.settings.push({key: 'game', value: v});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'game', value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; else D.settings = D.settings.filter((x) => x.key !== 'game'); ctx.toast('Not saved: ' + error.message); draw(); return false; }
    if (msg) ctx.toast(msg);
    return true;
  }

  function inputs() {
    const D = ctx.D;
    return {
      today: today(), days: D.days || [], workouts: D.workouts || [], tasks: D.tasks || [],
      cooked: (set('food') || {}).cooked || [], french: (set('french') || {}).log || [], explore: (set('explore') || {}).log || [],
      target: (set('discipline') || {}).target || null
    };
  }
  const prof = () => { const p = set('profile'); return Array.isArray(p) ? p : []; };
  const fact = (re) => prof().find((f) => re.test(String(f.id || '')) || re.test(String(f.k || '')));
  function age() {
    const f = fact(/born|birth/i); if (!f || !f.v) return null;
    const m = /(\d{4})(?:-(\d{2})-(\d{2}))?/.exec(String(f.v)); if (!m) return null;
    const now = new Date(), b = new Date(+m[1], m[2] ? +m[2] - 1 : 0, m[3] ? +m[3] : 1);
    let a = now.getFullYear() - b.getFullYear(); if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) a--;
    return a;
  }
  function weight() {
    const w = (ctx.D.days || []).filter((r) => r.weight_kg != null).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!w.length) return null;
    const last = w[w.length - 1], from = K().ymd(new Date(Date.now() - 30 * 864e5)), first = w.find((r) => r.date >= from);
    const lb = (r) => +r.weight_kg * 2.20462;
    return {lb: lb(last), date: last.date, change: first && first !== last ? lb(last) - lb(first) : null, since: first && first.date};
  }

  // ---------- Level-up moment ----------
  function celebrate(lv) {
    const still = document.body.classList.contains('no-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const o = el('div', 'gm-up'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Level up');
    const box = el('div', 'gm-up-box');
    box.append(el('p', 'gm-up-k', 'Level up'), el('div', 'gm-up-n', String(lv.level)), el('p', 'gm-up-r', lv.rank), el('p', 'gm-up-s', n(lv.need) + ' XP to level ' + (lv.level + 1)));
    const unlocked = state().rewards.filter((r) => !r.got && +r.level <= lv.level);
    if (unlocked.length) box.append(el('p', 'gm-up-s', 'Unlocked: ' + unlocked.map((r) => r.what).join(', ')));
    const close = () => o.remove();
    box.append(btn('Let’s go', 'btn primary', close));
    o.append(box);
    if (!still) for (let i = 0; i < 36; i++) { const p = el('i', 'gm-cf'); p.style.left = Math.random() * 100 + '%'; p.style.animationDelay = Math.random() * 0.6 + 's'; p.style.background = ['#E0B67F', '#7DB89A', '#9AA6B8', '#F2EEE6'][i % 4]; o.append(p); }
    o.addEventListener('click', (e) => { if (e.target === o) close(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
    document.body.append(o);
  }

  // ---------- Sections ----------
  function hero(run, st) {
    const lv = run.lv, h = el('div', 'gm-hero');
    const top = el('div', 'gm-id');
    const av = el('div', 'gm-av', String(lv.level)); av.setAttribute('aria-hidden', 'true');
    const who = el('div', 'gm-who');
    const nm = fact(/^name$|first.?name/i), a = age(), w = weight();
    who.append(el('div', 'gm-name', (nm && nm.v) || 'Player one'), el('div', 'gm-rank', 'Level ' + lv.level + ' · ' + lv.rank));
    const facts = el('div', 'gm-facts');
    if (a != null) facts.append(el('span', 'gm-fact', 'Age ' + a));
    facts.append(el('span', 'gm-fact', w ? Math.round(w.lb * 10) / 10 + ' lb' + (w.change != null ? ' (' + (w.change >= 0 ? '+' : '') + w.change.toFixed(1) + ' in 30 days)' : '') : 'Weigh in on Today'));
    facts.append(el('span', 'gm-fact', n(run.total) + ' XP total'));
    who.append(facts); top.append(av, who); h.append(top);
    const bar = el('div', 'gm-xp'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(lv.need)); bar.setAttribute('aria-valuenow', String(lv.into)); bar.setAttribute('aria-label', 'XP to the next level');
    const fill = el('i'); fill.style.width = Math.round(lv.pct * 100) + '%'; bar.append(fill);
    h.append(bar, el('p', 'gm-meta', n(lv.into) + ' / ' + n(lv.need) + ' XP · ' + n(lv.to - run.total) + ' to level ' + (lv.level + 1)));
    // Boss fight
    const boss = st.boss, bx = el('div', 'gm-boss');
    if (boss && boss.date) {
      const d = K().daysUntil(boss.date);
      bx.append(el('span', 'gm-boss-k', 'Boss fight'), el('b', null, boss.name || 'The big day'), el('span', 'gm-boss-d', d > 0 ? d + ' days' : d === 0 ? 'Today' : 'Done'));
      bx.append(btn('Change', 'gm-link', bossEdit));
    } else { bx.append(el('span', 'gm-boss-k', 'Boss fight'), el('span', 'gm-meta', 'Pick a big day to level up for.'), btn('Set one', 'gm-link', bossEdit)); }
    h.append(bx);
    return h;
  }
  function bossEdit() {
    const U = window.HQ_UI, st = state(), f = el('div', 'gm-form');
    const nmI = el('input'); nmI.placeholder = 'Name it'; nmI.value = (st.boss && st.boss.name) || ''; nmI.setAttribute('aria-label', 'Boss fight name');
    const dI = el('input'); dI.type = 'date'; dI.value = (st.boss && st.boss.date) || ''; dI.setAttribute('aria-label', 'Boss fight date');
    let sh = null;
    f.append(nmI, dI, btn('Save', 'btn primary', () => { if (!dI.value) return; save({boss: {name: nmI.value.trim() || 'The big day', date: dI.value}}, 'Boss fight set.'); if (sh) sh.close(); }));
    if (st.boss) f.append(btn('Remove', 'btn', () => { save({boss: null}); if (sh) sh.close(); }));
    if (U && U.sheet) sh = U.sheet('Boss fight', f); else document.getElementById('game-root').prepend(f);
  }

  function statsCard(I) {
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Life stats'), el('p', 'gm-meta', 'Last 14 days, from what you logged'));
    K().lifeStats(I).forEach((s) => {
      const r = el('div', 'gm-stat');
      const t = el('div', 'gm-stat-t'); t.append(el('span', null, s.label), el('b', null, s.v + '%'));
      const b = el('div', 'gm-bar is-' + (s.v >= 66 ? 'hi' : s.v >= 33 ? 'mid' : 'lo')); const f = el('i'); f.style.width = s.v + '%'; b.append(f);
      r.append(t, b, el('p', 'gm-small', s.how)); c.append(r);
    });
    return c;
  }

  function weekCard(run) {
    const wk = K().weekOf(today()), prev = K().ymd(new Date(K().parse(wk).getTime() - 7 * 864e5));
    const a = run.byWeek[wk] || 0, b = run.byWeek[prev] || 0;
    const dayN = Math.round((K().parse(today()) - K().parse(wk)) / 864e5), cut = K().ymd(new Date(K().parse(prev).getTime() + dayN * 864e5 + 36e5));
    const bSoFar = Object.keys(run.byDay).filter((d) => d >= prev && d <= cut).reduce((t, d) => t + run.byDay[d], 0);
    const c = el('div', 'gm-card gm-vs'); c.append(el('h3', 'gm-h', 'You vs last week'));
    const row = el('div', 'gm-vs-row');
    const side = (k, v, cls) => { const x = el('div', 'gm-vs-s ' + (cls || '')); x.append(el('span', 'gm-meta', k), el('b', null, n(v) + ' XP')); return x; };
    row.append(side('This week', a, a > b ? 'is-win' : ''), el('span', 'gm-vs-x', 'vs'), side('Last week', b));
    const dn = K().parse(today()).toLocaleDateString('en-CA', {weekday: 'long'});
    c.append(row, el('p', 'gm-vs-line', a > bSoFar ? 'Ahead of last week’s pace by ' + n(a - bSoFar) + ' XP.' : a === bSoFar && a > 0 ? 'Level with last week’s pace. One more thing puts you ahead.' : n(bSoFar - a + 1) + ' XP to get ahead of last week’s pace.'),
      el('p', 'gm-small', 'By ' + dn + ' last week you had ' + n(bSoFar) + ' XP. ' + (a > b ? 'You’ve already beaten the whole week.' : n(b - a + 1) + ' XP beats the whole week.')));
    return c;
  }

  function liftsCard() {
    const w = weight(), R = K().liftRanks(ctx.D.workouts || [], w ? w.lb : null);
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Lift ranks'), el('p', 'gm-meta', 'Bronze → Silver → Gold → Platinum → Diamond → Champion, by your best estimated max for your bodyweight'));
    R.forEach((r) => {
      const row = el('div', 'gm-lift');
      const badge = el('span', 'gm-tier t' + r.tier, r.rank);
      const mid = el('div', 'gm-lift-m'); mid.append(el('b', null, r.label), el('span', 'gm-small', r.e1 ? 'Est. max ' + r.e1 + ' lb' + (r.ratio ? ' · ' + r.ratio + '× bodyweight' : '') : 'Log it in gym mode to get ranked'));
      row.append(badge, mid);
      if (r.next) row.append(el('span', 'gm-next', r.next.rank + ' at ' + r.next.lb + ' lb'));
      c.append(row);
    });
    if (!w) c.append(el('p', 'gm-small', 'Ranks need your weight: weigh in on Today.'));
    c.append(el('p', 'gm-fine', 'Rough tiers from common free-weight strength standards for men; the Smith machine reads a little easier. Estimated max from your best set (Epley).'));
    return c;
  }

  function feedCard(events) {
    const c = el('div', 'gm-card gm-feed'); c.append(el('h3', 'gm-h', 'Your story'));
    const days = [...new Set(events.map((e) => e.date))].sort().reverse().slice(0, 7);
    if (!days.length) { c.append(el('p', 'gm-meta', 'Nothing yet. Log a workout, a check-in or a meal and it shows up here.')); return c; }
    days.forEach((d) => {
      const E = events.filter((e) => e.date === d), tot = E.reduce((t, e) => t + e.xp, 0);
      const g = el('div', 'gm-day'); const hd = el('div', 'gm-day-h'); hd.append(el('span', null, fmtDay(d)), el('b', tot < 0 ? 'is-neg' : null, (tot >= 0 ? '+' : '') + tot + ' XP')); g.append(hd);
      E.forEach((e) => { const r = el('div', 'gm-ev' + (e.xp < 0 ? ' is-neg' : '')); r.append(el('span', 'gm-ev-x', (e.xp > 0 ? '+' : '') + e.xp), el('span', null, e.text)); g.append(r); });
      c.append(g);
    });
    return c;
  }

  function bestsCard(B) {
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Personal bests'));
    const g = el('div', 'gm-bests');
    [['Best day', n(B.bestDay) + ' XP'], ['Best week', n(B.bestWeek) + ' XP'], ['Most lifts in a week', String(B.mostLifts)], ['Check-ins in a row', String(B.longestCheckins)]].forEach(([k, v]) => { const x = el('div', 'gm-best'); x.append(el('b', null, v), el('span', 'gm-small', k)); g.append(x); });
    c.append(g, el('h3', 'gm-h', 'Badges'));
    const bg = el('div', 'gm-badges');
    B.badges.forEach((b) => { const x = el('div', 'gm-badge' + (b.got ? ' is-got' : '')); x.append(el('i', null, b.got ? '★' : '☆'), el('span', null, b.label)); bg.append(x); });
    c.append(bg);
    return c;
  }

  function rewardsCard(lv) {
    const st = state(), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Rewards'), el('p', 'gm-meta', 'Real things you get when you hit a level. You pick them.'));
    st.rewards.slice().sort((a, b) => a.level - b.level).forEach((r) => {
      const open = lv.level >= +r.level, row = el('div', 'gm-rw' + (r.got ? ' is-got' : open ? ' is-open' : ''));
      row.append(el('span', 'gm-rw-l', 'Lv ' + r.level), el('span', 'gm-rw-w', r.what));
      if (r.got) row.append(el('span', 'gm-small', 'Claimed ' + r.got));
      else if (open) row.append(btn('Claim', 'btn primary', () => save({rewards: state().rewards.map((x) => x.id === r.id ? Object.assign({}, x, {got: today()}) : x)}, 'Enjoy it. You earned it.')));
      else row.append(el('span', 'gm-small', n(K().lvStart(+r.level) - (lv.from + lv.into)) + ' XP away'));
      row.append(btn('×', 'gm-x', () => save({rewards: state().rewards.filter((x) => x.id !== r.id)})));
      row.lastChild.setAttribute('aria-label', 'Remove ' + r.what);
      c.append(row);
    });
    const f = el('div', 'gm-form');
    const w = el('input'); w.placeholder = 'Reward, e.g. new hoodie'; w.setAttribute('aria-label', 'Reward');
    const l = el('input'); l.type = 'number'; l.min = '2'; l.max = '99'; l.value = String(lv.level + 2); l.setAttribute('aria-label', 'Level');
    f.append(w, l, btn('Add', 'btn', () => { const what = w.value.trim(); if (!what) return; save({rewards: state().rewards.concat({id: 'r' + Date.now().toString(36), what, level: Math.max(2, +l.value || lv.level + 1), got: null})}, 'Reward added.'); }));
    c.append(f);
    return c;
  }

  function howCard() {
    const X = K().XP, d = el('details', 'gm-card gm-how'); d.append(el('summary', null, 'How XP works'));
    const rows = [['Strength session', X.strength], ['Run', X.cardio], ['Mobility', X.mobility], ['Economics task', X.econ], ['Meal cooked', X.cooked], ['French, per minute (up to ' + X.frenchCap + ' a day)', X.frenchMin], ['Something new or social', X.experience], ['Evening check-in', X.checkin], ['Commitment done', X.done], ['Commitment partly done', X.partly], ['7.5 h of sleep', X.sleep], ['Phone under your limit', X.screenOk], ['Commitment missed', X.missed], ['Phone over your limit', X.screenOver]];
    rows.forEach(([k, v]) => { const r = el('div', 'gm-how-r' + (v < 0 ? ' is-neg' : '')); r.append(el('span', null, k), el('b', null, (v > 0 ? '+' : '') + v)); d.append(r); });
    d.append(el('p', 'gm-small', 'Work clashes, moved and rest days cost nothing. Losses never take a level away: once you reach a level, you keep it. Only what you log counts.'));
    return d;
  }

  function draw() {
    const root = document.getElementById('game-root'); if (!root || !ctx || !K().xpEvents) return;
    const I = inputs(), events = K().xpEvents(I), run = K().xpRun(events), st = state();
    root.textContent = '';
    const grid = el('div', 'gm');
    const L = el('div', 'gm-col'), R = el('div', 'gm-col');
    L.append(weekCard(run), liftsCard(), bestsCard(K().gameBests(run, events, I)), rewardsCard(run.lv));
    R.append(statsCard(I), feedCard(events), howCard());
    grid.append(hero(run, st), L, R);
    root.append(grid);
    const seen = store.get('hq_game_seen');
    const view = document.getElementById('game');
    if (seen == null) store.set('hq_game_seen', run.lv.level);
    else if (run.lv.level > seen && view && !view.hidden) { store.set('hq_game_seen', run.lv.level); celebrate(run.lv); }
  }

  // The level-up moment waits until the tab is opened
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-tab="game"]'); if (t) setTimeout(draw, 0); });

  window.HQ_GAME = {render(c) { ctx = c; draw(); }, draw};
})();
