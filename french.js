// HQ_FRENCH (v172): French practice, logged in two taps. The workbook (Cahier de français) stays the place to study;
// this keeps the level he confirms, a weekly goal and what he actually practised. State: settings.french = {level, levelAt, goal, log: [{d, k, m, n}]}.
// The level is never guessed: until he picks one after a reassessment it says "not confirmed".
(function () {
  'use strict';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const SKILLS = [['speak', 'Speaking'], ['convo', 'Real conversation'], ['listen', 'Listening'], ['read', 'Reading'], ['write', 'Writing'], ['gram', 'Grammar'], ['vocab', 'Vocabulary']];
  const LEVELS = ['A2', 'B1', 'B2', 'C1'];
  const name = (k) => (SKILLS.find((s) => s[0] === k) || [k, k])[1];
  let ctx = null, pick = 'speak';

  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const monday = (d) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return ymd(x); };
  const state = () => Object.assign({level: null, levelAt: null, goal: null, log: []}, ((ctx.D.settings || []).find((x) => x.key === 'french') || {}).value || {});

  async function save(patch, msg) {
    const D = ctx.D, s = D.settings.find((x) => x.key === 'french'), before = s ? s.value : null, v = Object.assign(state(), patch);
    if (s) s.value = v; else D.settings.push({key: 'french', value: v});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'french', value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; else D.settings = D.settings.filter((x) => x.key !== 'french'); ctx.toast('Not saved: ' + error.message); draw(); return false; }
    if (msg) ctx.toast(msg);
    return true;
  }

  function draw() {
    const root = document.getElementById('french-root'); if (!root || !ctx) return;
    const st = state(), today = ymd(new Date()), wk = monday(new Date());
    const week = st.log.filter((r) => r.d >= wk), mins = week.reduce((a, r) => a + (+r.m || 0), 0), talk = week.filter((r) => r.k === 'speak' || r.k === 'convo').reduce((a, r) => a + (+r.m || 0), 0);
    const out = [];

    // Level: his, or honestly unconfirmed
    const lv = el('div', 'fr-row');
    lv.append(el('span', 'fr-k', 'Level'), el('b', 'fr-v', st.level ? st.level : 'Not confirmed'));
    const lvc = el('div', 'gq-sm-chips');
    LEVELS.forEach((L) => { const b = el('button', 'gq-sm-chip', L); b.type = 'button'; b.setAttribute('aria-pressed', String(st.level === L)); b.addEventListener('click', () => save({level: L, levelAt: today}, 'Level set to ' + L + '.')); lvc.append(b); });
    lv.append(el('small', 'fr-s', st.level ? 'You set this on ' + st.levelAt + '. Change it after your next reassessment.' : 'Take a placement test in the workbook (or an official one), then set it here. HQ won’t guess it.'), lvc);
    out.push(lv);

    // This week
    const w = el('div', 'fr-row');
    w.append(el('span', 'fr-k', 'This week'), el('b', 'fr-v', mins + (st.goal ? ' of ' + st.goal : '') + ' min'));
    if (st.goal) { const bar = el('div', 'pbar'); const i = el('i'); i.style.width = Math.min(100, Math.round(mins / st.goal * 100)) + '%'; bar.append(i); w.append(bar); }
    w.append(el('small', 'fr-s', talk ? talk + ' min of that was speaking. Speaking is what makes it usable in Switzerland.' : 'No speaking yet this week. Ten minutes out loud beats an hour of reading.'));
    const gc = el('div', 'gq-sm-chips');
    [60, 90, 150, 210].forEach((g) => { const b = el('button', 'gq-sm-chip', g + ' min a week'); b.type = 'button'; b.setAttribute('aria-pressed', String(st.goal === g)); b.addEventListener('click', () => save({goal: g})); gc.append(b); });
    w.append(gc); out.push(w);

    // Log: pick a skill, tap the minutes, done
    const lg = el('div', 'fr-row fr-log');
    lg.append(el('span', 'fr-k', 'Log practice'));
    const sk = el('div', 'gq-sm-chips');
    SKILLS.forEach(([k, n]) => { const b = el('button', 'gq-sm-chip', n); b.type = 'button'; b.setAttribute('aria-pressed', String(pick === k)); b.addEventListener('click', () => { pick = k; draw(); }); sk.append(b); });
    const note = el('input', 'fr-note'); note.type = 'text'; note.placeholder = 'What you did (optional), e.g. “ordered at the café in French”'; note.maxLength = 140;
    const mc = el('div', 'gq-sm-chips');
    [10, 20, 30, 45, 60].forEach((m) => { const b = el('button', 'gq-sm-chip fr-min', m + ' min'); b.type = 'button'; b.addEventListener('click', async () => { const v = state(); const log = [{d: today, k: pick, m, n: note.value.trim() || null}].concat(v.log).slice(0, 400); if (await save({log}, name(pick) + ', ' + m + ' min logged.')) note.value = ''; }); mc.append(b); });
    lg.append(sk, note, mc); out.push(lg);

    // History
    if (st.log.length) {
      const h = el('div', 'fr-row'); h.append(el('span', 'fr-k', 'Recent'));
      const ul = el('ul', 'fr-hist');
      st.log.slice(0, 8).forEach((r, i) => { const li = el('li'); li.append(el('span', '', r.d.slice(5).replace('-', '/') + ' · ' + name(r.k) + ' · ' + r.m + ' min'), r.n ? el('small', '', r.n) : ''); const x = el('button', 'fr-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Remove this entry'); x.addEventListener('click', () => { const v = state(); const old = v.log[i]; save({log: v.log.filter((_, j) => j !== i)}, 'Removed.'); if (window.HQ_UI && window.HQ_UI.undoable) window.HQ_UI.undoable('Removed.', () => { const v2 = state(); v2.log.splice(i, 0, old); return save({log: v2.log}); }); }); li.append(x); ul.append(li); });
      h.append(ul); out.push(h);
    }
    root.replaceChildren(...out);
  }

  // Used by Today: minutes this week and whether anything was logged today
  function summary() { if (!ctx) return null; const st = state(), wk = monday(new Date()), t = ymd(new Date()); return {level: st.level, goal: st.goal, week: st.log.filter((r) => r.d >= wk).reduce((a, r) => a + (+r.m || 0), 0), today: st.log.some((r) => r.d === t)}; }

  window.HQ_FRENCH = {render(c) { ctx = c; if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#french-root')) return; draw(); }, summary};
})();
