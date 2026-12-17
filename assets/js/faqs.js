(() => {
  const root = document.querySelector('[data-faq-index]');
  const form = document.querySelector('[data-faq-search]');
  if (!root || !form) return;
  const input = form.querySelector('input[type="search"]');
  const status = document.getElementById('faq-status');
  if (!input || !status) return;
  const doc = document.documentElement;
  doc.setAttribute('data-faq-ready', '');
  const empty = root.querySelector('[data-faq-empty]');
  const groups = [...root.querySelectorAll('[data-faq-group]')];
  const topics = [...root.querySelectorAll('[data-faq-topic]')];
  const sets = [...root.querySelectorAll('[data-faq-set]')].map((el) => {
    const n = el.querySelector('[data-faq-set-count]');
    return { el, n, first: n.textContent, total: el.querySelectorAll('details[data-faq]').length };
  });

  const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'");
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const words = (query) => fold(query).split(/[^\p{L}\p{N}']+/u).map((w) => w.replace(/^'+|'+$/g, '')).filter((w) => w.length > 1 || /\d/.test(w));
  const starts = (w) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${escape(w)}`, 'u');
  const items = [...root.querySelectorAll('details[data-faq]')].map((el) => {
    const set = el.closest('[data-faq-set]');
    const title = set ? fold(set.querySelector('.faq-set__title').textContent) + ' ' : '';
    return { el, group: el.closest('[data-faq-group]'), set, question: title + fold(el.querySelector('summary').textContent), all: title + fold(el.textContent) };
  });
  const firstStatus = status.textContent;
  const plural = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'question' : 'questions'}`;
  let openedBySearch = [];
  let timer;

  const setHash = (id, push) => {
    try { window.history[push ? 'pushState' : 'replaceState'](null, '', id ? `#${encodeURIComponent(id)}` : window.location.pathname + window.location.search); }
    catch (e) { /* a browser that won't change a page's address from disk */ }
  };

  function unmark() {
    root.querySelectorAll('mark.faq-mark').forEach((m) => {
      const parent = m.parentNode;
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    });
  }

  function mark(el, list) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(escape).join('|')})`, 'giu');
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const text = node.nodeValue;
      const folded = fold(text);
      if (folded.length !== text.length) continue;   // a letter that folds into two: leave this bit unmarked
      pattern.lastIndex = 0;
      let match = pattern.exec(folded);
      if (!match) continue;
      const frag = document.createDocumentFragment();
      let last = 0;
      while (match) {
        if (match.index > last) frag.append(text.slice(last, match.index));
        const m = document.createElement('mark');
        m.className = 'faq-mark';
        m.textContent = text.slice(match.index, match.index + match[0].length);
        frag.append(m);
        last = match.index + match[0].length;
        match = pattern.exec(folded);
      }
      frag.append(text.slice(last));
      node.parentNode.replaceChild(frag, node);
    }
  }

  function remember(query) {
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query); else url.searchParams.delete('q');
    if (query) url.hash = '';
    try { window.history.replaceState(null, '', url); } catch (e) { /* as in setHash(): the search still works */ }
  }

  function open(el) {
    if (!el.open) {
      el.open = true;
      openedBySearch.push(el);
    }
  }

  function search(raw) {
    const query = raw.trim().replace(/\s+/g, ' ');
    const list = words(query);
    unmark();
    openedBySearch.forEach((el) => { el.open = false; });
    openedBySearch = [];
    doc.toggleAttribute('data-faq-searching', list.length > 0);
    if (!list.length) {
      items.forEach((it) => { it.el.hidden = false; });
      sets.forEach((s) => { s.el.hidden = false; s.n.textContent = s.first; });
      groups.forEach((g) => { g.hidden = false; });
      topics.forEach((t) => { t.hidden = false; });
      if (empty) empty.hidden = true;
      status.textContent = firstStatus;
      remember('');
      return;
    }
    const tests = list.map(starts);
    const kept = new Set();
    const perSet = new Map();
    let found = 0;
    for (const it of items) {
      const hit = tests.every((t) => t.test(it.all));
      it.el.hidden = !hit;
      if (!hit) continue;
      found += 1;
      kept.add(it.group);
      if (it.set) perSet.set(it.set, (perSet.get(it.set) || 0) + 1);
      mark(it.el, list);
      if (!tests.every((t) => t.test(it.question))) open(it.el);
    }
    sets.forEach((s) => {
      const n = perSet.get(s.el) || 0;
      s.el.hidden = !n;
      s.n.textContent = n === s.total ? s.first : `${n} of ${plural(s.total)}`;
      if (n) mark(s.el.querySelector('.faq-set__title'), list);
    });
    groups.forEach((g) => { g.hidden = !kept.has(g); });
    topics.forEach((t) => { t.hidden = !t.querySelector('[data-faq-group]:not([hidden])'); });
    if (empty) empty.hidden = found > 0;
    status.textContent = found
      ? `${found.toLocaleString('en-US')} ${found === 1 ? 'question matches' : 'questions match'} “${query}”.`
      : `No questions match “${query}”.`;
    remember(query);
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => search(input.value), 150);
  });
  input.addEventListener('search', () => { clearTimeout(timer); search(input.value); });   // the field's own clear button
  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); search(input.value); });

  const views = [...root.querySelectorAll('[data-faq-view]')];
  const desk = document.getElementById('faq-desk');
  function setView(id) {
    if (!topics.length) return;
    const topic = topics.find((t) => t.id === id) || topics[0];
    topics.forEach((t) => t.toggleAttribute('data-off', t !== topic));
    views.forEach((a) => {
      if (a.dataset.faqView === topic.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  views.forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    setView(a.dataset.faqView);
    setHash(a.dataset.faqView, false);
    if (desk && desk.getBoundingClientRect().top < 0) desk.scrollIntoView({ block: 'start' });
  }));

  function finder(box) {
    const qs = document.getElementById(box.dataset.faqFinder);
    const field = box.querySelector('[data-faq-program-q]');
    const buttons = [...box.querySelectorAll('[data-faq-level]')];
    const rows = [...box.querySelectorAll('.faq-programs li')];
    const note = box.querySelector('[data-faq-finder-status]');
    const back = qs.querySelector('[data-faq-back]');
    const programs = [...qs.querySelectorAll('[data-faq-set]')];
    const levels = [...qs.querySelectorAll(':scope > [data-faq-group]')];
    const names = new Map(rows.map((li) => [li, fold(li.querySelector('.faq-program__name').textContent)]));
    const state = { level: box.dataset.faqDefault || '', chosen: '' };
    box.querySelectorAll('[data-faq-js]').forEach((el) => { el.hidden = false; });

    function list() {
      const typed = field.value.trim().replace(/\s+/g, ' ');
      const tests = words(typed).map(starts);
      let n = 0;
      rows.forEach((li) => {
        const show = tests.length ? tests.every((t) => t.test(names.get(li))) : !!state.level && li.dataset.level === state.level;
        li.hidden = !show;
        if (show) n += 1;
      });
      box.dataset.mode = tests.length ? 'text' : state.level ? 'level' : 'idle';
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(!tests.length && b.dataset.faqLevel === state.level)));
      if (tests.length) {
        note.textContent = n ? `${n} ${n === 1 ? 'program matches' : 'programs match'} “${typed}”.` : `No program matches “${typed}”. Try part of its name, or choose a level.`;
      } else {
        note.textContent = state.level ? `${n} programs.` : '';
      }
    }
    function choose(id) {
      const set = id ? document.getElementById(id) : null;
      state.chosen = set && qs.contains(set) ? id : '';
      programs.forEach((s) => s.toggleAttribute('data-off', s.id !== state.chosen));
      levels.forEach((g) => g.toggleAttribute('data-off', !state.chosen || !g.contains(set)));
      back.hidden = !state.chosen;
      box.toggleAttribute('data-faq-chosen', !!state.chosen);
      if (state.chosen && !field.value.trim()) state.level = set.closest('[data-faq-group]').id;
      list();
    }
    function setLevel(id) {
      field.value = '';
      state.level = id;
      choose('');
    }
    field.addEventListener('input', () => { if (state.chosen) choose(''); else list(); });
    field.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();   // the field is not a form's: Enter goes to the first program listed
      const first = rows.find((li) => !li.hidden);
      if (first) first.querySelector('a').focus();
    });
    buttons.forEach((b) => b.addEventListener('click', () => setLevel(b.dataset.faqLevel)));
    return { box, qs, choose, setLevel };
  }
  const finders = [...root.querySelectorAll('[data-faq-finder]')].map(finder);

  function route(id) {
    const target = id ? document.getElementById(id) : null;
    if (!target || !root.contains(target)) return null;
    if (target.hidden || target.closest('[hidden]')) {
      input.value = '';
      search('');
      setHash(id, false);
    }
    const topic = target.closest('[data-faq-topic]');
    if (topic) setView(topic.id);
    for (const f of finders) {
      if (target === f.box) { f.choose(''); return f.box; }
      if (!f.qs.contains(target)) continue;
      const set = target.closest('[data-faq-set]');
      if (set) { f.choose(set.id); return target; }
      const level = target.closest('[data-faq-group]');
      if (level) f.setLevel(level.id); else f.choose('');
      return f.box;
    }
    return target;
  }
  function land(dest) {
    if (dest.matches('details[data-faq]')) {
      dest.open = true;
      dest.querySelector('summary').focus({ preventScroll: true });
    } else if (dest.matches('[data-faq-finder]')) {
      dest.querySelector('[data-faq-program-q]').focus({ preventScroll: true });
    }
    dest.scrollIntoView({ block: 'start' });
  }
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute('data-faq-view') || !root.contains(a)) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    const dest = route(id);
    if (!dest) return;
    if (dest !== document.getElementById(id) || decodeURIComponent(window.location.hash.slice(1)) === id) {
      e.preventDefault();
      setHash(id, true);
      land(dest);
    }
  }, true);
  window.addEventListener('hashchange', () => {
    const dest = route(decodeURIComponent(window.location.hash.slice(1)));
    if (dest) requestAnimationFrame(() => land(dest));
  });

  document.querySelectorAll('[data-faq-try]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    input.value = a.dataset.faqTry;
    clearTimeout(timer);
    search(input.value);
    form.scrollIntoView({ block: 'start' });
    input.focus({ preventScroll: true });
  }));

  setView(null);
  finders.forEach((f) => f.choose(''));
  const firstHash = decodeURIComponent(window.location.hash.slice(1));   // read before a search from the address takes it away
  const asked = new URL(window.location.href).searchParams.get('q');
  if (asked) {
    input.value = asked;
    search(asked);
  }
  if (firstHash) {
    const dest = route(firstHash);
    if (dest) requestAnimationFrame(() => land(dest));
  }
})();
