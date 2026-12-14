// HQ_CHAPTER (v172): the next chapter (the move date of the first savings goal), on Goals › Overview.
// What's measured comes from his own records (savings, School pace, French, Founder gate). Everything else is a decision
// he marks himself: open → proposed → confirmed. Nothing here is guessed or verified on his behalf.
// State: settings.chapter = {items: {[id]: {s, note}}}. No personal facts live in this file.
(function () {
  'use strict';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const ST = [['open', 'Open'], ['proposed', 'Proposed'], ['confirmed', 'Confirmed']];
  const DECIDE = [
    ['where', 'Where you’ll live and with whom'],
    ['legal', 'Right to live and work there (check official sources)'],
    ['study', 'School or education option, and its deadlines'],
    ['work', 'Work or income once you’ve moved'],
    ['house', 'Housing and practical arrangements']
  ];
  let ctx = null;
  const set = () => Object.assign({items: {}}, ((ctx.D.settings || []).find((x) => x.key === 'chapter') || {}).value || {});
  const money = (v) => '$' + Math.round(v).toLocaleString('en-CA');

  async function save(v) {
    const D = ctx.D, s = D.settings.find((x) => x.key === 'chapter'), before = s ? s.value : null;
    if (s) s.value = v; else D.settings.push({key: 'chapter', value: v});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'chapter', value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; else D.settings = D.settings.filter((x) => x.key !== 'chapter'); ctx.toast('Not saved: ' + error.message); draw(); }
  }

  function draw() {
    const root = document.getElementById('goals-chapter'), K = window.HQ_CALC; if (!root || !ctx || !K || !ctx.C) return;
    const g = (ctx.C.goals || [])[0]; if (!g || !g.by) { root.replaceChildren(); return; }
    const t = K.ymd(new Date()), days = K.daysUntil ? K.daysUntil(g.by) : Math.round((K.parse(g.by) - new Date()) / 864e5);
    const when = K.parse(g.by).toLocaleDateString('en-CA', {month: 'long', year: 'numeric'});
    const p = el('div', 'panel ch');
    const h = el('div', 'ch-h'); h.append(el('p', 'gq-sm-eye', 'Next chapter · ' + when), el('b', 'ch-d', days + ' days'), el('p', 'ch-sub', 'The aim: arrive there with real options, not one fixed plan.')); p.append(h);

    // Measured: from his own records only
    const rows = el('div', 'ch-m');
    const row = (k, v, sub, cls) => { const r = el('div', 'ch-r ' + (cls || '')); r.append(el('span', '', k), el('b', '', v), el('small', '', sub)); rows.append(r); };
    const months = Math.max(1, days / 30.44), need = g.left / months, plan = (g.perPay || 0) * 26 / 12;
    row('Move fund', money(g.saved) + ' of ' + money(g.target), g.left <= 0 ? 'Funded' : 'Needs about ' + money(Math.round(need / 10) * 10) + ' a month · your 60% share is about ' + money(Math.round(plan / 10) * 10), g.left <= 0 || plan >= need ? 'is-ok' : 'is-short');
    const tasks = (ctx.D.tasks || []), open = tasks.filter((r) => !r.done).length;
    const prof = ((ctx.D.settings || []).find((x) => x.key === 'profile') || {}).value || [], et = Array.isArray(prof) ? prof.find((x) => x.id === 'econt') : null;
    const ed = et && et.v ? new Date(String(et.v).replace(/\(.*$/, '').trim()) : null;
    if (tasks.length) {
      if (ed && !isNaN(ed) && K.studyPace) { const P = K.studyPace(open, tasks.filter((r) => r.done).map((r) => r.done_at || r.date), K.ymd(ed), t); row('Economics', open + ' tasks left', (P.ok ? 'On pace' : 'Behind pace') + ' for ' + ed.toLocaleDateString('en-CA', {month: 'short', day: 'numeric'}) + ' · about ' + (P.need === Infinity ? '—' : P.need) + ' a week needed', P.ok ? 'is-ok' : 'is-short'); }
      else row('Economics', open + ' tasks left', 'No finish date set in About you', '');
    }
    const fr = window.HQ_FRENCH && window.HQ_FRENCH.summary && window.HQ_FRENCH.summary();
    if (fr) row('French', fr.level ? fr.level : 'Level not confirmed', fr.week + ' min this week' + (fr.goal ? ' of ' + fr.goal : ''), '');
    const fo = ((ctx.D.settings || []).find((x) => x.key === 'founder') || {}).value || {};
    row('First company', 'Gate ' + ((fo.stage || 0) + 1) + ' of 7', fo.stage ? 'Evidence-based, in Ideas' : 'Not started: noticing problems', '');
    p.append(rows);

    // Decisions: his, marked by him
    const st = set(), dl = el('div', 'ch-dec');
    dl.append(el('p', 'gq-sm-gt', 'Decisions · tap to mark'));
    DECIDE.forEach(([id, name]) => {
      const cur = (st.items[id] || {}).s || 'open', i = ST.findIndex((x) => x[0] === cur);
      const b = el('button', 'ch-it is-' + cur); b.type = 'button';
      b.append(el('span', '', name), el('em', '', ST[i][1]));
      b.setAttribute('aria-label', name + ': ' + ST[i][1] + '. Tap to change.');
      b.addEventListener('click', () => { const v = set(); v.items = Object.assign({}, v.items, {[id]: Object.assign({}, v.items[id], {s: ST[(i + 1) % ST.length][0], at: t})}); save(v); });
      dl.append(b);
    });
    dl.append(el('p', 'ch-fine', 'Nothing here is checked for you: rules for living, studying and working abroad change, so confirm each one with official sources.'));
    p.append(dl);
    root.replaceChildren(p);
  }

  window.HQ_CHAPTER = {render(c) { ctx = c; try { draw(); } catch (e) { console.error('Next chapter', e); } }};
})();
