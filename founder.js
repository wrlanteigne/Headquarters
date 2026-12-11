// Founder journey (v147 stages; v152: one concrete next action per stage, skills, business models compared, offer
// builder, conversation guide and drafts). Nothing is sent from here: drafts are copied, never mailed.
// Market facts are not built in: the model table is labelled as rules of thumb, and any market claim must come from a
// source he or Claude checked. State: settings.founder = {stage, evidence: [{stage, kind, text, date, amount?}], hours,
//   skills: [], mobile: bool|null, problem, offer: {who, problem, outcome, price, first}}.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null;
  // v157: one focus idea (a note id from Ideas) the journey works on, and research findings that carry their source
  const FO = {stage: 0, evidence: [], hours: 2, skills: [], mobile: null, problem: null, offer: {}, focus: null, research: []};
  const NEED = [10, 5, 1, 1, 3, 3, 6];
  const STAGES = [
    ['Notice problems', 'Ten problems written down that real people or businesses have.'],
    ['Talk to people who have one', 'Five conversations with people who have the problem, written up.'],
    ['Get a commitment', 'Someone commits: a deposit, a pre-order or a signed letter.'],
    ['First paying customer', 'Money received from a customer.'],
    ['Consistent revenue', 'Revenue in each of three months in a row.'],
    ['Profit and repeatability', 'Three months of profit after costs.'],
    ['Replace the job', 'Six months of profit at or above your job’s take-home.']
  ];
  const SKILLS = [['web', 'Building websites'], ['sheets', 'Spreadsheets and templates'], ['code', 'Coding / apps'], ['design', 'Design'], ['writing', 'Writing'],
    ['video', 'Video and social media'], ['lang', 'Speaking two languages'], ['sales', 'Talking to people / selling'], ['hands', 'Physical work and fixing things'], ['coach', 'Teaching or coaching']];
  // Rules of thumb, not market data. cap/diff/scale: 1 low – 3 high; speed: weeks to a first payment, roughly.
  const MODELS = [
    {id: 'local', name: 'Service for local businesses', ex: 'websites, booking set-up, photos, social posts for shops and trades', cap: 1, diff: 2, scale: 1, anywhere: 'Partly', speed: 'weeks', skills: ['web', 'design', 'sales', 'video']},
    {id: 'freelance', name: 'Freelance online work', ex: 'fixed-price jobs for clients anywhere', cap: 1, diff: 2, scale: 1, anywhere: 'Yes', speed: 'weeks–months', skills: ['web', 'code', 'design', 'writing', 'video', 'lang']},
    {id: 'digital', name: 'Digital products', ex: 'templates, guides, tools people download', cap: 1, diff: 2, scale: 3, anywhere: 'Yes', speed: 'months', skills: ['sheets', 'writing', 'design', 'code']},
    {id: 'productized', name: 'Productized service', ex: 'one service at one monthly price, done the same way each time', cap: 1, diff: 3, scale: 2, anywhere: 'Mostly', speed: 'months', skills: ['web', 'design', 'writing', 'video', 'sales']},
    {id: 'software', name: 'Software / app', ex: 'a tool people pay for monthly', cap: 1, diff: 3, scale: 3, anywhere: 'Yes', speed: 'many months', skills: ['code']},
    {id: 'physical', name: 'Local hands-on service', ex: 'snow clearing, cleaning, moving help, odd jobs', cap: 2, diff: 1, scale: 1, anywhere: 'No', speed: 'days', skills: ['hands', 'sales']},
    {id: 'content', name: 'Content and audience', ex: 'videos or posts that earn through sponsors or products', cap: 1, diff: 3, scale: 3, anywhere: 'Yes', speed: '6–18 months', skills: ['video', 'writing', 'coach']}
  ];
  const LOOK = ['Something a manager or co-worker complains about more than once', 'A job someone does by hand every week that feels slow', 'A question visitors or customers keep asking', 'Something you’d pay to have sorted for you', 'A small business with an outdated website, no online booking or unanswered reviews'];
  const ASK = ['When did this last happen? Walk me through it.', 'What do you do about it now?', 'What does it cost you: time, money, hassle?', 'Have you tried to fix it? What happened?', 'Who else deals with this?'];
  const WHERE = {local: 'Walk in or call 10 local businesses with the problem; Google Maps lists them with their websites and reviews.', freelance: 'Two places only: one freelance marketplace profile and three people you know who could refer you.',
    digital: 'Where your buyers already gather online (one community), plus a listing on one marketplace.', productized: 'The five people from your conversations first; then businesses like them.',
    software: 'The people from your conversations: ask them to try it, then to pay.', physical: 'Neighbours, community boards, local Facebook groups; people you work with.', content: 'Post where the people you talked to spend time; three posts a week, then look at what got replies.'};

  const today = () => K().ymd(new Date());
  const F = () => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === 'founder'); return Object.assign({}, FO, (s && s.value) || {}); };
  async function save(patch, msg) {
    const D = ctx.D, v = Object.assign(F(), patch), s = D.settings.find((x) => x.key === 'founder'), before = s ? s.value : null;
    if (s) s.value = v; else D.settings.push({key: 'founder', value: v});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'founder', value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); draw(); return false; }
    if (msg) ctx.toast(msg); return true;
  }
  const addEv = (stage, kind, text, extra) => save({evidence: (F().evidence || []).concat([Object.assign({stage, kind, text, date: today()}, extra || {})])}, 'Saved.');
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); ctx.toast('Copied. It’s a draft: edit it before you send it yourself.'); } catch (e) { ctx.toast('Couldn’t copy: select the text instead.'); } };
  function quick(placeholder, onAdd) {
    const f = el('div', 'fo-q'), i = el('input', 'vt-in'); i.placeholder = placeholder;
    const go = () => { const v = i.value.trim(); if (v) { onAdd(v); i.value = ''; } };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    f.append(i, btn('Add', 'btn', go)); return f;
  }
  function ranked() {
    const f = F(), sk = new Set(f.skills || []);
    return MODELS.map((m) => {
      const match = m.skills.filter((s) => sk.has(s)).length;
      let sc = match * 2 - m.diff + (/days|weeks/.test(m.speed) && !/months/.test(m.speed) ? 2 : /weeks/.test(m.speed) ? 1 : 0);
      if (f.mobile === true) sc += m.anywhere === 'Yes' ? 2 : m.anywhere === 'Mostly' ? 1 : m.anywhere === 'No' ? -3 : 0;
      return Object.assign({match, sc}, m);
    }).sort((a, b) => b.sc - a.sc);
  }
  function modelsSheet() {
    const U = window.HQ_UI, w = el('div'), R = ranked(), f = F();
    w.append(el('p', 'pw-sub', 'Rules of thumb, not market data. Low/medium/high are rough, for comparing these against each other. Fit counts the skills you ticked' + (f.mobile === true ? ' and that you may move country.' : '.')));
    const tb = el('table', 'fo-tb'), hd = el('tr');
    ['Model', 'Start-up cost', 'Difficulty', 'Can grow', 'From anywhere', 'First money', 'Fit'].forEach((x) => hd.append(el('th', '', x))); tb.append(hd);
    const L3 = ['', 'Low', 'Medium', 'High'];
    R.forEach((m, i) => { const tr = el('tr', i === 0 ? 'is-top' : ''); const n = el('td'); n.append(el('b', '', m.name), el('span', 'fo-ex', m.ex)); tr.append(n); [L3[m.cap], L3[m.diff], L3[m.scale], m.anywhere, m.speed, m.match ? m.match + ' skill' + (m.match > 1 ? 's' : '') : '–'].forEach((x) => tr.append(el('td', '', x))); tb.append(tr); });
    const sc = el('div', 'fo-tbw'); sc.append(tb); w.append(sc);
    U.sheet('Business models compared', w, {wide: true, noFocus: true, actions: []});
  }

  function nextAction(f, s, ev) {
    const c = el('div', 'panel bd-next fo-next');
    c.append(el('p', 'rv-k', 'Your next action'));
    const probs = (f.evidence || []).filter((e) => e.kind === 'observation');
    if (s === 0) {
      c.append(el('h4', 'bd-t', 'Write down ' + Math.max(1, Math.min(3, NEED[0] - ev.length)) + ' problems you notice this week'),
        el('p', 'pw-p', 'Noticing, not researching: no market reports yet. Where to look:'));
      const ul = el('ul', 'fd-sw'); LOOK.forEach((t) => ul.append(el('li', '', t))); c.append(ul);
      c.append(quick('A problem someone has (who, what)', (v) => addEv(0, 'observation', v)));
    } else if (s === 1) {
      if (!f.problem) {
        c.append(el('h4', 'bd-t', 'Pick the problem worth talking about'), el('p', 'pw-p', 'The one you saw most often, or that seemed to cost someone the most.'));
        const ch = el('div', 'fo-pl'); probs.slice(-10).forEach((p) => ch.append(btn(p.text, 'rv-p', () => save({problem: p.text}, 'Picked. Now find people who have it.')))); c.append(ch);
      } else {
        c.append(el('h4', 'bd-t', 'Talk to ' + Math.max(1, NEED[1] - ev.length) + ' more people who have it'), el('p', 'pw-p', 'Problem: ' + f.problem));
        c.append(el('span', 'pw-q', 'Ask about what already happened, never “would you buy?”'));
        const ol = el('ol', 'fd-sw'); ASK.forEach((q) => ol.append(el('li', '', q))); c.append(ol);
        const draft = 'Hi [name], I’m talking to a few people who deal with ' + f.problem.replace(/\.$/, '').toLowerCase() + '. I’m not selling anything. Could I ask you three quick questions about how you handle it now? Ten minutes, whenever suits you.';
        const d = el('p', 'fo-draft', draft); c.append(el('span', 'pw-q', 'Opening message (draft)'), d);
        const fr = el('div', 'pw-f'); fr.append(btn('Copy the draft', 'btn', () => copy(draft)), btn('Change the problem', 'link', () => save({problem: null}))); c.append(fr);
        c.append(quick('After a conversation: who, and what you learned', (v) => addEv(1, 'conversation', v)));
      }
    } else if (s === 2) {
      const o = f.offer || {};
      c.append(el('h4', 'bd-t', 'Turn it into an offer, then ask for a commitment'));
      const U = window.HQ_UI, box = el('div', 'fo-of');
      box.append(U.field('Who it’s for', 'who', 'text', o.who || ''), U.field('The problem', 'problem', 'text', o.problem || f.problem || ''), U.field('What they get', 'outcome', 'text', o.outcome || ''),
        U.field('Price (a guess is fine)', 'price', 'text', o.price || ''), U.field('The first small step they’d pay for', 'first', 'text', o.first || ''));
      c.append(box);
      const line = o.who && o.outcome ? 'For ' + o.who + ' who ' + (o.problem || 'have this problem').replace(/\.$/, '').toLowerCase() + ': ' + o.outcome + (o.price ? ', for ' + o.price : '') + '.' : '';
      if (line) {
        const ask = 'Hi [name], thanks again for talking about ' + (o.problem || f.problem || 'this').toLowerCase().replace(/\.$/, '') + '. I’m going to fix it like this: ' + o.outcome + (o.price ? ' for ' + o.price : '') + '. I’m taking the first three people now. If you want in, ' + (o.first ? o.first.toLowerCase() : 'a small deposit') + ' holds your spot.';
        c.append(el('p', 'fo-draft', line), el('span', 'pw-q', 'Asking for the commitment (draft)'), el('p', 'fo-draft', ask));
        const fr = el('div', 'pw-f'); fr.append(btn('Copy the ask', 'btn', () => copy(ask))); c.append(fr);
      }
      const fs = el('div', 'pw-f'); fs.append(btn('Save the offer', 'btn', () => save({offer: U.values(box)}, 'Offer saved.'))); c.append(fs);
      c.append(quick('Someone committed: who, and what (deposit, pre-order, letter)', (v) => addEv(2, 'commitment', v)));
    } else if (s === 3) {
      const top = ranked()[0];
      c.append(el('h4', 'bd-t', 'Get the first payment'), el('p', 'pw-p', 'Start with whoever committed. Then: ' + (WHERE[top.id] || WHERE.local)));
      c.append(quick('Payment received: from whom, and how much', (v) => { const m = /\$?\s*(\d[\d,.]*)/.exec(v); addEv(3, 'revenue', v, m ? {amount: +m[1].replace(/,/g, '')} : null); }));
    } else {
      c.append(el('h4', 'bd-t', s === 4 ? 'Make it repeat: revenue every month' : s === 5 ? 'Know your costs: profit every month' : 'Compare with your job, month by month'),
        el('p', 'pw-p', 'One line a month: what came in' + (s >= 5 ? ' and what it cost' : '') + '.'));
      c.append(quick(s >= 5 ? 'Month: revenue, costs, profit' : 'Month: revenue', (v) => addEv(s, s >= 5 ? 'profit' : 'revenue', v)));
    }
    // Commit to it: one tap puts this stage's action into today (nothing happens without the tap)
    const ACT = ['Write down one problem I noticed', 'Have one conversation about ' + (f.problem || 'the problem').toLowerCase().slice(0, 50), 'Ask one person for a commitment', 'Ask for the first payment', 'Log this month’s revenue', 'Log this month’s costs and profit', 'Compare this month with the job'][s];
    if (window.HQ_LIFE && window.HQ_LIFE.addToToday) { const cr = el('div', 'pw-f'); cr.append(btn('Make it today’s commitment: ' + ACT.toLowerCase(), 'pw-act', () => window.HQ_LIFE.addToToday('Founder · ' + ACT, 'founder'))); c.append(cr); }
    if (ev.length) { const ul = el('ul', 'fd-sw'); ev.slice(-4).forEach((e) => ul.append(el('li', '', e.date + ' · ' + e.text))); c.append(el('span', 'pw-q', ev.length + ' of ' + NEED[s] + ' so far'), ul); }
    if (ev.length >= NEED[s] && s < STAGES.length - 1) { const f2 = el('div', 'pw-f'); f2.append(btn('The evidence is there: next stage', 'btn primary', () => save({stage: s + 1}, 'Stage ' + (s + 2) + ': ' + STAGES[s + 1][0] + '.'))); c.append(f2); }
    return c;
  }

  // The idea the journey is working on: one at a time, so Ideas and the stages never disagree
  const focusNote = () => { const f = F(); return f.focus ? ((ctx.D.notes || []).find((n) => n.id === f.focus) || null) : null; };
  function focusIdea(n) {
    const f = F(), was = focusNote();
    save({focus: n.id, problem: f.problem || n.text}, 'Focus: ' + n.text.slice(0, 50) + '. The journey now works on this one.');
    if (window.HQ_EXTRAS && window.HQ_EXTRAS.ideaStatus) { window.HQ_EXTRAS.ideaStatus(n, 'testing'); if (was && was.id !== n.id && was.status === 'testing') window.HQ_EXTRAS.ideaStatus(was, 'exploring'); }
  }
  // Independent income against the job: last 30 days of revenue logged here vs the job's usual take-home a month (estimate)
  function independence() {
    const f = F(), since = K().ymd(new Date(Date.now() - 30 * 864e5));
    const rev = (f.evidence || []).filter((e) => (e.kind === 'revenue' || e.kind === 'profit') && e.date >= since).reduce((t, e) => t + (+e.amount || 0), 0);
    let job = null; try { const C = K().compute(ctx.D); job = C && C.typical ? Math.round(C.typical * 26 / 12) : null; } catch (e) { job = null; }
    const w = el('div', 'fo-ind');
    const bar = el('i', 'fo-bar'); const fill = el('b'); fill.style.width = (job ? Math.min(100, Math.round(rev / job * 100)) : 0) + '%'; bar.append(fill);
    w.append(el('span', 'lo-meta', 'Independent income, last 30 days'), el('b', 'fo-amt', '$' + Math.round(rev).toLocaleString('en-CA')), bar,
      el('span', 'lo-meta', job ? 'Your job brings about $' + job.toLocaleString('en-CA') + ' a month (estimate). Replacing it is stage 7.' : 'Log payments with an amount to see this grow.'));
    return w;
  }
  function research(f) {
    const box = el('div', 'fo-res'), R = f.research || [];
    box.append(el('span', 'pw-q', 'What you’ve checked (market research)'));
    if (R.length) { const ul = el('ul', 'fo-rl'); R.slice(-5).forEach((r) => { const li = el('li'); li.append(el('span', '', r.text)); if (r.url) { const a = el('a', 'link', 'source'); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; li.append(a); } else li.append(el('span', 'ex-check', 'unverified')); ul.append(li); }); box.append(ul); }
    const row = el('div', 'fo-q'), t = el('input', 'vt-in'), u = el('input', 'vt-in'); t.placeholder = 'A fact you found (competitors, prices, demand)'; u.placeholder = 'https:// link to where it says so'; u.type = 'url';
    row.append(t, u, btn('Add', 'btn', () => { const v = t.value.trim(); if (!v) return; const url = /^https:\/\/\S+$/.test(u.value.trim()) ? u.value.trim() : null; save({research: R.concat([{text: v, url, date: today()}])}, url ? 'Saved with its source.' : 'Saved as unverified: add a link when you have one.'); }));
    box.append(row, el('p', 'lo-meta', 'A finding with a link counts as checked. Research doesn’t move a stage: conversations and payments do.'));
    return box;
  }
  function panel() {
    const w = el('section', 'pw-sec fo'), f = F(), s = Math.min(f.stage || 0, STAGES.length - 1), ev = (f.evidence || []).filter((e) => e.stage === s);
    const h = el('div', 'pw-h'); h.append(el('h3', 'pw-h3', 'Founder journey'), btn('Compare business models', 'link pw-hl', modelsSheet)); w.append(h);
    const ol = el('ol', 'fo-st');
    STAGES.forEach(([name], i) => { const li = el('li', i < s ? 'is-done' : i === s ? 'is-now' : ''); li.append(el('i', 'pw-dot'), el('span', '', (i + 1) + '. ' + name)); ol.append(li); });
    w.append(ol);
    // Stalled: no evidence for two weeks at an early stage means more doing, not more planning
    const lastEv = (f.evidence || []).map((e) => e.date).sort().pop();
    if (s <= 2 && lastEv && (Date.now() - K().parse(lastEv)) / 864e5 >= 14) w.append(el('p', 'ex-check', 'Nothing new in two weeks. Skip the research: one conversation or one written-down problem this week is the whole job.'));
    const fn = focusNote();
    w.append(el('p', 'fo-focus', fn ? 'Working on: ' + fn.text : 'No focus idea yet. In the list below, tap “Focus” on the idea worth testing, or start by noticing problems.'));
    w.append(independence());
    w.append(nextAction(f, s, ev));
    if (s >= 1 && s <= 3) w.append(research(f));
    // Skills and fit, small and below the action
    const sk = el('div', 'fo-sk'); sk.append(el('span', 'pw-q', 'Skills you could sell (tap what’s true)'));
    const ch = el('div', 'pw-chips'); const mine = new Set(f.skills || []);
    SKILLS.forEach(([id, l]) => { const b = btn(l, 'pw-chip', () => { mine.has(id) ? mine.delete(id) : mine.add(id); save({skills: [...mine]}); }); b.setAttribute('aria-pressed', String(mine.has(id))); ch.append(b); });
    sk.append(ch);
    const mv = el('div', 'pw-chips'); [[true, 'I may move country within a year'], [false, 'Staying put']].forEach(([v, l]) => { const b = btn(l, 'pw-chip', () => save({mobile: f.mobile === v ? null : v})); b.setAttribute('aria-pressed', String(f.mobile === v)); mv.append(b); });
    sk.append(mv);
    if (mine.size) { const top = ranked()[0]; sk.append(el('p', 'pw-p', 'Best fit for you now: ' + top.name.toLowerCase() + ' (' + top.ex + '). ' + (top.match ? 'Uses ' + top.match + ' of your skills' : 'Low barrier') + ', first money in ' + top.speed + (f.mobile === true ? ', ' + (top.anywhere === 'Yes' ? 'works from anywhere' : 'mostly portable') : '') + '. It’s a starting direction; the conversations decide.')); }
    w.append(sk);
    w.append(el('p', 'pw-sub', 'Founder time: up to ' + (f.hours || 2) + ' hours a week while Economics is behind. Drafts are copied, never sent from HQ.'));
    return w;
  }
  function draw() { if (window.HQ_EXTRAS && window.HQ_EXTRAS.ideas) window.HQ_EXTRAS.ideas(); }
  window.HQ_FOUNDER = {render(c) { ctx = c; }, panel: () => (ctx ? panel() : el('div')), focusIdea: (n) => focusIdea(n), focusId: () => (ctx ? F().focus : null)};
})();
