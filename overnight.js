// "While you slept": what the Overnight crew (scheduled task, ~1:13 am) did, from overnight_runs.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (...a) => window.HQ_UI.el(...a);
  const btn = (...a) => window.HQ_UI.btn(...a);
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const clock = (d) => d.toLocaleTimeString('en-CA', {hour: 'numeric', minute: '2-digit'}).replace('a.m.', 'am').replace('p.m.', 'pm');
  const nice = (s) => new Date(s + 'T12:00').toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'});
  const ICON = {research: '◎', preview: '✦', calls: '☎', review: '✎', issue: '!'};
  const openLead = (id) => { if (window.HQ_EXTRAS && window.HQ_EXTRAS.openLead) window.HQ_EXTRAS.openLead(id); };
  let openCalls = false, openReview = false;

  function render(ctx) {
    const box = $('today-night'); if (!box) return;
    const runs = ctx.D.overnight || [], run = runs[0];
    const leads = ctx.D.leads || [];
    const byId = (id) => leads.find((l) => String(l.id) === String(id));
    const t = ymd(new Date()), y = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); })();
    box.hidden = false;
    const head = el('div', 'panel-h');
    head.append(el('h2', '', 'While you slept'));
    if (!run) {
      head.append(el('span', 'muted small', 'Starts tonight'));
      const p = el('div', 'nt-empty');
      p.append(el('p', '', 'Your overnight crew clocks in at 1:13 am.'),
        el('p', 'muted small', 'Every night it researches 5 leads, builds up to 2 preview sites on clearformstudio.ca, and lines up your 10 best calls. On Sundays it writes your weekly review. Nothing is ever sent for you.'));
      box.replaceChildren(head, p); return;
    }
    const fresh = run.date === t || run.date === y;
    const fin = run.finished_at ? new Date(run.finished_at) : null;
    head.append(el('span', 'muted small', fresh ? (fin ? 'Crew finished ' + clock(fin) : 'Crew still working…') : 'Last run ' + nice(run.date)));
    const items = Array.isArray(run.items) ? run.items : [];
    const n = (k) => items.filter((i) => i.kind === k).length;
    const calls = items.find((i) => i.kind === 'calls');
    const chips = el('div', 'nt-chips');
    [[n('research'), 'leads researched'], [n('preview'), n('preview') === 1 ? 'preview built' : 'previews built'], [calls && calls.lead_ids ? calls.lead_ids.length : 0, 'calls lined up']].forEach(([v, k]) => {
      const c = el('div', 'nt-chip'); const b = el('b', '', '0'); c.append(b, el('span', '', k)); chips.append(c);
      if (window.HQ_DECK) window.HQ_DECK.countUp(b, v, (x) => String(Math.round(x)), 900); else b.textContent = v;
    });
    const parts = [head];
    if (run.summary) parts.push(el('p', 'nt-sum', run.summary));
    parts.push(chips);
    const ul = el('ul', 'nt-list');
    items.forEach((it, i) => {
      const li = el('li', 'nt-it nt-' + (it.kind || 'note')); li.style.setProperty('--i', i);
      li.append(el('span', 'nt-ic', ICON[it.kind] || '•'));
      const body = el('div', 'nt-body'); body.append(el('b', '', it.title || ''));
      if (it.detail && it.kind !== 'review') body.append(el('span', 'muted small', it.detail));
      const acts = el('div', 'nt-acts');
      if (it.kind === 'preview' && it.url) { const a = el('a', 'btn mini primary', 'Open preview'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener'; acts.append(a); }
      if (it.lead_id && byId(it.lead_id)) acts.append(btn('Cheat sheet', 'mini', () => openLead(it.lead_id)));
      if (it.kind === 'calls' && Array.isArray(it.lead_ids)) {
        acts.append(btn(openCalls ? 'Hide list' : 'Show list', 'mini', () => { openCalls = !openCalls; render(ctx); }));
        if (openCalls) {
          const ol = el('ol', 'nt-calls');
          it.lead_ids.map(byId).filter(Boolean).forEach((l) => {
            const r = el('li'); const nm = el('button', 'nt-lead', l.business); nm.type = 'button'; nm.addEventListener('click', () => openLead(l.id));
            r.append(nm, el('span', 'muted small', [l.trade, l.town].filter(Boolean).join(' · ') + (l.preview_url ? ' · ✦ preview' : '')));
            const ph = (l.phone || '').split('/')[0].replace(/[^\d+]/g, '');
            if (ph) { const a = el('a', 'btn mini', '☎'); a.href = 'tel:' + ph; a.title = l.phone; r.append(a); }
            ol.append(r);
          });
          body.append(ol);
        }
      }
      if (it.kind === 'review' && it.detail) {
        acts.append(btn(openReview ? 'Hide' : 'Read', 'mini', () => { openReview = !openReview; render(ctx); }));
        if (openReview) { const rv = el('div', 'nt-review'); String(it.detail).split('\n').filter((x) => x.trim()).forEach((x) => rv.append(el('p', 'small', x))); body.append(rv); }
      }
      li.append(body, acts); ul.append(li);
    });
    if (items.length) parts.push(ul);
    box.replaceChildren(...parts);
  }
  window.HQ_NIGHT = {render};
})();
