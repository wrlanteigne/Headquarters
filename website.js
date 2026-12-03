// HQ: Website tab — everything about clearformstudio.ca in one place
(function () {
  'use strict';
  let ctx = null;
  const $ = (id) => document.getElementById(id);
  const el = (...a) => window.HQ_UI.el(...a);
  const btn = (...a) => window.HQ_UI.btn(...a);
  const SITE = 'https://clearformstudio.ca';
  const PLANS = [
    ['Grow', '$500/mo + $2,500 setup', 'Up to 10 pages, managed Google profile. Recommended.'],
    ['Launch', '$300/mo + $1,500 setup', 'Up to 5 pages, hosting and changes.'],
    ['Own it', '$6,000 once', 'Up to 5 pages, handed over, no monthly. Later changes quoted.']
  ];
  const RG_SITE = 'https://rebateguard.ca';
  const PAGES = [
    ['Homepage', SITE + '/', 'What customers see first, with the free preview form'],
    ['Sample: Summit Line Plumbing', SITE + '/samples/summit-line-plumbing/', 'Grow showcase · plumbing · has the “Owner view” switch for sales calls'],
    ['Sample: Slatepoint Roofing', SITE + '/samples/slatepoint-roofing/', 'Grow showcase · roofing'],
    ['Sample: Fernhollow Landscapes', SITE + '/samples/fernhollow-landscapes/', 'Grow showcase · landscaping'],
    ['Older samples', SITE + '/samples/cedarline-landscaping/', 'Cedarline, Tidewater, Granite Coat · only used by the backup homepage'],
    ['Old homepage (backup)', SITE + '/backup-a/', 'Hidden from Google. Ask Claude to switch back if you want it.']
  ];
  const TOOLS = [
    ['Cloudflare', 'https://dash.cloudflare.com/', 'Hosting, domain, visitor stats'],
    ['GitHub', 'https://github.com/wrlanteigne?tab=repositories', 'The site’s code (every change publishes)'],
    ['Search Console', 'https://search.google.com/search-console', 'How you show up on Google'],
    ['Speed test', 'https://pagespeed.web.dev/analysis?url=' + encodeURIComponent(SITE + '/'), 'Is the site fast on phones?'],
    ['Stripe', 'https://dashboard.stripe.com/', 'Client payments'],
    ['Facebook page', 'https://business.facebook.com/', 'Clearform Studio page'],
    ['Business email', 'https://mail.google.com/mail/u/0/#search/to%3Awilliam%40clearformstudio.ca', 'Mail sent to william@clearformstudio.ca']
  ];
  const S = {up: null, ms: 0, checkedAt: 0, req: null, reqAt: 0, reqErr: '', rg: {up: null, ms: 0}};

  const link = (label, href, cls) => { const a = el('a', cls || '', label); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const ago = (d) => { const s = (Date.now() - d) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };

  async function ping(force) {
    if (!force && Date.now() - S.checkedAt < 5 * 60e3) return;
    S.checkedAt = Date.now();
    const t0 = performance.now();
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
      await fetch(SITE + '/robots.txt?hq=' + Date.now(), {mode: 'no-cors', cache: 'no-store', signal: ctl.signal});
      clearTimeout(tm); S.up = true; S.ms = Math.round(performance.now() - t0);
    } catch (e) { S.up = navigator.onLine ? false : null; }
    const t1 = performance.now();
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 8000);
      await fetch(RG_SITE + '/?hq=' + Date.now(), {mode: 'no-cors', cache: 'no-store', signal: ctl.signal});
      clearTimeout(tm); S.rg = {up: true, ms: Math.round(performance.now() - t1)};
    } catch (e) { S.rg = {up: navigator.onLine ? false : null, ms: 0}; }
    draw();
  }

  async function loadRequests(force) {
    const G = window.HQ_MAIL && window.HQ_MAIL.google;
    if (!G || !G.connected()) { S.req = null; S.reqErr = 'connect'; return; }
    if (!force && S.req && Date.now() - S.reqAt < 10 * 60e3) return;
    S.reqAt = Date.now();
    try {
      const API = 'https://gmail.googleapis.com/gmail/v1/users/me/';
      const q = encodeURIComponent('(subject:"preview request" OR from:formsubmit.co) newer_than:90d');
      const list = await G.fetch(API + 'messages?maxResults=15&q=' + q);
      const ids = (list.messages || []).map((m) => m.id);
      const msgs = await Promise.all(ids.map((id) => G.fetch(API + 'messages/' + id + '?format=metadata&metadataHeaders=Subject&metadataHeaders=Date').catch(() => null)));
      S.req = msgs.filter(Boolean).map((m) => {
        const sn = (m.snippet || '').replace(/^.*?had to say:?\s*/i, '').replace(/&#39;/g, '’').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
        const pick = (k) => { const r = new RegExp(k + '\\s*:?\\s*(.+?)(?=\\s+(name|business|contact|phone|email|message)\\s*:?\\s|$)', 'i').exec(sn); return r ? r[1].trim() : ''; };
        return {id: m.id, thread: m.threadId, date: new Date(+m.internalDate), name: pick('name'), business: pick('business'), contact: pick('contact'), snippet: sn};
      });
      S.reqErr = '';
    } catch (e) { S.reqErr = e.message === 'signin' ? 'connect' : e.message; }
    draw();
  }

  function panel(title, sub) { const p = el('div', 'panel'); const h = el('div', 'panel-h'); h.append(el('h2', '', title)); if (sub) h.append(typeof sub === 'string' ? el('span', 'muted small', sub) : sub); p.append(h); return p; }

  function draw() {
    const root = $('website-root'); if (!root || !ctx) return;
    const D = ctx.D;
    // 1. Your websites
    const siteCard = (o) => {
      const c = el('div', 'panel ws-site'); c.style.setProperty('--bz', o.color);
      const head = el('div', 'ws-site-h');
      const dot = el('span', 'ws-dot ' + (o.up === true ? 'up' : o.up === false ? 'down' : ''));
      const t = el('div'); t.append(el('span', 'ws-biz', o.biz), el('b', '', o.domain));
      head.append(dot, t);
      const stat = el('p', 'muted small ws-site-s', o.up === true ? 'Online · answered in ' + o.ms + ' ms · checked ' + ago(S.checkedAt) : o.up === false ? 'Not answering right now. ' + o.fix : 'Checking…');
      const facts = el('div', 'ws-facts'); o.facts.forEach(([k, v]) => { const f = el('div'); f.append(el('b', '', v), el('span', '', k)); facts.append(f); });
      const acts = el('div', 'ws-acts'); acts.append(link('Open site ↗', o.url, 'btn primary mini'), ...o.extra);
      c.append(head, stat, facts, acts); return c;
    };
    const previews = (D.leads || []).filter((l) => l.preview_url).length;
    const sites = el('div', 'ws-sites');
    sites.append(
      siteCard({biz: 'Clearform Studio', domain: 'clearformstudio.ca', url: SITE + '/', color: '#22D3EE', up: S.up, ms: S.ms, fix: 'Check Cloudflare.',
        facts: [['preview sites', String(previews)], ['form requests (90 days)', S.req ? String(S.req.length) : '—'], ['from', '$300/mo']],
        extra: [btn('Check again', 'mini', () => { S.up = null; S.rg = {up: null, ms: 0}; draw(); ping(true); })]}),
      siteCard({biz: 'RebateGuard', domain: 'rebateguard.ca', url: RG_SITE, color: '#38BDF8', up: S.rg.up, ms: S.rg.ms, fix: 'Check Vercel.',
        facts: [['website sign-ups', String((D.rgreq || []).length)], ['claims checked', String((D.rgclaims || []).length)], ['per month', '$149']],
        extra: [link('Vercel ↗', 'https://vercel.com/wrlanteigne', 'btn mini')]})
    );

    // 2. Preview requests
    const rq = panel('Free preview requests', 'from your site’s form, last 90 days');
    if (S.reqErr === 'connect') { rq.append(el('p', 'muted small', 'Connect Gmail (Mail tab) to see requests from your site here.')); }
    else if (S.reqErr) rq.append(el('p', 'muted small', 'Couldn’t check Gmail: ' + S.reqErr));
    else if (!S.req) rq.append(el('p', 'muted small', 'Checking Gmail…'));
    else if (!S.req.length) rq.append(el('p', 'muted small', 'No requests yet. When someone fills in the form on your site, it shows up here and Claude builds them a preview.'));
    else {
      const ul = el('ul', 'items ws-req');
      S.req.forEach((r) => {
        const li = el('li', '');
        const l = el('div', 'pay-l');
        l.append(el('b', '', r.business || r.name || (r.snippet ? r.snippet.slice(0, 70) + (r.snippet.length > 70 ? '…' : '') : 'Preview request')), el('span', 'muted small', [r.name && r.business ? r.name : '', r.contact, r.date.toLocaleDateString('en-CA', {month: 'short', day: 'numeric'})].filter(Boolean).join(' · ')));
        if (/test/i.test(r.snippet)) l.append(el('span', 'small muted', 'Test submission'));
        li.append(l, link('Open email', 'https://mail.google.com/mail/u/0/#all/' + r.thread, 'btn mini'));
        ul.append(li);
      });
      rq.append(ul);
    }

    // 3. Previews & client sites
    const live = panel('Previews & client sites');
    const rows = [];
    (D.clients || []).filter((c) => c.site_url).forEach((c) => rows.push([c.business, c.site_url, 'Client · ' + (c.plan || '') + (c.status ? ' · ' + c.status : '')]));
    (D.leads || []).filter((l) => l.preview_url).forEach((l) => rows.push([l.business, l.preview_url, 'Preview · ' + ({new: 'to call', contacted: 'called', replied: 'interested', preview: 'preview sent', signed: 'signed', lost: 'not now'}[l.stage] || l.stage)]));
    if (!rows.length) live.append(el('p', 'muted small', 'No previews yet. Previews Claude builds live at clearformstudio.ca/previews/<name>/. Paste a preview link into a company in Businesses → Clearform Studio → Clients & leads (“Preview link”) and it shows here.'));
    else { const ul = el('ul', 'items ws-links'); rows.forEach(([n, u, s]) => { const li = el('li', ''); const l = el('div', 'pay-l'); l.append(el('b', '', n), el('span', 'muted small', s)); li.append(l, link('Open ↗', u, 'btn mini')); ul.append(li); }); live.append(ul); }

    // 4. Your pages
    const pages = panel('Your pages');
    const pl = el('ul', 'items ws-links');
    PAGES.forEach(([n, u, s]) => { const li = el('li', ''); const l = el('div', 'pay-l'); l.append(el('b', '', n), el('span', 'muted small', s)); li.append(l, link('Open ↗', u, 'btn mini')); pl.append(li); });
    pages.append(pl);

    // 5. Prices on the site
    const pr = panel('Prices on your site', 'CAD + GST · monthly plans: 30 days’ notice');
    const cards = el('div', 'cards');
    PLANS.forEach(([n, p, d]) => { const c = el('div', 'card'); c.append(el('div', 'k', n), el('div', 'v ws-price', p), el('div', 'n', d)); cards.append(c); });
    pr.append(cards, el('p', 'muted small', 'Want to change a price? Ask Claude: it updates the site and HQ together.'));

    // 6. To-dos: the same self-updating list as Businesses → Clearform Studio
    const td = window.HQ_BIZ && window.HQ_BIZ.todoPanel ? window.HQ_BIZ.todoPanel(ctx, 'studio') : el('span');

    // 7. Tools
    const tools = panel('Tools & logins');
    const tg = el('div', 'ws-tools');
    TOOLS.forEach(([n, u, s]) => { const a = link('', u, 'ws-tool'); a.append(el('b', '', n + ' ↗'), el('span', 'muted small', s)); tg.append(a); });
    tools.append(tg);

    // Visitor stats panel lives here too (filled by tabs.js)
    const vis = $('site-visitors');
    // Even rows: each pair sits side by side and lines up
    const pair = (a, b) => { const r = el('div', 'ws-row'); r.append(a, b); return r; };
    root.replaceChildren(sites, ...(vis ? [vis] : []), pair(rq, live), pair(pages, pr), pair(td, tools));
  }

  function render(c) {
    ctx = c;
    draw();
    if (document.body.dataset.view === 'website') { ping(); loadRequests(); }
  }
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('.tab[data-tab="website"]'); if (t && ctx) setTimeout(() => { ping(); loadRequests(); }, 50); });
  window.HQ_WEBSITE = {render, draw};
})();
