// HQ_GAME (v179): Level Up, his life as a game. A BitLife-style profile scored only from his own records:
// XP for real things done, small losses for missed commitments and going over his own phone limit, levels with
// ranks (never lost once reached), five life-stat bars, lift ranks from Bronze to Champion, a week-vs-last-week
// scoreboard, a feed of what earned or cost XP, badges, personal bests, rewards he picks, and a boss fight
// (a date he sets). Maths in calc.js (xpEvents, xpRun, lifeStats, gameBests, liftRanks; tested).
// v180: nine skills, boxing log and rank, daily quests, weekly challenges, boss fights (beat your own records), coins and a shop
// (day-off passes, his own items). State: settings.game = {rewards: [{id, what, level, got}], boss: {name, date} (the big day),
// boxing: [{d, min, kind}], passes: [dates], shop: [{id, what, coins}], spent: [{id, what, coins, date}]}. Device: hq_game_seen (last level celebrated).
// Nothing from Private is ever an input.
(function () {
  'use strict';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null;
  const set = (k) => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === k); return (s && s.value) || null; };
  // Starter treats until he edits the shop (made-up prices in coins, his to change)
  const STARTER = [{id: 'd1', what: 'Treat day: a day off pass plus a treat of your choice', coins: 300, pass: true}, {id: 'd2', what: 'Cheat meal, anything you want', coins: 200}, {id: 'd3', what: 'Movie night', coins: 150}, {id: 'd4', what: 'Sleep in, no alarm', coins: 120}, {id: 'd5', what: 'Two hours of gaming, guilt-free', coins: 100}, {id: 'd6', what: '$20 toward new gear', coins: 400}];
  const state = () => { const v = Object.assign({rewards: [], boss: null, boxing: [], passes: [], shop: null, spent: []}, set('game') || {}); if (!Array.isArray(v.shop)) v.shop = STARTER.map((x) => Object.assign({}, x)); return v; };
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
      target: (set('discipline') || {}).target || null,
      boxing: state().boxing, passes: state().passes, shifts: D.shifts || [], evidence: (set('founder') || {}).evidence || []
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
    const av = el('div', 'gm-av'); av.style.setProperty('--p', Math.round(lv.pct * 360) + 'deg'); av.append(el('span', null, String(lv.level))); av.setAttribute('aria-hidden', 'true');
    const who = el('div', 'gm-who');
    const nm = fact(/^name$|first.?name/i), a = age(), w = weight();
    const nb = btn(st.name || (nm && nm.v) || 'Name your player', 'gm-name', nameEdit);
    nb.setAttribute('aria-label', 'Change player name');
    const tXp = run.byDay[today()] || 0;
    who.append(nb, el('div', 'gm-rank', 'Level ' + lv.level + ' · ' + lv.rank), el('div', 'gm-today' + (tXp < 0 ? ' is-neg' : ''), (tXp > 0 ? '+' : '') + tXp + ' XP today'));
    const facts = el('div', 'gm-facts');
    if (a != null) facts.append(el('span', 'gm-fact', 'Age ' + a));
    facts.append(el('span', 'gm-fact', w ? Math.round(w.lb * 10) / 10 + ' lb' + (w.change != null ? ' (' + (w.change >= 0 ? '+' : '') + w.change.toFixed(1) + ' in 30 days)' : '') : 'Weigh in on Today'));
    facts.append(el('span', 'gm-fact', n(run.total) + ' XP total'), el('span', 'gm-fact gm-coin', '◎ ' + n(wallet(run.events, st.spent).left) + ' coins'));
    who.append(facts); top.append(av, who); h.append(top);
    const bar = el('div', 'gm-xp'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(lv.need)); bar.setAttribute('aria-valuenow', String(lv.into)); bar.setAttribute('aria-label', 'XP to the next level');
    const fill = el('i'); fill.style.width = Math.round(lv.pct * 100) + '%'; bar.append(fill);
    h.append(bar, el('p', 'gm-meta', n(lv.into) + ' / ' + n(lv.need) + ' XP · ' + n(lv.to - run.total) + ' to level ' + (lv.level + 1)));
    // Boss fight
    const boss = st.boss, bx = el('div', 'gm-boss');
    if (boss && boss.date) {
      const d = K().daysUntil(boss.date);
      bx.append(el('span', 'gm-boss-k', 'Big day'), el('b', null, boss.name || 'The big day'), el('span', 'gm-boss-d', d > 0 ? d + ' days' : d === 0 ? 'Today' : 'Done'));
      bx.append(btn('Change', 'gm-link', bossEdit));
    } else { bx.append(el('span', 'gm-boss-k', 'Big day'), el('span', 'gm-meta', 'Pick a big day to level up for.'), btn('Set one', 'gm-link', bossEdit)); }
    h.append(bx);
    return h;
  }
  function nameEdit() {
    const U = window.HQ_UI, f = el('div', 'gm-form'), i = el('input'); i.value = state().name || ''; i.maxLength = 30; i.placeholder = 'Player name'; i.setAttribute('aria-label', 'Player name');
    let sh = null;
    f.append(i, btn('Save', 'btn primary', () => { const v = i.value.trim(); if (!v) return; save({name: v}, 'Name saved.'); if (sh) sh.close(); }));
    if (U && U.sheet) sh = U.sheet('Your player', f); else document.getElementById('game-root').prepend(f);
    setTimeout(() => i.focus(), 50);
  }
  function bossEdit() {
    const U = window.HQ_UI, st = state(), f = el('div', 'gm-form');
    const nmI = el('input'); nmI.placeholder = 'Name it'; nmI.value = (st.boss && st.boss.name) || ''; nmI.setAttribute('aria-label', 'Big day name');
    const dI = el('input'); dI.type = 'date'; dI.value = (st.boss && st.boss.date) || ''; dI.setAttribute('aria-label', 'Big day date');
    let sh = null;
    f.append(nmI, dI, btn('Save', 'btn primary', () => { if (!dI.value) return; save({boss: {name: nmI.value.trim() || 'The big day', date: dI.value}}, 'Big day set.'); if (sh) sh.close(); }));
    if (st.boss) f.append(btn('Remove', 'btn', () => { save({boss: null}); if (sh) sh.close(); }));
    if (U && U.sheet) sh = U.sheet('Big day', f); else document.getElementById('game-root').prepend(f);
  }



  function seasonCard(events) {
    const S = K().seasons(events, today()), cur = S.current, c = el('div', 'gm-card gm-season');
    const hd = el('div', 'gm-season-h'); hd.append(el('h3', 'gm-h', cur.name), el('span', 'gm-season-d', cur.daysLeft > 0 ? cur.daysLeft + ' days left' : 'Last day'));
    c.append(hd);
    const row = el('div', 'gm-lift'); row.append(el('span', 'gm-tier t' + Math.max(-1, cur.tier), cur.rank));
    const m = el('div', 'gm-lift-m'); m.append(el('b', null, n(cur.xp) + ' season XP'), el('span', 'gm-small', cur.next ? n(cur.next.xp - cur.xp) + ' XP to ' + cur.next.rank : 'Champion this season')); row.append(m); c.append(row);
    const prevNeed = cur.tier >= 0 ? (cur.next ? cur.next.xp : cur.xp) : (cur.next ? cur.next.xp : 1);
    const b = el('div', 'gm-bar is-mid'); const f = el('i'); f.style.width = Math.min(100, Math.round(cur.xp / prevNeed * 100)) + '%'; b.append(f); c.append(b);
    c.append(el('p', 'gm-small', 'Finish a season ranked and get coins: Bronze 50, Silver 100, Gold 150, Platinum 200, Diamond 250, Champion 300. Every season starts from zero; your level never does.'));
    if (S.past.length) { c.append(el('p', 'gm-small gm-sub', 'Past seasons')); S.past.slice().reverse().forEach((p) => c.append(el('p', 'gm-won', p.name + ' · ' + p.rank + ' · ' + n(p.xp) + ' XP' + (p.coins ? ' · ◎ ' + p.coins : '')))); }
    return c;
  }

  function questsCard(events) {
    const t = today(), Q = K().dailyQuests(events.filter((e) => e.date === t)), all = Q.every((q) => q.done);
    const c = el('div', 'gm-card gm-q' + (all ? ' is-clear' : '')); c.append(el('h3', 'gm-h', 'Today’s quests'), el('p', 'gm-meta', all ? 'All cleared: +' + K().XP.quests + ' bonus XP banked.' : 'Clear all three for +' + K().XP.quests + ' bonus XP.'));
    Q.forEach((q) => { const r = el('div', 'gm-qr' + (q.done ? ' is-done' : '')); r.append(el('i', null, q.done ? '✓' : ''), el('span', null, q.label)); c.append(r); });
    return c;
  }
  function weeklyCard(events) {
    const P = K().weeklyProgress(events, K().weekOf(today())), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Weekly challenges'), el('p', 'gm-meta', '+' + K().XP.weekly + ' XP each. They reset every Monday.'));
    P.forEach((p) => { const r = el('div', 'gm-stat'); const t = el('div', 'gm-stat-t'); t.append(el('span', null, p.label), el('b', p.done ? 'is-win' : null, p.done ? 'Done' : Math.min(p.have, p.need) + ' / ' + p.need)); const b = el('div', 'gm-bar ' + (p.done ? 'is-hi' : 'is-mid')); const f = el('i'); f.style.width = Math.min(100, Math.round(p.have / p.need * 100)) + '%'; b.append(f); r.append(t, b); c.append(r); });
    return c;
  }
  function skillsCard(events) {
    const c = el('div', 'gm-card gm-wide'); c.append(el('h3', 'gm-h', 'Skills'), el('p', 'gm-meta', 'Every skill levels up on its own from what you do'));
    const g = el('div', 'gm-skills');
    K().skillLevels(events).forEach((sk) => { const x = el('div', 'gm-sk'); const t = el('div', 'gm-sk-t'); t.append(el('span', null, sk.label), el('b', null, 'Lv ' + sk.level)); const b = el('div', 'gm-bar is-mid'); const f = el('i'); f.style.width = Math.round(sk.pct * 100) + '%'; b.append(f); x.append(t, b, el('p', 'gm-small', n(sk.xp) + ' XP')); g.append(x); });
    c.append(g); return c;
  }
  function bossCard(events, I) {
    const c = el('div', 'gm-card gm-bosses'); c.append(el('h3', 'gm-h', 'Boss fights'), el('p', 'gm-meta', 'Your own records. Beat one for +' + K().XP.boss + ' XP.'));
    const B = K().bosses(I);
    if (!B.length) c.append(el('p', 'gm-small', 'Log a lift, a timed run or a boxing session and your first boss appears.'));
    B.forEach((b) => { const r = el('div', 'gm-boss-r'); const m = el('div', 'gm-lift-m'); m.append(el('b', null, b.name), el('span', 'gm-small', 'To beat: ' + b.record), el('span', 'gm-small', b.beat)); r.append(el('span', 'gm-skull', '⚔'), m); c.append(r); });
    const won = events.filter((e) => e.kind === 'boss').slice(-3).reverse();
    if (won.length) { c.append(el('p', 'gm-small gm-sub', 'Recently defeated')); won.forEach((e) => c.append(el('p', 'gm-won', fmtDay(e.date) + ' · ' + e.text.replace('Boss defeated: ', '')))); }
    return c;
  }
  function boxingCard() {
    const st = state(), total = st.boxing.reduce((t, r) => t + (+r.min || 0), 0), R = K().boxRank(total);
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Boxing'));
    const top = el('div', 'gm-lift'); top.append(el('span', 'gm-tier t' + Math.min(5, R.tier), R.rank));
    const m = el('div', 'gm-lift-m'); m.append(el('b', null, n(total) + ' min boxed'), el('span', 'gm-small', R.next ? n(R.next.min - total) + ' min to ' + R.next.rank : 'Top rank')); top.append(m); c.append(top);
    const wk = K().weekOf(today()), thisWk = st.boxing.filter((r) => r.d >= wk).reduce((t, r) => t + (+r.min || 0), 0);
    c.append(el('p', 'gm-meta', 'This week: ' + thisWk + ' min · 2 XP a minute (up to ' + K().XP.boxCap + ' a day)'));
    let kind = 'Shadowboxing';
    const chips = el('div', 'gm-chips');
    ['Shadowboxing', 'Jab Club', 'Bag', 'Pads', 'Sparring'].forEach((k) => { const b = btn(k, 'gm-chip', () => { kind = k; chips.querySelectorAll('.gm-chip').forEach((x) => x.setAttribute('aria-pressed', String(x.textContent === k))); }); b.setAttribute('aria-pressed', String(k === kind)); chips.append(b); });
    const f = el('div', 'gm-form'); const mi = el('input'); mi.type = 'number'; mi.min = '1'; mi.max = '240'; mi.placeholder = 'Minutes'; mi.className = 'gm-min'; mi.setAttribute('aria-label', 'Minutes boxed');
    f.append(mi, btn('Log boxing', 'btn primary', () => { const v = Math.round(+mi.value); if (!(v > 0 && v <= 240)) { ctx.toast('Enter the minutes, 1 to 240.'); return; } save({boxing: state().boxing.concat({d: today(), min: v, kind})}, '+' + Math.min(K().XP.boxCap, v * K().XP.boxMin) + ' XP. Boxing logged.'); }));
    const a = el('a', 'gm-link', 'Open Jab Club'); a.href = 'https://jabclub-ljvva2.vercel.app'; a.target = '_blank'; a.rel = 'noopener';
    c.append(chips, f, a);
    const last = st.boxing.slice(-3).reverse(); last.forEach((r) => { const row = el('div', 'gm-rw'); row.append(el('span', 'gm-rw-l', fmtDay(r.d).split(',')[0]), el('span', 'gm-rw-w', r.min + ' min · ' + (r.kind || 'Boxing'))); const x = btn('×', 'gm-x', () => save({boxing: state().boxing.filter((y) => y !== r && !(y.d === r.d && y.min === r.min && y.kind === r.kind))}, 'Removed.')); x.setAttribute('aria-label', 'Remove this boxing entry'); row.append(x); c.append(row); });
    return c;
  }
  const PASS = 150;
  const wallet = (events, spent) => { const c = K().coins(events, spent), sb = K().seasons(events, today()).coins; return {earned: c.earned + sb, used: c.used, left: c.left + sb, season: sb}; };
  function shopCard(run) {
    const st = state(), C = wallet(run.events, st.spent), t = today(), tmr = K().ymd(new Date(Date.now() + 864e5));
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Shop'));
    const bal = el('div', 'gm-bal'); bal.append(el('b', null, '◎ ' + n(C.left)), el('span', 'gm-small', '1 coin for every 10 XP you earn, plus season rewards' + (C.season ? ' (' + n(C.season) + ' so far)' : '') + '. Spent so far: ' + n(C.used))); c.append(bal);
    const buy = (what, cost, extra) => { if (C.left < cost) { ctx.toast('Not enough coins yet: ' + n(cost - C.left) + ' to go.'); return; } save(Object.assign({spent: state().spent.concat({id: 's' + Date.now().toString(36), what, coins: cost, date: t})}, extra || {}), 'Bought: ' + what + '.'); };
    const passRow = el('div', 'gm-shop-r'); const pm = el('div', 'gm-lift-m'); pm.append(el('b', null, 'Day off pass'), el('span', 'gm-small', 'A rest day: missed commitments and phone time cost no XP that day.')); passRow.append(pm, el('span', 'gm-price', '◎ ' + PASS));
    const pb = el('div', 'gm-chips');
    [[t, 'Today'], [tmr, 'Tomorrow']].forEach(([d, l]) => { const used = st.passes.includes(d); const b = btn(used ? l + ' ✓' : l, 'gm-chip', () => { if (!used) buy('Day off pass (' + l.toLowerCase() + ')', PASS, {passes: state().passes.concat(d)}); }); b.disabled = used; pb.append(b); });
    c.append(passRow, pb);
    st.shop.forEach((it) => { const r = el('div', 'gm-shop-r'); r.append(el('span', 'gm-rw-w', it.what), el('span', 'gm-price', '◎ ' + it.coins), btn('Buy', 'btn', () => buy(it.what, +it.coins, it.pass && !state().passes.includes(t) ? {passes: state().passes.concat(t)} : null))); const x = btn('×', 'gm-x', () => save({shop: state().shop.filter((y) => y.id !== it.id)})); x.setAttribute('aria-label', 'Remove ' + it.what); r.append(x); c.append(r); });
    const f = el('div', 'gm-form'); const w = el('input'); w.placeholder = 'Add an item, e.g. a movie night'; w.setAttribute('aria-label', 'Shop item'); const co = el('input'); co.type = 'number'; co.min = '10'; co.value = '200'; co.setAttribute('aria-label', 'Price in coins');
    f.append(w, co, btn('Add', 'btn', () => { const what = w.value.trim(); if (!what) return; save({shop: state().shop.concat({id: 'i' + Date.now().toString(36), what, coins: Math.max(10, Math.round(+co.value) || 200)})}, 'Added to the shop.'); }));
    c.append(f);
    const recent = st.spent.slice(-3).reverse(); if (recent.length) { c.append(el('p', 'gm-small gm-sub', 'Recently bought')); recent.forEach((x) => c.append(el('p', 'gm-won', x.date + ' · ' + x.what + ' · ◎ ' + x.coins))); }
    return c;
  }

  function statsCard(I) {
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Current form'), el('p', 'gm-meta', 'The last 14 days. Skills are lifetime; form is right now.'));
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
    const days = [...new Set(events.map((e) => e.date))].sort().reverse().slice(0, 5);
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
    c.append(g, el('h3', 'gm-h', 'Badges · ' + B.badges.filter((b) => b.got).length + ' of ' + B.badges.length));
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
    const rows = [['Beat a record (boss fight)', X.boss], ['Weekly challenge', X.weekly], ['All three daily quests', X.quests], ['Strength session', X.strength], ['Run', X.cardio], ['Boxing, per minute (up to ' + X.boxCap + ' a day)', X.boxMin], ['Shift worked', X.shift], ['Business evidence logged', X.evidence], ['Mobility', X.mobility], ['Economics task', X.econ], ['Meal cooked', X.cooked], ['French, per minute (up to ' + X.frenchCap + ' a day)', X.frenchMin], ['Something new or social', X.experience], ['Evening check-in', X.checkin], ['Commitment done', X.done], ['Commitment partly done', X.partly], ['7.5 h of sleep', X.sleep], ['Phone under your limit', X.screenOk], ['Commitment missed', X.missed], ['Phone over your limit', X.screenOver]];
    rows.forEach(([k, v]) => { const r = el('div', 'gm-how-r' + (v < 0 ? ' is-neg' : '')); r.append(el('span', null, k), el('b', null, (v > 0 ? '+' : '') + v)); d.append(r); });
    d.append(el('p', 'gm-small', 'Work clashes, moved and rest days cost nothing, and a day off pass from the shop clears that day’s losses. Losses never take a level away: once you reach a level, you keep it. Coins: 1 for every 10 XP earned. Only what you log counts.'));
    return d;
  }

  function draw() {
    const root = document.getElementById('game-root'); if (!root || !ctx || !K().xpEvents) return;
    const I = inputs(), events = K().xpEvents(I), run = K().xpRun(events), st = state();
    run.events = events;
    root.textContent = '';
    const grid = el('div', 'gm');
    run.events = events;
    const L = el('div', 'gm-col'), R = el('div', 'gm-col');
    L.append(weekCard(run), bossCard(events, I), liftsCard(), boxingCard(), bestsCard(K().gameBests(run, events, I)));
    R.append(statsCard(I), shopCard(run), rewardsCard(run.lv), feedCard(events), howCard());
    grid.append(hero(run, st), seasonCard(events), questsCard(events), weeklyCard(events), skillsCard(events), L, R);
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
