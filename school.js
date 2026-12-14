// School tab, simplified: one card per course, today's list, this week, and the
// full plan folded away.
(function () {
  'use strict';
  const U = window.HQ_UI, el = U.el;
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const dayName = (s, long) => parse(s).toLocaleDateString('en-CA', long ? {weekday: 'long', month: 'short', day: 'numeric'} : {weekday: 'short', month: 'short', day: 'numeric'});
  const daysTo = (s, t) => Math.round((parse(s) - parse(t)) / 864e5);
  let ctx = null;
  const open = {week: true, later: false};

  const COURSES = [
    {k: 'econ', name: 'Economics 12', short: 'Econ', test: (u) => /^econ/i.test(u || ''), color: 'var(--blue)'}
  ];
  const DEFAULT_LINKS = [
    {name: 'Economics 12', sub: 'eBus', url: 'https://my.ebus.ca/ebus/myebus.php', course: 'econ', icon: '📘'},
    {name: 'Email Mrs. Keleher', sub: 'Econ teacher', url: 'mailto:kkeleher@sd91.bc.ca', icon: '✉️'}
  ];
  const links = () => { const r = (ctx.D.settings || []).find((x) => x.key === 'school_links'); return (r && Array.isArray(r.value) && r.value.length) ? r.value : DEFAULT_LINKS; };
  const linkFor = (k) => links().find((l) => l.course === k);
  function go(l) {
    if (/^mailto:/.test(l.url) && window.HQ_MAIL) { window.HQ_MAIL.compose({to: l.url.slice(7)}); return; }
    window.open(l.url, '_blank', 'noopener');
  }
  async function saveLinks(v, silent) {
    const D = ctx.D; D.settings = D.settings || [];
    const before = links().map((l) => Object.assign({}, l));
    const row = {user_id: ctx.user.id, key: 'school_links', value: v};
    const i = D.settings.findIndex((x) => x.key === 'school_links'); if (i >= 0) D.settings[i] = row; else D.settings.push(row);
    const {error} = await ctx.sb.from('settings').upsert(row, {onConflict: 'user_id,key'});
    if (error) ctx.toast('Not saved: ' + error.message); else if (!silent) window.HQ_UI.undoable('School links saved.', () => saveLinks(before, true));
    ctx.rerender();
  }
  function editLinks() {
    const list = links().map((l) => Object.assign({}, l));
    const f = el('div', 'form');
    const draw = () => {
      f.replaceChildren();
      list.forEach((l, i) => {
        const row = el('div', 'linkedit');
        const a = U.field('Name', 'n' + i, 'text', l.name), b = U.field('Link', 'u' + i, 'text', l.url, {placeholder: 'https://…'});
        a.querySelector('input').addEventListener('input', (e) => { l.name = e.target.value; });
        b.querySelector('input').addEventListener('input', (e) => { l.url = e.target.value.trim(); });
        const x = U.btn('Remove', 'ghost mini', () => { list.splice(i, 1); draw(); });
        row.append(a, b, x); f.append(row);
      });
      f.append(U.btn('＋ Add a link', 'mini', () => { list.push({name: '', url: 'https://', icon: '🔗'}); draw(); }));
      f.append(el('p', 'muted small', 'Tip: open your course, copy the address from the top of the browser, and paste it here. Then one tap takes you straight in.'));
    };
    draw();
    const ok = U.btn('Save', 'primary');
    const sh = U.sheet('School links', f, {actions: [ok]});
    ok.addEventListener('click', () => {
      const v = list.filter((l) => l.name.trim() && l.url && l.url !== 'https://').map((l) => { let u = l.url; if (!/^(https?:|mailto:)/i.test(u)) u = 'https://' + u; return Object.assign(l, {url: u, name: l.name.trim()}); });
      sh.close(); saveLinks(v);
    });
  }
  const courseOf = (r) => COURSES.find((c) => c.test(r.unit)) || {k: 'other', name: 'Other', short: '', color: 'var(--muted)'};
  const isTest = (r) => /^(test|exam)$/i.test(r.kind || '') || /\bexam\b/i.test(r.task);

  async function tick(r, on, silent) {
    const t = ymd(new Date());
    const prevDate = r.date, prevAt = r.done_at;
    r.done = on; r.done_at = on ? new Date().toISOString() : null;
    const row = {done: on, done_at: r.done_at};
    if (on && r.date !== t) { r.date = t; row.date = t; } // done early or late: counts for today and stays in view
    ctx.rerender();
    const {error} = await ctx.sb.from('school_tasks').update(row).eq('id', r.id);
    if (error) { ctx.toast('That tick wasn’t saved. Try again.'); return; }
    // An Economics task done counts for today's Economics commitment (v157)
    if (on && courseOf(r).k === 'econ' && window.HQ_LIFE && window.HQ_LIFE.markArea) { try { await window.HQ_LIFE.markArea(t, 'econ', {kind: 'task', text: r.task}); } catch (e) { /* the tick itself is saved */ } }
    if (silent) return;
    const left = ctx.D.tasks.filter((x) => !x.done && x.date <= t).length;
    window.HQ_UI.undoable(on ? (left ? 'Done. ' + left + ' left today.' : 'Today’s school is done. 🎉') : 'Unticked “' + r.task.slice(0, 40) + '”.', async () => {
      r.done = !on; r.done_at = prevAt; r.date = prevDate;
      const {error: e2} = await ctx.sb.from('school_tasks').update({done: !on, done_at: prevAt, date: prevDate}).eq('id', r.id);
      if (e2) throw e2; ctx.rerender();
    });
  }

  function taskRow(r, t, opts) {
    const c = courseOf(r);
    const li = el('li', 'st' + (r.done ? ' done' : ''));
    li.style.setProperty('--cc', c.color);
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = r.done; cb.setAttribute('aria-label', 'Done: ' + r.task);
    cb.addEventListener('change', () => tick(r, cb.checked));
    const main = el('label', 'st-main');
    const line = el('div', 'st-line');
    if (!r.done && r.date < t) line.append(el('span', 'badge late', 'Late'));
    if (isTest(r)) line.append(el('span', 'badge test', /exam/i.test(r.task) ? 'Exam' : 'Test'));
    else if (/quiz/i.test(r.kind || '')) line.append(el('span', 'badge quiz', 'Quiz'));
    else if (/book|admin/i.test(r.kind || '')) line.append(el('span', 'badge todo', 'To do'));
    line.append(el('span', 'st-t', r.task));
    main.append(line);
    const meta = [c.short && (r.unit && r.unit !== c.short ? r.unit : c.name), opts && opts.showDay ? dayName(r.date) : '', r.note].filter(Boolean).join(' · ');
    if (meta) main.append(el('div', 'st-m', meta));
    main.addEventListener('click', (e) => { if (e.target !== cb) { e.preventDefault(); cb.checked = !cb.checked; tick(r, cb.checked); } });
    li.append(cb, main);
    return li;
  }

  function openCourse(c, mine, t) {
    const w = el('div', 'spot-sheet');
    const done = mine.filter((r) => r.done).length, total = mine.length, left = total - done;
    const pct = total ? Math.round(done / total * 100) : 0;
    const last = mine.reduce((m, r) => (r.date > m ? r.date : m), '');
    const late = mine.filter((r) => !r.done && r.date < t);
    const bar = (p) => { const b = el('div', 'bar'); const i = el('i'); i.style.width = Math.max(0, Math.min(100, p)) + '%'; b.append(i); return b; };
    const row = (a, sub, v, vsub, extra) => { const d = el('div', 'spot-goal'); const r = el('div', 'spot-row'); const l = el('div'); l.append(el('b', '', a)); if (sub) l.append(el('span', '', sub)); const rr = el('div', 'lg-r'); rr.append(el('b', '', v)); if (vsub) rr.append(el('span', '', vsub)); r.append(l, rr); d.append(r); if (extra) d.append(extra); return d; };
    const head = (a, sub) => { const h = el('div', 'spot-gh'); const l = el('div'); l.append(el('h4', '', a)); if (sub) l.append(el('span', '', sub)); h.append(l); return h; };
    const one = el('div', 'spot-one'); const ol = el('div'); ol.append(el('span', '', done + ' of ' + total + ' tasks done'), el('small', '', last ? 'plan finishes ' + dayName(last, true) : '')); one.append(ol, el('b', '', pct + '%')); w.append(one);
    // Pace: school days left (weekdays, skipping the winter break) vs tasks left
    let days = 0; if (last) { for (let d = t; d <= last; d = addDays(d, 1)) { const wd = parse(d).getDay(); if (wd && wd < 6 && !(d >= '2026-12-19' && d <= '2027-01-03')) days++; } }
    w.append(head('Pace'));
    w.append(row(left + ' tasks left', days ? days + ' school days to go' : '', days ? (Math.round(left / days * 10) / 10) + '/day' : '—', 'needed'));
    if (late.length) w.append(row(late.length + ' late', late.slice(0, 3).map((r) => r.task).join(' · '), 'catch up', ''));
    const units = {}; mine.forEach((r) => { const k = r.unit || c.name; (units[k] = units[k] || []).push(r); });
    const uk = Object.keys(units).sort((a, b) => { const fa = units[a].reduce((m, r) => (r.date < m ? r.date : m), '9'), fb = units[b].reduce((m, r) => (r.date < m ? r.date : m), '9'); return fa < fb ? -1 : 1; });
    w.append(head('By unit', uk.length + ' units'));
    uk.forEach((k) => { const L = units[k], dn = L.filter((r) => r.done).length, p = Math.round(dn / L.length * 100); const end = L.reduce((m, r) => (r.date > m ? r.date : m), ''); w.append(row(k, dn + ' of ' + L.length + ' done' + (end ? ' · ends ' + dayName(end) : ''), p + '%', '', bar(p))); });
    const tests = mine.filter((r) => isTest(r)).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (tests.length) { w.append(head('Tests and exams', tests.filter((r) => !r.done).length + ' to go')); tests.forEach((r) => { const n = daysTo(r.date, t); w.append(row(r.task.replace(/\s*\(.*?\)\s*$/, ''), dayName(r.date, true), r.done ? 'Done' : n <= 0 ? 'Today' : n + ' days', '')); }); }
    const todo = mine.filter((r) => !r.done).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.seq || 0) - (b.seq || 0)));
    w.append(head('Everything left', todo.length + ' tasks'));
    const ul = el('ul', 'stlist small'); todo.slice(0, 60).forEach((r) => ul.append(taskRow(r, t, {showDay: true}))); w.append(ul);
    const l = linkFor(c.k); if (l) w.append(U.btn('Open ' + c.name + ' ↗', 'mini', () => go(l)));
    U.sheet(c.name, w, {noFocus: true, wide: true});
  }

  // The finish date he set in Settings › About you (profile fact econt). Provisional when the fact says so or is a target.
  function targetFor(k) {
    if (k !== 'econ' || !ctx) return null;
    const prof = ((ctx.D.settings || []).find((x) => x.key === 'profile') || {}).value || [];
    const f = Array.isArray(prof) ? prof.find((x) => x.id === 'econt') : null; if (!f || !f.v) return null;
    const d = new Date(String(f.v).replace(/\(.*$/, '').trim()); if (isNaN(d)) return null;
    return {date: ymd(d), prov: /provisional/i.test(f.v) || f.s === 'target'};
  }

  function courseCard(c, tasks, t) {
    const mine = tasks.filter((r) => courseOf(r).k === c.k);
    const done = mine.filter((r) => r.done).length, total = mine.length;
    const late = mine.filter((r) => !r.done && r.date < t).length;
    const next = mine.filter((r) => !r.done && isTest(r)).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    const last = mine.reduce((m, r) => (r.date > m ? r.date : m), '');
    const pct = total ? Math.round(done / total * 100) : 0;
    const card = el('div', 'course tappable');
    card.style.setProperty('--cc', c.color);
    card.setAttribute('role', 'button'); card.tabIndex = 0; card.title = 'Tap for the full breakdown';
    card.addEventListener('click', (e) => { if (e.target.closest('button')) return; openCourse(c, mine, t); });
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter') openCourse(c, mine, t); });
    const h = el('div', 'course-h'); h.append(el('b', '', c.name), el('span', 'course-p', pct + '%'));
    const bar = el('div', 'pbar'); const i = el('i'); i.style.width = pct + '%'; bar.append(i);
    const stats = el('div', 'course-s');
    stats.append(el('span', '', done + ' of ' + total + ' done'));
    if (late) stats.append(el('span', 'late-t', late + ' late'));
    if (last) stats.append(el('span', '', 'Last due ' + dayName(last)));
    card.append(h, bar, stats);
    // Pace (v169): what the target date from About you needs each week, against the last two weeks. The target stays his; it is never invented.
    const tgt = targetFor(c.k), calc = window.HQ_CALC;
    if (calc && calc.studyPace && total - done > 0) {
      const pl = el('p', 'course-pace');
      if (tgt) {
        const P = calc.studyPace(total - done, mine.filter((r) => r.done).map((r) => r.done_at || r.date), tgt.date, t);
        const need = P.need === Infinity ? 'the target date has passed' : 'about ' + P.need + ' a week needed';
        pl.append(el('b', '', (P.ok ? 'On pace' : 'Behind pace') + ' for ' + dayName(tgt.date) + (tgt.prov ? ' (provisional)' : '')), ' · ' + need + ' · last 2 weeks: ' + P.recent + ' done' + (P.finish && !P.ok ? ' · at that pace, ' + dayName(P.finish) : ''));
        pl.classList.add(P.ok ? 'is-ok' : 'is-behind');
      } else pl.append('No finish date set: add one in Settings › About you to see the pace it needs.');
      card.append(pl);
    }
    const l = linkFor(c.k);
    if (l) { const o = U.btn('Open ' + c.short + ' ↗', 'mini course-open', () => go(l)); card.append(o); }
    if (next) {
      const n = daysTo(next.date, t);
      const tb = el('div', 'course-next' + (n <= 7 ? ' soon' : ''));
      tb.append(el('span', 'cn-d', n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : n + ' days'), el('span', 'cn-t', next.task.replace(/\s*\(.*?\)\s*$/, '')));
      tb.title = dayName(next.date, true);
      card.append(tb);
    }
    return card;
  }

  function render(c) {
    ctx = c;
    const root = $('school-root'); if (!root) return;
    const t = ymd(new Date());
    const tasks = c.D.tasks || [];
    const todays = tasks.filter((r) => (r.date === t) || (!r.done && r.date < t)).sort((a, b) => (a.done - b.done) || (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.seq || 0) - (b.seq || 0)));
    const weekEnd = addDays(t, 7);
    const week = tasks.filter((r) => !r.done && r.date > t && r.date <= weekEnd);
    const later = tasks.filter((r) => !r.done && r.date > weekEnd);
    const out = [];

    const head = el('div', 'page-h');
    const ht = el('div'); ht.append(el('h2', 'big', 'School'));
    const leftToday = todays.filter((r) => !r.done).length;
    const dueToday = todays.filter((r) => !r.done && r.date === t).length, lateN = leftToday - dueToday;
    ht.append(el('p', 'muted small', leftToday ? [dueToday ? dueToday + ' due today' : 'Nothing new due today', lateN ? lateN + ' past their date' : ''].filter(Boolean).join(' · ') : todays.length ? 'All done for today' : 'Nothing due today'));
    head.append(ht);
    out.push(head);

    const lr = el('div', 'qlinks');
    links().forEach((l) => { const b = el('button', 'qlink'); b.type = 'button'; b.append(el('span', 'ql-i', l.icon || '🔗'), (() => { const t = el('span', 'ql-t'); t.append(el('b', '', l.name)); if (l.sub) t.append(el('span', '', l.sub)); return t; })(), el('span', 'ql-go', /^mailto:/.test(l.url) ? '✉' : '↗')); b.addEventListener('click', () => go(l)); lr.append(b); });
    const ed = el('button', 'qlink edit', 'Edit links'); ed.type = 'button'; ed.addEventListener('click', editLinks); lr.append(ed);
    out.push(lr);

    const cards = el('div', 'courses'); COURSES.forEach((co) => { if (tasks.some((r) => courseOf(r).k === co.k)) cards.append(courseCard(co, tasks, t)); });
    out.push(cards);

    // Today
    const p = el('div', 'panel');
    const ph = el('div', 'panel-h'); ph.append(el('h2', '', 'Today'), el('span', 'muted small', todays.filter((r) => r.done).length + ' / ' + todays.length));
    p.append(ph);
    const ul = el('ul', 'stlist');
    if (!todays.length) ul.append(el('li', 'muted empty', 'Nothing due today. Get ahead on tomorrow’s first task if you have energy.'));
    todays.forEach((r) => ul.append(taskRow(r, t)));
    p.append(ul);
    out.push(p);

    // This week + later, folded
    const fold = (key, title, list, empty) => {
      const d = el('details', 'panel fold'); d.open = open[key];
      d.addEventListener('toggle', () => { open[key] = d.open; });
      const s = el('summary'); s.append(el('h2', '', title), el('span', 'muted small', list.length + ' task' + (list.length === 1 ? '' : 's')));
      d.append(s);
      if (!list.length) { d.append(el('p', 'muted small', empty)); return d; }
      const days = [...new Set(list.map((r) => r.date))].sort();
      days.forEach((day) => {
        d.append(el('p', 'st-day', (daysTo(day, t) === 1 ? 'Tomorrow · ' : '') + dayName(day, true)));
        const u = el('ul', 'stlist small'); list.filter((r) => r.date === day).forEach((r) => u.append(taskRow(r, t))); d.append(u);
      });
      return d;
    };
    out.push(fold('week', 'Next 7 days', week, 'Nothing planned this week.'));
    if (later.length) out.push(fold('later', 'Later', later, ''));
    out.push(el('p', 'muted small', 'Ticking a task early moves it to today. Econ tests need 5 school days’ notice to book. No school Dec 19 – Jan 3. Ask Claude to change the plan.'));
    root.replaceChildren(...out);
  }

  window.HQ_SCHOOL = {render, links: () => (ctx ? links() : DEFAULT_LINKS), go};
})();
