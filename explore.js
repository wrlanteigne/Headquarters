// Life beyond work (Project William Phase C, v147): things to do in Whistler (checked against their own sites on
// Dec 11, 2026, each with its source and what still needs checking), an experience journal, "Instead of scrolling"
// (something real to do for the minutes you have), and the Founder journey (seven stages that only move on evidence).
// State: settings.explore = {log: [{id, name, date, enjoyed, again, connected, note}]},
//        settings.founder = {stage, evidence: [{stage, kind, text, date}], hours}.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null;

  // Checked Dec 11, 2026. "check" = what the source didn't confirm for this winter.
  const PLACES = [
    {id: 'adultsports', name: 'Adult drop-in sports', what: 'Soccer, volleyball, badminton, pickleball and basketball. Staff set up and bring the equipment; adults 18+.', when: 'November to April; registration opens 72 hours before each session', where: 'Myrtle Philip Community School (basketball elsewhere)', cost: 'Drop-in fee', social: 3, src: 'https://www.whistler.ca/culture-recreation/activities-classes-schedules/adult-sports/', check: 'The weekly times: see the schedule on that page.', days: ['off', 'late', 'shiftAM']},
    {id: 'weRun', name: 'We Run Whistler', what: 'A free weekly group run, all paces, no sign-up. Locals and visitors.', when: 'Tuesdays 5:55 pm, all year', where: 'Changes each week: posted Mondays in their Facebook group', cost: 'Free', social: 3, src: 'https://www.whistler.com/blog/post/2013/09/17/a-first-timers-guide-to-whistler-trail-running/', check: 'That it still runs this winter: look at the Facebook group first.', days: ['off', 'late', 'shiftAM']},
    {id: 'trivia', name: 'Trivia at Tapley’s', what: '“Let’s Get Quizzical” pub trivia. You can ask to join a table.', when: 'Wednesdays 9 pm', where: 'Tapley’s Neighbourhood Pub, Village', cost: 'Free to play', social: 3, src: 'https://gibbonswhistler.com/venue/tapleys-neighbourhood-pub/', check: '', days: ['off', 'late', 'shiftAM']},
    {id: 'core', name: 'Bouldering at The Core', what: 'Indoor climbing gym with a bouldering zone (no ropes, no partner needed) and intro lessons.', when: 'Open daily into the evening', where: '4010 Whistler Way, Village (underground, by the conference centre)', cost: 'Drop-in fee (a reviewer paid about $18)', social: 2, src: 'https://www.whistler.com/directory/profile/779', check: 'Today’s price and lesson times.', days: ['off', 'late', 'shiftAM', 'shiftPM']},
    {id: 'lostlake', name: 'Cross-country skiing at Lost Lake', what: 'Nordic trails a short walk from the Village, with rentals and lessons at the PassivHaus, and night skiing.', when: 'Mid-December to late March; night skiing 3–8 pm', where: 'Lost Lake Park, from the Village Day Lots', cost: 'Day ticket plus rental', social: 1, src: 'https://www.whistler.com/activities/nordic-skiing/lost-lake-park/', check: 'Opening day depends on snow.', days: ['off', 'late', 'shiftAM']},
    {id: 'wop', name: 'Whistler Olympic Park', what: 'The 2010 Olympic Nordic venue: over 55 km of trails, snowshoeing, biathlon to try.', when: 'Nov 27, 2026 to Apr 4, 2027', where: 'Callaghan Valley, about 30 minutes south', cost: 'Day ticket', social: 1, src: 'https://www.whistlerolympicpark.com/whistler-olympic-park/tickets-passes', check: 'You need a ride: 30 minutes by car.', days: ['off']},
    {id: 'host', name: 'Village Host volunteering', what: 'Help visitors in the Village. A steady way to meet locals; volunteers get a six-month Meadow Park pass.', when: 'Shifts you choose', where: 'Apply at the Village Host Office, Maury Young Arts Centre', cost: 'Free', social: 3, src: 'https://Whistler.ca/municipal-gov/careers/volunteer', check: 'Whether they are taking volunteers this winter: call 604-935-8478.', days: ['off', 'late']},
    {id: 'arts', name: 'Arts Whistler volunteering', what: 'One-off volunteer shifts at events. Sign up for the monthly volunteer newsletter and pick what fits.', when: 'Monthly list', where: 'Events around the Village', cost: 'Free', social: 3, src: 'https://www.artswhistler.com/connect/be-an-arts-champ/volunteer', check: '', days: ['off', 'late']},
    {id: 'ski', name: 'Ski or ride the mountain', what: 'Going with someone, or joining a group lesson, turns a ski day into meeting people.', when: 'All winter', where: 'Whistler Blackcomb', cost: 'Lift ticket or pass', social: 1, src: '', check: '', days: ['off', 'late']}
  ];
  // Instead of scrolling: real things by the minutes you have. Kept short on purpose.
  const INSTEAD = {
    10: ['Mobility, 10 minutes (Life › Training)', 'Walk outside without the phone, once round the block', 'Pack tomorrow’s food', 'Text a friend back properly', 'Tidy one surface'],
    30: ['Economics: one small task', 'A run, 20 minutes', 'Cook something from Food › Recipes (quick)', 'Call or message someone close (check their time zone first)', 'Read 20 pages of a book'],
    120: ['Batch-cook one recipe for the week', 'An Economics block, two sessions with a break', 'Bouldering at The Core', 'A drop-in sport tonight (whistler.ca/adultsports)', 'Lost Lake: cross-country ski or snowshoe']
  };
  const STAGES = [
    ['Skills and opportunities', 'List what you can do and problems you notice around you.', 'Ten problems written down that real people or businesses have.'],
    ['A real customer problem', 'Talk to people who have the problem. No pitching.', 'Five conversations with people who have the problem, written up.'],
    ['Validate one opportunity', 'Ask for a commitment before building much.', 'Someone commits: a deposit, a pre-order or a signed letter.'],
    ['First paying customers', 'Deliver, even by hand.', 'Money received from a customer.'],
    ['Consistent revenue', 'Make it repeat.', 'Revenue in each of three months in a row.'],
    ['Profit and repeatability', 'Know what each sale costs you.', 'Three months of profit after costs.'],
    ['Replace the job', 'Only when the numbers say so.', 'Six months of profit at or above your job’s take-home.']
  ];

  const today = () => K().ymd(new Date());
  const st = (key, def) => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === key); return Object.assign({}, def, (s && s.value) || {}); };
  async function save(key, def, patch, msg) {
    const D = ctx.D, v = Object.assign(st(key, def), patch), s = D.settings.find((x) => x.key === key), before = s ? s.value : null;
    if (s) s.value = v; else D.settings.push({key, value: v});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key, value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); draw(); return false; }
    if (msg) ctx.toast(msg); return true;
  }
  const EX = {log: []}, FO = {stage: 0, evidence: [], hours: 2};

  // ---------- Instead of scrolling ----------
  function insteadSheet() {
    const U = window.HQ_UI, w = el('div', 'pw-sheet');
    w.append(el('p', 'pw-sub', 'How long do you have?'));
    const holder = el('div');
    const show = (m) => {
      const ul = el('ul', 'ex-ins');
      INSTEAD[m].forEach((t) => { const li = el('li'); li.append(el('span', '', t)); ul.append(li); });
      holder.replaceChildren(ul, el('p', 'pw-sub', 'Pick one and put the phone in another room for that long. That’s the whole trick.'));
      ch.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.m === m)));
    };
    const ch = el('div', 'pw-chips'); [[10, '10 minutes'], [30, '30 minutes'], [120, 'An hour or two']].forEach(([m, l]) => { const b = btn(l, 'pw-chip', () => show(m)); b.dataset.m = m; ch.append(b); });
    w.append(ch, holder); show(30);
    U.sheet('Instead of scrolling', w, {noFocus: true, actions: []});
  }

  // ---------- experiences ----------
  function logSheet(p) {
    const U = window.HQ_UI, w = el('div', 'pw-sheet'), d = {enjoyed: null, again: null, connected: null};
    const row = (q, key, opts) => { w.append(el('p', 'pw-q', q)); const h = el('div'); w.append(h); const paint = () => h.replaceChildren((() => { const c = el('div', 'pw-chips'); opts.forEach(([v, l]) => { const b = btn(l, 'pw-chip', () => { d[key] = d[key] === v ? null : v; paint(); }); b.setAttribute('aria-pressed', String(d[key] === v)); c.append(b); }); return c; })()); paint(); };
    if (!p) w.append(U.field('What did you do?', 'name', 'text', ''));
    row('Did you enjoy it?', 'enjoyed', [[1, 'Not really'], [2, 'It was okay'], [3, 'Yes'], [4, 'Loved it']]);
    row('Would you do it again?', 'again', [[true, 'Yes'], [false, 'No']]);
    row('Did you feel more connected to people?', 'connected', [[true, 'Yes'], [false, 'No'], ['na', 'Went alone, on purpose']]);
    w.append(U.field('A line about it (optional)', 'note', 'text', ''));
    let sh; sh = U.sheet(p ? p.name : 'Log something you did', w, {actions: [btn('Save', 'btn primary', () => {
      const v = U.values(w), name = p ? p.name : v.name; if (!name) return; sh.close();
      const L = st('explore', EX).log || [];
      save('explore', EX, {log: L.concat([{id: p ? p.id : 'own', name, date: today(), enjoyed: d.enjoyed, again: d.again, connected: d.connected, note: v.note || null}])}, 'Saved. One experience this week counts.');
    })]});
  }
  function experiences() {
    const w = el('section', 'pw-sec ex'), L = st('explore', EX).log || [];
    const h = el('div', 'pw-h'); h.append(el('h3', 'pw-h3', 'Things to do'), btn('Log something you did', 'link pw-hl', () => logSheet(null))); w.append(h);
    const wk = K().weekCounts([], today()).from, thisWeek = L.filter((x) => x.date >= wk).length;
    w.append(el('p', 'pw-p', thisWeek ? thisWeek + (thisWeek === 1 ? ' experience' : ' experiences') + ' this week. Aim: one or two, not more.' : 'Nothing logged this week yet. One or two a week is the aim, not more.'));
    // Suggest two you haven't tried (or liked), that fit the coming days; recurring social ones first
    const tried = new Set(L.map((x) => x.id)), liked = new Set(L.filter((x) => x.again === true).map((x) => x.id)), no = new Set(L.filter((x) => x.again === false).map((x) => x.id));
    const pick = PLACES.filter((p) => !no.has(p.id)).sort((a, b) => (liked.has(b.id) - liked.has(a.id)) || (tried.has(a.id) - tried.has(b.id)) || (b.social - a.social)).slice(0, 2);
    const g = el('div', 'ex-grid');
    pick.concat(PLACES.filter((p) => !pick.includes(p) && !no.has(p.id))).forEach((p, i) => {
      const c = el('div', 'ex-card' + (i < 2 ? ' is-pick' : ''));
      c.append(el('div', 'fd-cn', p.name), el('p', 'pw-sub', p.what), el('p', 'ex-meta', p.when + ' · ' + p.where + ' · ' + p.cost));
      if (p.check) c.append(el('p', 'ex-check', 'Check first: ' + p.check));
      const f = el('div', 'ex-f'); if (p.src) { const a = el('a', 'link', 'Source'); a.href = p.src; a.target = '_blank'; a.rel = 'noopener'; f.append(a); } f.append(btn(tried.has(p.id) ? 'Did it again' : 'I did this', 'btn', () => logSheet(p))); c.append(f);
      g.append(c);
    });
    w.append(g);
    w.append(el('p', 'pw-sub', 'Checked against their own sites on Dec 11, 2026. Times change: use the source link before you go.'));
    if (L.length) {
      const ul = el('ul', 'nt-list');
      L.slice(-6).reverse().forEach((x) => { const li = el('li'); li.append(el('span', 'nt-t', K().parse(x.date).toLocaleDateString('en-CA', {month: 'short', day: 'numeric'})), el('span', 'nt-n', x.name + (x.note ? ' · ' + x.note : '')), el('span', 'nt-s', [x.enjoyed ? ['', 'meh', 'okay', 'liked', 'loved'][x.enjoyed] : '', x.again === true ? 'again' : x.again === false ? 'not again' : '', x.connected === true ? 'connected' : ''].filter(Boolean).join(' · '))); ul.append(li); });
      w.append(el('span', 'pw-q', 'Your journal'), ul);
    }
    return w;
  }

  // ---------- Founder journey ----------
  function evidenceSheet(stage) {
    const U = window.HQ_UI, w = el('div');
    w.append(el('p', 'pw-sub', 'What counts at this stage: ' + STAGES[stage][2] + ' Research and planning alone don’t count.'));
    w.append(U.field('What happened', 'text', 'textarea', '', {rows: 3}), U.field('Kind', 'kind', 'select', null, {options: [['observation', 'A problem I noticed'], ['conversation', 'A conversation with someone who has it'], ['commitment', 'A commitment (deposit, pre-order, letter)'], ['revenue', 'Money received'], ['profit', 'A month in profit']]}));
    let sh; sh = U.sheet('Add evidence', w, {actions: [btn('Save', 'btn primary', () => {
      const v = U.values(w); if (!v.text) return; sh.close();
      const F = st('founder', FO);
      save('founder', FO, {evidence: (F.evidence || []).concat([{stage, kind: v.kind, text: v.text, date: today()}])}, 'Evidence saved.');
    })]});
  }
  function founder() {
    const w = el('section', 'pw-sec fo'), F = st('founder', FO), s = Math.min(F.stage || 0, STAGES.length - 1), ev = (F.evidence || []).filter((e) => e.stage === s);
    const h = el('div', 'pw-h'); h.append(el('h3', 'pw-h3', 'Founder journey')); w.append(h);
    const ol = el('ol', 'fo-st');
    STAGES.forEach(([name], i) => { const li = el('li', i < s ? 'is-done' : i === s ? 'is-now' : ''); li.append(el('i', 'pw-dot'), el('span', '', (i + 1) + '. ' + name)); ol.append(li); });
    w.append(ol);
    const c = el('div', 'panel bd-next');
    c.append(el('h4', 'bd-t', 'Stage ' + (s + 1) + ': ' + STAGES[s][0]), el('p', 'pw-p', STAGES[s][1]), el('p', 'pw-sub', 'Moves on when: ' + STAGES[s][2] + ' You have ' + ev.length + ' piece' + (ev.length === 1 ? '' : 's') + ' of evidence here.'));
    if (ev.length) { const ul = el('ul', 'fd-sw'); ev.slice(-4).forEach((e) => ul.append(el('li', '', e.date + ' · ' + e.text))); c.append(ul); }
    const f = el('div', 'pw-f'); f.append(btn('Add evidence', 'btn primary', () => evidenceSheet(s)));
    if (ev.length) f.append(btn('The evidence is there: next stage', 'btn', () => save('founder', FO, {stage: s + 1}, 'Stage ' + (s + 2) + ': ' + STAGES[Math.min(s + 1, STAGES.length - 1)][0] + '.')));
    c.append(f); w.append(c);
    w.append(el('p', 'pw-sub', 'Founder time: up to ' + (F.hours || 2) + ' hours a week while Economics is behind. Ideas live in Ideas; this tracks what actually happened.'));
    return w;
  }

  function draw() { if (window.HQ_LIFE && window.HQ_LIFE.redraw) window.HQ_LIFE.redraw(); }
  window.HQ_EXPLORE = {
    render(c) { ctx = c; },
    panels: () => (ctx ? [experiences(), founder()] : []),
    instead: insteadSheet, places: PLACES
  };
})();
