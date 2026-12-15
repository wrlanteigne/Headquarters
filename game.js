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
  const STARTER = [{id: 'h1', what: 'Weighted skipping rope', coins: 150, once: true}, {id: 'h6', what: 'Weighted boxing gloves', coins: 140, once: true}, {id: 'h7', what: 'Fresh haircut at a good barber', coins: 80}, {id: 'd6', what: 'Dinner out', coins: 70}, {id: 'd1', what: 'Treat day: a day off pass plus a treat of your choice', coins: 80, pass: true}, {id: 'd2', what: 'Cheat meal, anything you want', coins: 40}, {id: 'd7', what: 'Guilt-free night on your phone', coins: 25}, {id: 'd5', what: 'Two hours of gaming, guilt-free', coins: 20}];
  const state = () => { const v = Object.assign({rewards: [], boss: null, boxing: [], passes: [], shop: null, spent: [], targets: [], quick: [], meals: [], whoop: [], skin: [], coop: [], hard: [], shields: [], title: null, sound: true, onToday: true, reads: [], mind: [], privateDays: [], privateSlips: [], phonefree: []}, set('game') || {}); if (!Array.isArray(v.shop)) v.shop = STARTER.map((x) => Object.assign({}, x)); return v; };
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
      boxing: state().boxing, passes: state().passes, targets: state().targets, quick: state().quick, meals: state().meals, whoop: state().whoop, skin: state().skin, reads: state().reads, mind: state().mind, privateDays: state().privateDays, privateSlips: state().privateSlips, phonefree: state().phonefree, coop: state().coop, hard: state().hard, shields: state().shields, shifts: D.shifts || [], evidence: (set('founder') || {}).evidence || []
    };
  }
  const prof = () => { const p = set('profile'); return Array.isArray(p) ? p : []; };
  const fact = (re) => prof().find((f) => re.test(String(f.id || '')) || re.test(String(f.k || '')));
  function age() {
    const f = fact(/born|birth/i); if (!f || !f.v) return null;
    const m = /(\d{4})(?:-(\d{2})-(\d{2}))?/.exec(String(f.v)); if (!m) return null;
    const parsed = new Date(String(f.v)), now = new Date(), b = !m[2] && !isNaN(parsed) ? parsed : new Date(+m[1], m[2] ? +m[2] - 1 : 0, m[3] ? +m[3] : 1);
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


  // ---------- The character: an original fighter drawn in SVG that grows with him ----------
  // Shoulders widen with Strength form, gloves appear with boxing, the headband changes colour by level tier,
  // a belt appears at level 10, and he smiles when today's quests are clear. Idle breathing and a jab now and then.
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, at, parent) => { const e = document.createElementNS(NS, tag); Object.keys(at || {}).forEach((k) => e.setAttribute(k, at[k])); if (parent) parent.append(e); return e; };
  function fighter(o) {
    const str = Math.max(0, Math.min(100, o.strength || 0)), sh = 34 + str * 0.16, band = ['#9AA6B8', '#E0B67F', '#7DB89A', '#A9C4F2'][o.tier] || '#9AA6B8';
    const svg = sv('svg', {viewBox: '0 0 120 120', class: 'gm-fig' + (o.happy ? ' is-happy' : '') + (o.boxer ? ' is-boxer' : ''), 'aria-hidden': 'true'});
    const g = sv('g', {class: 'gm-fig-body'}, svg);
    // torso and shoulders
    sv('path', {d: 'M' + (60 - sh) + ' 118 C ' + (60 - sh) + ' 86, ' + (60 - sh * 0.7) + ' 74, 60 72 C ' + (60 + sh * 0.7) + ' 74, ' + (60 + sh) + ' 86, ' + (60 + sh) + ' 118 Z', fill: '#4A4038', stroke: '#E0B67F', 'stroke-opacity': '.55', 'stroke-width': '1.5'}, g);
    sv('path', {d: 'M60 76 L60 118', stroke: '#F2EEE6', 'stroke-opacity': '.08', 'stroke-width': '2'}, g);
    if (o.belt) sv('rect', {x: 60 - sh * 0.82, y: 108, width: sh * 1.64, height: 7, rx: 3, fill: '#E0B67F'}, g);
    // neck and head
    sv('rect', {x: 53, y: 60, width: 14, height: 14, rx: 5, fill: '#CFC6B8'}, g);
    sv('circle', {cx: 60, cy: 44, r: 20, fill: '#E9E2D6'}, g); sv('path', {d: 'M41 38 Q44 22 60 22 Q76 22 79 38 Q70 30 60 31 Q50 30 41 38 Z', fill: '#2A2522'}, g);
    sv('path', {d: 'M40 40 Q60 34 80 40 L80 46 Q60 40 40 46 Z', fill: band}, g);
    sv('path', {d: 'M79 43 l9 -3 l-2 7 z', fill: band, class: 'gm-fig-tail'}, g);
    // face
    sv('rect', {x: 50, y: 48, width: 6, height: 3, rx: 1.5, fill: '#1A1717', class: 'gm-fig-eye'}, g);
    sv('rect', {x: 64, y: 48, width: 6, height: 3, rx: 1.5, fill: '#1A1717', class: 'gm-fig-eye'}, g);
    sv('path', {d: o.happy ? 'M53 55 Q60 61 67 55' : 'M54 57 L66 57', stroke: '#1A1717', 'stroke-width': '2.2', fill: 'none', 'stroke-linecap': 'round'}, g);
    // arms in guard; gloves if he boxes, fists if not
    const gl = o.boxer ? '#D98A7F' : '#CFC6B8', gr = o.boxer ? 9.5 : 7;
    sv('path', {d: 'M' + (60 - sh * 0.8) + ' 88 Q' + (60 - sh * 0.9) + ' 70 42 64', stroke: '#4A4038', 'stroke-width': '9', fill: 'none', 'stroke-linecap': 'round'}, g);
    sv('path', {d: 'M' + (60 + sh * 0.8) + ' 88 Q' + (60 + sh * 0.9) + ' 70 78 64', stroke: '#4A4038', 'stroke-width': '9', fill: 'none', 'stroke-linecap': 'round'}, g);
    sv('circle', {cx: 42, cy: 62, r: gr, fill: gl, class: 'gm-fig-gl'}, g);
    sv('circle', {cx: 78, cy: 62, r: gr, fill: gl, class: 'gm-fig-gr'}, g);
    if (o.happy) { sv('path', {d: 'M92 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z', fill: '#E0B67F', class: 'gm-fig-spark'}, svg); sv('path', {d: 'M24 30 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 z', fill: '#7DB89A', class: 'gm-fig-spark s2'}, svg); }
    return svg;
  }
  // Level ring around the character
  function ring(pct, size) {
    const r = size / 2 - 5, C = 2 * Math.PI * r, svg = sv('svg', {viewBox: '0 0 ' + size + ' ' + size, class: 'gm-ring', 'aria-hidden': 'true'});
    sv('circle', {cx: size / 2, cy: size / 2, r, fill: 'none', stroke: '#232325', 'stroke-width': '6'}, svg);
    const p = sv('circle', {cx: size / 2, cy: size / 2, r, fill: 'none', stroke: '#E0B67F', 'stroke-width': '6', 'stroke-linecap': 'round', 'stroke-dasharray': C, 'stroke-dashoffset': C, transform: 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')', class: 'gm-ring-p'}, svg);
    requestAnimationFrame(() => requestAnimationFrame(() => p.setAttribute('stroke-dashoffset', String(C * (1 - Math.max(0, Math.min(1, pct)))))));
    return svg;
  }
  // Apple-style quest rings: body, brain, check-in
  function questRings(Q) {
    const svg = sv('svg', {viewBox: '0 0 120 120', class: 'gm-qrings', role: 'img', 'aria-label': Q.filter((q) => q.done).length + ' of 3 quests done'});
    const col = {body: '#D98A7F', brain: '#9AA6B8', check: '#7DB89A'};
    [['body', 50], ['brain', 38], ['check', 26]].forEach(([id, r]) => {
      const q = Q.find((x) => x.id === id) || {}, C = 2 * Math.PI * r;
      sv('circle', {cx: 60, cy: 60, r, fill: 'none', stroke: col[id], 'stroke-opacity': '.16', 'stroke-width': '10'}, svg);
      const p = sv('circle', {cx: 60, cy: 60, r, fill: 'none', stroke: col[id], 'stroke-width': '10', 'stroke-linecap': 'round', 'stroke-dasharray': C, 'stroke-dashoffset': C, transform: 'rotate(-90 60 60)', class: 'gm-ring-p'}, svg);
      requestAnimationFrame(() => requestAnimationFrame(() => p.setAttribute('stroke-dashoffset', q.done ? '0.01' : String(C))));
    });
    return svg;
  }
  // Numbers that count up from what he last saw
  const seenNum = {};
  function countUp(node, key, to) {
    const from = seenNum[key] == null ? to : seenNum[key]; seenNum[key] = to;
    const still = document.body.classList.contains('no-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || from === to) { node.textContent = n(to); return; }
    const t0 = performance.now(), dur = 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); node.textContent = n(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ---------- Level-up moment ----------
  function celebrate(lv) {
    const still = document.body.classList.contains('no-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const o = el('div', 'gm-up'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Level up');
    const box = el('div', 'gm-up-box');
    const fx = el('div', 'gm-up-fig'); fx.append(el('div', 'gm-rays'), fighter({strength: 60, tier: lv.level >= 20 ? 3 : lv.level >= 10 ? 2 : lv.level >= 5 ? 1 : 0, boxer: true, belt: lv.level >= 10, happy: true}));
    box.append(fx, el('p', 'gm-up-k', 'Level up'), el('div', 'gm-up-n', String(lv.level)), el('p', 'gm-up-r', lv.rank), el('p', 'gm-up-s', 'Next: ' + n(lv.need) + ' XP and a new trial'));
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


  // The level trial: what's left to unlock the next level
  function trialBox(lv) {
    const b = el('div', 'gm-trial' + (lv.ready ? ' is-ready' : ''));
    b.append(el('span', 'gm-trial-k', 'Level ' + (lv.level + 1) + ' trial'));
    const g = el('div', 'gm-trial-g');
    lv.trial.forEach((r) => { const x = el('span', 'gm-trial-i' + (r.done ? ' is-done' : '')); x.append(el('b', null, (r.done ? '✓ ' : '') + Math.min(r.have, r.need) + '/' + r.need), document.createTextNode(' ' + r.label)); g.append(x); });
    b.append(g);
    if (lv.trial.shifts >= 3) b.append(el('p', 'gm-small', 'Eased for work: ' + lv.trial.shifts + ' shifts since your last level-up.'));
    return b;
  }

  // ---------- Sections ----------
  function hero(run, st) {
    const lv = run.lv, h = el('div', 'gm-hero');
    const top = el('div', 'gm-id');
    const I0 = inputs(), F = K().lifeStats(I0), t0 = today(), Q0 = K().dailyQuests((run.events || []).filter((e) => e.date === t0));
    const av = el('div', 'gm-av2');
    av.append(ring(lv.pct, 132), fighter({strength: (F.find((x) => x.id === 'strength') || {}).v, tier: lv.level >= 20 ? 3 : lv.level >= 10 ? 2 : lv.level >= 5 ? 1 : 0, boxer: st.boxing.reduce((a, r) => a + (+r.min || 0), 0) >= 60, belt: lv.level >= 10, happy: Q0.every((q) => q.done)}), el('span', 'gm-lvb', String(lv.level)));
    const who = el('div', 'gm-who');
    const nm = fact(/^name$|first.?name/i), a = age(), w = weight();
    const nb = btn(st.name || (nm && nm.v) || 'Name your player', 'gm-name', nameEdit);
    nb.setAttribute('aria-label', 'Change player name');
    const tXp = run.byDay[today()] || 0;
    const ttl = st.title && (TITLE_LIST().find((t) => t.id === st.title && t.got) || null);
    const SK = K().streak(Object.assign({shields: st.shields}, inputs()));
    who.append(nb, el('div', 'gm-rank', 'Level ' + lv.level + ' · ' + (ttl ? ttl.name : lv.rank)), (() => { const d = el('div', 'gm-today' + (tXp < 0 ? ' is-neg' : '')), v = el('span'); d.append(tXp > 0 ? '+' : '', v, ' XP today'); countUp(v, 'today', tXp); return d; })());
    const facts = el('div', 'gm-facts');
    if (a != null) facts.append(el('span', 'gm-fact', 'Age ' + a));
    facts.append(el('span', 'gm-fact', w ? Math.round(w.lb * 10) / 10 + ' lb' + (w.change != null ? ' (' + (w.change >= 0 ? '+' : '') + w.change.toFixed(1) + ' in 30 days)' : '') : 'Weight —'));
    const wh = (st.whoop || []).slice().sort((a, b) => (a.d < b.d ? -1 : 1)).pop(); if (wh && wh.recovery != null) facts.append(el('span', 'gm-fact', 'Recovery ' + wh.recovery + '%' + (wh.strain != null ? ' · strain ' + wh.strain : '')));
    facts.append((() => { const c = el('span', 'gm-fact gm-coin'), v = el('b'); c.append('◎ ', v, ' coins'); countUp(v, 'coins', wallet(run.events, st.spent).left); return c; })());
    who.append(facts); top.append(av, who); h.append(top);
    const sr = el('div', 'gm-streak'); sr.append(el('span', null, (SK.n ? '🔥 ' + SK.n + '-day check-in streak' : 'Start a check-in streak tonight')));
    if (SK.shieldable) sr.append(btn('Use a shield for yesterday (◎ ' + SHIELD + ')', 'gm-link', () => { const W = wallet(run.events, st.spent); if (W.left < SHIELD) { ctx.toast(n(SHIELD - W.left) + ' more coins for a shield.'); return; } save({shields: state().shields.concat(SK.shieldable), spent: state().spent.concat({id: 'sh' + Date.now().toString(36), what: 'Streak shield', coins: SHIELD, date: today()})}, 'Streak saved.'); }));
    h.append(sr);
    const bar = el('div', 'gm-xp'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(lv.need)); bar.setAttribute('aria-valuenow', String(lv.into)); bar.setAttribute('aria-label', 'XP to the next level');
    const fill = el('i'); fill.style.width = Math.round(lv.pct * 100) + '%'; bar.append(fill);
    h.append(bar, el('p', 'gm-meta', lv.ready ? 'XP full: finish the trial to reach level ' + (lv.level + 1) + (lv.banked ? ' (' + n(lv.banked) + ' XP banked)' : '') : n(lv.into) + ' / ' + n(lv.need) + ' XP · ' + n(lv.to - run.total) + ' to level ' + (lv.level + 1)));
    h.append(trialBox(lv));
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
    c.append(el('p', 'gm-small', 'Finish ranked for 5–30 coins. Seasons reset; your level never does.'));
    if (S.past.length) { c.append(el('p', 'gm-small gm-sub', 'Past seasons')); S.past.slice().reverse().forEach((p) => c.append(el('p', 'gm-won', p.name + ' · ' + p.rank + ' · ' + n(p.xp) + ' XP' + (p.coins ? ' · ◎ ' + p.coins : '')))); }
    return c;
  }


  // ---------- Wraps: a month or a year, as full-screen story slides ----------
  function wrapOpen(kind, events) {
    const t = K().parse(today()); let from, to, title;
    if (kind === 'month') { const m = t.getDate() < 4 ? t.getMonth() - 1 : t.getMonth(); const a = new Date(t.getFullYear(), m, 1); from = K().ymd(a); to = K().ymd(new Date(a.getFullYear(), a.getMonth() + 1, 1)); title = a.toLocaleDateString('en-CA', {month: 'long', year: 'numeric'}); }
    else { const y = t.getMonth() === 0 && t.getDate() < 8 ? t.getFullYear() - 1 : t.getFullYear(); from = y + '-01-01'; to = (y + 1) + '-01-01'; title = String(y); }
    const W = K().wrap(events, from, to, {boxing: state().boxing}), soFar = today() < to;
    const slides = [];
    const slide = (k, big, sub) => slides.push({k, big, sub});
    slide('Your ' + title + (soFar ? ' so far' : ''), n(W.earned) + ' XP', W.activeDays + ' active days');
    slide('Level', W.levelTo > W.levelFrom ? W.levelFrom + ' → ' + W.levelTo : 'Level ' + W.levelTo, W.levelTo > W.levelFrom ? (W.levelTo - W.levelFrom) + ' level' + (W.levelTo - W.levelFrom > 1 ? 's' : '') + ' up' : 'Next one is close');
    if (W.lifts || W.runs || W.boxMin) slide('Body', [W.lifts && W.lifts + ' lifts', W.runs && W.runs + ' runs', W.boxMin && W.boxMin + ' min boxed'].filter(Boolean).join(' · '), 'Every one of those counted');
    if (W.bosses.length) slide('Bosses defeated', String(W.bosses.length), W.bosses.slice(0, 4).join(' · '));
    if (W.frenchMin || W.econ) slide('Brain', [W.frenchMin && W.frenchMin + ' min of French', W.econ && W.econ + ' Economics tasks'].filter(Boolean).join(' · '), 'Smarter than you started');
    if (W.bestDay) slide('Best day', fmtDay(W.bestDay.date), '+' + n(W.bestDay.xp) + ' XP in one day');
    if (W.topSkill) slide('Top skill', W.topSkill, 'Where most of your XP came from');
    if (W.quests || W.challenges) slide('Quests', W.quests + ' days cleared', W.challenges + ' weekly challenge' + (W.challenges === 1 ? '' : 's') + ' beaten');
    if (W.experiences.length) slide('Lived it', String(W.experiences.length), W.experiences.slice(0, 4).join(' · '));
    slide('Next ' + (kind === 'month' ? 'month' : 'year'), 'Beat it.', 'Same game, higher level.');
    let i = 0;
    const o = el('div', 'gm-up gm-wrap'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', title + ' wrap');
    const box = el('div', 'gm-wrap-box'), dots = el('div', 'gm-wrap-dots');
    const close = () => { o.remove(); document.removeEventListener('keydown', key); };
    const show = () => { box.textContent = ''; const S = slides[i]; box.append(el('p', 'gm-up-k', S.k), el('div', 'gm-wrap-big', S.big), el('p', 'gm-up-s', S.sub)); box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; dots.textContent = ''; slides.forEach((_, j) => dots.append(el('i', j === i ? 'on' : null))); };
    const go = (d) => { i += d; if (i >= slides.length) return close(); if (i < 0) i = 0; show(); };
    const key = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' || e.key === ' ') go(1); else if (e.key === 'ArrowLeft') go(-1); };
    o.addEventListener('click', (e) => { if (e.target.closest('.gm-wrap-x')) return close(); go(e.clientX < window.innerWidth / 3 ? -1 : 1); });
    document.addEventListener('keydown', key);
    const x = btn('×', 'gm-x gm-wrap-x'); x.setAttribute('aria-label', 'Close');
    o.append(x, dots, box, el('p', 'gm-small gm-wrap-hint', 'Tap to continue'));
    document.body.append(o); show();
  }
  function wrapCard(events) {
    const c = el('div', 'gm-card gm-wraps'); c.append(el('h3', 'gm-h', 'Wraps'), el('p', 'gm-meta', 'Your month and your year, story style.'));
    const r = el('div', 'gm-chips'); r.append(btn('Monthly wrap', 'btn primary', () => wrapOpen('month', events)), btn('Year wrap', 'btn', () => wrapOpen('year', events))); c.append(r);
    return c;
  }


  const TYPES = [['lift', 'Lift'], ['pace', 'Run pace'], ['distance', 'Run distance'], ['weight', 'Bodyweight'], ['boxing', 'Boxing minutes'], ['custom', 'Anything else']];
  function goalsCard() {
    const st = state(), I = inputs(), c = el('div', 'gm-card gm-goals');
    c.append(el('h3', 'gm-h', 'Goals'), el('p', 'gm-meta', 'Your own targets. Hit one for +' + K().XP.goal + ' XP. They count from the day you set them.'));
    const T = st.targets || [];
    if (!T.length) c.append(el('p', 'gm-small', 'Pick a suggestion or set your own.'));
    T.forEach((t) => {
      const S = K().targetStatus(t, Object.assign({boxing: st.boxing}, I)), r = el('div', 'gm-goal' + (S.date ? ' is-done' : ''));
      const top = el('div', 'gm-stat-t'); top.append(el('b', null, S.label), el('span', S.date ? 'is-win' : 'gm-small', S.date ? 'Reached ' + fmtDay(S.date) : 'Now: ' + S.have)); r.append(top);
      const b = el('div', 'gm-bar ' + (S.date ? 'is-hi' : 'is-mid')); const f = el('i'); f.style.width = Math.round((S.date ? 1 : S.pct) * 100) + '%'; b.append(f); r.append(b);
      const act = el('div', 'gm-goal-a');
      if (t.type === 'custom' && !t.done) act.append(btn('Mark done', 'btn', () => save({targets: state().targets.map((x) => x.id === t.id ? Object.assign({}, x, {done: today()}) : x)}, '+' + K().XP.goal + ' XP. Goal reached.')));
      const x = btn('Remove', 'gm-link', () => save({targets: state().targets.filter((y) => y.id !== t.id)})); act.append(x); r.append(act);
      c.append(r);
    });
    // Suggestions from his own numbers: the next tier of a ranked lift, the next run-pace tier
    const w = weight(), sug = [];
    K().liftRanks(ctx.D.workouts || [], w ? w.lb : null).filter((r) => r.next).slice(0, 2).forEach((r) => sug.push({type: 'lift', lift: r.label, lb: r.next.lb, text: r.label + ' ' + r.next.lb + ' lb (' + r.next.rank + ')'}));
    sug.push({type: 'pace', sec: 300, km: 5, text: '5:00 /km over 5 km'});
    if (w) sug.push({type: 'weight', lb: Math.ceil(w.lb / 5) * 5 + 5, startLb: Math.round(w.lb * 10) / 10, text: 'Weigh ' + (Math.ceil(w.lb / 5) * 5 + 5) + ' lb'});
    sug.push({type: 'boxing', min: 300, text: 'Box 300 min (Golden Gloves)'});
    const have = (g) => T.some((t) => t.type === g.type && (t.lift || '') === (g.lift || '') && String(t.lb || t.sec || t.min || '') === String(g.lb || g.sec || g.min || ''));
    const chips = el('div', 'gm-chips');
    sug.filter((g) => !have(g)).forEach((g) => { const b = btn('+ ' + g.text, 'gm-chip', () => { const x = Object.assign({}, g); delete x.text; save({targets: (state().targets || []).concat(Object.assign({id: 'g' + Date.now().toString(36), created: today()}, x))}, 'Goal set.'); }); chips.append(b); });
    if (chips.children.length) { c.append(el('p', 'gm-small gm-sub', 'Suggestions')); c.append(chips); }
    // Add your own
    const f = el('div', 'gm-form'), ty = el('select'); ty.setAttribute('aria-label', 'Goal type');
    TYPES.forEach(([v, l]) => { const o = el('option', null, l); o.value = v; ty.append(o); });
    const box = el('div', 'gm-form gm-goal-f');
    const draw2 = () => {
      box.textContent = ''; const v = ty.value, inp = (ph, type, lab) => { const i = el('input'); i.placeholder = ph; if (type) i.type = type; i.setAttribute('aria-label', lab || ph); box.append(i); return i; };
      let get;
      if (v === 'lift') { const sl = el('select'); sl.setAttribute('aria-label', 'Lift'); K().LIFT_STD.forEach((L) => { const o = el('option', null, L[1]); o.value = L[1]; sl.append(o); }); box.append(sl); const lb = inp('Est. max in lb', 'number'); get = () => +lb.value > 0 && {type: 'lift', lift: sl.value, lb: Math.round(+lb.value)}; }
      else if (v === 'pace') { const mm = inp('Pace, e.g. 5:00', null, 'Pace per km, minutes:seconds'); const km = inp('Over km', 'number'); km.value = '5'; get = () => { const m = /^(\d+):(\d{2})$/.exec(mm.value.trim()); return m && {type: 'pace', sec: +m[1] * 60 + +m[2], km: +km.value || 1}; }; }
      else if (v === 'distance') { const km = inp('km', 'number'); get = () => +km.value > 0 && {type: 'distance', km: +km.value}; }
      else if (v === 'weight') { const lb = inp('Target lb', 'number'); get = () => +lb.value > 0 && {type: 'weight', lb: +lb.value, startLb: w ? Math.round(w.lb * 10) / 10 : null}; }
      else if (v === 'boxing') { const mi = inp('Total minutes', 'number'); get = () => +mi.value > 0 && {type: 'boxing', min: Math.round(+mi.value)}; }
      else { const wh = inp('Your goal'); get = () => wh.value.trim() && {type: 'custom', what: wh.value.trim().slice(0, 80)}; }
      box.append(btn('Add goal', 'btn primary', () => { const g = get(); if (!g) { ctx.toast('Fill in the goal first.'); return; } save({targets: (state().targets || []).concat(Object.assign({id: 'g' + Date.now().toString(36), created: today()}, g))}, 'Goal set.'); }));
    };
    ty.addEventListener('change', draw2); f.append(ty); draw2();
    c.append(el('p', 'gm-small gm-sub', 'Add your own'), f, box);
    return c;
  }


  // ---------- Quick log: say it or type it, check it, save it ----------
  const KIND = {phonefree: 'Phone away', outdoor: 'Outside', sauna: 'Sauna', hottub: 'Hot tub', cold: 'Cold plunge', read: 'Reading', meditate: 'Meditation', journal: 'Journal', walk: 'Walk', skin: 'Skincare', rope: 'Skipping rope', run: 'Run', boxing: 'Boxing', french: 'French', gym: 'Gym session', mobility: 'Mobility', meal: 'Meal', weight: 'Weight', whoop: 'Whoop'};
  const describe = (q) => q.kind === 'phonefree' ? Math.floor(q.min / 60) + ' h ' + (q.min % 60 ? q.min % 60 + ' min' : '') : q.kind === 'outdoor' ? q.what + (q.min ? ' · ' + q.min + ' min' : '') : q.kind === 'read' ? [q.min && q.min + ' min', q.pages && q.pages + ' pages', q.book].filter(Boolean).join(' · ') : q.kind === 'meditate' ? q.min + ' min' : q.kind === 'journal' ? 'done' : q.kind === 'skin' ? (q.am ? 'morning' : q.pm ? 'night' : 'done') : q.kind === 'sauna' || q.kind === 'hottub' || q.kind === 'cold' ? (q.min ? q.min + ' min' : 'done') : q.kind === 'rope' || q.kind === 'walk' ? q.min + ' min' : q.kind === 'run' ? [q.km && q.km + ' km', q.min && q.min + ' min'].filter(Boolean).join(' in ') : q.kind === 'boxing' ? q.min + ' min · ' + q.type : q.kind === 'french' ? q.min + ' min' : q.kind === 'gym' || q.kind === 'mobility' ? (q.min ? q.min + ' min' : 'done') : q.kind === 'meal' ? q.what : q.kind === 'weight' ? q.lb + ' lb' : [q.strain != null && 'strain ' + q.strain, q.recovery != null && 'recovery ' + q.recovery + '%', q.sleep != null && 'sleep ' + q.sleep + '%', q.rhr != null && 'resting HR ' + q.rhr, q.hrv != null && 'HRV ' + q.hrv].filter(Boolean).join(' · ');
  async function saveQuick(list) {
    const t = today(), st = state(), patch = {}, msgs = [];
    const fr = list.filter((q) => q.kind === 'french'), runs = list.filter((q) => q.kind === 'run'), wt = list.find((q) => q.kind === 'weight');
    list.forEach((q) => {
      if (q.kind === 'boxing') patch.boxing = (patch.boxing || st.boxing).concat({d: t, min: q.min, kind: q.type});
      if (q.kind === 'phonefree') patch.phonefree = (patch.phonefree || st.phonefree).concat({d: t, min: q.min});
      if (q.kind === 'read') patch.reads = (patch.reads || st.reads).concat({d: t, min: q.min || null, pages: q.pages || null, book: q.book || null});
      if (q.kind === 'meditate' || q.kind === 'journal') patch.mind = (patch.mind || st.mind).concat({d: t, kind: q.kind, min: q.min || null});
      if (q.kind === 'skin') patch.skin = (patch.skin || st.skin).concat({d: t, am: !!q.am, pm: !!q.pm});
      if (['gym', 'mobility', 'rope', 'walk', 'sauna', 'hottub', 'cold', 'outdoor'].includes(q.kind)) patch.quick = (patch.quick || st.quick).concat({d: t, kind: q.kind, min: q.min || null, what: q.what || null});
      if (q.kind === 'meal') patch.meals = (patch.meals || st.meals).concat({d: t, what: q.what});
      if (q.kind === 'whoop') { const prev = (patch.whoop || st.whoop).find((x) => x.d === t) || {}; const m = Object.assign({}, prev, {d: t}); ['strain', 'recovery', 'sleep', 'rhr', 'hrv'].forEach((k) => { if (q[k] != null) m[k] = q[k]; }); patch.whoop = (patch.whoop || st.whoop).filter((x) => x.d !== t).concat(m); }
    });
    let ok = true;
    if (Object.keys(patch).length) ok = await save(patch) && ok;
    for (const r of runs) {
      const row = {user_id: ctx.user.id, date: t, kind: 'cardio', minutes: r.min || null, km: r.km || null};
      const {data, error} = await ctx.sb.from('workouts').insert(row).select().single();
      if (error) { ok = false; ctx.toast('Run not saved: ' + error.message); } else { (ctx.D.workouts = ctx.D.workouts || []).push(data || row); }
    }
    if (fr.length) {
      const S = ctx.D.settings, s0 = S.find((x) => x.key === 'french'), v = Object.assign({log: []}, s0 ? s0.value : {});
      v.log = (v.log || []).concat(fr.map((q) => ({d: t, k: q.skill, m: q.min})));
      const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'french', value: v}, {onConflict: 'user_id,key'});
      if (error) { ok = false; ctx.toast('French not saved: ' + error.message); } else if (s0) s0.value = v; else S.push({key: 'french', value: v});
    }
    if (wt) {
      const kg = Math.round(wt.lb / 2.20462 * 100) / 100;
      const {error} = await ctx.sb.from('day_log').upsert({user_id: ctx.user.id, date: t, weight_kg: kg, updated_at: new Date().toISOString()}, {onConflict: 'user_id,date'});
      if (error) { ok = false; ctx.toast('Weight not saved: ' + error.message); } else { const D = ctx.D; D.days = D.days || []; const r = D.days.find((x) => x.date === t); if (r) r.weight_kg = kg; else D.days.push({date: t, weight_kg: kg, commitments: []}); }
    }
    if (ok) ctx.toast('Logged ' + list.length + ' thing' + (list.length > 1 ? 's' : '') + '.');
    if (ctx.rerender) ctx.rerender(); else draw();
  }
  function quickCard() {
    const c = el('div', 'gm-card gm-quick'); c.append(el('h3', 'gm-h', 'Log'), el('p', 'gm-meta', 'Say it or type it, like “ran 5k in 28 min, had 3 eggs and a shake, whoop recovery 66%”.'));
    const f = el('div', 'gm-form'), ta = el('input'); ta.placeholder = 'What did you just do or eat?'; ta.setAttribute('aria-label', 'Quick log');
    const out = el('div', 'gm-q-out');
    const recent = (store.get('hq_game_recent') || []).slice(0, 4);
    const read = () => {
      out.textContent = ''; const Q = K().parseQuick(ta.value);
      if (!Q.length) { out.append(el('p', 'gm-small', ta.value.trim() ? 'Couldn’t read that one. Try “ran 3 km in 18 min” or “ate chicken and rice”.' : '')); return; }
      const keep = Q.map(() => true);
      Q.forEach((q, i) => { const r = el('label', 'gm-q-row'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = true; cb.addEventListener('change', () => { keep[i] = cb.checked; }); r.append(cb, el('b', null, KIND[q.kind]), el('span', null, describe(q))); out.append(r); });
      out.append(btn('Save all', 'btn primary', () => { const L = Q.filter((_, i) => keep[i]); if (L.length) { const said = ta.value.trim(); store.set('hq_game_recent', [said].concat((store.get('hq_game_recent') || []).filter((x) => x !== said)).slice(0, 6)); ta.value = ''; out.textContent = ''; saveQuick(L); } }));
    };
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ta.blur(); read(); } });
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const mic = btn('🎙 Talk', 'btn gm-mic', () => {
        const r = new SR(); r.lang = 'en-CA'; r.interimResults = true; r.continuous = false;
        mic.classList.add('is-on'); mic.textContent = 'Listening…';
        r.onresult = (e) => { ta.value = Array.from(e.results).map((x) => x[0].transcript).join(' '); };
        r.onend = () => { mic.classList.remove('is-on'); mic.textContent = '🎙 Talk'; read(); };
        r.onerror = (e) => { ctx.toast(e.error === 'not-allowed' ? 'Microphone is off for HQ. Allow it in your phone settings, or type instead.' : 'Didn’t catch that. Try again or type it.'); };
        r.start();
      }); mic.setAttribute('aria-label', 'Speak your log'); f.append(mic);
    }
    f.append(ta, btn('Read it', 'btn', read));
    c.append(f);
    if (recent.length) { const rc = el('div', 'gm-chips gm-recent'); recent.forEach((r) => { const b = btn('↺ ' + (r.length > 34 ? r.slice(0, 32) + '…' : r), 'gm-chip', () => { ta.value = r; read(); }); b.setAttribute('aria-label', 'Log again: ' + r); rc.append(b); }); c.append(rc); }
    const one = el('div', 'gm-chips'); [['🚶 Walk outside', 'walk'], ['🔥 Sauna', 'sauna'], ['♨ Hot tub', 'hottub'], ['🧴 Skincare', 'skin']].forEach(([l, k]) => one.append(btn(l, 'gm-chip', () => saveQuick([k === 'walk' ? {kind: 'walk', min: 20} : {kind: k}]))));
    c.append(one, out);
    const t = today(), st = state(), meals = st.meals.filter((m) => m.d === t), wh = st.whoop.find((w) => w.d === t);
    const line = [meals.length ? meals.length + ' meal' + (meals.length > 1 ? 's' : '') + ' today' : '', wh ? 'Whoop: ' + describe(Object.assign({kind: 'whoop'}, wh)) : ''].filter(Boolean).join(' · ');
    if (line) c.append(el('p', 'gm-small', line));
    if (meals.length) { const d = el('details', 'gm-meals'); d.append(el('summary', null, 'Today’s meals')); meals.forEach((m) => d.append(el('p', 'gm-small', m.what))); c.append(d); }
    return c;
  }


  function TITLE_LIST() {
    const I = inputs(), st = state(), E = K().xpEvents(I), lv = K().xpRun(E).lv;
    const nights = (I.days || []).filter((d) => { const h = K().sleepHours(d.bed, d.wake); return h != null && h >= 7.5; }).length;
    return K().titles({level: lv.level, sleep7: nights, streak: K().streak(Object.assign({shields: st.shields}, I)).n, boxMin: st.boxing.reduce((t, r) => t + (+r.min || 0), 0), lifts: E.filter((e) => /^Lifted|^Gym session/.test(e.text)).length,
      econ: E.filter((e) => /^Economics/.test(e.text)).length, french: (I.french || []).reduce((t, r) => t + (+r.m || 0), 0), bosses: E.filter((e) => e.kind === 'boss').length, social: E.filter((e) => e.kind === 'social').length});
  }
  function titlesCard(lv) {
    if (lv.level < UNLOCK.titles) return locked('Titles', UNLOCK.titles, lv, 'Earn names like Iron Will and Boss Slayer and wear one on your profile.');
    const st = state(), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Titles'), el('p', 'gm-meta', 'Tap one you’ve earned to wear it.'));
    const g = el('div', 'gm-chips');
    TITLE_LIST().forEach((t) => { const b = btn((t.got ? '' : '🔒 ') + t.name, 'gm-chip', () => { if (t.got) save({title: st.title === t.id ? null : t.id}, st.title === t.id ? 'Title off.' : 'Now wearing: ' + t.name + '.'); }); b.disabled = !t.got; b.setAttribute('aria-pressed', String(st.title === t.id)); g.append(b); });
    c.append(g); return c;
  }
  function weekExtras(run, events, lv) {
    const st = state(), wk = K().weekOf(today()), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'This week’s missions'));
    const B = K().bountyFor(Object.assign({}, inputs()), wk), cnt = K().weekCounts2(events, wk), bDone = B.test(cnt);
    const br = el('div', 'gm-goal' + (bDone ? ' is-done' : '')); const bt = el('div', 'gm-stat-t'); bt.append(el('b', null, '🎯 Bounty: ' + B.text), el('span', bDone ? 'is-win' : 'gm-price', bDone ? 'Done · +' + K().XP.bounty : '+' + K().XP.bounty)); br.append(bt, el('p', 'gm-small', 'Aimed at your lowest stat right now: ' + B.label + '.')); c.append(br);
    const cp = (st.coop || []).includes(wk), cr = el('div', 'gm-goal' + (cp ? ' is-done' : '')); const ct = el('div', 'gm-stat-t'); ct.append(el('b', null, '🤝 Co-op: you and Léa both train 4 times this week'), el('span', cp ? 'is-win' : 'gm-price', cp ? 'Done · +' + K().XP.coop : '+' + K().XP.coop)); cr.append(ct);
    if (!cp) cr.append(btn('We both did it', 'btn', () => save({coop: state().coop.concat(wk)}, '+' + K().XP.coop + ' XP. Team win.')));
    c.append(cr);
    if (lv.level >= UNLOCK.hard) {
      const on = (st.hard || []).includes(wk), hr = el('div', 'gm-goal'); const ht = el('div', 'gm-stat-t'); ht.append(el('b', null, '💀 Hard mode'), el('span', on ? 'is-win' : 'gm-small', on ? 'On this week' : 'Off'));
      hr.append(ht, el('p', 'gm-small', 'Double the weekly challenge targets; each one hit pays +' + K().XP.hard + ' more. Turn it on before you start the week.'));
      if (!on) hr.append(btn('Turn on for this week', 'btn', () => save({hard: state().hard.concat(wk)}, 'Hard mode on. Good luck.')));
      c.append(hr);
    } else c.append(el('p', 'gm-small', '🔒 Hard mode weeks unlock at level ' + UNLOCK.hard + '.'));
    return c;
  }
  function questsCard(events) {
    const t = today(), Q = K().dailyQuests(events.filter((e) => e.date === t)), all = Q.every((q) => q.done);
    const c = el('div', 'gm-card gm-q' + (all ? ' is-clear' : '')); c.append(el('h3', 'gm-h', 'Today’s quests'), el('p', 'gm-meta', all ? 'All cleared: +' + K().XP.quests + ' bonus XP banked.' : 'Clear all three for +' + K().XP.quests + ' bonus XP.'));
    const qw = el('div', 'gm-qwrap'), ql = el('div', 'gm-qlist'); qw.append(questRings(Q), ql); c.append(qw);
    Q.forEach((q) => { const r = el('div', 'gm-qr q-' + q.id + (q.done ? ' is-done' : '')); r.append(el('i', null, q.done ? '✓' : ''), el('span', null, q.label)); ql.append(r); });
    const ev = K().dayEvent(t); if (ev) { const b = el('div', 'gm-event'); b.append(el('b', null, '⚡ ' + ev[1]), el('span', 'gm-small', ev[2])); c.prepend(b); }
    const wh = state().whoop.find((w) => w.d === t);
    if (wh && wh.recovery != null) {
      const g = wh.recovery >= 67, rd = wh.recovery < 34, r = el('div', 'gm-qr ' + (g ? 'is-green' : rd ? 'is-red' : ''));
      r.append(el('i', null, g ? '▲' : rd ? '▼' : '•'), el('span', null, g ? 'Green day (' + wh.recovery + '%): go beat a record for +' + K().XP.green + ' extra' : rd ? 'Red day (' + wh.recovery + '%): mobility or an easy run for +' + K().XP.red + ' and an early night' : 'Yellow day (' + wh.recovery + '%): a normal session, no need to max out'));
      c.append(r);
    }
    return c;
  }
  function weeklyCard(events) {
    const hm = (state().hard || []).includes(K().weekOf(today())), P = K().weeklyProgress(events, K().weekOf(today()), hm ? 2 : 1), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Weekly challenges'), el('p', 'gm-meta', '+' + K().XP.weekly + ' XP each unless marked. They reset every Monday.'));
    P.forEach((p) => { const r = el('div', 'gm-stat'); const t = el('div', 'gm-stat-t'); t.append(el('span', null, p.label + (p.xp !== K().XP.weekly ? ' (+' + p.xp + ')' : '')), el('b', p.done ? 'is-win' : null, p.done ? 'Done' : Math.min(p.have, p.need) + ' / ' + p.need)); const b = el('div', 'gm-bar ' + (p.done ? 'is-hi' : 'is-mid')); const f = el('i'); f.style.width = Math.min(100, Math.round(p.have / p.need * 100)) + '%'; b.append(f); r.append(t, b); c.append(r); });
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
    if (!B.length) c.append(el('p', 'gm-small', 'Your first boss shows up after your first lift, run or boxing session.'));
    B.forEach((b) => { const r = el('div', 'gm-boss-r'); const m = el('div', 'gm-lift-m'); m.append(el('b', null, b.name), el('span', 'gm-small', 'To beat: ' + b.record), el('span', 'gm-small', b.beat)); r.append(el('span', 'gm-skull', '🏆'), m); c.append(r); });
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
  const PASS = 50, SHIELD = 20;
  const UNLOCK = {shop: 2, wraps: 2, skills: 3, titles: 3, hard: 5};
  const locked = (name, at, lv, what) => { const c = el('div', 'gm-card gm-locked'); c.append(el('h3', 'gm-h', '🔒 ' + name), el('p', 'gm-meta', 'Unlocks at level ' + at + '. ' + what), el('p', 'gm-small', n(K().lvStart(at) - (lv.from + lv.into)) + ' XP to go')); return c; };
  const wallet = (events, spent) => { const c = K().coins(events, spent), sb = K().seasons(events, today()).coins; return {earned: c.earned + sb, used: c.used, left: c.left + sb, season: sb}; };
  function shopCard(run) {
    const st = state(), C = wallet(run.events, st.spent), t = today(), tmr = K().ymd(new Date(Date.now() + 864e5));
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Shop'));
    const bal = el('div', 'gm-bal'); bal.append(el('b', null, '◎ ' + n(C.left)), el('span', 'gm-small', '1 coin for each thing done, 2 for a session, 3 for a big win. A good week ≈ a day off. Spent so far: ' + n(C.used))); c.append(bal);
    const owned = (it) => !!it.once && st.spent.some((x) => x.item === it.id || (!x.item && x.what === it.what));
    const buy = (what, cost, extra, item) => { if (C.left < cost) { ctx.toast('Not enough coins yet: ' + n(cost - C.left) + ' to go.'); return; } save(Object.assign({spent: state().spent.concat({id: 's' + Date.now().toString(36), what, coins: cost, date: t, item: item || null})}, extra || {}), 'Bought: ' + what + '.'); };
    const passRow = el('div', 'gm-shop-r'); const pm = el('div', 'gm-lift-m'); pm.append(el('b', null, 'Day off pass'), el('span', 'gm-small', 'A rest day: missed commitments and phone time cost no XP that day.')); passRow.append(pm, el('span', 'gm-price', '◎ ' + PASS));
    const pb = el('div', 'gm-chips');
    [[t, 'Today'], [tmr, 'Tomorrow']].forEach(([d, l]) => { const used = st.passes.includes(d); const b = btn(used ? l + ' ✓' : l, 'gm-chip', () => { if (!used) buy('Day off pass (' + l.toLowerCase() + ')', PASS, {passes: state().passes.concat(d)}); }); b.disabled = used; pb.append(b); });
    c.append(passRow, pb);
    st.shop.slice().sort((a, b) => owned(a) - owned(b)).forEach((it) => { const r = el('div', 'gm-shop-r' + (owned(it) ? ' is-owned' : '')); r.append(el('span', 'gm-rw-w', it.what + (it.once ? ' · one-time' : '')), el('span', 'gm-price', '◎ ' + it.coins), owned(it) ? el('span', 'gm-owned', 'Owned ✓') : btn('Buy', 'btn', () => buy(it.what, +it.coins, it.pass && !state().passes.includes(t) ? {passes: state().passes.concat(t)} : null, it.id))); const x = btn('×', 'gm-x', () => { if (confirm('Remove “' + it.what + '” from the shop?')) save({shop: state().shop.filter((y) => y.id !== it.id)}); }); x.setAttribute('aria-label', 'Remove ' + it.what); r.append(x); c.append(r); });
    const f = el('div', 'gm-form'); const w = el('input'); w.placeholder = 'Add an item, e.g. a movie night'; w.setAttribute('aria-label', 'Shop item'); const co = el('input'); co.type = 'number'; co.min = '5'; co.value = '50'; co.setAttribute('aria-label', 'Price in coins');
    const one = el('label', 'gm-once'), oc = el('input'); oc.type = 'checkbox'; one.append(oc, document.createTextNode(' Buy once'));
    f.append(w, co, one, btn('Add', 'btn', () => { const what = w.value.trim(); if (!what) return; save({shop: state().shop.concat({id: 'i' + Date.now().toString(36), what, coins: Math.max(5, Math.round(+co.value) || 50), once: oc.checked})}, 'Added to the shop.'); }));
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
    const sumR = (a0, b0) => Object.keys(run.byDay).filter((d) => d > a0 && d <= b0).reduce((t, d) => t + run.byDay[d], 0);
    const d7 = K().ymd(new Date(K().parse(today()).getTime() - 7 * 864e5)), d30 = K().ymd(new Date(K().parse(today()).getTime() - 30 * 864e5)), d37 = K().ymd(new Date(K().parse(today()).getTime() - 37 * 864e5));
    const now7 = sumR(d7, today()), ghost = sumR(d37, d30);
    c.append(el('p', 'gm-small', '👻 Last 7 days: ' + n(now7) + ' XP vs your ghost from a month ago: ' + n(ghost) + ' XP' + (now7 > ghost ? '. You’re beating him.' : ghost ? '. He’s ahead for now.' : '.')));
    c.append(row, el('p', 'gm-vs-line', a > bSoFar ? 'Ahead of last week’s pace by ' + n(a - bSoFar) + ' XP.' : a === bSoFar && a > 0 ? 'Level with last week’s pace. One more thing puts you ahead.' : n(bSoFar - a + 1) + ' XP to get ahead of last week’s pace.'),
      el('p', 'gm-small', 'By ' + dn + ' last week you had ' + n(bSoFar) + ' XP. ' + (a > b ? 'You’ve already beaten the whole week.' : n(b - a + 1) + ' XP beats the whole week.')));
    return c;
  }

  function liftsCard() {
    const w = weight(), R = K().liftRanks(ctx.D.workouts || [], w ? w.lb : null);
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Ranks'), el('p', 'gm-meta', 'Bronze → Silver → Gold → Platinum → Diamond → Champion, by your best estimated max for your bodyweight'));
    R.forEach((r) => {
      const row = el('div', 'gm-lift');
      const badge = el('span', 'gm-tier t' + r.tier, r.rank);
      const mid = el('div', 'gm-lift-m'); mid.append(el('b', null, r.label), el('span', 'gm-small', r.e1 ? 'Est. max ' + r.e1 + ' lb' + (r.ratio ? ' · ' + r.ratio + '× bodyweight' : '') : 'Unranked for now'));
      row.append(badge, mid);
      if (r.next) row.append(el('span', 'gm-next', r.next.rank + ' at ' + r.next.lb + ' lb'));
      c.append(row);
    });
    const RR = K().runRank(ctx.D.workouts || []), rr = el('div', 'gm-lift');
    const rm = el('div', 'gm-lift-m'); rm.append(el('b', null, 'Run pace'), el('span', 'gm-small', RR.have ? 'Best ' + RR.have + ' (1 km or more)' : 'Unranked for now'));
    rr.append(el('span', 'gm-tier t' + RR.tier, RR.rank), rm); if (RR.next) rr.append(el('span', 'gm-next', RR.next.rank + ' at ' + RR.next.pace)); c.append(rr);
    const bt = state().boxing.reduce((t, r) => t + (+r.min || 0), 0), BR = K().boxRank(bt), br = el('div', 'gm-lift');
    const bm = el('div', 'gm-lift-m'); bm.append(el('b', null, 'Boxing'), el('span', 'gm-small', n(bt) + ' min boxed in total'));
    br.append(el('span', 'gm-tier t' + (BR.tier - 1), BR.rank), bm); if (BR.next) br.append(el('span', 'gm-next', BR.next.rank + ' at ' + n(BR.next.min) + ' min')); c.append(br);
    c.append(el('p', 'gm-fine', 'Rough tiers: lifts from common free-weight strength standards for men (the Smith machine reads a little easier; estimated max from your best set, Epley); run pace from rough recreational benchmarks. Rules of thumb, not a test.'));
    return c;
  }

  function feedCard(events) {
    const c = el('div', 'gm-card gm-feed'); c.append(el('h3', 'gm-h', 'Your story'));
    const days = [...new Set(events.map((e) => e.date))].sort().reverse().slice(0, 5);
    if (!days.length) { c.append(el('p', 'gm-meta', 'Your story starts with your next move.')); return c; }
    days.forEach((d) => {
      const E = events.filter((e) => e.date === d), tot = E.reduce((t, e) => t + e.xp, 0);
      const g = el('div', 'gm-day'); const hd = el('div', 'gm-day-h'); hd.append(el('span', null, fmtDay(d)), el('b', tot < 0 ? 'is-neg' : null, (tot >= 0 ? '+' : '') + tot + ' XP')); g.append(hd);
      E.forEach((e) => { const r = el('div', 'gm-ev' + (e.xp < 0 ? ' is-neg' : '')); const co = K().coinFor(e) + (e.kind === 'boss' ? K().lootFor(e) : 0) + K().chestFor(e); r.append(el('span', 'gm-ev-x', (e.xp > 0 ? '+' : '') + e.xp), el('span', null, e.text + (K().chestFor(e) ? ' · chest!' : '')), el('span', 'gm-ev-c', co ? '◎' + co : '')); g.append(r); });
      c.append(g);
    });
    return c;
  }

  function bestsCard(B) {
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Personal bests'));
    const g = el('div', 'gm-bests');
    [['Best day', n(B.bestDay) + ' XP'], ['Best week', n(B.bestWeek) + ' XP'], ['Most lifts in a week', String(B.mostLifts)], ['Check-ins in a row', String(B.longestCheckins)]].forEach(([k, v]) => { const x = el('div', 'gm-best'); x.append(el('b', null, v), el('span', 'gm-small', k)); g.append(x); });
    c.append(g);
    const bd = el('details', 'gm-bd'); bd.append(el('summary', 'gm-h', 'Badges · ' + B.badges.filter((b) => b.got).length + ' of ' + B.badges.length)); c.append(bd);
    const bg = el('div', 'gm-badges');
    B.badges.slice().sort((a, b) => b.got - a.got).forEach((b) => { const x = el('div', 'gm-badge' + (b.got ? ' is-got' : '')); x.append(el('i', null, b.got ? '★' : '☆'), el('span', null, b.label)); bg.append(x); });
    bd.append(bg);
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
    const rows = [['Beat a record (boss fight)', X.boss], ['Weekly challenge', X.weekly], ['All three daily quests', X.quests], ['Strength session (or a quick-logged gym session)', X.strength], ['Meal logged (up to ' + X.mealCap + ' a day)', X.meal], ['Whoop numbers in', X.whoop], ['Run', X.cardio], ['Boxing, per minute (up to ' + X.boxCap + ' a day)', X.boxMin], ['Shift worked', X.shift], ['Business evidence logged', X.evidence], ['Mobility', X.mobility], ['Economics task', X.econ], ['Meal cooked', X.cooked], ['French, per minute (up to ' + X.frenchCap + ' a day)', X.frenchMin], ['Something new or social', X.experience], ['Evening check-in', X.checkin], ['Commitment done', X.done], ['Commitment partly done', X.partly], ['7.5 h of sleep', X.sleep], ['Phone under your limit', X.screenOk], ['Commitment missed', X.missed], ['Phone over your limit', X.screenOver]];
    rows.unshift(['Reading, per minute (or 2 a page; up to ' + X.readCap + ' a day)', X.readMin], ['Meditation or journaling', X.meditate], ['Private goal kept', X.privateDay], ['Private goal slipped (never costs a level or coins)', X.privateSlip], ['Reach one of your goals', X.goal], ['Weekly bounty', X.bounty], ['Co-op quest', X.coop], ['Comeback after 2+ quiet days', X.comeback], ['Whoop sleep score 80%+', X.sleepScore], ['Skincare, morning and night', X.skin], ['Phone away, per full hour (1 coin; up to ' + X.phoneCap + ' a day)', X.phoneHour], ['Walk outside (2 coins)', X.walk], ['Ski day, hike or snowshoe (2 coins)', X.outdoor], ['All 7 daily quests in a week (15 coins)', X.jackpot], ['Sauna or cold plunge (once a day each)', X.sauna], ['Hot tub', X.hottub], ['4 saunas in a week', 30], ['Green-day record', X.green], ['Red-day smart recovery', X.red]);
    rows.forEach(([k, v]) => { const r = el('div', 'gm-how-r' + (v < 0 ? ' is-neg' : '')); r.append(el('span', null, k), el('b', null, (v > 0 ? '+' : '') + v)); d.append(r); });
    d.append(el('p', 'gm-small', 'Levels need more than XP: each one has a trial (some lifts, cardio, mind work and check-ins since your last level-up), so one thing can’t be farmed. Every 3 shifts you work take 1 off each trial target, so a long work week still moves you forward. Extra XP banks until the trial is done. Work clashes, moved and rest days cost nothing, and a day off pass from the shop clears that day’s losses. Losses never take a level away: once you reach a level, you keep it. Combo: every 100+ XP day in a row adds 10% (up to +50%); a quiet day just resets it. About one day in seven is a special event. Coins: 1 for each thing done, 2 for a training session, 3 for a big win (boss, goal, challenge, bounty, all three quests), plus loot from bosses and chests.'));
    return d;
  }

  // ---------- Game feel: a short chime and a tap of vibration when XP goes up (sound can be turned off) ----------
  let lastTotal = null, actx = null;
  function feel(gain) {
    if (!(gain > 0)) return;
    const quiet = state().sound === false, still = document.body.classList.contains('no-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { if (navigator.vibrate) navigator.vibrate(gain >= 100 ? [30, 40, 30] : 25); } catch (e) { /* not supported */ }
    if (!quiet) try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [[660, 0], [990, 0.09]].concat(gain >= 100 ? [[1320, 0.18]] : []).forEach(([f, t0]) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, actx.currentTime + t0); g.gain.exponentialRampToValueAtTime(0.18, actx.currentTime + t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + t0 + 0.22); o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + t0); o.stop(actx.currentTime + t0 + 0.25); });
    } catch (e) { /* no audio */ }
    if (!still) { const f = el('div', 'gm-float', '+' + n(gain) + ' XP'); document.body.append(f); setTimeout(() => f.remove(), 1400); }
  }

  // ---------- First open: a 3-step intro ----------
  function intro(lv) {
    const steps = [['Welcome to Level Up', 'Level ' + lv.level, 'This is you. Real things you do earn XP, and XP levels you up.'], ['Log in seconds', '🎙', 'Tap Log, say what you did or ate, and it’s counted.'], ['Every day', '3 quests', 'Check in, move your body, train your brain. Clear all three for bonus XP.'], ['No punishment', 'Never lose a level', 'A bad day can cost a little XP, never a level. Ready?']];
    let i = 0; const o = el('div', 'gm-up gm-wrap'), box = el('div', 'gm-wrap-box'), dots = el('div', 'gm-wrap-dots');
    const close = () => { o.remove(); store.set('hq_game_intro', 1); };
    const show = () => { box.textContent = ''; const S = steps[i]; box.append(el('p', 'gm-up-k', S[0]), el('div', 'gm-wrap-big', S[1]), el('p', 'gm-up-s', S[2])); if (i === steps.length - 1) box.append(btn('Let’s play', 'btn primary', close)); dots.textContent = ''; steps.forEach((_, j) => dots.append(el('i', j === i ? 'on' : null))); };
    o.addEventListener('click', (e) => { if (e.target.closest('.btn')) return; if (i < steps.length - 1) { i++; show(); } });
    o.append(dots, box); document.body.append(o); show();
  }

  // ---------- Player card: an image of your season to share ----------
  async function playerCard(run, events) {
    const st = state(), lv = run.lv, S = K().seasons(events, today()).current, sk = K().skillLevels(events).sort((a, b) => b.xp - a.xp).slice(0, 3);
    const w = weight(), R = K().liftRanks(ctx.D.workouts || [], w ? w.lb : null).filter((r) => r.tier >= 0).slice(0, 2), RR = K().runRank(ctx.D.workouts || []);
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const g = cv.getContext('2d');
    g.fillStyle = '#0E0E0F'; g.fillRect(0, 0, 1080, 1350); g.strokeStyle = '#E0B67F'; g.lineWidth = 6; g.strokeRect(40, 40, 1000, 1270);
    g.fillStyle = '#E0B67F'; g.font = '700 34px system-ui, sans-serif'; g.fillText('LEVEL UP · ' + S.name.toUpperCase(), 90, 130);
    g.fillStyle = '#F2EEE6'; g.font = '600 96px Georgia, serif'; g.fillText(st.name || 'Player one', 90, 250);
    g.fillStyle = '#E0B67F'; g.font = '600 48px system-ui, sans-serif'; g.fillText('Level ' + lv.level + ' · ' + lv.rank, 90, 330);
    g.beginPath(); g.arc(880, 240, 110, 0, Math.PI * 2); g.lineWidth = 14; g.strokeStyle = '#1D1D1F'; g.stroke(); g.beginPath(); g.arc(880, 240, 110, -Math.PI / 2, -Math.PI / 2 + lv.pct * Math.PI * 2); g.strokeStyle = '#E0B67F'; g.stroke();
    g.fillStyle = '#F2EEE6'; g.font = '600 96px Georgia, serif'; g.textAlign = 'center'; g.fillText(String(lv.level), 880, 272); g.textAlign = 'left';
    const row = (y, k, v) => { g.fillStyle = '#A39E95'; g.font = '500 34px system-ui, sans-serif'; g.fillText(k, 90, y); g.fillStyle = '#F2EEE6'; g.font = '700 44px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(v, 990, y); g.textAlign = 'left'; g.fillStyle = '#232325'; g.fillRect(90, y + 24, 900, 2); };
    let y = 470;
    row(y, 'Season rank', S.rank + ' · ' + n(S.xp) + ' XP'); y += 110;
    row(y, 'Total XP', n(run.total)); y += 110;
    R.forEach((r) => { row(y, r.label, r.rank + ' · ' + r.e1 + ' lb'); y += 110; });
    if (RR.tier >= 0) { row(y, 'Run pace', RR.rank + ' · ' + RR.have); y += 110; }
    sk.forEach((x) => { row(y, x.label, 'Lv ' + x.level); y += 110; });
    g.fillStyle = '#A39E95'; g.font = '500 28px system-ui, sans-serif'; g.fillText(fmtDay(today()), 90, 1260);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png')); if (!blob) return;
    const file = new File([blob], 'level-up-card.png', {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file], title: 'Level Up'}); return; } catch (e) { /* cancelled */ } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'level-up-card.png'; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------- Gain tracker: weight in lb, with his weight goal as the line ----------
  function gainCard() {
    const D = (ctx.D.days || []).filter((r) => r.weight_kg != null).sort((a, b) => (a.date < b.date ? -1 : 1)).map((r) => ({d: r.date, lb: +r.weight_kg * 2.20462}));
    const goal = (state().targets || []).filter((t) => t.type === 'weight').pop();
    const c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Gain tracker'), el('p', 'gm-meta', '+' + K().XP.pound + ' XP for every new pound on the scale.'));
    if (D.length < 2) { c.append(el('p', 'gm-small', D.length ? 'Started at ' + D[0].lb.toFixed(1) + ' lb.' : 'Your line starts with your first weigh-in.')); return c; }
    const W = 520, H = 160, lo = Math.min(...D.map((x) => x.lb), goal ? +goal.lb : Infinity) - 1, hi = Math.max(...D.map((x) => x.lb), goal ? +goal.lb : -Infinity) + 1;
    const t0 = K().parse(D[0].d).getTime(), t1 = Math.max(K().parse(D[D.length - 1].d).getTime(), t0 + 864e5);
    const X = (d) => 10 + (K().parse(d).getTime() - t0) / (t1 - t0) * (W - 20), Y = (v) => H - 10 - (v - lo) / (hi - lo) * (H - 20);
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'gm-chart'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Weight from ' + D[0].lb.toFixed(1) + ' to ' + D[D.length - 1].lb.toFixed(1) + ' lb');
    if (goal) { const l = document.createElementNS(ns, 'line'); l.setAttribute('x1', 0); l.setAttribute('x2', W); l.setAttribute('y1', Y(+goal.lb)); l.setAttribute('y2', Y(+goal.lb)); l.setAttribute('class', 'gm-goal-line'); svg.append(l); }
    const p = document.createElementNS(ns, 'polyline'); p.setAttribute('points', D.map((x) => X(x.d) + ',' + Y(x.lb)).join(' ')); p.setAttribute('class', 'gm-line'); svg.append(p);
    D.forEach((x) => { const ci = document.createElementNS(ns, 'circle'); ci.setAttribute('cx', X(x.d)); ci.setAttribute('cy', Y(x.lb)); ci.setAttribute('r', 3.5); ci.setAttribute('class', 'gm-dot'); svg.append(ci); });
    c.append(svg);
    const last = D[D.length - 1].lb, ch = last - D[0].lb;
    c.append(el('p', 'gm-small', last.toFixed(1) + ' lb now · ' + (ch >= 0 ? '+' : '') + ch.toFixed(1) + ' lb since ' + fmtDay(D[0].d) + (goal ? ' · goal ' + goal.lb + ' lb' : '')));
    return c;
  }

  // ---------- Today page: a small bar and the three quests ----------
  function mini(run, events) {
    const host = document.getElementById('gm-mini'); if (!host) return;
    host.textContent = ''; if (state().onToday === false) return;
    const lv = run.lv, t = today(), Q = K().dailyQuests(events.filter((e) => e.date === t)), tx = run.byDay[t] || 0;
    const c = el('button', 'gm-mini'); c.type = 'button'; c.setAttribute('aria-label', 'Open Level Up');
    const top = el('div', 'gm-mini-t'); top.append(el('b', null, 'Lv ' + lv.level), el('span', null, lv.rank), el('span', 'gm-mini-x' + (tx < 0 ? ' is-neg' : ''), (tx >= 0 ? '+' : '') + tx + ' XP today'));
    const bar = el('div', 'gm-xp'); const f = el('i'); f.style.width = Math.round(lv.pct * 100) + '%'; bar.append(f);
    const q = el('div', 'gm-mini-q'); Q.forEach((x) => q.append(el('span', x.done ? 'is-done' : null, (x.done ? '✓ ' : '○ ') + x.label.split(':')[0])));
    if (lv.ready) { const left = lv.trial.filter((r) => !r.done).map((r) => (r.need - r.have) + ' ' + r.label.toLowerCase()); q.prepend(el('span', 'gm-mini-tr', 'Trial left: ' + left.join(', '))); }
    c.append(top, bar, q); c.addEventListener('click', () => { const b = document.querySelector('.tab[data-tab="game"]'); if (b) b.click(); });
    host.append(c);
  }


  // ---------- Mind: reading, French, Economics, meditation and journaling ----------
  function mindCard(events) {
    const wk = K().weekOf(today()), W = events.filter((e) => K().weekOf(e.date) === wk);
    const mins = (re) => W.filter((e) => re.test(e.text)).reduce((t, e) => t + +((/(\d+) min/.exec(e.text) || [0, 0])[1]), 0);
    const read = mins(/^Read/), fr = mins(/^French/), econ = W.filter((e) => /^Economics/.test(e.text)).length, med = W.filter((e) => /^Meditated/.test(e.text)).length, jr = W.filter((e) => e.text === 'Journaled').length;
    const xp = W.filter((e) => e.kind === 'brain').reduce((t, e) => t + e.xp, 0);
    const c = el('div', 'gm-card gm-wide'); c.append(el('h3', 'gm-h', 'Mind this week'));
    const g = el('div', 'gm-bests gm-mind');
    [[read + ' min', 'Reading'], [fr + ' min', 'French'], [String(econ), 'Economics tasks'], [String(med + jr), 'Meditate or journal'], [n(xp) + ' XP', 'Mind XP this week']].forEach(([v, k]) => { const x = el('div', 'gm-best'); x.append(el('b', null, v), el('span', 'gm-small', k)); g.append(x); });
    c.append(g);
    const sk = K().skillLevels(events).filter((x) => ['mind', 'french', 'smarts'].includes(x.id)), row = el('div', 'gm-skills');
    sk.forEach((x) => { const d = el('div', 'gm-sk'); const t = el('div', 'gm-sk-t'); t.append(el('span', null, x.label), el('b', null, 'Lv ' + x.level)); const b = el('div', 'gm-bar is-mid'); const f = el('i'); f.style.width = Math.round(x.pct * 100) + '%'; b.append(f); d.append(t, b); row.append(d); });
    c.append(row);
    return c;
  }
  function readingCard() {
    const st = state(), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Reading'), el('p', 'gm-meta', '1 XP a minute or 2 a page, up to ' + K().XP.readCap + ' a day. Say “read 20 pages of …” in Log.'));
    const books = {}; st.reads.forEach((r) => { if (r.book) { const b = books[r.book] = books[r.book] || {pages: 0, min: 0, last: r.d}; b.pages += +r.pages || 0; b.min += +r.min || 0; b.last = r.d > b.last ? r.d : b.last; } });
    const list = Object.keys(books).sort((a, b) => (books[a].last < books[b].last ? 1 : -1)).slice(0, 4);
    list.forEach((k) => { const b = books[k], r = el('div', 'gm-rw'); r.append(el('span', 'gm-rw-w', k), el('span', 'gm-small', [b.pages && b.pages + ' pages', b.min && b.min + ' min'].filter(Boolean).join(' · '))); c.append(r); });
    const f = el('div', 'gm-form'), bk = el('input'); bk.placeholder = 'Book (optional)'; bk.setAttribute('aria-label', 'Book'); bk.value = list[0] || '';
    const pg = el('input'); pg.type = 'number'; pg.min = '1'; pg.placeholder = 'Pages'; pg.setAttribute('aria-label', 'Pages read');
    const mi = el('input'); mi.type = 'number'; mi.min = '1'; mi.placeholder = 'Min'; mi.setAttribute('aria-label', 'Minutes read');
    f.append(bk, pg, mi, btn('Log reading', 'btn primary', () => { const p = Math.round(+pg.value) || null, m = Math.round(+mi.value) || null; if (!p && !m) { ctx.toast('Add pages or minutes.'); return; } save({reads: state().reads.concat({d: today(), pages: p, min: m, book: bk.value.trim().slice(0, 60) || null})}, 'Reading logged.'); }));
    c.append(f);
    const q = el('div', 'gm-chips'); q.append(btn('Meditated 10 min', 'gm-chip', () => save({mind: state().mind.concat({d: today(), kind: 'meditate', min: 10})}, 'Logged.')), btn('Journaled', 'gm-chip', () => save({mind: state().mind.concat({d: today(), kind: 'journal'})}, 'Logged.')));
    c.append(q);
    return c;
  }


  // ---------- Phone away: start a timer, put the phone in another room, stop when it's back ----------
  function phoneCard() {
    const c = el('div', 'gm-card gm-phone'), run0 = store.get('hq_game_phone'), t = today();
    const todayMin = state().phonefree.filter((r) => r.d === t).reduce((a, r) => a + (+r.min || 0), 0);
    c.append(el('h3', 'gm-h', 'Phone away'), el('p', 'gm-meta', 'Start, put your phone in another room, stop when you pick it back up. +' + K().XP.phoneHour + ' XP and 1 coin for every full hour (up to ' + K().XP.phoneCap + ' a day).'));
    if (run0) {
      const mins = Math.max(0, Math.round((Date.now() - run0) / 60000));
      c.append(el('div', 'gm-phone-t', Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min'), el('p', 'gm-small', 'Away since ' + new Date(run0).toLocaleTimeString('en-CA', {hour: 'numeric', minute: '2-digit'})));
      c.append(btn('I’m back', 'btn primary', () => { store.set('hq_game_phone', null); const m = Math.min(12 * 60, Math.max(0, Math.round((Date.now() - run0) / 60000))); if (m >= 1) save({phonefree: state().phonefree.concat({d: today(), min: m})}, m >= 60 ? Math.floor(m / 60) + ' h phone-free logged.' : m + ' min logged. A full hour pays.'); else draw(); }), btn('Cancel', 'gm-link', () => { store.set('hq_game_phone', null); draw(); }));
    } else c.append(btn('Start phone-free', 'btn primary', () => { store.set('hq_game_phone', Date.now()); draw(); }));
    if (todayMin) c.append(el('p', 'gm-small', 'Today: ' + Math.floor(todayMin / 60) + ' h ' + (todayMin % 60) + ' min away'));
    return c;
  }

  // ---------- Views ----------
  const VIEWS = [['home', 'Home'], ['quests', 'Quests'], ['progress', 'Body'], ['mind', 'Mind'], ['shop', 'Shop'], ['story', 'Story']];
  let view = store.get('hq_game_view') || 'home';
  function settingsCard() {
    const st = state(), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Game settings'));
    const t = (label, key, on) => { const b = btn(label + ': ' + (on ? 'on' : 'off'), 'gm-chip', () => save({[key]: !on})); b.setAttribute('aria-pressed', String(on)); return b; };
    const r = el('div', 'gm-chips'); r.append(t('Sound', 'sound', st.sound !== false), t('Show on Today', 'onToday', st.onToday !== false), btn('Replay the intro', 'gm-chip', () => intro(K().levelOf(0))));
    c.append(r); return c;
  }
  function draw() {
    const root = document.getElementById('game-root'); if (!root || !ctx || !K().xpEvents) return;
    const I = inputs(), st = state(), events = K().xpEvents(I), run = K().xpRun(events);
    run.events = events;
    const lv = run.lv, vis = document.getElementById('game') && !document.getElementById('game').hidden;
    mini(run, events);
    if (lastTotal != null && vis && run.total > lastTotal) feel(run.total - lastTotal);
    lastTotal = run.total;
    root.textContent = '';
    const nav = el('nav', 'gm-nav'); nav.setAttribute('aria-label', 'Level Up sections'); nav.dataset.noswipe = '';
    VIEWS.forEach(([k, l]) => { const b = btn(l, 'gm-ni', () => { view = k; store.set('hq_game_view', k); draw(); window.scrollTo(0, 0); }); if (k === view) b.setAttribute('aria-current', 'page'); nav.append(b); });
    const grid = el('div', 'gm');
    const L = el('div', 'gm-col'), R = el('div', 'gm-col');
    if (view === 'home') {
      grid.append(hero(run, st), quickCard(), questsCard(events), seasonCard(events));
      L.append(phoneCard(), weekCard(run)); R.append(nextUp(events, I)); grid.append(L, R);
    } else if (view === 'quests') {
      grid.append(weeklyCard(events), weekExtras(run, events, lv), goalsCard());
    } else if (view === 'progress') {
      grid.append(lv.level >= UNLOCK.skills ? skillsCard(events) : Object.assign(locked('Skills', UNLOCK.skills, lv, 'Nine skills that each level up on their own.'), {className: 'gm-card gm-locked gm-wide'}));
      L.append(liftsCard(), bossCard(events, I), bestsCard(K().gameBests(run, events, I)));
      R.append(statsCard(I), gainCard(), boxingCard());
      grid.append(L, R);
    } else if (view === 'mind') {
      grid.append(mindCard(events));
      const fr = el('div', 'gm-card'); fr.append(el('h3', 'gm-h', 'French and Economics'), el('p', 'gm-meta', 'French: 1 XP a minute (up to 40 a day). Economics: 30 XP a task.'));
      const fb = el('div', 'gm-chips'); fb.append(btn('Open French', 'gm-chip', () => { const b = document.querySelector('.tab[data-tab="french"]'); if (b) b.click(); }), btn('Open School', 'gm-chip', () => { const b = document.querySelector('.tab[data-tab="school"]'); if (b) b.click(); })); fr.append(fb);
      const P = state(), t0 = today(), kept = P.privateDays.includes(t0) && !P.privateSlips.includes(t0), slip = P.privateSlips.includes(t0);
      const pv = el('div', 'gm-card'); pv.append(el('h3', 'gm-h', 'Private goal'), el('p', 'gm-meta', 'Kept: +' + K().XP.privateDay + ' XP. Slipped: ' + K().XP.privateSlip + ' XP, the biggest loss in the game, but never a level. Tomorrow is a fresh day. Shown only as “Private goal”.'));
      if (kept) pv.append(el('p', 'gm-won', 'Kept today ✓'));
      else if (slip) pv.append(el('p', 'gm-small', 'Slipped today. It’s logged; tomorrow counts just as much.'));
      else { const r = el('div', 'gm-chips'); r.append(btn('Kept it today', 'btn primary', () => save({privateDays: P.privateDays.concat(t0)}, '+' + K().XP.privateDay + ' XP.')), btn('Slipped', 'btn', () => save({privateSlips: P.privateSlips.concat(t0)}, 'Logged. Fresh start tomorrow.'))); pv.append(r); }
      if (kept || slip) pv.append(btn('Undo today', 'gm-link', () => save({privateDays: P.privateDays.filter((d) => d !== t0), privateSlips: P.privateSlips.filter((d) => d !== t0)})));
      const wk = K().weekOf(t0), cnt = P.privateDays.filter((d) => d >= wk && !P.privateSlips.includes(d)).length; pv.append(el('p', 'gm-small', cnt + ' of 7 days kept this week'));
      L.append(readingCard()); R.append(fr, pv); grid.append(L, R);
    } else if (view === 'shop') {
      L.append(lv.level >= UNLOCK.shop ? shopCard(run) : locked('Shop', UNLOCK.shop, lv, 'Spend coins on day off passes, gear and treats.'));
      R.append(rewardsCard(lv), titlesCard(lv));
      grid.append(L, R);
    } else {
      const share = el('div', 'gm-card'); share.append(el('h3', 'gm-h', 'Player card'), el('p', 'gm-meta', 'Your season as an image, ready to send.'), btn('Make my card', 'btn primary', () => playerCard(run, events)));
      L.append(lv.level >= UNLOCK.wraps ? wrapCard(events) : locked('Wraps', UNLOCK.wraps, lv, 'Your month and your year as story slides.'), share, settingsCard());
      R.append(feedCard(events), howCard());
      grid.append(L, R);
    }
    root.append(nav, grid);
    const seen = store.get('hq_game_seen');
    if (vis && !store.get('hq_game_intro')) intro(lv);
    if (seen == null) store.set('hq_game_seen', lv.level);
    else if (lv.level > seen && vis) { store.set('hq_game_seen', lv.level); celebrate(lv); }
  }
  // Home: the one thing closest to done (a goal, a boss or the next rank)
  function nextUp(events, I) {
    const st = state(), c = el('div', 'gm-card'); c.append(el('h3', 'gm-h', 'Closest win'));
    const G = (st.targets || []).map((t) => Object.assign({t}, K().targetStatus(t, Object.assign({boxing: st.boxing}, I)))).filter((x) => !x.date).sort((a, b) => b.pct - a.pct)[0];
    if (G) { c.append(el('b', null, G.label)); const b = el('div', 'gm-bar is-mid'); const f = el('i'); f.style.width = Math.round(G.pct * 100) + '%'; b.append(f); c.append(b, el('p', 'gm-small', 'Now: ' + G.have + ' · +' + K().XP.goal + ' XP when you get there')); }
    const B = K().bosses(I)[0]; if (B) c.append(el('p', 'gm-small gm-sub', 'Boss waiting'), el('b', null, '🏆 ' + B.name), el('p', 'gm-small', B.beat + ' · +' + K().XP.boss + ' XP and loot'));
    if (!G && !B) { c.append(el('p', 'gm-small', 'Set a goal in Quests and it shows up here.')); }
    return c;
  }

  // The level-up moment waits until the tab is opened
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-tab="game"]'); if (t) setTimeout(draw, 0); });

  window.HQ_GAME = {render(c) { ctx = c; draw(); }, draw};
})();
