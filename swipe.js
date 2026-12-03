// Swipe left/right on a phone to move to the next/previous tab.
// Ignores swipes that start in things that scroll sideways, in forms, near the screen edges (iOS back gesture),
// or while a sheet, an open doc or full-screen email is up.
(function () {
  const phone = () => window.matchMedia('(max-width: 899px)').matches;
  const tabs = () => [...document.querySelectorAll('.tabs .tab')].filter((b) => b.offsetParent !== null || getComputedStyle(b).display !== 'none');
  const blocked = (t) => {
    if (document.querySelector('.sheet-back, .focus:not([hidden]), .cmdk-back') || document.body.classList.contains('doc-open') || document.body.classList.contains('locked')) return true;
    for (let n = t; n && n !== document.body; n = n.parentElement) {
      if (n.matches && n.matches('input, textarea, select, [contenteditable="true"], iframe, canvas, .tabs, [data-noswipe], .gl-sun-track, .ev, .cal-grid')) return true;
      if (n.scrollWidth > n.clientWidth + 4) { const ox = getComputedStyle(n).overflowX; if (ox === 'auto' || ox === 'scroll') return true; }
    }
    return false;
  };
  let s = null;
  document.addEventListener('touchstart', (e) => {
    s = null;
    if (!phone() || e.touches.length !== 1) return;
    const p = e.touches[0];
    if (p.clientX < 24 || p.clientX > window.innerWidth - 24) return;
    if (blocked(e.target)) return;
    s = {x: p.clientX, y: p.clientY, t: Date.now(), dir: 0, view: document.querySelector('.view:not([hidden])')};
  }, {passive: true});
  document.addEventListener('touchmove', (e) => {
    if (!s) return;
    const p = e.touches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
    if (!s.dir && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) s.dir = Math.abs(dx) > Math.abs(dy) * 1.4 ? 1 : -1;
    if (s.dir === 1 && s.view && !document.body.classList.contains('no-motion')) { s.view.style.transition = 'none'; s.view.style.transform = 'translateX(' + Math.round(dx * 0.25) + 'px)'; s.view.style.opacity = String(1 - Math.min(Math.abs(dx) / 900, 0.25)); }
  }, {passive: true});
  const reset = (v) => { if (!v) return; v.style.transition = 'transform .18s ease, opacity .18s ease'; v.style.transform = ''; v.style.opacity = ''; setTimeout(() => { v.style.transition = ''; }, 200); };
  document.addEventListener('touchend', (e) => {
    if (!s) return;
    const st = s; s = null;
    const p = e.changedTouches[0], dx = p.clientX - st.x, dy = p.clientY - st.y;
    const go = st.dir === 1 && Math.abs(dx) > 70 && Math.abs(dy) < 60 && Date.now() - st.t < 700;
    if (!go || document.querySelector('.ev.dragging')) { reset(st.view); return; }
    const list = tabs(), i = list.findIndex((b) => b.classList.contains('on'));
    const next = list[i + (dx < 0 ? 1 : -1)];
    if (st.view) { st.view.style.transition = ''; st.view.style.transform = ''; st.view.style.opacity = ''; }
    if (!next) { reset(st.view); return; }
    next.click();
    next.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'});
    const v = document.querySelector('.view:not([hidden])');
    if (v && !document.body.classList.contains('no-motion')) { v.classList.remove('swipe-l', 'swipe-r'); void v.offsetWidth; v.classList.add(dx < 0 ? 'swipe-l' : 'swipe-r'); setTimeout(() => v.classList.remove('swipe-l', 'swipe-r'), 320); }
    if (navigator.vibrate) navigator.vibrate(8);
  }, {passive: true});
  document.addEventListener('touchcancel', () => { if (s) reset(s.view); s = null; }, {passive: true});
})();
