// HQ reminders (Project William, Phase A3, v142). Called by pg_cron every 2 minutes with a secret, and by HQ itself
// (signed in) for the public key and the test button. Sends Web Push to the owner's phone.
// Rules: a reminder is checked again at send time (already done, moved, checked in, set: not sent), quiet hours,
// snooze, categories and a daily limit from settings.notify; nothing older than 20 minutes is sent late; at most one
// reminder every 20 minutes (later ones wait their turn). Missed check-ins get one follow-up a day, then every second day.
// Keys: created here on first run and kept in Supabase Vault. Nothing secret is in this file.
import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
import {makeVapid, send} from './webpush.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), {status: s, headers: {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'}});
const secret = async (n: string) => { const {data} = await db.rpc('notify_secret', {n}); return (data as string | null) || null; };

async function vapid() {
  let publicKey = await secret('hq_vapid_public'), privateJwk = await secret('hq_vapid_private');
  if (!publicKey || !privateJwk) {
    const v = await makeVapid();
    await db.rpc('notify_secret_set', {n: 'hq_vapid_private', v: v.privateJwk});
    await db.rpc('notify_secret_set', {n: 'hq_vapid_public', v: v.publicKey});
    publicKey = await secret('hq_vapid_public'); privateJwk = await secret('hq_vapid_private');
  }
  return {publicKey: publicKey!, privateJwk: privateJwk!};
}

const DEF = {cats: {}, quiet: {from: '', to: ''}, snooze_until: null as string | null, max: 8, detail: true, tz: 'America/Vancouver', followup_at: '10:00', utc_offset: null as number | null};
function local(tz: string, d = new Date(), off?: number | null) {
  // The phone's own UTC offset (saved by HQ) wins over the server's time-zone data
  if (typeof off === 'number') { const x = new Date(d.getTime() + off * 60000); return {date: x.toISOString().slice(0, 10), hm: x.toISOString().slice(11, 16)}; }
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(d).map((x) => [x.type, x.value]));
  return {date: p.year + '-' + p.month + '-' + p.day, hm: p.hour + ':' + p.minute};
}
const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const inQuiet = (hm: string, q: {from?: string; to?: string}) => { if (!q || !q.from || !q.to || q.from === q.to) return false; return q.from < q.to ? hm >= q.from && hm < q.to : hm >= q.from || hm < q.to; };
// deno-lint-ignore no-explicit-any
const reported = (r: any) => !!r && (!!r.debrief_at || !!r.approved_at || (r.commitments || []).some((c: any) => c && c.status));
const CLOSED = ['done', 'moved', 'conflict', 'rest'];

// deno-lint-ignore no-explicit-any
async function deliver(user: string, n: any, V: {publicKey: string; privateJwk: string}) {
  const {data: subs} = await db.from('push_subs').select('*').eq('user_id', user);
  const out: {device: string | null; status: number; text: string}[] = [];
  for (const s of subs || []) {
    let r: {status: number; text: string};
    try { r = await send(s, {title: n.title, body: n.body || '', url: n.url || './', tag: n.tag || n.kind}, V, {ttl: 1800, topic: n.tag || n.kind}); }
    catch (e) { r = {status: 0, text: String(e).slice(0, 200)}; }
    out.push({device: s.device, ...r});
    if (r.status >= 200 && r.status < 300) await db.from('push_subs').update({last_ok_at: new Date().toISOString(), fails: 0, last_error: null}).eq('endpoint', s.endpoint);
    else if (r.status === 404 || r.status === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); // permission revoked or app removed
    else await db.from('push_subs').update({last_error: r.status + ' ' + r.text, last_error_at: new Date().toISOString(), fails: (s.fails || 0) + 1}).eq('endpoint', s.endpoint);
  }
  return out;
}

async function run() {
  const V = await vapid(), now = new Date();
  const {data: subs} = await db.from('push_subs').select('user_id');
  const users = [...new Set((subs || []).map((s) => s.user_id))];
  const summary: Record<string, unknown> = {};
  for (const user of users) {
    const {data: st} = await db.from('settings').select('value').eq('user_id', user).eq('key', 'notify').maybeSingle();
    const P = Object.assign({}, DEF, (st && st.value) || {});
    const cats = P.cats || {};
    const L = local(P.tz, now, P.utc_offset);
    const {data: days} = await db.from('day_log').select('date, approved_at, debrief_at, hard_day, commitments').eq('user_id', user).gte('date', addDays(L.date, -16)).lte('date', addDays(L.date, 1));
    const day = (d: string) => (days || []).find((r) => r.date === d);

    // Missed check-ins: one follow-up a day from followup_at, every second day after 3 days, none after 14
    if (cats.followup !== false && (days || []).length && L.hm >= (P.followup_at || '10:00') && L.hm < '20:00') {
      let gap = 0; for (let d = addDays(L.date, -1); gap < 15 && !reported(day(d)); d = addDays(d, -1)) gap++;
      const ever = (days || []).some((r) => reported(r));
      if (ever && gap >= 1 && gap <= 14 && !(gap >= 3 && gap % 2 === 0)) {
        const t = gap === 1 ? ['Yesterday isn’t checked in', 'Two minutes, or call it a hard day. Blank stays “not reported”.']
          : gap === 2 ? ['Two days without a check-in', 'No catching up needed. Tell HQ what got in the way.']
          : ['It’s been ' + gap + ' days', 'Nothing was deleted. Open HQ for a light restart.'];
        await db.from('notify_queue').upsert({user_id: user, ref: 'followup:' + L.date, kind: 'followup', send_at: now.toISOString(), title: t[0], body: t[1], url: './?tab=today', meta: {date: addDays(L.date, -1), check: 'followup'}}, {onConflict: 'user_id,ref', ignoreDuplicates: true});
      }
    }

    const {data: due} = await db.from('notify_queue').select('*').eq('user_id', user).eq('status', 'queued').lte('send_at', now.toISOString()).order('send_at').limit(20);
    const {data: lastSent} = await db.from('notify_queue').select('sent_at').eq('user_id', user).eq('status', 'sent').neq('kind', 'test').order('sent_at', {ascending: false}).limit(1);
    let last = lastSent && lastSent[0] ? new Date(lastSent[0].sent_at).getTime() : 0;
    const {count: sentToday} = await db.from('notify_queue').select('id', {count: 'exact', head: true}).eq('user_id', user).eq('status', 'sent').neq('kind', 'test').gte('sent_at', new Date(now.getTime() - 20 * 3600e3).toISOString());
    let sentN = sentToday || 0, sent = 0, skipped = 0;
    for (const n of due || []) {
      const mark = async (status: string, reason?: string) => { await db.from('notify_queue').update({status, reason: reason || null, sent_at: status === 'sent' ? new Date().toISOString() : null}).eq('id', n.id); if (status !== 'sent') skipped++; };
      if (now.getTime() - new Date(n.send_at).getTime() > 20 * 60e3) { await mark('expired', 'missed its time'); continue; }
      if (cats[n.kind] === false) { await mark('skipped', 'category off'); continue; }
      if (P.snooze_until && new Date(P.snooze_until) > now) { await mark('skipped', 'snoozed'); continue; }
      if (inQuiet(L.hm, P.quiet)) { await mark('skipped', 'quiet hours'); continue; }
      if (sentN >= (P.max || 8)) { await mark('skipped', 'daily limit'); continue; }
      const m = n.meta || {}, r = m.date ? day(m.date) : null;
      if (m.check === 'approved' && r && r.approved_at) { await mark('skipped', 'already set'); continue; }
      if ((m.check === 'debrief' || m.check === 'followup') && r && (r.debrief_at || (m.check === 'followup' && reported(r)))) { await mark('skipped', 'already checked in'); continue; }
      if (m.check === 'area' && r) {
        const c = (r.commitments || []).find((x: {area?: string; status?: string; displaced?: boolean}) => x.area === m.area && !x.displaced);
        if (c && CLOSED.includes(c.status)) { await mark('skipped', 'already ' + c.status); continue; }
        if (r.hard_day && m.area !== 'sleep') { await mark('skipped', 'hard day'); continue; }
      }
      if (now.getTime() - last < 20 * 60e3 && n.kind !== 'shift') { await db.from('notify_queue').update({send_at: new Date(last + 20 * 60e3).toISOString()}).eq('id', n.id); continue; }
      const res = await deliver(user, {...n, body: P.detail === false ? '' : n.body, tag: n.kind + ':' + (m.date || '')}, V);
      if (!res.length) { await mark('skipped', 'no phone subscribed'); continue; }
      await mark('sent'); sent++; sentN++; last = now.getTime();
    }
    const {data: lg} = await db.from('notify_log').select('*').eq('user_id', user).eq('day', L.date).maybeSingle();
    await db.from('notify_log').upsert({user_id: user, day: L.date, runs: ((lg && lg.runs) || 0) + 1, sent: ((lg && lg.sent) || 0) + sent, skipped: ((lg && lg.skipped) || 0) + skipped}, {onConflict: 'user_id,day'});
    summary[user.slice(0, 4)] = {due: (due || []).length, sent, skipped};
  }
  return summary;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return json({ok: true});
  try {
    const cron = req.headers.get('x-cron-secret');
    if (cron) {
      const want = await secret('notify_cron_secret');
      if (!want || cron !== want) return json({error: 'no'}, 401);
      return json({ok: true, users: await run()});
    }
    // Signed-in HQ: the public key (for subscribing) and the test button
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer /i, '');
    const {data: u} = await db.auth.getUser(jwt);
    if (!u || !u.user) return json({error: 'sign in'}, 401);
    const b = await req.json().catch(() => ({}));
    const V = await vapid();
    if (b.action === 'key') return json({publicKey: V.publicKey});
    if (b.action === 'test') {
      const res = await deliver(u.user.id, {kind: 'test', title: 'HQ reminders are on', body: 'This is a test. Tap to open Life › Reminders.', url: './?tab=life', tag: 'test'}, V);
      return json({results: res});
    }
    return json({error: 'unknown action'}, 400);
  } catch (e) {
    return json({error: String(e).slice(0, 300)}, 500);
  }
});
