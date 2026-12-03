// Small things that make HQ nicer to use: confetti on wins, the + button gets out of the way while you scroll,
// the tab bar follows you, and very long sections on a phone start short with a "Show all" button.
(function () {
  const still = () => document.body.classList.contains('no-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => window.matchMedia('(max-width: 899px)').matches;

  // ---------- Confetti ----------
  const COLORS = ['#F2B061', '#E08A3C', '#8FB996', '#93C5FD', '#F6E7CB'];
  function pop(x, y) {
    if (still()) return;
    const box = document.createElement('div'); box.className = 'fx-pop'; box.style.left = x + 'px'; box.style.top = y + 'px';
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('i'), a = (i / 16) * Math.PI * 2 + Math.random() * 0.5, d = 38 + Math.random() * 46;
      p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d - 18 + 'px');
      p.style.setProperty('--r', Math.round(Math.random() * 540 - 270) + 'deg');
      p.style.background = COLORS[i % COLORS.length]; if (i % 3 === 0) p.style.borderRadius = '50%';
      p.style.animationDelay = Math.round(Math.random() * 60) + 'ms';
      box.append(p);
    }
    document.body.append(box); setTimeout(() => box.remove(), 1000);
  }
  const WIN = /^(done|mark paid|✓ done|complete|mark done)$/i;
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (b && WIN.test(b.textContent.trim())) { pop(e.clientX, e.clientY); return; }
    const cb = e.target.matches && e.target.matches('input[type="checkbox"]') ? e.target : null;
    if (cb && cb.checked && cb.closest('#today, #goals, #school, #biz, #website') && !cb.closest('.selbar, .mrow')) pop(e.clientX, e.clientY);
  }, true);

  // ---------- + button hides while you scroll down, comes back when you scroll up ----------
  let lastY = 0, tick = false;
  window.addEventListener('scroll', () => {
    if (tick) return; tick = true;
    requestAnimationFrame(() => {
      const y = window.scrollY, d = y - lastY;
      if (d > 6 && y > 140) document.body.classList.add('fab-away'); else if (d < -6 || y < 60) document.body.classList.remove('fab-away');
      lastY = y; tick = false;
    });
  }, {passive: true});

  // ---------- Tab bar keeps the tab you're on in view ----------
  document.querySelectorAll('.tabs .tab').forEach((b) => b.addEventListener('click', () => {
    document.body.classList.remove('fab-away');
    if (phone()) setTimeout(() => b.scrollIntoView({inline: 'center', block: 'nearest', behavior: still() ? 'auto' : 'smooth'}), 30);
  }));

  // ---------- Long sections on a phone start short ----------
  const open = new Set();
  const LONG = '#today-night, #learn .panel:not(.fold):not(.continue), #website .ws-row > *, #website .panel, #automations .panel, #subs .panel';
  function clamp() {
    if (!phone()) { document.querySelectorAll('.fx-clamp').forEach((n) => { n.classList.remove('fx-clamp'); const m = n.querySelector(':scope > .fx-more'); if (m) m.remove(); }); return; }
    document.querySelectorAll(LONG).forEach((n) => {
      if (n.offsetParent === null) return;
      const key = n.closest('.view').id + '|' + ((n.querySelector('h2, h3') || {}).textContent || '');
      if (open.has(key)) { n.classList.remove('fx-clamp'); return; }
      if (n.classList.contains('fx-clamp') && n.querySelector(':scope > .fx-more')) return;
      if (!n.classList.contains('fx-clamp') && n.scrollHeight < 760) return;
      n.classList.add('fx-clamp');
      const m = document.createElement('button'); m.type = 'button'; m.className = 'fx-more'; m.textContent = 'Show all';
      m.addEventListener('click', () => { open.add(key); n.classList.remove('fx-clamp'); m.remove(); });
      n.append(m);
    });
  }
  let t = 0; const later = () => { if (t) return; t = setTimeout(() => { t = 0; clamp(); }, 200); };
  const main = document.querySelector('.main') || document.body;
  new MutationObserver((muts) => { if (muts.some((m) => ![...m.addedNodes].every((x) => x.classList && x.classList.contains('fx-more')))) later(); }).observe(main, {childList: true, subtree: true});
  window.addEventListener('resize', later); later();

  window.HQ_FX = {pop};
})();
