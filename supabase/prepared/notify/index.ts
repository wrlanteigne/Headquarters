// PREPARED, NOT DEPLOYED. Sends due reminders from notify_queue as Web Push. Called by pg_cron every 5 minutes.
// Generic text only. Never reads or sends anything from the private area.
import webpush from 'npm:web-push@3.6.7';
import {createClient} from 'npm:@supabase/supabase-js@2.120.0';

const env = (k: string) => Deno.env.get(k) ?? '';
webpush.setVapidDetails('mailto:owner@invalid.example', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== env('NOTIFY_CRON_SECRET') || !env('NOTIFY_CRON_SECRET')) return new Response('no', {status: 401});
  const now = new Date();
  const {data: due, error} = await db.from('notify_queue').select('*').is('sent_at', null).lte('send_at', now.toISOString())
    .gte('send_at', new Date(now.getTime() - 30 * 60000).toISOString()).order('send_at').limit(20);
  if (error) return new Response(error.message, {status: 500});
  let sent = 0;
  const lastByUser = new Map<string, number>();
  for (const n of due ?? []) {
    // At most one reminder per 30 minutes per person: the rest are marked sent without sending (skipped, not stacked)
    const last = lastByUser.get(n.user_id) ?? 0;
    const skip = now.getTime() - last < 30 * 60000;
    if (!skip) {
      const {data: subs} = await db.from('push_subs').select('*').eq('user_id', n.user_id);
      for (const s of subs ?? []) {
        try {
          await webpush.sendNotification({endpoint: s.endpoint, keys: {p256dh: s.p256dh, auth: s.auth}},
            JSON.stringify({title: n.title, body: n.body ?? '', tag: n.kind, url: './'}), {TTL: 1800, urgency: 'normal'});
          sent++;
        } catch (e) {
          const code = (e as {statusCode?: number}).statusCode;
          if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); // the phone unsubscribed
        }
      }
      lastByUser.set(n.user_id, now.getTime());
    }
    await db.from('notify_queue').update({sent_at: now.toISOString()}).eq('id', n.id);
  }
  // Older unsent reminders (missed while the server was down) are dropped, never sent late in a pile
  await db.from('notify_queue').delete().is('sent_at', null).lt('send_at', new Date(now.getTime() - 30 * 60000).toISOString());
  return new Response(JSON.stringify({due: due?.length ?? 0, sent}), {headers: {'Content-Type': 'application/json'}});
});
