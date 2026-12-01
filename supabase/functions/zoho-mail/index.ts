// HQ ↔ Zoho Mail (RebateGuard mailbox): list drafts, read one, send one.
// Only William's login can call it. His Zoho key is stored encrypted in `settings` (key 'zoho_conn');
// only this function can decrypt it (the AES key is derived from the service role key, which never leaves the server).
import { createClient } from 'npm:@supabase/supabase-js@2';

const OWNER = '86e9bed4-f909-4585-8315-60351a3bf005';
const TOKEN_URL = 'https://accounts.zohocloud.ca/oauth/v2/token'; // Canada data centre
const API = 'https://mail.zohocloud.ca/api/accounts/652889000000002002';
const DRAFTS = '652889000000002009', SENT = '652889000000002012';
const cors = {
  'Access-Control-Allow-Origin': 'https://wrlanteigne.github.io',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(Deno.env.get('SUPABASE_URL')!, SRK, { auth: { persistSession: false } });

type Conn = { cid: string; cs: string; rt: string; at?: string; exp?: number };
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function aesKey() {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(SRK + ':hq-zoho'));
  return crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function save(conn: Conn) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(), enc.encode(JSON.stringify(conn))));
  const { error } = await db.from('settings').upsert({ user_id: OWNER, key: 'zoho_conn', value: { iv: b64(iv), ct: b64(ct) } }, { onConflict: 'user_id,key' });
  if (error) throw new Error('Could not save the Zoho key: ' + error.message);
}
async function load(): Promise<Conn | null> {
  const { data } = await db.from('settings').select('value').eq('user_id', OWNER).eq('key', 'zoho_conn').maybeSingle();
  const v = data?.value as { iv?: string; ct?: string } | undefined;
  if (!v?.ct || !v.iv) return null;
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv) }, await aesKey(), unb64(v.ct));
  return JSON.parse(dec.decode(pt));
}

// Zoho caps how often a refresh token can mint access tokens, so reuse one until it's nearly expired.
async function token(conn: Conn) {
  if (conn.at && (conn.exp || 0) > Date.now() + 60_000) return conn.at;
  const r = await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', client_id: conn.cid, client_secret: conn.cs, refresh_token: conn.rt }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('Zoho refused the saved key (' + (j.error || r.status) + '). Connect Zoho again.');
  conn.at = j.access_token; conn.exp = Date.now() + (j.expires_in || 3600) * 1000;
  await save(conn);
  return conn.at!;
}
async function z(conn: Conn, path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, { ...init, headers: { Authorization: 'Zoho-oauthtoken ' + (await token(conn)), 'Content-Type': 'application/json' } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.status && j.status.code >= 400)) throw new Error('Zoho ' + r.status + ': ' + (j.data?.moreInfo || j.data?.errorCode || j.status?.description || 'error'));
  return j.data;
}
const ent = (s: unknown) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const addr = (s: unknown) => ent(s).replace(/^Not Provided$/i, '').trim();
const rows = (d: any) => (Array.isArray(d) ? d : d?.messages || []);
const isSummary = (subject: string) => /^morning check/i.test(subject); // William's own read-me-first note: never sent

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await db.auth.getUser(jwt);
    if (!user || user.id !== OWNER) return json({ error: 'Not allowed' }, 401);
    const b = await req.json().catch(() => ({}));

    if (b.action === 'connect') {
      const r = await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', client_id: String(b.client_id || '').trim(), client_secret: String(b.client_secret || '').trim(), code: String(b.code || '').trim() }) });
      const j = await r.json().catch(() => ({}));
      if (!j.refresh_token) return json({ error: 'Zoho said “' + (j.error || 'no refresh token') + '”. Codes expire after a few minutes: make a new one and try again.' }, 400);
      await save({ cid: String(b.client_id).trim(), cs: String(b.client_secret).trim(), rt: j.refresh_token, at: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 });
      return json({ connected: true });
    }
    if (b.action === 'disconnect') {
      await db.from('settings').delete().eq('user_id', OWNER).eq('key', 'zoho_conn');
      return json({ connected: false });
    }

    const conn = await load();
    if (!conn) return json({ connected: false });

    if (b.action === 'list') {
      const d = await z(conn, '/messages/view?folderId=' + DRAFTS + '&limit=100');
      return json({ connected: true, drafts: rows(d).map((m: any) => {
        const subject = ent(m.subject);
        return { id: String(m.messageId), thread: m.threadId ? String(m.threadId) : null, subject, to: addr(m.toAddress), from: addr(m.fromAddress), summary: ent(m.summary), time: +m.receivedTime || +m.sentDateInGMT || 0, readOnly: isSummary(subject) };
      }) });
    }

    const id = String(b.id || '').replace(/\D/g, '');
    if (!id) return json({ error: 'Missing draft id' }, 400);

    if (b.action === 'read') {
      const c = await z(conn, `/folders/${DRAFTS}/messages/${id}/content`);
      return json({ content: c?.content || '' });
    }

    if (b.action === 'send') {
      const det = await z(conn, `/folders/${DRAFTS}/messages/${id}/details`);
      const subject = ent(det.subject);
      if (isSummary(subject)) return json({ error: 'That’s the morning summary for you. It isn’t sent.' }, 400);
      const msg = { fromAddress: addr(det.fromAddress), toAddress: addr(det.toAddress), ccAddress: addr(det.ccAddress) || undefined, subject, content: (await z(conn, `/folders/${DRAFTS}/messages/${id}/content`))?.content || '', mailFormat: 'html' };
      if (!msg.toAddress || !msg.fromAddress) return json({ error: 'This draft has no recipient or sender. Open it in Zoho.' }, 400);
      const hdr = (await z(conn, `/folders/${DRAFTS}/messages/${id}/header?raw=false`))?.headerContent || {};
      const inReplyTo = ([] as string[]).concat(hdr['In-Reply-To'] || hdr['in-reply-to'] || [])[0];
      if (inReplyTo) {
        // A reply (claim report, answer to a lead): send it through Zoho's reply call on the email it answers, so it stays in their thread.
        const thread = String(det.threadId || b.thread || '');
        const orig = thread ? rows(await z(conn, `/messages/view?threadId=${thread}&limit=50&includesent=true`))
          .filter((m: any) => ![DRAFTS, SENT].includes(String(m.folderId)) && !/rebateguard\.ca/i.test(ent(m.fromAddress)))
          .sort((a: any, c: any) => (+c.receivedTime || 0) - (+a.receivedTime || 0))[0] : null;
        if (!orig) return json({ error: 'This is a reply and HQ couldn’t find the email it answers, so it wasn’t sent. Send it from Zoho.', openZoho: true }, 409);
        await z(conn, '/messages/' + orig.messageId, { method: 'POST', body: JSON.stringify({ ...msg, action: 'reply' }) });
      } else {
        await z(conn, '/messages', { method: 'POST', body: JSON.stringify(msg) });
      }
      // Sent. Move the draft to Trash (not a permanent delete) so it can't go out twice.
      let trashed = true;
      try { await z(conn, `/folders/${DRAFTS}/messages/${id}`, { method: 'DELETE' }); } catch { trashed = false; }
      // Ontario cold email: record the send time on the lead so HQ and the 7am check agree (his login can only read this table).
      let marked: number | string = 0;
      if (/^30 days after install$/i.test(subject.trim())) {
        const email = (msg.toAddress.match(/[^<>\s,"']+@[^<>\s,"']+/) || [''])[0].toLowerCase();
        if (email) {
          // Status stays 'drafted' (the table allows queued/drafted/replied/unsubscribed/bounced); drafted_at becomes the send time.
          const { data, error } = await db.from('rebateguard_outreach').update({ drafted_at: new Date().toISOString() }).eq('status', 'drafted').eq('email', email).select('id');
          marked = error ? 'error: ' + error.message : (data || []).length;
        }
      }
      return json({ sent: true, trashed, marked });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
