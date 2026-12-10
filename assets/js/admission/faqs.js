(() => {
  const root = document.querySelector('[data-faq-index]');
  const form = document.querySelector('[data-faq-search]');
  if (!root || !form) return;
  const input = form.querySelector('input[type="search"]');
  const status = document.getElementById('faq-status');
  const empty = root.querySelector('[data-faq-empty]');
  const groups = [...root.querySelectorAll('[data-faq-group]')];

  const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'");
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const items = [...root.querySelectorAll('details[data-faq]')].map((el) => ({
    el,
    group: el.closest('[data-faq-group]'),
    question: fold(el.querySelector('summary').textContent),
    all: fold(el.textContent),
  }));
  const counts = new Map([...root.querySelectorAll('[data-faq-count]')].map((n) => [n.dataset.faqCount, n]));
  const totals = new Map([...counts].map(([id, n]) => [id, n.textContent]));
  const firstStatus = status.textContent;
  let openedBySearch = [];

  function words(query) {
    return fold(query).split(/[^\p{L}\p{N}']+/u).map((w) => w.replace(/^'+|'+$/g, '')).filter((w) => w.length > 1 || /\d/.test(w));
  }
  const starts = (w) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${escape(w)}`, 'u');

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
    try { window.history.replaceState(null, '', url); } catch (e) { /* a browser that won't change a page's address from disk: the search still works */ }
  }

  function search(raw) {
    const query = raw.trim().replace(/\s+/g, ' ');
    const list = words(query);
    unmark();
    openedBySearch.forEach((el) => { el.open = false; });
    openedBySearch = [];
    if (!list.length) {
      items.forEach((it) => { it.el.hidden = false; });
      groups.forEach((g) => { g.hidden = false; });
      counts.forEach((n, id) => { n.textContent = totals.get(id); n.closest('li').hidden = false; });
      empty.hidden = true;
      status.textContent = firstStatus;
      remember('');
      return;
    }
    const tests = list.map(starts);
    const perTopic = new Map();
    let found = 0;
    for (const it of items) {
      const hit = tests.every((t) => t.test(it.all));
      it.el.hidden = !hit;
      if (!hit) continue;
      found += 1;
      perTopic.set(it.group.id, (perTopic.get(it.group.id) || 0) + 1);
      mark(it.el, list);
      if (!tests.every((t) => t.test(it.question)) && !it.el.open) {
        it.el.open = true;
        openedBySearch.push(it.el);
      }
    }
    groups.forEach((g) => { g.hidden = !perTopic.has(g.id); });
    counts.forEach((n, id) => { n.textContent = perTopic.get(id) || 0; n.closest('li').hidden = !perTopic.has(id); });
    empty.hidden = found > 0;
    status.textContent = found
      ? `${found} ${found === 1 ? 'question matches' : 'questions match'} “${query}”.`
      : `No questions match “${query}”.`;
    remember(query);
  }

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => search(input.value), 150);
  });
  input.addEventListener('search', () => { clearTimeout(timer); search(input.value); });   // the field's own clear button
  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); search(input.value); });

  root.querySelector('[data-faq-open]')?.addEventListener('click', () => {
    items.forEach((it) => { if (!it.el.hidden) it.el.open = true; });
  });
  root.querySelector('[data-faq-close]')?.addEventListener('click', () => {
    items.forEach((it) => { it.el.open = false; });
    openedBySearch = [];
  });

  function openFromAddress(hash = window.location.hash) {
    const id = decodeURIComponent(hash.slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    if (!target || !root.contains(target)) return;
    if (target.hidden || target.closest('[data-faq-group]')?.hidden) {
      input.value = '';
      search('');
      try { window.history.replaceState(null, '', '#' + encodeURIComponent(id)); } catch (e) { /* as in remember() */ }
    }
    if (target.matches('details[data-faq]')) {
      target.open = true;
      target.querySelector('summary').focus({ preventScroll: true });
    }
    target.scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', () => openFromAddress());

  const firstHash = window.location.hash;
  const asked = new URL(window.location.href).searchParams.get('q');
  if (asked) {
    input.value = asked;
    search(asked);
  }
  openFromAddress(firstHash);
})();
