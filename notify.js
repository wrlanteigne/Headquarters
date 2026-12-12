// Reminders (Project William, Phase A3, v142). Turning reminders on for this device, the test button, the status line,
// the settings (categories, quiet hours, snooze, daily limit, lock-screen detail), and keeping the queue in step with
// the plan. The queue is rebuilt from calc.buildReminders() for today and tomorrow whenever HQ draws (at most every
// 30 seconds, and only when something changed). The server (supabase/functions/notify) checks each one again at send
// time, so a reminder for something already done, moved or checked in is never sent.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null, lastSig = '', lastSync = 0, state = {sub: null, rows: null, subs: [], log: [], queue: [], loaded: false, busy: false};
  const CLIENT_KINDS = ['morning', 'study', 'workout', 'meals', 'bedtime', 'checkin', 'weekly'];
  const CATS = [['morning', 'Morning three'], ['study', 'Economics'], ['workout', 'Workouts'], ['meals', 'Meal prep'], ['shift', 'Shift changes'], ['bedtime', 'Wind-down'], ['checkin', 'Evening check-in'], ['followup', 'Missed check-ins'], ['weekly', 'Weekly review']];
  const DEF = {cats: {}, quiet: {from: '', to: ''}, snooze_until: null, max: 8, detail: true, tz: 'America/Vancouver', followup_at: '10:00'};

  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installed = () => navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  const prefs = () => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === 'notify'); return Object.assign({}, DEF, (s && s.value) || {}); };
  const timeFmt = (iso) => new Date(iso).toLocaleString('en-CA', {weekday: 'short', hour: 'numeric', minute: '2-digit'});
  const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : timeFmt(iso); };

  async function savePrefs(patch, msg) {
    const D = ctx.D, P = Object.assign(prefs(), patch), s = D.settings.find((x) => x.key === 'notify'), before = s ? s.value : null;
    if (s) s.value = P; else D.settings.push({key: 'notify', value: P});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'notify', value: P}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); draw(); return; }
    lastSig = ''; sync(true);
    if (msg) ctx.toast(msg);
  }

  async function refresh() {
    if (!ctx || state.busy) return;
    state.busy = true;
    try {
      const reg = supported() ? await navigator.serviceWorker.getRegistration() : null;
      state.sub = reg ? await reg.pushManager.getSubscription() : null;
      const since = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10);
      const [s, q, l] = await Promise.all([
        ctx.sb.from('push_subs').select('endpoint, device, created_at, last_ok_at, last_error, last_error_at, fails'),
        ctx.sb.from('notify_queue').select('ref, kind, send_at, title, status, reason, sent_at').gte('send_at', new Date(Date.now() - 36 * 3600e3).toISOString()).order('send_at').limit(200),
        ctx.sb.from('notify_log').select('day, runs, sent, skipped').gte('day', since)
      ]);
      if (!s.error) state.subs = s.data || [];
      if (!q.error) state.queue = q.data || [];
      if (!l.error) state.log = l.data || [];
      state.loaded = true;
    } catch (e) { console.error(e); }
    state.busy = false;
    draw();
    sync(false);
  }

  const b64 = (s) => { const t = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(t + '='.repeat((4 - t.length % 4) % 4)), (c) => c.charCodeAt(0)); };
  async function turnOn() {
    if (!supported()) { ctx.toast('This browser can’t receive reminders.'); return; }
    if (ios() && !installed()) { ctx.toast('First add HQ to your Home Screen: Share › Add to Home Screen, then open it from the icon.'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { ctx.toast(perm === 'denied' ? 'Notifications are blocked. Turn them on in Settings › Notifications › HQ.' : 'Not turned on.'); draw(); return; }
    const k = await ctx.sb.functions.invoke('notify', {body: {action: 'key'}});
    if (k.error || !k.data || !k.data.publicKey) { ctx.toast('Couldn’t reach the reminder server. Try again in a minute.'); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(k.data.publicKey)});
    const j = sub.toJSON();
    const device = (ios() ? 'iPhone' : /Mac/.test(navigator.userAgent) ? 'Mac' : /Android/.test(navigator.userAgent) ? 'Android' : 'Browser') + (installed() ? ' (Home Screen)' : '');
    const {error} = await ctx.sb.from('push_subs').upsert({user_id: ctx.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device}, {onConflict: 'endpoint'});
    if (error) { ctx.toast('Not saved: ' + error.message); return; }
    ctx.toast('Reminders are on for this ' + device.replace(/ \(.*/, '') + '.');
    lastSig = ''; await sync(true); refresh();
  }
  async function turnOff() {
    const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription();
    if (sub) { await ctx.sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
    ctx.toast('Reminders are off on this device.'); refresh();
  }
  async function test(b) {
    b.disabled = true; b.textContent = 'Sending…';
    const r = await ctx.sb.functions.invoke('notify', {body: {action: 'test'}});
    b.disabled = false; b.textContent = 'Send a test';
    if (r.error || !r.data) { ctx.toast('The reminder server didn’t answer. Try again in a minute.'); return; }
    const res = r.data.results || [];
    if (!res.length) { ctx.toast('No device has reminders on yet.'); return; }
    const ok = res.filter((x) => x.status >= 200 && x.status < 300).length;
    ctx.toast(ok === res.length ? 'Sent to ' + ok + (ok === 1 ? ' device' : ' devices') + '. It should arrive within seconds.' : ok + ' of ' + res.length + ' accepted: ' + res.filter((x) => !(x.status >= 200 && x.status < 300)).map((x) => (x.device || 'device') + ' ' + x.status).join(', '));
    refresh();
  }

  // Keep the queue in step with the plan: today and tomorrow, only when something changed, at most every 30 s
  async function sync(force) {
    if (!ctx || !ctx.user || !window.HQ_PLAN) return;
    if (!state.subs.length && !force) return;
    if (!force && Date.now() - lastSync < 30000) return;
    const P = prefs(), t = K().ymd(new Date()), list = [];
    // The server reads local time from this device's offset, so quiet hours and the follow-up time match the phone's clock
    const off = -new Date().getTimezoneOffset();
    if (P.utc_offset !== off) { const s = ctx.D.settings.find((x) => x.key === 'notify'); const v = Object.assign({}, P, {utc_offset: off}); if (s) s.value = v; else ctx.D.settings.push({key: 'notify', value: v}); await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'notify', value: v}, {onConflict: 'user_id,key'}); }
    [0, 1].forEach((i) => {
      const d = (() => { const x = K().parse(t); x.setDate(x.getDate() + i); return K().ymd(x); })();
      let pl; try { pl = window.HQ_PLAN.build(d); } catch (e) { return; }
      const day = ((ctx.D.days) || []).find((r) => r.date === d) || null;
      let task = ''; try { const o = window.HQ_PLAN.openTasks(d); task = o[0] ? o[0].task : ''; } catch (e) { /* no tasks */ }
      const nb = window.HQ_LIFE && window.HQ_LIFE.night ? window.HQ_LIFE.night(d) : null;
      list.push(...K().buildReminders({date: d, kind: pl.kind, rows: pl.rows, bed: (nb && nb.bed) || (pl.plan && pl.plan.bed), day, task, cats: P.cats, detail: P.detail, label: pl.plan && pl.plan.label}));
    });
    const sig = JSON.stringify(list.map((r) => [r.ref, r.at, r.title, r.body]));
    if (sig === lastSig && !force) return;
    lastSync = Date.now();
    const refs = new Set(list.map((r) => r.ref));
    // A shift notice is only for when HQ is closed: HQ is open, so it is seen
    await ctx.sb.from('notify_queue').update({status: 'skipped', reason: 'seen in HQ'}).eq('kind', 'shift').eq('status', 'queued');
    const {data: q, error} = await ctx.sb.from('notify_queue').select('id, ref').eq('status', 'queued').in('kind', CLIENT_KINDS).gt('send_at', new Date().toISOString());
    if (error) return;
    const gone = (q || []).filter((r) => !refs.has(r.ref)).map((r) => r.id);
    if (gone.length) await ctx.sb.from('notify_queue').delete().in('id', gone).eq('status', 'queued');
    if (list.length) {
      const {error: e2} = await ctx.sb.from('notify_queue').upsert(list.map((r) => ({user_id: ctx.user.id, ref: r.ref, kind: r.kind, send_at: r.at, title: r.title, body: r.body, url: r.url, meta: r.meta})), {onConflict: 'user_id,ref'});
      if (e2) { console.error(e2); return; }
    }
    lastSig = sig;
  }

  // ---------- Panel (in Life) ----------
  function status() {
    const P = prefs();
    if (!supported()) return ['off', 'This browser can’t receive reminders. Use HQ from your iPhone Home Screen.'];
    if (ios() && !installed()) return ['off', 'Add HQ to your Home Screen first: Share › Add to Home Screen. Then open HQ from that icon and turn reminders on.'];
    if (Notification.permission === 'denied') return ['bad', 'Blocked on this device. Turn on in Settings › Notifications › HQ, then tap Turn on again.'];
    const mine = state.sub && state.subs.find((s) => s.endpoint === state.sub.endpoint);
    if (!state.sub || !mine) return ['off', state.subs.length ? 'Off on this device · on for ' + state.subs.map((s) => s.device || 'a device').join(', ') + '.' : 'Off. Turn on to get reminders that follow your shifts.'];
    if (P.snooze_until && new Date(P.snooze_until) > new Date()) return ['snooze', 'On · snoozed until ' + timeFmt(P.snooze_until) + '.'];
    if (mine.fails >= 3) return ['bad', 'On, but the last ' + mine.fails + ' tries failed (' + (mine.last_error || '').slice(0, 60) + '). Try Turn off, then Turn on.'];
    return ['on', 'On' + (mine.last_ok_at ? ' · last delivered ' + ago(mine.last_ok_at) : ' · nothing delivered yet') + '.'];
  }
  function panel() {
    const P = prefs(), w = el('section', 'pw-sec nt'), h = el('div', 'pw-h');
    h.append(el('h3', 'pw-h3', 'Reminders')); w.append(h);
    const [k, txt] = status();
    const st = el('p', 'nt-st nt-' + k); st.append(el('i', 'nt-dot'), el('span', '', txt)); w.append(st);
    const f = el('div', 'pw-f');
    const mine = state.sub && state.subs.find((s) => s.endpoint === state.sub.endpoint);
    // One tap at a time: a double tap could register this device twice and send every reminder twice (v162)
    if (!mine) { const on = btn('Turn on', 'btn primary', () => { if (on.disabled) return; on.disabled = true; turnOn().catch((e) => ctx.toast('Couldn’t turn on: ' + e.message)).finally(() => { on.disabled = false; }); }); f.append(on); }
    if (state.subs.length) { const tb = btn('Send a test', 'btn', () => test(tb)); f.append(tb); }
    if (mine) f.append(btn('Turn off here', 'btn', () => turnOff()));
    w.append(f);
    if (!state.subs.length) return w;
    // Every device that gets reminders, with a way to remove one (each gets its own copy of every reminder)
    if (state.subs.length > 1) {
      const dl = el('ul', 'nt-list');
      state.subs.forEach((s0) => {
        const li = el('li'), here = state.sub && state.sub.endpoint === s0.endpoint;
        li.append(el('span', 'nt-t', new Date(s0.created_at).toLocaleDateString('en-CA', {month: 'short', day: 'numeric'})), el('span', 'nt-n', (s0.device || 'A device') + (here ? ' · this device' : '') + (s0.last_ok_at ? ' · last delivered ' + new Date(s0.last_ok_at).toLocaleDateString('en-CA', {month: 'short', day: 'numeric'}) : ' · nothing delivered yet')));
        li.append(btn('Remove', 'link', async () => { const {error} = await ctx.sb.from('push_subs').delete().eq('endpoint', s0.endpoint); if (error) { ctx.toast('Not removed: ' + error.message); return; } ctx.toast('Removed. That device gets no more reminders.'); refresh(); }));
        dl.append(li);
      });
      w.append(el('span', 'pw-q', 'Devices getting reminders (each gets every one)'), dl);
    }

    // Snooze
    const sn = el('div', 'nt-row'); sn.append(el('span', 'pw-q', 'Snooze'));
    const sc = el('div', 'pw-chips');
    const until = (ms) => new Date(Date.now() + ms).toISOString();
    const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(7, 0, 0, 0); return d.toISOString(); };
    [['1 hour', () => until(3600e3)], ['3 hours', () => until(3 * 3600e3)], ['Until tomorrow 7 am', tomorrow]].forEach(([l, fn]) => sc.append(btn(l, 'pw-chip', () => savePrefs({snooze_until: fn()}, 'Snoozed.'))));
    if (P.snooze_until && new Date(P.snooze_until) > new Date()) sc.append(btn('Stop snoozing', 'pw-chip', () => savePrefs({snooze_until: null}, 'Reminders back on.')));
    sn.append(sc); w.append(sn);

    // Categories
    const cr = el('div', 'nt-row'); cr.append(el('span', 'pw-q', 'Send me'));
    const cc = el('div', 'pw-chips');
    CATS.forEach(([key, l]) => { const on = P.cats[key] !== false; const b = btn(l, 'pw-chip', () => savePrefs({cats: Object.assign({}, P.cats, {[key]: !on})})); b.setAttribute('aria-pressed', String(on)); cc.append(b); });
    cr.append(cc); w.append(cr);

    // Timing
    const g = el('div', 'pw-grid');
    const tf = (lab, val, on) => { const l = el('label', 'pw-fld'); l.append(el('span', '', lab)); const i = el('input'); i.type = 'time'; i.value = val || ''; i.addEventListener('change', () => on(i.value)); l.append(i); g.append(l); };
    tf('Quiet from', P.quiet.from, (v) => savePrefs({quiet: Object.assign({}, P.quiet, {from: v})}));
    tf('Quiet until', P.quiet.to, (v) => savePrefs({quiet: Object.assign({}, P.quiet, {to: v})}));
    tf('Missed check-in nudge at', P.followup_at, (v) => savePrefs({followup_at: v || '10:00'}));
    const ml = el('label', 'pw-fld'); ml.append(el('span', '', 'At most a day')); const ms = el('select'); [4, 6, 8, 12].forEach((n) => { const o = el('option', '', String(n)); o.value = n; if (P.max === n) o.selected = true; ms.append(o); }); ms.addEventListener('change', () => savePrefs({max: +ms.value})); ml.append(ms); g.append(ml);
    w.append(g);
    w.append(el('p', 'pw-sub', 'Reminders follow each day’s plan, from after you wake to your wind-down, and move when a shift does. Quiet hours add a fixed window on top. Shift-change notices are the only ones that can come outside the plan.'));
    const dl = el('label', 'pw-chk'); const dc = el('input'); dc.type = 'checkbox'; dc.checked = P.detail !== false; dc.addEventListener('change', () => savePrefs({detail: dc.checked}));
    dl.append(dc, el('span', '', 'Show what it’s about on the lock screen (off: titles only)')); w.append(dl);

    // Next up and recent: what will go out, and what happened to the last ones
    const now = Date.now();
    const next = state.queue.filter((r) => r.status === 'queued' && new Date(r.send_at).getTime() > now).slice(0, 6);
    const past = state.queue.filter((r) => r.status !== 'queued').sort((a, b) => (a.send_at < b.send_at ? 1 : -1)).slice(0, 6);
    const lst = (title, rows, right) => { const d = el('div', 'nt-l'); d.append(el('span', 'pw-q', title)); const ul = el('ul', 'nt-list'); rows.forEach((r) => { const li = el('li'); li.append(el('span', 'nt-t', timeFmt(r.send_at)), el('span', 'nt-n', r.title), el('span', 'nt-s', right(r))); ul.append(li); }); if (!rows.length) ul.append(el('li', 'pw-sub', 'Nothing yet.')); d.append(ul); return d; };
    const two = el('div', 'nt-two');
    two.append(lst('Next up', next, () => ''), lst('Recent', past, (r) => (r.status === 'sent' ? 'sent' : r.reason || r.status)));
    w.append(two);

    // Usage: the free plan can't be charged; this shows how far from its limit the reminders are
    const runs = state.log.reduce((n, r) => n + r.runs, 0), sent = state.log.reduce((n, r) => n + r.sent, 0);
    w.append(el('p', 'pw-sub', 'Last 30 days: ' + runs.toLocaleString() + ' server checks, ' + sent + ' sent. Supabase free plan: 500,000 function calls a month included, and a free project is never billed; at the limit it would pause, not charge.'));
    return w;
  }

  function draw() { try { if (window.HQ_LIFE && window.HQ_LIFE.redraw) window.HQ_LIFE.redraw(); } catch (e) { console.error(e); } }
  window.HQ_NOTIFY = {
    render(c) { ctx = c; if (!state.loaded) refresh(); else sync(false); },
    panel: () => (ctx ? panel() : el('div')),
    refresh, sync
  };
})();
