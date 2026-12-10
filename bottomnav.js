// Phone: app-style bottom bar with the 4 main tabs + More. More opens a sheet with every other tab and search.
// The full tab list still exists (hidden on phones) so swiping, the sidebar on laptops and everything else keep working.
(function () {
  const MAIN = [['today', 'Today'], ['calendar', 'Calendar'], ['money', 'Money'], ['goals', 'Goals']];
  const tabBtn = (k) => document.querySelector('.tabs .tab[data-tab="' + k + '"]');
  const bar = document.createElement('nav'); bar.className = 'bnav'; bar.setAttribute('aria-label', 'Main');
  const items = {};
  MAIN.forEach(([k, label]) => {
    const src = tabBtn(k); if (!src) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bn'; b.dataset.tab = k;
    const svg = src.querySelector('svg'); if (svg) b.append(svg.cloneNode(true));
    const t = document.createElement('span'); t.textContent = label; b.append(t);
    b.addEventListener('click', () => { src.click(); window.scrollTo(0, 0); });
    bar.append(b); items[k] = b;
  });
  // New, in the middle of the bar: it never covers anything
  const add = document.createElement('button'); add.type = 'button'; add.className = 'bn bn-add'; add.dataset.act = 'add'; add.setAttribute('aria-label', 'New');
  add.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  bar.insertBefore(add, bar.children[2] || null);
  const more = document.createElement('button'); more.type = 'button'; more.className = 'bn bn-more';
  more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg><span>More</span>';
  bar.append(more);
  // Badge for Mail (unread/urgent dot) shows on More when it's somewhere inside
  more.addEventListener('click', () => {
    const U = window.HQ_UI; if (!U) return;
    const grid = document.createElement('div'); grid.className = 'more-grid';
    const search = document.createElement('button'); search.type = 'button'; search.className = 'more-search'; search.textContent = 'Search HQ…';
    let sh;
    search.addEventListener('click', () => { sh.close(); const s = document.querySelector('[data-act="search"]'); if (s) s.click(); });
    document.querySelectorAll('.tabs .tab').forEach((src) => {
      const k = src.dataset.tab; if (MAIN.some(([m]) => m === k)) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'more-it' + (src.classList.contains('on') ? ' on' : '');
      const svg = src.querySelector('svg'); if (svg) b.append(svg.cloneNode(true));
      const t = document.createElement('span'); t.textContent = (src.querySelector('span') || src).textContent.trim(); b.append(t);
      if (src.dataset.badge) { const x = document.createElement('i'); x.textContent = src.dataset.badge; b.append(x); }
      b.addEventListener('click', () => { sh.close(); src.click(); window.scrollTo(0, 0); });
      grid.append(b);
    });
    const wrap = document.createElement('div'); wrap.append(search, grid);
    sh = U.sheet('More', wrap, {noFocus: true});
    sh.box.classList.add('more-sheet');
  });
  document.body.append(bar);
  document.body.classList.add('has-bnav');
  const sync = () => {
    const on = document.querySelector('.tabs .tab.on'); const k = on && on.dataset.tab;
    Object.entries(items).forEach(([key, b]) => b.classList.toggle('on', key === k));
    more.classList.toggle('on', !!k && !items[k]);
    // A red dot on More when a tab inside it has a badge
    const hot = [...document.querySelectorAll('.tabs .tab')].some((t) => !items[t.dataset.tab] && t.dataset.badge);
    more.classList.toggle('hot', hot);
    Object.entries(items).forEach(([key, b]) => { const t = tabBtn(key); b.dataset.badge = (t && t.dataset.badge) || ''; });
  };
  new MutationObserver(sync).observe(document.querySelector('.tabs'), {subtree: true, attributes: true, attributeFilter: ['class', 'data-badge'], childList: true, characterData: true});
  sync();
})();
