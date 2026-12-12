// The manifesto (v163): who William wants to become and why. Its words live in Supabase (`settings.manifesto`), never in this public repo.
// Shape: {beliefs: [lines], principles: [lines], objective, why, at}. Shown as the first page of Goals › Vision; one principle a day on Today.
(function () {
  let ctx = null;
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  const btn = (t, c, fn) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const lines = (v) => (Array.isArray(v) ? v : String(v || '').split('\n')).map((s) => String(s).trim()).filter(Boolean).slice(0, 12);

  function get() {
    const s = ctx && (ctx.D.settings || []).find((x) => x.key === 'manifesto'), v = (s && s.value) || {};
    return {beliefs: lines(v.beliefs), principles: lines(v.principles), objective: String(v.objective || '').trim(), why: String(v.why || '').trim(), at: v.at || null};
  }
  const has = () => { const m = get(); return !!(m.beliefs.length || m.principles.length); };

  // The manifesto as one page: the photograph, the beliefs in serif, the principles numbered in gold, then the why.
  function page(onEdit) {
    const m = get(), w = el('div', 'mf');
    const bg = el('img', 'mf-bg'); bg.src = 'img/goals/dusk-peaks.webp'; bg.alt = ''; bg.decoding = 'async'; w.append(bg, el('div', 'mf-shade'));
    const body = el('div', 'mf-in');
    body.append(el('p', 'mf-eye', 'Manifesto'));
    if (!m.beliefs.length && !m.principles.length) {
      body.append(el('h2', 'mf-lead', 'Who you want to become, and why.'), el('p', 'mf-why', 'Write what you believe and the principles you want to live by. It stays here, and one principle comes back to you each day.'));
    } else {
      const [first, ...rest] = m.beliefs;
      if (first) body.append(el('h2', 'mf-lead', first));
      if (rest.length) { const bl = el('div', 'mf-bel'); rest.forEach((b) => bl.append(el('p', '', b))); body.append(bl); }
      if (m.principles.length) {
        const ol = el('ol', 'mf-pr');
        m.principles.forEach((p, i) => { const li = el('li'); li.append(el('span', 'mf-n', String(i + 1).padStart(2, '0')), el('span', '', p)); ol.append(li); });
        body.append(ol);
      }
      if (m.objective) { const o = el('p', 'mf-obj'); o.append(el('span', 'mf-k', 'The aspiration'), el('span', '', m.objective)); body.append(o); }
      if (m.why) { const y = el('p', 'mf-why'); y.append(el('span', 'mf-k', 'Why'), el('span', '', m.why)); body.append(y); }
      body.append(el('p', 'mf-note', 'This is direction, not a scorecard. Today’s three are what’s realistic now.'));
    }
    if (onEdit) { const e = btn(has() ? 'Edit' : 'Write it', 'mf-edit', (ev) => { ev.stopPropagation(); onEdit(); }); body.append(e); }
    w.append(body);
    return w;
  }

  function edit(after) {
    const U = window.HQ_UI, m = get(), f = el('div', 'mf-form');
    f.append(el('p', 'pw-sub', 'One per line. The first belief is shown largest. Saved to your own account only.'),
      U.field('What I believe', 'beliefs', 'textarea', m.beliefs.join('\n'), {rows: 4}),
      U.field('Guiding principles', 'principles', 'textarea', m.principles.join('\n'), {rows: 8}),
      U.field('The long-term aspiration (optional)', 'objective', 'textarea', m.objective, {rows: 2}),
      U.field('Why I want this life (optional)', 'why', 'textarea', m.why, {rows: 3}));
    let sh = null;
    const saveB = btn('Save', 'btn primary', async () => {
      const v = U.values(f), val = {beliefs: lines(v.beliefs), principles: lines(v.principles), objective: v.objective || '', why: v.why || '', at: new Date().toISOString()};
      const D = ctx.D, s = D.settings.find((x) => x.key === 'manifesto'), before = s ? s.value : null;
      if (s) s.value = val; else D.settings.push({key: 'manifesto', value: val});
      const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'manifesto', value: val}, {onConflict: 'user_id,key'});
      if (error) { if (s) s.value = before; else D.settings.splice(D.settings.findIndex((x) => x.key === 'manifesto'), 1); ctx.toast('Not saved: ' + error.message); return; }
      sh.close(); ctx.toast('Saved.'); if (window.HQ_LIFE) window.HQ_LIFE.redraw(); if (after) after();
    });
    sh = U.sheet('Manifesto', f, {wide: true, noFocus: true, actions: [saveB]});
  }

  // Today: the same principle all day, the next one tomorrow
  function today(date) { const m = get(); return window.HQ_CALC.principleOfDay(m.principles, date); }

  window.HQ_MANIFESTO = {render(c) { ctx = c; }, get, has, page, edit, today};
})();
