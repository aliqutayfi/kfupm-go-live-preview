
for (const list of document.querySelectorAll('.hp-nav > ul')) {
  const here = list.querySelector('[aria-current="page"]') || list.querySelector('[aria-current]');
  if (!here || list.scrollWidth <= list.clientWidth) continue;
  const box = list.getBoundingClientRect();
  const item = here.getBoundingClientRect();
  list.scrollLeft += item.left - box.left - (box.width - item.width) / 2;
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
for (const nav of document.querySelectorAll('[data-onpage]')) {
  const row = nav.querySelector(':scope > ul');
  const pairs = [...(row?.querySelectorAll('a[href^="#"]') ?? [])]
    .map((link) => [link, document.getElementById(decodeURIComponent(link.hash.slice(1)))])
    .filter(([, part]) => part);
  if (!row || !pairs.length) continue;
  const more = row.querySelector(':scope > .hp-onpage__more');
  const toggle = more?.querySelector('button[aria-controls]');
  const drop = toggle ? document.getElementById(toggle.getAttribute('aria-controls')) : null;
  const list = drop?.querySelector('ul');
  let marked = null;

  const markMore = () => {
    if (!list) return;
    const here = Number.isInteger(marked) && marked >= 0 ? pairs[marked][0] : null;
    toggle.toggleAttribute('data-current', Boolean(here && list.contains(here)));
  };

  if (list) {
    const items = [...row.children].filter((item) => item !== more);
    const labels = [...toggle.querySelectorAll('.hp-onpage__label')];
    const close = () => { toggle.setAttribute('aria-expanded', 'false'); drop.hidden = true; };
    let width = -1;
    const layout = (again) => {
      if (!again && row.clientWidth === width) return;
      width = row.clientWidth;
      const active = document.activeElement;
      const moving = items.some((item) => item.contains(active));
      for (const item of items) row.insertBefore(item, more);
      more.hidden = true;
      labels.forEach((label, n) => { label.hidden = n > 0; });
      const style = getComputedStyle(row);
      const gap = parseFloat(style.columnGap) || 0;
      const room = row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 0.5;
      const sizes = items.map((item) => item.getBoundingClientRect().width);
      if (sizes.reduce((sum, size) => sum + size, 0) + gap * (items.length - 1) > room) {
        more.hidden = false;
        let used = more.getBoundingClientRect().width;
        let shown = 0;
        while (shown < items.length && used + gap + sizes[shown] <= room) used += gap + sizes[shown++];
        list.append(...items.slice(shown));
        if (!shown) labels.forEach((label, n) => { label.hidden = n === 0; });
      }
      if (more.hidden) close();
      if (moving && document.activeElement !== active) (drop.hidden && list.contains(active) ? toggle : active).focus({ preventScroll: true });
      markMore();
    };
    nav.dataset.moreReady = '';
    layout(true);
    new ResizeObserver(() => layout()).observe(row);
    document.fonts?.ready.then(() => layout(true));
    document.fonts?.addEventListener('loadingdone', () => layout(true));
    list.addEventListener('click', (event) => { if (event.target.closest('a')) close(); });
    toggle.addEventListener('click', () => requestAnimationFrame(() => {
      if (drop.hidden) return;
      const below = drop.getBoundingClientRect().bottom + 16 - innerHeight;
      const room = nav.getBoundingClientRect().top - (parseFloat(getComputedStyle(nav).top) || 0);
      const by = Math.min(below, room);
      if (by > 0) scrollBy({ top: by, behavior: reduce.matches ? 'instant' : 'smooth' });
    }));
    more.addEventListener('focusout', (event) => { if (event.relatedTarget && !more.contains(event.relatedTarget)) close(); });
  }

  const mark = (index) => {
    if (index === marked) return;
    marked = index;
    pairs.forEach(([link], n) => {
      if (n === index) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    markMore();
    if (list || row.scrollWidth <= row.clientWidth) return;
    const behavior = reduce.matches ? 'auto' : 'smooth';
    if (index < 0) { row.scrollTo({ left: 0, behavior }); return; }
    const a = pairs[index][0].getBoundingClientRect();
    const r = row.getBoundingClientRect();
    row.scrollBy({ left: a.left + a.width / 2 - (r.left + r.width / 2), behavior });
  };
  let waiting = false;
  const update = () => {
    waiting = false;
    const line = innerHeight * 0.3;
    let current = -1;
    pairs.forEach(([, part], n) => { if (part.getBoundingClientRect().top <= line) current = n; });
    mark(current);
  };
  const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon, { passive: true });
  update();
}
