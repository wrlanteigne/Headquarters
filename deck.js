// Command deck on Today: goal rings, live countdown, Whistler weather, animated background,
// typed greeting, count-up numbers and tilt-on-hover tiles. All motion follows Settings → Animations.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const moving = () => !document.body.classList.contains('no-motion') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = (n) => '$' + Math.round(+n || 0).toLocaleString('en-CA');
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const pad = (n) => String(n).padStart(2, '0');

  // ---------- Count-up ----------
  function countUp(node, to, fmt, ms) {
    fmt = fmt || ((v) => Math.round(v).toLocaleString('en-CA'));
    const from = +node.dataset.cu || 0; node.dataset.cu = to;
    if (!moving() || from === to) { node.textContent = fmt(to); return; }
    const t0 = performance.now(), d = ms || 1100;
    const step = (t) => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); node.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ---------- Rings ----------
  const RINGS = [{r: 74, w: 10}, {r: 58, w: 10}, {r: 42, w: 10}];
  function ringsSvg() {
    const s = svg('svg', {viewBox: '0 0 180 180', class: 'dk-rings', 'aria-hidden': 'true'});
    const defs = svg('defs');
    ['a', 'b', 'c'].forEach((id, i) => {
      const g = svg('linearGradient', {id: 'dkg-' + id, x1: '0', y1: '0', x2: '1', y2: '1'});
      g.append(svg('stop', {offset: '0', class: 'dk-s' + i + 'a'}), svg('stop', {offset: '1', class: 'dk-s' + i + 'b'}));
      defs.append(g);
    });
    const f = svg('filter', {id: 'dk-glow', x: '-30%', y: '-30%', width: '160%', height: '160%'});
    f.append(svg('feGaussianBlur', {stdDeviation: '2.4', result: 'b'}));
    const m = svg('feMerge'); m.append(svg('feMergeNode', {in: 'b'}), svg('feMergeNode', {in: 'SourceGraphic'})); f.append(m);
    defs.append(f); s.append(defs);
    // Tick marks around the outside
    const ticks = svg('g', {class: 'dk-ticks'});
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, r1 = 86, r2 = i % 5 ? 84 : 81; ticks.append(svg('line', {x1: 90 + r1 * Math.sin(a), y1: 90 - r1 * Math.cos(a), x2: 90 + r2 * Math.sin(a), y2: 90 - r2 * Math.cos(a)})); }
    s.append(ticks);
    s.append(svg('circle', {cx: 90, cy: 90, r: 30, class: 'dk-core'}));
    RINGS.forEach((R, i) => {
      const c = 2 * Math.PI * R.r;
      s.append(svg('circle', {cx: 90, cy: 90, r: R.r, class: 'dk-track', 'stroke-width': R.w}));
      const arc = svg('circle', {cx: 90, cy: 90, r: R.r, class: 'dk-arc', stroke: 'url(#dkg-' + 'abc'[i] + ')', 'stroke-width': R.w, 'stroke-dasharray': c, 'stroke-dashoffset': c, 'stroke-linecap': 'round', transform: 'rotate(-90 90 90)', filter: 'url(#dk-glow)'});
      arc.dataset.c = c; s.append(arc);
    });
    const sweep = svg('g', {class: 'dk-sweep'}); sweep.append(svg('path', {d: 'M90 90 L90 4 A86 86 0 0 1 133 15.5 Z'})); s.append(sweep);
    return s;
  }
  function setRing(arc, pct) {
    const c = +arc.dataset.c, p = Math.max(0, Math.min(100, pct || 0));
    const go = () => arc.setAttribute('stroke-dashoffset', String(c * (1 - p / 100)));
    if (moving() && !arc.dataset.shown) { arc.dataset.shown = 1; setTimeout(go, 120); } else go();
  }

  // ---------- Countdown target ----------
  function nextThing(D) {
    const now = new Date(), out = [];
    (D.shifts || []).filter((s) => !s.extra && s.date).forEach((s) => {
      const st = s.start_time || '05:30', en = s.end_time || (st < '12:00' ? '15:00' : '00:30');
      const start = new Date(s.date + 'T' + st.slice(0, 5));
      const end = new Date(s.date + 'T' + en.slice(0, 5)); if (end <= start) end.setDate(end.getDate() + 1);
      if (start > now) out.push({at: start, label: (st < '12:00' ? 'Morning' : 'Night') + ' shift', sub: 'Meadow Park'});
      else if (end > now) out.push({at: end, label: 'Shift ends', sub: 'You’re on shift', live: true});
    });
    (D.countdowns || []).forEach((c) => { const at = new Date(c.at); if (at > now) out.push({at, label: c.title, sub: c.kind || ''}); });
    return out.sort((a, b) => a.at - b.at)[0] || null;
  }
  let cdTarget = null;
  function tickCountdown() {
    const box = $('dk-cd'); if (!box || !cdTarget) return;
    let ms = Math.max(0, cdTarget.at - new Date());
    const d = Math.floor(ms / 864e5); ms -= d * 864e5;
    const h = Math.floor(ms / 36e5); ms -= h * 36e5;
    const m = Math.floor(ms / 6e4), s = Math.floor((ms - m * 6e4) / 1000);
    const parts = [[d, 'd'], [h, 'h'], [m, 'm'], [s, 's']];
    const nums = box.querySelectorAll('.dk-cd-n b');
    parts.forEach(([v], i) => { const t = pad(v); if (nums[i] && nums[i].textContent !== t) { nums[i].textContent = t; if (moving()) { nums[i].classList.remove('flip'); void nums[i].offsetWidth; nums[i].classList.add('flip'); } } });
  }
  setInterval(tickCountdown, 1000);

  // ---------- Weather (Open-Meteo, no key) ----------
  const WX = {0: ['Clear', 'sun'], 1: ['Mostly clear', 'sun'], 2: ['Partly cloudy', 'part'], 3: ['Overcast', 'cloud'], 45: ['Fog', 'fog'], 48: ['Fog', 'fog'],
    51: ['Drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Drizzle', 'rain'], 61: ['Rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'], 66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'],
    71: ['Snow', 'snow'], 73: ['Snow', 'snow'], 75: ['Heavy snow', 'snow'], 77: ['Snow grains', 'snow'], 80: ['Showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'rain'],
    85: ['Snow showers', 'snow'], 86: ['Snow showers', 'snow'], 95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm', 'storm'], 99: ['Thunderstorm', 'storm']};
  let wx = null, wxAt = 0;
  const en = (o) => (o && typeof o === 'object' && 'en' in o ? o.en : o);
  const val = (o) => (o && o.value != null ? en(o.value) : null);
  // Environment Canada icon codes → our icon kinds
  const ECC_KIND = (c, night) => {
    c = +c;
    if ([0, 1].includes(c)) return 'sun';
    if ([30, 31].includes(c)) return 'moon';
    if ([2, 32].includes(c)) return night ? 'moon' : 'part';
    if ([3, 10, 33, 43].includes(c)) return 'cloud';
    if ([7, 8, 15, 16, 17, 18, 25, 26, 37, 38, 40].includes(c)) return 'snow';
    if ([19, 39, 41, 42, 46, 47].includes(c)) return 'storm';
    if ([23, 24, 44, 45].includes(c)) return 'fog';
    if ([6, 9, 11, 12, 13, 14, 27, 28, 36].includes(c)) return 'rain';
    return 'cloud';
  };
  // Official Whistler observations + forecast from Environment Canada (station "wae").
  async function fromECCC() {
    const r = await fetch('https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&lang=en&identifier=bc-86');
    if (!r.ok) throw new Error('ECCC ' + r.status);
    const j = await r.json(); const p = j.features && j.features[0] && j.features[0].properties;
    const cc = p && p.currentConditions; const t = cc && val(cc.temperature);
    if (t == null) throw new Error('ECCC: no observation');
    const fc = (p.forecastGroup && p.forecastGroup.forecasts) || [];
    const temps = (f) => ((f.temperatures && f.temperatures.temperature) || []);
    const pick = (cls) => { for (const f of fc) { const x = temps(f).find((q) => en(q.class) === cls); if (x) return {v: val(x), when: en(f.period.textForecastName)}; } return null; };
    const hi = pick('high'), lo = pick('low');
    const feels = val(cc.windChill) ?? val(cc.humidex) ?? t;
    const ws = cc.wind && val(cc.wind.speed), wd = cc.wind && val(cc.wind.direction);
    const per = fc.slice(0, 4).map((f) => {
      const acc = f.precipitation && f.precipitation.accumulation;
      const amt = acc ? val(acc.amount) : null, unit = acc ? en(acc.amount.units) : '';
      const af = f.abbreviatedForecast || {}, name = en(f.period.textForecastName) || '';
      const ic = af.icon ? (val(af.icon) ?? af.icon.value) : null, tt = temps(f)[0];
      return {name, sum: en(af.textSummary) || '', t: tt ? val(tt) : null, hl: tt ? en(tt.class) : '', kind: ic != null ? ECC_KIND(en(ic), /night/i.test(name)) : '',
        acc: amt ? amt + ' ' + unit + (/snow/i.test(en(acc.name) || '') && !/snow/i.test(en(af.textSummary) || '') ? ' snow' : '') : ''};
    });
    const warn = (p.warnings || []).map((w) => en(w.description) || en(w.type)).filter(Boolean)[0] || '';
    const ts = cc.timestamp ? new Date(en(cc.timestamp)) : null;
    const hr = new Date().getHours();
    return {src: 'Environment Canada', t, feels, cond: en(cc.condition) || '', kind: ECC_KIND(val(cc.iconCode) ?? (cc.iconCode && cc.iconCode.value), hr < 7 || hr >= 17),
      hi: hi && hi.v, lo: lo && lo.v, wind: ws != null ? (ws === 0 ? 'calm' : ws + ' km/h' + (wd ? ' ' + wd : '')) : '', per, warn,
      at: ts && !isNaN(ts) ? ts.toLocaleTimeString('en-CA', {hour: 'numeric', minute: '2-digit'}).replace('a.m.', 'am').replace('p.m.', 'pm') : ''};
  }
  // Backup: Open-Meteo model (used only if Environment Canada can't be reached)
  async function fromOpenMeteo() {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=50.1163&longitude=-122.9574&elevation=670&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,snowfall_sum&timezone=America%2FVancouver&forecast_days=1&models=gem_seamless');
    if (!r.ok) throw new Error('OM ' + r.status);
    const w = await r.json(), c = w.current || {}, d = w.daily || {};
    const [label, kind] = WX[c.weather_code] || ['—', 'cloud'];
    const snow = d.snowfall_sum ? d.snowfall_sum[0] : 0;
    return {src: 'model estimate', t: c.temperature_2m, feels: c.apparent_temperature, cond: label, kind, hi: d.temperature_2m_max && d.temperature_2m_max[0], lo: d.temperature_2m_min && d.temperature_2m_min[0],
      wind: c.wind_speed_10m != null ? Math.round(c.wind_speed_10m) + ' km/h' : '', per: snow >= 0.5 ? [{name: 'Today', sum: '', acc: Math.round(snow) + ' cm snow'}] : [], warn: '', at: ''};
  }
  async function loadWeather() {
    if (wx && Date.now() - wxAt < 15 * 6e4) return wx;
    try { wx = await fromECCC(); } catch (e) { try { wx = await fromOpenMeteo(); } catch (x) { wx = wx || null; } }
    if (wx) wxAt = Date.now();
    return wx;
  }
  function wxIcon(kind) {
    const s = svg('svg', {viewBox: '0 0 48 48', class: 'dk-wx-ic wx-' + kind, 'aria-hidden': 'true'});
    const sun = () => { const g = svg('g', {class: 'wx-sun'}); g.append(svg('circle', {cx: 18, cy: 18, r: 8})); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.append(svg('line', {x1: 18 + 11 * Math.cos(a), y1: 18 + 11 * Math.sin(a), x2: 18 + 14 * Math.cos(a), y2: 18 + 14 * Math.sin(a)})); } return g; };
    const cloud = () => svg('path', {class: 'wx-cloud', d: 'M14 36h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 8 8 0 0 0-1 18z'});
    if (kind === 'sun') s.append(svg('g', {transform: 'translate(6 6)'}).appendChild(sun()).parentNode);
    else if (kind === 'moon') s.append(svg('path', {class: 'wx-moon', d: 'M30 8a15 15 0 1 0 10 26A13 13 0 0 1 30 8z'}));
    else { if (kind === 'part') s.append(sun()); s.append(cloud()); }
    if (kind === 'fog') [38, 43].forEach((y) => s.append(svg('line', {class: 'wx-fog', x1: 10, y1: y, x2: 38, y2: y})));
    if (kind === 'snow') [16, 24, 32].forEach((x, i) => s.append(svg('circle', {class: 'wx-flake', cx: x, cy: 42, r: 1.8, style: 'animation-delay:' + i * .4 + 's'})));
    if (kind === 'rain' || kind === 'storm') [17, 25, 33].forEach((x, i) => s.append(svg('line', {class: 'wx-drop', x1: x, y1: 39, x2: x - 2, y2: 45, style: 'animation-delay:' + i * .3 + 's'})));
    if (kind === 'storm') s.append(svg('path', {class: 'wx-bolt', d: 'M25 30l-4 8h5l-3 8 8-11h-5l3-5z'}));
    return s;
  }
  async function weather() {
    const box = $('dk-wx'); if (!box) return;
    const w = await loadWeather();
    if (!w) { box.replaceChildren(el('p', 'dk-k', 'Whistler'), el('p', 'muted small', 'Weather is offline right now.')); return; }
    const r = (n) => (n == null || isNaN(n) ? null : Math.round(n));
    const top = el('div', 'dk-wx-top');
    const t = el('b', 'dk-wx-t'); countUp(t, r(w.t), (v) => Math.round(v) + '°');
    top.append(wxIcon(w.kind), t);
    const lines = [];
    lines.push(w.cond + (r(w.feels) != null && r(w.feels) !== r(w.t) ? ' · feels ' + r(w.feels) + '°' : ''));
    const hl = [r(w.hi) != null ? 'H ' + r(w.hi) + '°' : '', r(w.lo) != null ? 'L ' + r(w.lo) + '°' : '', w.wind ? 'wind ' + w.wind : ''].filter(Boolean).join(' · ');
    if (hl) lines.push(hl);
    const next = (w.per || []).filter((p) => p.sum || p.acc).slice(0, 2).map((p) => p.name + ': ' + [p.sum, p.acc].filter(Boolean).join(', ')).join(' · ');
    if (next) lines.push(next);
    const nodes = [el('p', 'dk-k', 'Whistler · now'), top, ...lines.map((x) => el('p', 'dk-wx-l', x))];
    if (w.warn) nodes.push(el('p', 'dk-wx-warn', '⚠ ' + w.warn));
    nodes.push(el('p', 'dk-wx-src', (w.src === 'Environment Canada' ? 'Environment Canada · Whistler station' : 'Estimate (Environment Canada offline)') + (w.at ? ' · ' + w.at : '')));
    box.replaceChildren(...nodes);
  }

  // ---------- Today glance: big Whistler weather + the day's good-to-knows (next shift, payday, what's coming) ----------
  const ECCC_URL = 'https://weather.gc.ca/en/location/index.html?coords=50.117,-122.955';
  const hm = (d) => d.toLocaleTimeString('en-CA', {hour: 'numeric', minute: '2-digit'}).replace(':00', '').replace('a.m.', 'am').replace('p.m.', 'pm');
  const dayWord = (d) => { const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(d); b.setHours(0, 0, 0, 0); const n = Math.round((b - a) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : b.toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'}); };
  function nextShift(D) {
    const now = new Date(); let best = null;
    (D.shifts || []).filter((s) => !s.extra && s.date).forEach((s) => {
      const st = s.start_time || '05:30', en2 = s.end_time || (st < '12:00' ? '15:00' : '00:30');
      const a = new Date(s.date + 'T' + st.slice(0, 5)), b = new Date(s.date + 'T' + en2.slice(0, 5)); if (b <= a) b.setDate(b.getDate() + 1);
      if (b > now && (!best || a < best.a)) best = {a, b, live: a <= now};
    });
    return best;
  }
  // Sunrise / sunset for Whistler (NOAA approximation, good to a minute or two)
  function sunTimes(d) {
    const lat = 50.117, lng = -122.955, rad = Math.PI / 180;
    const day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
    const g = 2 * Math.PI / 365 * (day - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
    const at = (mins) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + mins * 6e4);
    const rise = at(720 - 4 * (lng + ha) - eq), set = at(720 - 4 * (lng - ha) - eq);
    return {rise, set, len: set - rise};
  }
  // A detail sheet: title, rows of [label, value], extra nodes, and buttons
  function detail(title, rows, extra, btns) {
    const U = window.HQ_UI; if (!U) return;
    const w = el('div', 'gl-sheet');
    if (rows && rows.length) { const dl = el('dl', 'gl-dl'); rows.filter(Boolean).forEach(([k, v]) => { dl.append(el('dt', '', k), el('dd', '', v)); }); w.append(dl); }
    (extra || []).forEach((n) => n && w.append(n));
    const acts = (btns || []).map(([label, fn, cls]) => U.btn(label, cls || '', () => { sh.close(); fn(); }));
    const sh = U.sheet(title, w, {noFocus: true, actions: acts});
    return sh;
  }
  const goTab = (t) => { const b = document.querySelector('.tab[data-tab="' + t + '"]'); if (b) b.click(); };
  const fullDay = (d) => d.toLocaleDateString('en-CA', {weekday: 'long', month: 'long', day: 'numeric'});
  function openWeather() {
    const r = (n) => (n == null || isNaN(n) ? '—' : Math.round(n) + '°');
    const st = sunTimes(new Date());
    if (!wx) { window.open(ECCC_URL, '_blank', 'noopener'); return; }
    const per = el('div', 'gl-sheet-per');
    (wx.per || []).forEach((p) => { const c = el('div', 'gl-sp'); const h = el('div', 'gl-p-h'); h.append(el('b', '', p.name)); if (p.kind) h.append(wxIcon(p.kind)); c.append(h, el('p', 'gl-p-t', p.t != null ? (p.hl === 'low' ? 'Low ' : 'High ') + Math.round(p.t) + '°' : ''), el('p', '', p.sum || ''), p.acc ? el('p', 'gl-acc', p.acc) : ''); per.append(c); });
    detail('Whistler weather', [
      ['Now', r(wx.t) + ' · ' + (wx.cond || '')], ['Feels like', r(wx.feels)], ['High / low', r(wx.hi) + ' / ' + r(wx.lo)], ['Wind', wx.wind || '—'],
      ['Sunrise', hm(st.rise)], ['Sunset', hm(st.set)], ['Daylight', Math.floor(st.len / 36e5) + 'h ' + Math.round(st.len % 36e5 / 6e4) + 'm'],
      wx.warn ? ['Warning', wx.warn] : null, ['Source', (wx.src || '') + (wx.at ? ', observed ' + wx.at : '')]
    ], [el('h4', 'gl-h4', 'Coming up'), per], [['Open full forecast', () => window.open(ECCC_URL, '_blank', 'noopener'), 'primary']]);
  }
  // Add (or change) a Meadow Park shift: date + start time. 9 paid hours, ends 9.5 h later (30 min unpaid break), like the rows Claude logs.
  function shiftForm(ctx, done) {
    const U = window.HQ_UI, D = ctx.D, f = el('div', 'sh-form');
    const tm = new Date(); tm.setDate(tm.getDate() + 1);
    const dF = U.field('Date', 'sd', 'date', ymd(tm)), tF = U.field('Starts', 'st', 'time', '05:30');
    const two = el('div', 'two'); two.append(dF, tF);
    const di = dF.querySelector('input'), ti = tF.querySelector('input');
    const quick = el('div', 'sh-quick');
    [['Morning 5:30', '05:30'], ['Night 3:00', '15:00'], ['Night 3:30', '15:30']].forEach(([l, v]) => quick.append(U.btn(l, 'mini', () => { ti.value = v; })));
    const save = U.btn('Save shift', 'primary', async () => {
      const date = di.value, st = ti.value;
      if (!date || !/^\d{2}:\d{2}$/.test(st)) { ctx.toast('Pick a date and a start time.'); return; }
      const [h, m] = st.split(':').map(Number), endMin = (h * 60 + m + 570) % 1440;
      const row = {date, start_time: st, end_time: pad(Math.floor(endMin / 60)) + ':' + pad(endMin % 60), hours: 9, gross_cad: Math.round(((ctx.C.G && ctx.C.G.SHIFT_GROSS) || 300.6) * 100) / 100};
      const old = (D.shifts || []).find((x) => x.date === date && !x.extra);
      save.disabled = true;
      // shifts.id is an identity column: the database picks it, so read the new row back for its id
      const {data, error} = old ? await ctx.sb.from('shifts').update(row).eq('id', old.id) : await ctx.sb.from('shifts').insert(row).select().single();
      save.disabled = false;
      if (error) { ctx.toast('Could not save: ' + error.message); return; }
      if (old) Object.assign(old, row); else (D.shifts = D.shifts || []).push(data || row);
      ctx.toast((old ? 'Shift changed: ' : 'Shift added: ') + dayWord(new Date(date + 'T12:00')) + ' at ' + hm(new Date(date + 'T' + st)) + '.');
      done(); ctx.rerender();
    });
    f.append(el('h4', 'gl-h4', 'Add a shift'), two, quick, save);
    return f;
  }
  function openShifts(ctx) {
    const D = ctx.D, C = ctx.C || {};
    const now = new Date(), list = (D.shifts || []).filter((s) => !s.extra && s.date && new Date(s.date + 'T23:59') >= now).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 10);
    const ul = el('ul', 'gl-list');
    list.forEach((s) => { const st = s.start_time || '05:30', e = s.end_time || (st < '12:00' ? '15:00' : '00:30'); const a = new Date(s.date + 'T' + st.slice(0, 5)), b = new Date(s.date + 'T' + e.slice(0, 5)); if (b <= a) b.setDate(b.getDate() + 1);
      const li = el('li'); li.append(el('b', '', dayWord(a)), el('span', '', hm(a) + ' – ' + hm(b) + (s.hours ? ' · ' + s.hours + 'h' : ''))); ul.append(li); });
    if (!list.length) ul.append(el('li', 'muted', 'No shifts booked yet.'));
    const J = C.job || {};
    const sh = detail('Meadow Park shifts', [['Shifts left this month', String(J.upcoming ?? '—')], ['Hours worked this month', (J.hours || 0) + 'h'], J.nextPay ? ['Next cheque covers', (J.nextPay.shifts || 0) + ' shifts'] : null],
      [shiftForm(ctx, () => sh && sh.close()), el('h4', 'gl-h4', 'Coming up'), ul], [['Open Calendar', () => goTab('calendar')]]);
  }
  function openPay(C) {
    const J = C.job || {}, np = J.nextPay || {}, lp = J.lastPay;
    const ul = el('ul', 'gl-list');
    (C.paySplit || []).forEach((x) => { const li = el('li'); li.append(el('b', '', x.bucket), el('span', '', money(x.next) + ' · ' + x.share)); ul.append(li); });
    detail('Payday', [['Date', np.date ? fullDay(new Date(np.date + 'T12:00')) : '—'], ['Estimate', np.est ? '~' + money(np.est) + ' after tax' : '—'], C.payDeduct ? ['Off the top', money(C.payDeduct) + ' · ' + C.payOff.map((e) => e.item.replace(/ \(.*\)$/, '')).join(', ')] : null, ['Shifts in it', String(np.shifts ?? '—')],
      lp ? ['Last cheque', money(lp.net_cad) + ' on ' + fullDay(new Date(lp.paid + 'T12:00'))] : null],
      [el('h4', 'gl-h4', 'How it splits'), ul], [['Open Money', () => goTab('money')]]);
  }
  function openMonth(due) {
    const ul = el('ul', 'gl-list');
    due.forEach((e) => { const li = el('li'); li.append(el('b', '', e.item), el('span', '', money(e.amount_cad) + (e.note ? ' · ' + e.note : ''))); ul.append(li); });
    detail('Planned this month', [['Total', money(due.reduce((a, e) => a + (+e.amount_cad || 0), 0))], ['Status', 'Set aside from checking until you mark it paid']], [ul], [['Open Money', () => goTab('money')]]);
  }
  function openCountdown(c) {
    const now = new Date(), ms = c.d - now;
    detail(c.title, [['When', fullDay(c.d) + ' · ' + hm(c.d)], ['Time left', short(ms)], ['Days', String(Math.ceil(ms / 864e5))], c.kind ? ['Type', c.kind] : null, c.note ? ['Note', c.note] : null], [], []);
  }
  let glanceFirst = true, calNext = null;
  function glance(ctx) {
    const box = $('today-glance'); if (!box) return;
    const D = ctx.D, C = ctx.C || {}, now = new Date(), r = (n) => (n == null || isNaN(n) ? null : Math.round(n));
    // Weather side
    const w = el('button', 'gl-wx' + (wx ? ' sky-' + wx.kind : '')); w.type = 'button'; w.title = 'Tap for the full Whistler forecast';
    w.addEventListener('click', openWeather);
    if (wx && moving() && (wx.kind === 'snow' || wx.kind === 'rain' || wx.kind === 'storm')) { const fx = el('div', 'gl-fx ' + (wx.kind === 'snow' ? 'snow' : 'rain')); for (let i = 0; i < 18; i++) { const f = el('i'); f.style.left = (i * 5.7 + (i % 3) * 1.3) + '%'; f.style.animationDelay = -(i * 0.37 % 4).toFixed(2) + 's'; f.style.animationDuration = (wx.kind === 'snow' ? 5 + (i % 4) : 1.1 + (i % 3) * .2) + 's'; fx.append(f); } w.append(fx); }
    if (!wx) w.append(el('p', 'gl-k', 'Whistler'), el('p', 'muted', wxAt ? 'Weather is offline right now.' : 'Reading the sky…'));
    else {
      const top = el('div', 'gl-wx-top');
      const t = el('b', 'gl-t', r(wx.t) + '°'); if (glanceFirst && moving()) countUp(t, r(wx.t), (v) => Math.round(v) + '°', 900);
      const info = el('div', 'gl-wx-info');
      info.append(el('b', '', wx.cond || ''), el('span', '', [r(wx.feels) != null && r(wx.feels) !== r(wx.t) ? 'Feels ' + r(wx.feels) + '°' : '', r(wx.hi) != null ? 'H ' + r(wx.hi) + '°' : '', r(wx.lo) != null ? 'L ' + r(wx.lo) + '°' : ''].filter(Boolean).join(' · ')), el('span', '', wx.wind ? 'Wind ' + wx.wind : ''));
      top.append(wxIcon(wx.kind), t, info);
      const st = sunTimes(now), dark = now > st.set || now < st.rise;
      const sun = el('div', 'gl-sun');
      const track = el('div', 'gl-sun-track'); const dot = el('i'); dot.style.left = Math.max(0, Math.min(100, (now - st.rise) / st.len * 100)) + '%'; if (dark) dot.className = 'down'; track.append(dot);
      sun.append(el('span', '', '↑ ' + hm(st.rise)), track, el('span', '', '↓ ' + hm(st.set)));
      w.append(el('p', 'gl-k', 'Whistler · now' + (wx.at ? ' · ' + wx.at : '')), top, sun);
      if (wx.warn) w.append(el('p', 'gl-warn', '⚠ ' + wx.warn));
      const per = (wx.per || []).filter((p) => p.name).slice(0, 3);
      if (per.length) {
        const strip = el('div', 'gl-per');
        per.forEach((p) => {
          const c = el('div', 'gl-p'); const h = el('div', 'gl-p-h');
          h.append(el('span', '', p.name.replace(' night', ' nt')));
          if (p.kind) h.append(wxIcon(p.kind));
          c.append(h, el('b', 'gl-p-t', p.t != null ? (p.hl === 'low' ? 'Low ' : 'High ') + r(p.t) + '°' : ''), el('p', '', p.sum || '')); if (p.acc) c.append(el('p', 'gl-acc', p.acc));
          strip.append(c);
        });
        w.append(strip);
      }
      w.append(el('p', 'gl-src', wx.src === 'Environment Canada' ? 'Environment Canada · Whistler station' : 'Estimate (Environment Canada offline)'));
    }
    // Good-to-knows side
    const rows = [];
    const row = (k, v, sub, cls, go) => { const d = el(go ? 'button' : 'div', 'gl-row' + (cls ? ' ' + cls : '')); if (go) { d.type = 'button'; d.addEventListener('click', go); } d.append(el('span', 'gl-rk', k), el('b', 'gl-rv', v), el('span', 'gl-rs', sub || '')); d.style.setProperty('--i', rows.length); rows.push(d); };
    const sh = nextShift(D);
    const shGo = () => openShifts(ctx);
    if (sh && sh.live) row('On shift', 'Ends ' + hm(sh.b), 'in ' + short(sh.b - now) + ' · Meadow Park', 'live', shGo);
    else if (sh) row('Next shift', dayWord(sh.a) + ' · ' + hm(sh.a), 'in ' + short(sh.a - now) + ' · until ' + hm(sh.b), sh.a - now < 18 * 36e5 ? 'soon' : '', shGo);
    else row('Next shift', 'None booked', 'Tap to add it', '', shGo);
    const ce = calNext;
    if (ce) row('Calendar', ce.allDay ? dayWord(ce.start) : dayWord(ce.start) + ' · ' + hm(ce.start), (ce.title.length > 34 ? ce.title.slice(0, 33) + '…' : ce.title) + (ce.allDay ? '' : ' · in ' + short(ce.start - now)) + (ce.location ? ' · ' + ce.location.split(',')[0] : ''), !ce.allDay && ce.start - now < 3 * 36e5 ? 'soon' : '', () => goTab('calendar'));
    const m = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const due = (D.expenses || []).filter((e) => e.type === 'planned' && e.month === m);
    const dueAmt = due.reduce((a, e) => a + (+e.amount_cad || 0), 0);
    if (due.length && !(C.payDeduct && Math.abs(C.payDeduct - dueAmt) < 1)) row('This month', money(due.reduce((a, e) => a + (+e.amount_cad || 0), 0)), due.map((e) => e.item.replace(/ \(.*\)$/, '')).join(' · '), '', () => openMonth(due));
    const cds = (D.countdowns || []).map((c) => ({...c, d: new Date(c.at)})).filter((c) => c.d > now).sort((a, b) => a.d - b.d).slice(0, 2);
    cds.forEach((c) => row(c.title.length > 28 ? c.title.slice(0, 27) + '…' : c.title, dayWord(c.d) + (c.d - now < 7 * 864e5 ? ' · ' + hm(c.d) : ''), 'in ' + short(c.d - now), c.d - now < 3 * 864e5 ? 'soon' : '', () => openCountdown(c)));
    const g = el('div', 'gl-know'); g.append(el('p', 'gl-k', 'Good to know'), ...rows);
    box.hidden = false;
    box.classList.toggle('enter', glanceFirst && moving());
    box.replaceChildren(w, g);
    glanceFirst = false;
  }

  // ---------- Typed greeting ----------
  let typedFor = '';
  function typeGreeting() {
    const h = $('greeting'); if (!h) return;
    const hr = new Date().getHours();
    const txt = (hr < 5 ? 'Up late' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening') + ', William';
    if (typedFor === txt) return; typedFor = txt;
    if (!moving()) { h.textContent = txt; return; }
    h.textContent = ''; h.classList.add('typing'); let i = 0;
    const go = () => { h.textContent = txt.slice(0, ++i); if (i < txt.length) setTimeout(go, 38 + Math.random() * 40); else setTimeout(() => h.classList.remove('typing'), 1400); };
    setTimeout(go, 250);
  }

  // ---------- Tilt + glare on deck tiles (mouse only) ----------
  function tilt(node) {
    if (node.dataset.tilt || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return; node.dataset.tilt = 1;
    node.addEventListener('pointermove', (e) => {
      if (!moving()) return;
      const r = node.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      node.style.transform = 'perspective(700px) rotateX(' + ((.5 - y) * 6).toFixed(2) + 'deg) rotateY(' + ((x - .5) * 8).toFixed(2) + 'deg) translateZ(0)';
      node.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); node.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    node.addEventListener('pointerleave', () => { node.style.transform = ''; });
  }

  // ---------- Background: drifting constellation ----------
  function background() {
    if ($('fx-bg')) return;
    const cv = el('canvas'); cv.id = 'fx-bg'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
    const ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, pts = [], raf = 0, mx = -1e4, my = -1e4;
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, W * H / 16000));
      pts = Array.from({length: n}, () => ({x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .22, vy: (Math.random() - .5) * .22, r: Math.random() * 1.4 + .4}));
    };
    const acc = () => (getComputedStyle(document.documentElement).getPropertyValue('--acc-rgb') || '37, 99, 235').trim();
    let rgb = acc(), frame = 0;
    const draw = () => {
      raf = 0; if (document.hidden) return;
      if (++frame % 60 === 0) rgb = acc();
      const dark = document.body.classList.contains('dark'), a = document.body.classList.contains('theme-mission') ? 1 : .6;
      ctx.clearRect(0, 0, W, H);
      if (!dark || document.body.classList.contains('theme-trail')) return; // Night ski has its contour lines instead
      const live = moving();
      if (document.body.classList.contains('theme-dusk')) {
        // Dusk: a quiet sky. Stars twinkle in the upper sky only, above the mountains.
        const t = performance.now() / 1000;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i], sy = (p.y / H) * H * .58;
          const tw = .35 + .45 * (live ? (Math.sin(t * (0.6 + (i % 7) * .17) + i) * .5 + .5) : .6);
          const fade = 1 - sy / (H * .62);
          ctx.fillStyle = 'rgba(255, 244, 226,' + (tw * fade * .8).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(p.x, sy, p.r * .75, 0, 7); ctx.fill();
        }
        if (live) raf = requestAnimationFrame(draw);
        return;
      }
      for (const p of pts) {
        if (live) { p.x += p.vx; p.y += p.vy; if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; if (p.y < -10) p.y = H + 10; if (p.y > H + 10) p.y = -10; }
        const dm = Math.hypot(p.x - mx, p.y - my); if (live && dm < 140) { p.x += (p.x - mx) / dm * .6; p.y += (p.y - my) / dm * .6; }
      }
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const p = pts[i], q = pts[j], d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 130) { ctx.strokeStyle = 'rgba(' + rgb + ',' + ((1 - d / 130) * .22 * a).toFixed(3) + ')'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
      }
      for (const p of pts) { ctx.fillStyle = 'rgba(' + rgb + ',' + (.55 * a).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
      if (live) raf = requestAnimationFrame(draw);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
    addEventListener('resize', () => { size(); kick(); });
    addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; });
    document.addEventListener('visibilitychange', kick);
    new MutationObserver(kick).observe(document.body, {attributes: true, attributeFilter: ['class']});
    size(); kick();
  }

  // ---------- Deck ----------
  let built = false;
  function build() {
    const box = $('deck'); if (!box || built) return; built = true;
    const ringTile = el('div', 'dk-tile dk-ring-tile');
    const wrap = el('div', 'dk-ring-wrap'); wrap.append(ringsSvg());
    const mid = el('div', 'dk-mid'); mid.append(el('span', 'dk-mid-k', 'This month'), el('b', 'dk-mid-v', '$0'), el('span', 'dk-mid-s', ''));
    wrap.append(mid);
    const legend = el('ul', 'dk-legend');
    [['a', 'Income vs $5k goal'], ['b', 'Switzerland fund'], ['c', 'Today’s plan']].forEach(([k, t]) => { const li = el('li', 'dk-l' + k); li.append(el('i'), el('span', '', t), el('b', '', '0%')); legend.append(li); });
    const head = el('div', 'dk-head'); const st = el('span', 'dk-streak'); st.id = 'dk-streak';
    head.append(el('p', 'dk-k', 'Mission status'), st);
    ringTile.append(head, wrap, legend);
    const cd = el('div', 'dk-tile dk-cd'); cd.id = 'dk-cd';
    const nums = el('div', 'dk-cd-n'); ['days', 'hrs', 'min', 'sec'].forEach((u) => { const s = el('span'); s.append(el('b', '', '00'), el('i', '', u)); nums.append(s); });
    cd.append(el('p', 'dk-k', 'Countdown'), el('p', 'dk-cd-what', '—'), nums, el('p', 'dk-cd-when muted small', ''));
    const side = el('div', 'dk-side one'); side.append(cd);
    box.append(ringTile, side);
    [ringTile, cd].forEach(tilt);
  }

  function render(ctx) {
    background();
    build();
    typeGreeting();
    const C = ctx.C; if (!C) return;
    const g = (C.goalProgress || [])[0] || {pct: 0, current: 0, daysLeft: 0};
    const s = (C.goals || [])[0] || {pct: 0};
    const done = +($('day-done') || {}).textContent || 0, total = +($('day-total') || {}).textContent || 0;
    const plan = total ? Math.round(done / total * 100) : 0;
    const arcs = document.querySelectorAll('#deck .dk-arc');
    [g.pct, s.pct, plan].forEach((p, i) => { if (arcs[i]) setRing(arcs[i], p); });
    const ls = document.querySelectorAll('#deck .dk-legend b');
    [g.pct, s.pct, plan].forEach((p, i) => { if (ls[i]) countUp(ls[i], Math.max(0, p || 0), (v) => Math.round(v) + '%'); });
    const mv = document.querySelector('#deck .dk-mid-v'); if (mv) countUp(mv, g.current || 0, money, 1400);
    const ms = document.querySelector('#deck .dk-mid-s'); if (ms) ms.textContent = g.daysLeft > 0 ? g.daysLeft + ' days to Jan 1' : 'Goal date';
    // Countdown
    cdTarget = nextThing(ctx.D);
    const cd = $('dk-cd');
    if (cd) {
      cd.classList.toggle('live', !!(cdTarget && cdTarget.live));
      cd.querySelector('.dk-cd-what').textContent = cdTarget ? cdTarget.label : 'Nothing booked';
      cd.querySelector('.dk-cd-when').textContent = cdTarget ? cdTarget.at.toLocaleString('en-CA', {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}).replace('a.m.', 'am').replace('p.m.', 'pm') + (cdTarget.sub ? ' · ' + cdTarget.sub : '') : 'Add a countdown with ＋';
      tickCountdown();
    }
    drawStreak(ctx.D.streak);
    briefLine(ctx);
    glance(ctx);
    if (window.HQ_CAL && window.HQ_CAL.nextUp) window.HQ_CAL.nextUp().then((ev) => { const k = ev ? ev.title + +ev.start : ''; if (k !== (calNext ? calNext.title + +calNext.start : '')) { calNext = ev; glance(ctx); } });
    loadWeather().then(() => { glance(ctx); briefLine(ctx); });
    clearInterval(glanceTick); glanceTick = setInterval(() => glance(ctx), 60e3);
  }
  let glanceTick = 0;

  // ---------- Streak: last 7 days as dots, count in words ----------
  function drawStreak(S) {
    const box = $('dk-streak'); if (!box || !S) return;
    const dots = el('span', 'dk-dots');
    S.week.forEach((w, i) => { const d = el('i', w.hit ? 'on' : (i === 6 ? 'now' : '')); d.title = new Date(w.d + 'T12:00').toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'}) + (w.hit ? ': half the plan or more' : ''); dots.append(d); });
    const txt = S.n ? '🔥 ' + S.n + (S.n === 1 ? ' day' : ' days') : (S.week[6].hit ? '' : 'tick half today');
    box.classList.toggle('hot', S.n >= 3);
    box.title = 'Streak: days in a row you ticked at least half of your plan';
    box.replaceChildren(dots, el('b', '', txt));
  }

  // ---------- Morning one-liner: the day in one sentence, each part clickable ----------
  function short(ms) { const m = Math.max(0, Math.floor(ms / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + (m % 60) + 'm' : (m % 60) + 'm'; }
  function briefLine(ctx) {
    const box = $('brief-line'); if (!box) return;
    const D = ctx.D, bits = [];
    const add = (txt, cls, go) => { const b = el(go ? 'button' : 'span', 'bl ' + (cls || ''), txt); if (go) { b.type = 'button'; b.addEventListener('click', go); } bits.push(b); };
    const hi = (D.attention || []).filter((a) => a.status === 'open' && a.priority === 'high').length;
    if (hi) add(hi + ' urgent', 'red', () => { const n = $('needs'); if (n) n.scrollIntoView({behavior: 'smooth', block: 'start'}); });
    const S = D.streak; if (S && S.n >= 2) add('🔥 ' + S.n + '-day streak', 'hot');
    box.hidden = !bits.length;
    const out = []; bits.forEach((b, i) => { if (i) out.push(el('span', 'bl-sep', '·')); out.push(b); });
    box.replaceChildren(...out);
  }

  // ---------- Confetti: the whole day's plan is ticked ----------
  function confetti() {
    if (!moving()) return;
    const cv = el('canvas', 'fx-confetti'); cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
    const c = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = ['#22D3EE', '#3B82F6', '#10B981', '#38BDF8', '#F43F5E', '#E0F2FE'];
    const P = Array.from({length: 160}, (_, i) => { const side = i % 2, a = (side ? -1 : 1) * (Math.PI / 4 + Math.random() * .5), v = 9 + Math.random() * 9;
      return {x: side ? W : 0, y: H * .75, vx: Math.sin(a) * v, vy: -Math.cos(Math.abs(a)) * v * 1.4, w: 6 + Math.random() * 6, h: 3 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - .5) * .4, col: cols[i % cols.length]}; });
    const t0 = performance.now();
    const step = (t) => {
      const k = (t - t0) / 2600; c.clearRect(0, 0, W, H);
      P.forEach((p) => { p.vy += .35; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        c.save(); c.globalAlpha = Math.max(0, 1 - k * k); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); c.restore(); });
      if (k < 1) requestAnimationFrame(step); else cv.remove();
    };
    requestAnimationFrame(step);
  }

  // The + button tucks away while you scroll down or type, so it never covers a button you need
  (() => {
    const fab = document.querySelector('.fab'); if (!fab) return;
    let y = window.scrollY;
    addEventListener('scroll', () => { const d = window.scrollY - y; if (Math.abs(d) > 8) { fab.classList.toggle('tuck', d > 0 && window.scrollY > 120); y = window.scrollY; } }, {passive: true});
    document.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('input, textarea, select, [contenteditable="true"]')) fab.classList.add('tuck'); });
    document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input, textarea, select, [contenteditable="true"]')) fab.classList.remove('tuck'); }, 0));
  })();

  window.HQ_DECK = {render, countUp, loadWeather, confetti};


})();
