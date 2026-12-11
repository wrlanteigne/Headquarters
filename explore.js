// Life beyond work (v147, smarter in v152): things to do in Whistler, picked for the coming week by calc.pickExperiences()
// (shifts, time of day, energy, with people or alone, cost, today's Environment Canada forecast, what he enjoyed),
// an experience journal, and "Instead of scrolling". The Founder journey moved to founder.js in v152.
// State: settings.explore = {log: [{id, name, date, enjoyed, again, connected, note}]}. "With people / alone" and energy
// are chosen per visit and kept in memory only.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null, want = 'any', energy = null, showAll = false, wx = null, wxAsked = false;

  // Each checked against its own site on the date in `ok`. `check` says what wasn't confirmed for this winter.
  const PLACES = [
    {id: 'weRun', name: 'We Run Whistler', what: 'A free weekly group run, all paces, no sign-up. Locals and visitors.', where: 'Changes weekly: posted Mondays in their Facebook group', cost: 0, social: 3, rec: true, energy: 2, outdoor: true, tags: ['running', 'group'],
      slots: [{dow: [2], at: '17:55', min: 60}], when: 'Tuesdays 5:55 pm, all year', src: 'https://www.whistler.com/blog/post/2013/09/17/a-first-timers-guide-to-whistler-trail-running/', check: 'That it still runs this winter: look at the Facebook group first.', ok: '2026-12-11'},
    {id: 'trivia', name: 'Trivia at Tapley’s', what: '“Let’s Get Quizzical” pub trivia. You can ask to join a table.', where: 'Tapley’s Neighbourhood Pub, Village', cost: 0, social: 3, rec: true, energy: 1, tags: ['games', 'group'],
      slots: [{dow: [3], at: '21:00', min: 120}], when: 'Wednesdays 9 pm', src: 'https://gibbonswhistler.com/venue/tapleys-neighbourhood-pub/', check: '', ok: '2026-12-11'},
    {id: 'adultsports', name: 'Adult drop-in sports', what: 'Soccer, volleyball, badminton, pickleball and basketball. Staff set up and bring the equipment; adults 18+.', where: 'Myrtle Philip Community School (basketball elsewhere)', cost: 1, social: 3, rec: true, energy: 3, tags: ['sport', 'group'],
      when: 'November to April; registration opens 72 hours before each session', src: 'https://www.whistler.ca/culture-recreation/activities-classes-schedules/adult-sports/', check: 'The weekly times: see the schedule on that page.', ok: '2026-12-11'},
    {id: 'core', name: 'Bouldering at The Core', what: 'Indoor climbing gym with a bouldering zone (no ropes, no partner needed) and intro lessons.', where: '4010 Whistler Way, Village', cost: 1, social: 2, rec: false, energy: 2, tags: ['climbing', 'indoor'],
      window: {from: 16 * 60, to: 21 * 60, min: 90}, when: 'Open daily into the evening', src: 'https://www.whistler.com/directory/profile/779', check: 'Today’s hours, price and lesson times.', ok: '2026-12-11'},
    {id: 'lostlake', name: 'Cross-country skiing at Lost Lake', what: 'Nordic trails a short walk from the Village, with rentals and lessons at the PassivHaus, and night skiing.', where: 'Lost Lake Park, from the Village Day Lots', cost: 1, social: 1, rec: false, energy: 2, outdoor: true, tags: ['nordic', 'outdoors'],
      window: {from: 8 * 60, to: 20 * 60, min: 90}, season: ['2026-12-15', '2027-03-28'], when: '8 am–8 pm, night skiing 3–8 pm, mid-December to late March', src: 'https://www.whistler.com/activities/nordic-skiing/lost-lake-park/', check: 'Opening day depends on snow.', ok: '2026-12-11'},
    {id: 'wop', name: 'Whistler Olympic Park', what: 'The 2010 Olympic Nordic venue: over 55 km of trails, snowshoeing, biathlon to try.', where: 'Callaghan Valley, about 30 minutes south', cost: 1, social: 1, rec: false, energy: 3, outdoor: true, far: true, tags: ['nordic', 'outdoors'],
      window: {from: 9 * 60, to: 16 * 60, min: 240}, season: ['2026-11-27', '2027-04-04'], when: 'Nov 27, 2026 to Apr 4, 2027', src: 'https://www.whistlerolympicpark.com/whistler-olympic-park/tickets-passes', check: 'Day hours, and a ride: 30 minutes by car.', ok: '2026-12-11'},
    {id: 'host', name: 'Village Host volunteering', what: 'Help visitors in the Village. A steady way to meet locals; volunteers get a six-month Meadow Park pass.', where: 'Apply at the Village Host Office, Maury Young Arts Centre', cost: 0, social: 3, rec: true, energy: 1, tags: ['volunteering', 'group'],
      window: {from: 9 * 60, to: 17 * 60, min: 20}, when: 'Apply first (20 minutes); then shifts you choose', src: 'https://Whistler.ca/municipal-gov/careers/volunteer', check: 'Whether they’re taking volunteers this winter: call 604-935-8478.', ok: '2026-12-11'},
    {id: 'arts', name: 'Arts Whistler volunteering', what: 'One-off volunteer shifts at events. Sign up for the monthly volunteer newsletter and pick what fits.', where: 'Events around the Village', cost: 0, social: 3, rec: true, energy: 1, tags: ['volunteering', 'group'],
      window: {from: 9 * 60, to: 21 * 60, min: 10}, when: 'Sign up once (5 minutes); a monthly list after that', src: 'https://www.artswhistler.com/connect/be-an-arts-champ/volunteer', check: '', ok: '2026-12-11'},
    {id: 'ski', name: 'Ski or ride the mountain', what: 'Going with someone, or joining a group lesson, turns a ski day into meeting people.', where: 'Whistler Blackcomb', cost: 1, social: 1, rec: false, energy: 3, outdoor: true, tags: ['skiing', 'outdoors'],
      window: {from: 8 * 60 + 30, to: 15 * 60 + 30, min: 180}, when: 'All winter', src: '', check: 'Lift hours and conditions on the day.', ok: ''}
  ];
  const INSTEAD = {
    10: ['Mobility, 10 minutes (Life › Training)', 'Walk outside without the phone, once round the block', 'Pack tomorrow’s food', 'Text a friend back properly', 'Tidy one surface'],
    30: ['Economics: one small task', 'A run, 20 minutes', 'Cook something from Food › Recipes (quick)', 'Call or message someone close (check their time zone first)', 'Read 20 pages of a book'],
    120: ['Batch-cook one recipe for the week', 'An Economics block, two sessions with a break', 'Bouldering at The Core', 'A drop-in sport tonight (whistler.ca/adultsports)', 'Lost Lake: cross-country ski or snowshoe']
  };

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
  const EX = {log: []};
  const commute = () => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === 'profile'); const f = s && Array.isArray(s.value) && s.value.find((x) => x.id === 'commute'); const m = f && /(\d+)/.exec(f.v); return m ? +m[1] : 0; };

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

  // ---------- journal ----------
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

  // ---------- weather: Environment Canada through the Today card's loader, today only ----------
  function weather() {
    if (wxAsked || !window.HQ_DECK || !window.HQ_DECK.loadWeather) return;
    wxAsked = true;
    window.HQ_DECK.loadWeather().then((w) => { wx = w; if (w) draw(); }).catch(() => {});
  }
  function wxBad() {
    if (!wx) return {};
    const p = (wx.per || [])[0], txt = (p && p.sum) || wx.cond || '';
    return wx.warn || /rain|freezing|storm|heavy/i.test(txt) ? {[today()]: (wx.warn || txt).toLowerCase()} : {};
  }

  function card(p, extra) {
    const c = el('div', 'ex-card' + (extra ? ' is-pick' : ''));
    if (extra) c.append(el('p', 'ex-when', extra.label));
    c.append(el('div', 'fd-cn', p.name), el('p', 'pw-sub', p.what), el('p', 'ex-meta', p.when + ' · ' + p.where + ' · ' + (p.cost ? 'Costs money' : 'Free')));
    if (extra && extra.why.length) c.append(el('p', 'ex-why', extra.why.join(' · ')));
    if (p.check) c.append(el('p', 'ex-check', 'Check first: ' + p.check));
    const age = p.ok ? Math.round((Date.now() - K().parse(p.ok)) / 864e5) : null;
    c.append(el('p', 'ex-ok', p.ok ? 'Verified ' + K().parse(p.ok).toLocaleDateString('en-CA', {month: 'short', day: 'numeric', year: 'numeric'}) + (age > 90 ? ': may be out of date' : '') : 'Not checked against a source'));
    const f = el('div', 'ex-f'); if (p.src) { const a = el('a', 'link', 'Source'); a.href = p.src; a.target = '_blank'; a.rel = 'noopener'; f.append(a); }
    const tried = (st('explore', EX).log || []).some((x) => x.id === p.id);
    if (extra && extra.date && extra.at && window.HQ_CAL) f.append(btn('Add to calendar', 'btn', () => {
      const m = /(\d{1,2}):(\d{2}) (am|pm)/.exec(extra.at); if (!m) return; const d = K().parse(extra.date); d.setHours((+m[1] % 12) + (m[3] === 'pm' ? 12 : 0), +m[2], 0, 0);
      const mins = (p.slots && p.slots[0] && p.slots[0].min) || (p.window && p.window.min) || 60;
      window.HQ_CAL.newEvent({start: d, end: new Date(d.getTime() + mins * 60000), title: p.name});
    }));
    f.append(btn(tried ? 'Did it again' : 'I did this', 'btn', () => logSheet(p))); c.append(f);
    return c;
  }
  function experiences() {
    weather();
    const w = el('section', 'pw-sec ex'), L = st('explore', EX).log || [];
    const h = el('div', 'pw-h'); h.append(el('h3', 'pw-h3', 'Things to do'), btn('Log something you did', 'link pw-hl', () => logSheet(null))); w.append(h);
    const wk = K().weekCounts([], today()).from, thisWeek = L.filter((x) => x.date >= wk).length;
    w.append(el('p', 'pw-p', (thisWeek ? thisWeek + (thisWeek === 1 ? ' experience' : ' experiences') + ' this week.' : 'Nothing logged this week yet.') + ' One or two a week is the aim; going back to the same thing is how people stop being strangers.'));
    const ctl = el('div', 'ex-ctl');
    const chipRow = (opts, cur, setv) => { const c = el('div', 'pw-chips'); opts.forEach(([v, l]) => { const b = btn(l, 'pw-chip', () => { setv(v); draw(); }); b.setAttribute('aria-pressed', String(cur === v)); c.append(b); }); return c; };
    ctl.append(chipRow([['social', 'With people'], ['solo', 'On my own'], ['any', 'Either']], want, (v) => { want = v; }),
      chipRow([[1, 'Low energy'], [3, 'Some'], [5, 'Lots']], energy, (v) => { energy = energy === v ? null : v; }));
    w.append(ctl);
    if (wx) w.append(el('p', 'ex-wx', 'Whistler now: ' + Math.round(wx.t) + '°, ' + (wx.cond || '').toLowerCase() + ((wx.per || [])[0] && wx.per[0].sum ? ' · ' + wx.per[0].name + ': ' + wx.per[0].sum.toLowerCase() : '') + ' (' + wx.src + (wx.at ? ', ' + wx.at : '') + ')'));
    const now = new Date();
    // No energy picked: use last night's check-in, if there is one (v157)
    const yd = (ctx.D.days || []).find((d) => d.date === K().ymd(new Date(Date.now() - 864e5)));
    const en = energy != null ? energy : yd && yd.energy != null ? +yd.energy : null;
    if (energy == null && en != null) w.append(el('p', 'lo-meta', 'Using last night’s energy (' + en + ' of 5). Pick above to change it.'));
    const R = K().pickExperiences({places: PLACES, log: L, today: today(), nowMin: now.getHours() * 60 + now.getMinutes(), days: 7, want, energy: en,
      shifts: ctx.D.shifts || [], commute: commute(), budget: false, wxBad: wxBad(), limit: 3});
    const g = el('div', 'ex-grid');
    R.picks.forEach((x) => {
      const p = PLACES.find((q) => q.id === x.id), d = K().parse(x.date);
      const dl = x.date === today() ? 'Today' : K().daysUntil(x.date) === 1 ? 'Tomorrow' : d.toLocaleDateString('en-CA', {weekday: 'long'});
      g.append(card(p, {label: dl + (x.at ? (x.exact ? ' · ' : ' · from ') + x.at : ' · check times'), why: x.why, date: x.date, at: x.at}));
    });
    w.append(el('span', 'pw-q', R.picks.length ? 'Fits your week' : 'Nothing fits around your shifts this week'), g);
    if (R.interests.length && L.length >= 3) w.append(el('p', 'pw-sub', 'What you’ve enjoyed so far: ' + R.interests.slice(0, 4).map((i) => i.tag + ' ' + i.avg + '/4').join(' · ') + '. Picks lean towards these.'));
    w.append(btn(showAll ? 'Hide the full list' : 'Everything in the list (' + PLACES.length + ')', 'link', () => { showAll = !showAll; draw(); }));
    if (showAll) { const all = el('div', 'ex-grid'); PLACES.forEach((p) => all.append(card(p, null))); w.append(all); }
    w.append(el('p', 'pw-sub', 'Times change: open the source before you go. HQ can’t read these sites by itself; each one shows when it was last checked.'));
    if (L.length) {
      const ul = el('ul', 'nt-list');
      L.slice(-6).reverse().forEach((x) => { const li = el('li'); li.append(el('span', 'nt-t', K().parse(x.date).toLocaleDateString('en-CA', {month: 'short', day: 'numeric'})), el('span', 'nt-n', x.name + (x.note ? ' · ' + x.note : '')), el('span', 'nt-s', [x.enjoyed ? ['', 'meh', 'okay', 'liked', 'loved'][x.enjoyed] : '', x.again === true ? 'again' : x.again === false ? 'not again' : '', x.connected === true ? 'connected' : ''].filter(Boolean).join(' · '))); ul.append(li); });
      w.append(el('span', 'pw-q', 'Your journal'), ul);
    }
    return w;
  }

  function draw() { if (window.HQ_LIFE && window.HQ_LIFE.redraw) window.HQ_LIFE.redraw(); }
  window.HQ_EXPLORE = {
    render(c) { ctx = c; },
    panels: () => (ctx ? [experiences()] : []),
    instead: insteadSheet, places: PLACES
  };
})();
