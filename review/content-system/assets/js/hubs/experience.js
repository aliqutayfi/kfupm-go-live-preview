{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  for (const list of document.querySelectorAll('[data-stage]')) {
    const items = [...list.children];
    list.dataset.stage = 'on';   /* from here the marked story alone is shown: the sheet's :hover and :focus rules stand down */
    const show = (item) => {
      if (item.classList.contains('is-active')) return;
      for (const other of items) other.classList.toggle('is-active', other === item);
    };
    for (const item of items) {
      item.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') show(item); });
      item.addEventListener('focusin', () => show(item));
    }
  }

  for (const box of document.querySelectorAll('[data-tabs]')) {
    const list = box.querySelector('[data-tabs-list]');
    const tabs = [...(list?.querySelectorAll('[data-tab]') ?? [])];
    const panels = tabs.map((tab) => document.getElementById(tab.dataset.tab));
    if (!list || !tabs.length || panels.some((panel) => !panel)) continue;
    const prevs = [...box.querySelectorAll('[data-tabs-prev]')];
    const nexts = [...box.querySelectorAll('[data-tabs-next]')];
    const extras = [...box.querySelectorAll('[data-tabs-extra]')];
    const ends = box.hasAttribute('data-tabs-ends');
    const from = box.dataset.tabsFrom ? matchMedia(`(min-width: ${box.dataset.tabsFrom})`) : null;
    const shell = list.closest('[hidden]');
    const named = panels.map((panel) => panel.getAttribute('aria-labelledby'));
    let at = Math.max(0, panels.findIndex((panel) => '#' + panel.id === location.hash));
    let on = false;

    const select = (n, moved) => {
      at = n;
      if (moved) box.classList.add('is-moved');   /* the sheet lets the parts move only from the reader's first choice on */
      box.style.setProperty('--at', n);
      tabs.forEach((tab, k) => {
        tab.setAttribute('aria-selected', k === n ? 'true' : 'false');
        tab.tabIndex = k === n ? 0 : -1;
        panels[k].classList.toggle('is-shown', k === n);
      });
      if (ends) {
        for (const button of prevs) button.setAttribute('aria-disabled', n === 0 ? 'true' : 'false');
        for (const button of nexts) button.setAttribute('aria-disabled', n === tabs.length - 1 ? 'true' : 'false');
      }
      if (moved && list.scrollWidth > list.clientWidth) {
        const row = list.getBoundingClientRect();
        const mark = tabs[n].getBoundingClientRect();
        list.scrollBy({ left: mark.left - row.left - (row.width - mark.width) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
      }
    };
    const step = (by, button) => {
      if (!on) return;
      const n = ends ? Math.min(Math.max(at + by, 0), tabs.length - 1) : (at + by + tabs.length) % tabs.length;
      if (n === at) return;
      select(n, true);
      if (!button.hasAttribute('data-tabs-top')) return;
      tabs[n].focus({ preventScroll: true });
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
      if (box.getBoundingClientRect().top < header) box.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
    };
    const start = () => {
      on = true;
      list.setAttribute('role', 'tablist');
      for (const li of list.children) li.setAttribute('role', 'presentation');
      tabs.forEach((tab, k) => {
        tab.setAttribute('role', 'tab');
        tab.id ||= tab.dataset.tab + '-tab';
        tab.setAttribute('aria-controls', panels[k].id);
        panels[k].setAttribute('role', 'tabpanel');
        if (!named[k]) panels[k].setAttribute('aria-labelledby', tab.id);
        panels[k].tabIndex = 0;
      });
      list.hidden = false;
      if (shell) shell.hidden = false;
      for (const part of extras) part.hidden = false;
      box.classList.add('is-ready');
      select(at, false);
    };
    const stop = () => {
      on = false;
      list.removeAttribute('role');
      list.hidden = true;
      if (shell) shell.hidden = true;
      for (const part of extras) part.hidden = true;
      for (const li of list.children) li.removeAttribute('role');
      tabs.forEach((tab, k) => {
        panels[k].removeAttribute('role');
        panels[k].removeAttribute('tabindex');
        if (!named[k]) panels[k].removeAttribute('aria-labelledby');
        panels[k].classList.remove('is-shown');
      });
      box.classList.remove('is-ready');
    };

    tabs.forEach((tab, k) => tab.addEventListener('click', () => select(k, true)));
    list.addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;   /* the browser's own keys (Alt+Left is Back) */
      const back = getComputedStyle(list).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      const forth = back === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
      let n = at;
      if (event.key === forth) n = ends ? Math.min(at + 1, tabs.length - 1) : (at + 1) % tabs.length;
      else if (event.key === back) n = ends ? Math.max(at - 1, 0) : (at - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') n = 0;
      else if (event.key === 'End') n = tabs.length - 1;
      else return;
      event.preventDefault();
      select(n, true);
      tabs[n].focus({ preventScroll: true });
    });
    for (const button of prevs) button.addEventListener('click', () => step(-1, button));
    for (const button of nexts) button.addEventListener('click', () => step(1, button));

    if (!from || from.matches) start();
    from?.addEventListener('change', () => { if (from.matches && !on) start(); else if (!from.matches && on) stop(); });
    addEventListener('hashchange', () => {
      const n = panels.findIndex((panel) => '#' + panel.id === location.hash);
      if (on && n >= 0 && n !== at) select(n, true);
    });
  }

  const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  for (const box of document.querySelectorAll('[data-filter]')) {
    const section = box.closest('section') || box.parentElement;
    const input = box.querySelector('[data-filter-input]');
    const chips = [...box.querySelectorAll('[data-filter-chip]')];
    const status = box.querySelector('[data-filter-status]');
    const empty = section.querySelector('[data-filter-empty]');
    const said = empty?.querySelector('[data-filter-said]');
    const clear = section.querySelector('[data-filter-clear]');
    const groups = [...section.querySelectorAll('[data-filter-group]')];
    const rows = groups.flatMap((group) => [...group.querySelectorAll('ul > li')].map((item) => ({ item, group, text: fold(item.textContent) })));
    const many = box.dataset.many;
    let chosen = '';
    let elsewhere = false;   /* the words are in no name of the chosen group, but in another group's */
    const apply = () => {
      const asked = fold(input.value).split(' ').filter(Boolean);
      const left = new Map(groups.map((group) => [group, 0]));
      let shown = 0;
      let named = 0;
      for (const row of rows) {
        const holds = asked.every((word) => row.text.includes(word));
        const keep = holds && (!chosen || row.group.dataset.filterGroup === chosen);
        if (holds) named += 1;
        row.item.hidden = !keep;
        if (keep) { shown += 1; left.set(row.group, left.get(row.group) + 1); }
      }
      for (const group of groups) group.hidden = left.get(group) === 0;
      section.classList.toggle('is-filtered', asked.length > 0);
      status.textContent = shown === rows.length ? `${rows.length} ${many}` : `${shown} of ${rows.length} ${many}`;
      elsewhere = shown === 0 && named > 0;
      if (said) said.textContent = elsewhere ? said.dataset.elsewhere : said.dataset.none;
      if (clear?.dataset.all) clear.textContent = elsewhere ? clear.dataset.groups : clear.dataset.all;
      if (empty) empty.hidden = shown > 0;
    };
    const choose = (value) => {
      chosen = value;
      for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.filterChip === value));
      apply();
    };
    let timer = 0;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 120); });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && input.value) { input.value = ''; apply(); event.preventDefault(); }
    });
    for (const chip of chips) chip.addEventListener('click', () => choose(chip.dataset.filterChip));
    clear?.addEventListener('click', () => { if (!elsewhere) input.value = ''; choose(''); input.focus(); });
    box.hidden = false;
  }
}

for (const box of document.querySelectorAll('[data-rc-finder]')) {
  const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const split = (text) => ' ' + fold(text).replace(/[^\p{L}\p{N}-]+/gu, ' ').trim();
  const both = (text) => split(text) + split(text.replace(/-/g, ' '));
  const section = box.closest('section');
  const input = box.querySelector('[data-rc-input]');
  const chips = [...box.querySelectorAll('[data-rc-chip]')];
  const status = box.querySelector('[data-rc-status]');
  const empty = section.querySelector('[data-rc-empty]');
  const rows = [...section.querySelectorAll('[data-rc-kind]')].map((item) => ({
    item, kind: item.dataset.rcKind, text: both(item.querySelector('.rc-row__text').textContent + ' ' + item.dataset.rcAlso) }));
  let chosen = '';
  let timer = 0;
  const apply = () => {
    clearTimeout(timer);
    const asked = split(input.value).split(' ').filter(Boolean);
    let shown = 0;
    for (const row of rows) {
      const keep = (!chosen || row.kind === chosen) && asked.every((word) => row.text.includes(' ' + word));
      row.item.hidden = !keep;
      if (keep) shown += 1;
    }
    section.querySelector('.rc-list').hidden = shown === 0;
    empty.hidden = shown > 0;
    status.textContent = `${shown} ${shown === 1 ? box.dataset.one : box.dataset.many}`;
  };
  const choose = (value) => {
    chosen = value;
    for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.rcChip === value));
    apply();
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 120); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && input.value) { input.value = ''; apply(); event.preventDefault(); }
  });
  for (const chip of chips) chip.addEventListener('click', () => choose(chip.dataset.rcChip));
  section.querySelector('[data-rc-clear]').addEventListener('click', () => { input.value = ''; choose(''); input.focus(); });
  box.hidden = false;
  if (input.value) apply();
}
