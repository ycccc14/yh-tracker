// Liquid Glass motion, display only: the chosen pill slides between options (tab bar and segmented switches)
// instead of jumping. It watches what the app draws and animates the change; it never reads or writes data and
// never handles a tap. Lessons from the ZR & YC app on iPhone: animate transform only, hide the real pill while the
// moving copy is shown (no fade-in of the real one), and always clean up, even if an animation is cut short.
'use strict';
(function () {
  if (!window.MutationObserver || !Element.prototype.animate) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const kept = new WeakMap(); // switches that stay on screen (tab bar, switches in a sheet): where their pill was
  let viewPills = new Map(); // switches on the page, which is redrawn on every change: by their order on the page
  let lastWrap = null;

  const box = (el, parent) => {
    const a = el.getBoundingClientRect();
    const b = parent.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };

  function slide(group, on, was, now) {
    if (!was || !now.w || (Math.abs(was.x - now.x) < 1 && Math.abs(was.y - now.y) < 1)) return;
    const cs = getComputedStyle(on);
    const thumb = document.createElement('div');
    thumb.className = 'mo-thumb';
    thumb.setAttribute('data-mo', '');
    thumb.style.cssText = `left:${now.x}px;top:${now.y}px;width:${now.w}px;height:${now.h}px;transform-origin:0 0;` +
      `background:${cs.backgroundImage === 'none' ? '' : cs.backgroundImage + ','}${cs.backgroundColor};box-shadow:${cs.boxShadow};border-radius:${cs.borderRadius}`;
    group.appendChild(thumb);
    on.classList.add('mo-hold');
    const from = `translate(${was.x - now.x}px,${was.y - now.y}px) scale(${was.w / now.w},${was.h / now.h})`;
    const anim = thumb.animate([{ transform: from }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.25, .9, .3, 1)' });
    let ended = false;
    const done = () => { if (ended) return; ended = true; on.classList.remove('mo-hold'); thumb.remove(); };
    anim.onfinish = done;
    anim.oncancel = done;
    setTimeout(done, 650);
  }

  function run() {
    const wrap = document.querySelector('#view > div');
    if (wrap !== lastWrap) { // a new page: its switches start where they are, nothing slides in from the last page
      if (wrap && wrap.classList.contains('screen')) viewPills = new Map();
      lastWrap = wrap;
    }
    const tabs = document.getElementById('tabs');
    const groups = [];
    if (tabs && !tabs.hidden) groups.push([tabs, ':scope > .tab.on']);
    document.querySelectorAll('.seg').forEach((g) => groups.push([g, ':scope > button.on']));
    let i = 0;
    groups.forEach(([group, sel]) => {
      const onPage = !!group.closest('#view');
      const key = onPage ? i++ : group;
      const store = onPage ? viewPills : kept;
      const on = group.querySelector(sel);
      if (!on || !group.offsetParent && group !== tabs) { store.delete(key); return; }
      const now = box(on, group);
      const was = store.get(key);
      store.set(key, now);
      slide(group, on, was, now);
    });
  }

  // only our own pill coming and going is ignored
  const ours = (rec) => {
    if (rec.target.closest && rec.target.closest('[data-mo]')) return true;
    const nodes = [...rec.addedNodes, ...rec.removedNodes];
    return nodes.length > 0 && nodes.every((n) => n.nodeType === 1 && n.hasAttribute('data-mo'));
  };
  let queued = false;
  const queue = () => { if (!queued) { queued = true; Promise.resolve().then(() => { queued = false; run(); }); } };
  function start() {
    const mo = new MutationObserver((recs) => { if (!recs.every(ours)) queue(); });
    ['view', 'tabs', 'sheets'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    });
    run();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
