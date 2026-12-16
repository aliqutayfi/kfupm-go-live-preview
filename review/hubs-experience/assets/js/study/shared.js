"use strict";

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const params = new URLSearchParams(location.search);
const norm = (text) => (text || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9+]+/g, " ").trim();

for (const tabs of document.querySelectorAll("[data-o-tabs]")) {
  const list = tabs.querySelector('[role="tablist"]');
  const all = [...list.querySelectorAll('[role="tab"]')];
  const select = (tab, focus) => {
    for (const other of all) {
      const on = other === tab;
      other.setAttribute("aria-selected", String(on));
      other.tabIndex = on ? 0 : -1;
      document.getElementById(other.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) tab.focus();
    tab.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduce ? "auto" : "smooth" });
  };
  list.addEventListener("click", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tab, false);
  });
  list.addEventListener("keydown", (event) => {
    const index = all.indexOf(event.target);
    if (index < 0) return;
    const upright = list.getAttribute("aria-orientation") === "vertical";
    const back = upright ? "ArrowUp" : "ArrowLeft";
    const next = upright ? "ArrowDown" : "ArrowRight";
    const moves = { [back]: index - 1, [next]: index + 1, Home: 0, End: all.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    select(all[(moves[event.key] + all.length) % all.length], true);
  });
}

for (const form of document.querySelectorAll("[data-o1-finder]")) {
  const results = document.querySelector("[data-o1-results]");
  if (!results) continue;
  const rows = [...results.querySelectorAll("tbody tr[data-item]")];
  const count = results.querySelector("[data-o1-count]");
  const none = results.querySelector("[data-o1-none]");
  const pager = results.querySelector("[data-o1-pager]");
  const heading = results.querySelector("h2");
  const size = Number(results.dataset.pageSize) || 20;
  const controls = [...form.querySelectorAll("[data-filter]")];
  const noun = rows.every((row) => row.dataset.level === "bachelor") ? ["major", "majors"] : ["program", "programs"];
  let page = Math.max(1, Number(params.get("page")) || 1);

  for (const control of controls) {
    const value = params.get(control.name);
    if (value !== null && (control.tagName !== "SELECT" || [...control.options].some((o) => o.value === value))) control.value = value;
  }

  const matches = (row) => controls.every((control) => {
    const value = control.value.trim();
    if (!value) return true;
    if (control.dataset.filter === "q") return norm(value).split(" ").every((word) => row.dataset.search.includes(word));
    return row.dataset[control.dataset.filter] === value;
  });

  const keep = () => {
    const query = new URLSearchParams();
    for (const control of controls) if (control.value.trim()) query.set(control.name, control.value.trim());
    if (page > 1) query.set("page", String(page));
    const address = `${location.pathname}${query.toString() ? `?${query}` : ""}${location.hash}`;
    history.replaceState(null, "", address);
  };

  const button = (label, target, current, name) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.dataset.page = String(target);
    if (name) b.setAttribute("aria-label", name);
    if (current) b.setAttribute("aria-current", "page");
    return b;
  };

  const drawPager = (pages) => {
    pager.replaceChildren();
    pager.hidden = pages < 2;
    if (pages < 2) return;
    const ul = document.createElement("ul");
    const add = (node) => { const li = document.createElement("li"); li.append(node); ul.append(li); };
    if (page > 1) {
      add(button("«", 1, false, "First page"));
      add(button("‹", page - 1, false, "Previous page"));
    }
    const shown = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
    let last = 0;
    for (const n of [...shown].sort((a, b) => a - b)) {
      if (n - last > 1) { const gap = document.createElement("span"); gap.className = "o1-pager__gap"; gap.textContent = "…"; gap.setAttribute("aria-hidden", "true"); add(gap); }
      add(button(String(n), n, n === page, `Page ${n}`));
      last = n;
    }
    if (page < pages) {
      add(button("›", page + 1, false, "Next page"));
      add(button("»", pages, false, "Last page"));
    }
    pager.append(ul);
  };

  const draw = (announce) => {
    const shown = rows.filter(matches);
    const pages = Math.max(1, Math.ceil(shown.length / size));
    page = Math.min(page, pages);
    const first = (page - 1) * size;
    for (const row of rows) row.hidden = true;
    shown.slice(first, first + size).forEach((row) => { row.hidden = false; });
    none.hidden = shown.length > 0;
    const words = shown.length === 1 ? noun[0] : noun[1];
    const text = shown.length === 0 ? `No ${noun[1]} match these choices`
      : shown.length <= size ? `Showing all ${shown.length} ${words}`
        : `Showing ${first + 1} to ${Math.min(first + size, shown.length)} of ${shown.length} ${words}`;
    if (announce || count.textContent !== text) count.textContent = text;
    drawPager(pages);
    keep();
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    page = 1;
    draw(true);
    heading.focus({ preventScroll: true });
    results.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  });
  for (const control of controls) {
    control.addEventListener(control.tagName === "SELECT" ? "change" : "input", () => { page = 1; draw(true); });
  }
  pager.addEventListener("click", (event) => {
    const b = event.target.closest("button[data-page]");
    if (!b) return;
    page = Number(b.dataset.page);
    draw(true);
    heading.focus({ preventScroll: true });
    results.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  });
  draw(false);
}

const synonyms = (() => {
  const node = document.getElementById("search-synonyms") || document.getElementById("program-index");
  if (!node) return {};
  try { const data = JSON.parse(node.textContent); return data.synonyms || data; } catch { return {}; }
})();
const wordsOf = (query) => norm(query).split(" ").filter(Boolean);
const found = (text, query) => wordsOf(query).every((word) => text.includes(word)
  || (synonyms[word] || "").split(" ").some((alt) => alt && text.includes(alt)));
const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const marked = (name, query) => {
  const words = wordsOf(query).filter((w) => w.length > 1);
  if (!words.length) return escapeHtml(name);
  const pattern = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return escapeHtml(name).replace(pattern, "<mark>$1</mark>");
};

for (const finder of document.querySelectorAll("[data-finder]")) {
  const items = [...finder.querySelectorAll("[data-item]")];
  const input = finder.querySelector("[data-finder-q]");
  const boxes = [...finder.querySelectorAll("[data-facet]")];
  const count = finder.querySelector("[data-finder-count]");
  const chips = finder.querySelector("[data-finder-chips]");
  const none = finder.querySelector("[data-finder-none]");
  const groups = [...finder.querySelectorAll(".result-group[data-group]")];
  const panel = finder.querySelector("[data-filters]");
  const open = finder.querySelector("[data-filters-open]");
  const showN = finder.querySelectorAll("[data-show-count]");
  const openN = finder.querySelector("[data-filters-n]");
  const noun = finder.dataset.noun ? finder.dataset.noun.split("|") : ["program", "programs"];
  const titles = new Map(items.map((item) => { const a = item.querySelector(".result__title a"); return [item, a ? a.textContent : ""]; }));
  const label = new Map(boxes.map((box) => [box, box.closest("label").querySelector(".facet__name").textContent]));
  const field = (name) => (name === "interest" ? "interests" : name);

  if (input && params.get("q")) input.value = params.get("q");
  for (const box of boxes) {
    const values = (params.get(box.name) || "").split(",");
    if (values.includes(box.value)) box.checked = true;
  }
  const chosen = () => {
    const out = {};
    for (const box of boxes) if (box.checked && box.value) (out[box.name] ||= []).push(box.value);
    return out;
  };
  const passes = (item, picks, skip) => Object.entries(picks).every(([name, values]) => {
    if (name === skip) return true;
    const have = (item.dataset[field(name)] || "").split(" ");
    return values.some((v) => have.includes(v));
  });
  const query = () => (input ? input.value.trim() : "");
  const keep = (picks) => {
    const q = new URLSearchParams();
    if (query()) q.set("q", query());
    for (const [name, values] of Object.entries(picks)) q.set(name, values.join(","));
    history.replaceState(null, "", `${location.pathname}${q.toString() ? `?${q}` : ""}${location.hash}`);
  };
  const reset = (box) => { box.checked = box.type === "radio" && box.value === ""; };
  const clearAll = () => { if (input) input.value = ""; for (const box of boxes) reset(box); };

  const drawChips = () => {
    if (!chips) return;
    chips.replaceChildren();
    const add = (text, remove) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip-remove";
      b.innerHTML = `${escapeHtml(text)}<span class="visually-hidden">: remove this filter</span>`;
      b.addEventListener("click", () => {
        remove();
        draw(true);
        (chips.querySelector("button") || input || count).focus();
      });
      li.append(b);
      chips.append(li);
    };
    if (query()) add(`“${query()}”`, () => { input.value = ""; });
    for (const box of boxes) {
      if (!box.checked || !box.value) continue;
      add(label.get(box), () => {
        if (box.type === "radio") boxes.filter((b) => b.name === box.name).forEach(reset);
        else box.checked = false;
      });
    }
    if (chips.children.length > 1) {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chips__clear";
      b.textContent = "Clear All";
      b.addEventListener("click", () => { clearAll(); draw(true); (input || count).focus(); });
      li.append(b);
      chips.append(li);
    }
    chips.hidden = chips.children.length === 0;
  };

  const draw = (announce) => {
    const picks = chosen();
    const q = query();
    let shown = 0;
    for (const item of items) {
      const ok = (!q || found(item.dataset.search, q)) && passes(item, picks);
      item.hidden = !ok;
      if (ok) shown += 1;
      const title = item.querySelector(".result__title a");
      if (title) title.innerHTML = marked(titles.get(item), q);
    }
    for (const group of groups) {
      const n = group.querySelectorAll("[data-item]:not([hidden])").length;
      group.hidden = n === 0;
      const badge = group.querySelector("[data-group-count]");
      if (badge) badge.textContent = String(n);
    }
    for (const box of boxes) {
      const n = items.filter((item) => (!q || found(item.dataset.search, q)) && passes(item, picks, box.name)
        && (!box.value || (item.dataset[field(box.name)] || "").split(" ").includes(box.value))).length;
      const badge = finder.querySelector(`[data-count-for="${box.name}:${CSS.escape(box.value)}"]`);
      if (badge) badge.textContent = String(n);
      box.disabled = n === 0 && !box.checked;
    }
    for (const group of finder.querySelectorAll("[data-chosen-for]")) {
      const n = (picks[group.dataset.chosenFor] || []).length;
      group.textContent = n ? ` (${n} chosen)` : "";
    }
    const total = items.length;
    const words = shown === 1 ? noun[0] : noun[1];
    const text = shown === total ? `All ${total} ${noun[1]}` : `${shown} of ${total} ${noun[1]}`;
    if (count && (announce || count.textContent !== text)) count.textContent = text;
    for (const n of showN) n.textContent = `${shown} ${words[0].toUpperCase()}${words.slice(1)}`;
    if (openN) { const n = Object.values(picks).flat().length; openN.textContent = n ? ` (${n})` : ""; }
    if (none) none.hidden = shown > 0;
    drawChips();
    keep(picks);
  };

  const jump = () => {
    const target = input?.form?.dataset.finderJump && document.getElementById(input.form.dataset.finderJump);
    if (!target) return;
    target.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    target.focus({ preventScroll: true });
  };
  if (input) {
    let timer;
    input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => draw(true), 150); });
    input.form?.addEventListener("submit", (event) => { event.preventDefault(); clearTimeout(timer); draw(true); jump(); });
  }
  finder.querySelectorAll("[data-finder-try]").forEach((a) => a.addEventListener("click", (event) => {
    if (!input) return;
    event.preventDefault();
    input.value = new URL(a.href, location.href).searchParams.get("q") || a.textContent;
    draw(true);
    jump();
  }));
  for (const box of boxes) box.addEventListener("change", () => draw(true));
  finder.querySelectorAll("[data-filters-clear]").forEach((b) => b.addEventListener("click", () => { clearAll(); draw(true); }));
  finder.querySelectorAll("[data-finder-reset]").forEach((b) => b.addEventListener("click", (event) => {
    event.preventDefault();
    clearAll();
    draw(true);
    input?.focus();
  }));

  if (panel && open) {
    const close = panel.querySelector("[data-filters-close]");
    const apply = panel.querySelector("[data-filters-apply]");
    const others = () => [...document.body.children].filter((el) => !el.contains(panel) && el.tagName !== "SCRIPT");
    const rest = () => [...finder.querySelectorAll("[data-finder-main]")];
    const small = window.matchMedia("(max-width: 63.99rem)");
    const setLayer = (on) => {
      panel.dataset.open = String(on);
      open.setAttribute("aria-expanded", String(on));
      if (on) {
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-modal", "true");
      } else {
        panel.removeAttribute("role");
        panel.removeAttribute("aria-modal");
      }
      others().concat(rest()).forEach((el) => { el.inert = on; });
      document.documentElement.classList.toggle("has-layer", on);
      if (on) (close || panel).focus();
    };
    open.addEventListener("click", () => setLayer(true));
    close?.addEventListener("click", () => { setLayer(false); open.focus(); });
    apply?.addEventListener("click", () => { setLayer(false); open.focus(); });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && panel.dataset.open === "true") { setLayer(false); open.focus(); }
    });
    small.addEventListener("change", () => { if (!small.matches && panel.dataset.open === "true") setLayer(false); });
  }
  draw(false);
}

const index = (() => {
  const node = document.getElementById("program-index");
  if (!node) return [];
  try { return JSON.parse(node.textContent).items || []; } catch { return []; }
})();
for (const box of document.querySelectorAll("[data-suggest]")) {
  const input = box.querySelector('input[role="combobox"]');
  const list = box.querySelector('[role="listbox"]');
  const form = input.form;
  const target = form.getAttribute("action");
  let options = [];
  let active = -1;
  const hide = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  };
  const choose = (i) => {
    active = i;
    options.forEach((o, n) => o.setAttribute("aria-selected", String(n === i)));
    if (i >= 0) { input.setAttribute("aria-activedescendant", options[i].id); options[i].scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  };
  const option = (id, href, html, extra) => {
    const li = document.createElement("li");
    li.id = id;
    li.className = `suggest__item${extra ? ` ${extra}` : ""}`;
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", "false");
    li.dataset.href = href;
    li.innerHTML = html;
    list.append(li);
    options.push(li);
  };
  const show = () => {
    const q = input.value.trim();
    list.replaceChildren();
    options = [];
    if (q.length < 2) { hide(); return; }
    const first = norm(q);
    const hits = index.filter((item) => found(item.s, q))
      .sort((a, b) => Number(!norm(a.n).includes(first)) - Number(!norm(b.n).includes(first)));
    hits.slice(0, 7).forEach((item, i) => option(`${list.id}-${i}`, item.h,
      `<span class="suggest__name">${marked(item.n, q)}</span><span class="suggest__level">${escapeHtml(item.l)}</span>`));
    option(`${list.id}-all`, hits.length ? `${target}?q=${encodeURIComponent(q)}` : target,
      `<span class="suggest__name">${hits.length ? `See All ${hits.length} Results for “${escapeHtml(q)}”` : `No Program Found for “${escapeHtml(q)}”: Browse Every Program`}</span>`,
      "suggest__all");
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    choose(-1);
  };
  input.addEventListener("input", show);
  input.addEventListener("focus", () => { if (input.value.trim().length >= 2) show(); });
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); if (list.hidden) show(); choose(Math.min(active + 1, options.length - 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); choose(Math.max(active - 1, 0)); }
    else if (event.key === "Escape") { if (!list.hidden) { event.preventDefault(); hide(); } else input.value = ""; }
    else if (event.key === "Enter" && active >= 0 && !list.hidden) { event.preventDefault(); location.href = options[active].dataset.href; }
  });
  list.addEventListener("mousedown", (event) => event.preventDefault());
  list.addEventListener("click", (event) => { const o = event.target.closest('[role="option"]'); if (o) location.href = o.dataset.href; });
  input.addEventListener("blur", () => setTimeout(hide, 150));
}

for (const nav of document.querySelectorAll("[data-spy]")) {
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const parts = links.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
  if (!("IntersectionObserver" in window) || !parts.length) continue;
  const tops = new Map();
  const row = nav.hasAttribute("data-spy-row") ? nav.querySelector("ul") : null;
  let marked = "";
  const mark = (id) => {
    if (id === marked) return;
    marked = id;
    links.forEach((a) => {
      if (a.getAttribute("href") === `#${id}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    const current = links.find((a) => a.getAttribute("href") === `#${id}`);
    if (row && current && row.scrollWidth > row.clientWidth) {
      const a = current.getBoundingClientRect(), r = row.getBoundingClientRect();
      row.scrollBy({ left: a.left + a.width / 2 - (r.left + r.width / 2), behavior: reduce ? "auto" : "smooth" });
    }
  };
  if (row) {
    let waiting = false;
    const update = () => {
      waiting = false;
      const line = innerHeight * 0.3;
      if (parts[0].getBoundingClientRect().top > line) {
        if (marked) row.scrollTo({ left: 0, behavior: reduce ? "auto" : "smooth" });
        marked = "";
        links.forEach((a) => a.removeAttribute("aria-current"));
        return;
      }
      let current = parts[0];
      for (const part of parts) if (part.getBoundingClientRect().top <= line) current = part;
      mark(current.id);
    };
    addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } }, { passive: true });
    update();
    continue;
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) tops.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : Infinity);
    const seen = [...tops.entries()].filter(([, top]) => top !== Infinity).sort((a, b) => a[1] - b[1]);
    if (seen.length) mark(seen[0][0]);
  }, { rootMargin: "-15% 0px -70% 0px" });
  parts.forEach((p) => io.observe(p));
}

for (const bar of document.querySelectorAll(".o4-filterbar")) {
  const all = [...bar.querySelectorAll("details.facet--bar")];
  const closeAll = (except) => all.forEach((d) => { if (d !== except) d.open = false; });
  const shut = (d) => { d.open = false; d.querySelector("summary").focus(); };
  all.forEach((d) => d.addEventListener("toggle", () => { if (d.open) closeAll(d); }));
  document.addEventListener("click", (event) => { if (!bar.contains(event.target)) closeAll(); });
  bar.addEventListener("keydown", (event) => {
    const open = event.target.closest("details.facet--bar[open]") || all.find((d) => d.open);
    if (event.key === "Escape" && open) { event.preventDefault(); shut(open); }
  });
  bar.querySelectorAll("[data-facet-done]").forEach((b) => b.addEventListener("click", () => shut(b.closest("details"))));
}

for (const box of document.querySelectorAll("[data-table-finder]")) {
  const table = box.querySelector("table");
  const tbody = table.tBodies[0];
  const rows = [...tbody.rows];
  const wrap = box.querySelector("[data-table-wrap]") || table;
  const input = box.querySelector('[data-filter="q"]');
  const selects = [...box.querySelectorAll("select[data-filter]")];
  const count = box.querySelector("[data-table-count]");
  const clear = box.querySelector("[data-table-clear]");
  const none = box.querySelector("[data-table-none]");
  const noun = (box.dataset.noun || "program|programs").split("|");
  const titles = new Map(rows.map((row) => [row, row.querySelector("th a").textContent]));
  const heads = [...table.tHead.rows[0].cells];
  const defaultSort = box.dataset.sort || "title";
  let sortKey = heads.some((th) => th.dataset.sortKey === params.get("sort")) ? params.get("sort") : defaultSort;
  let sortDir = params.get("dir") === "descending" ? "descending" : "ascending";
  const pager = box.querySelector("[data-table-pager]");
  const size = pager ? Number(box.dataset.pageSize) || 0 : 0;
  const narrow = window.matchMedia("(max-width: 47.99rem)");
  let page = 1;

  const fromAddress = (search) => {
    const p = new URLSearchParams(search);
    if (input) input.value = p.get("q") || "";
    for (const s of selects) {
      const v = p.get(s.name) || "";
      s.value = [...s.options].some((o) => o.value === v) ? v : "";
    }
    sortKey = heads.some((th) => th.dataset.sortKey === p.get("sort")) ? p.get("sort") : defaultSort;
    sortDir = p.get("dir") === "descending" ? "descending" : "ascending";
    page = Math.max(1, Number.parseInt(p.get("page") || "1", 10) || 1);
  };
  fromAddress(location.search);
  const query = () => (input ? input.value.trim() : "");
  const hit = (row, s, value) => (s.dataset.match === "list"
    ? (row.dataset[s.dataset.filter] || "").split(" ").includes(value) : row.dataset[s.dataset.filter] === value);
  const passes = (row, skip = []) => selects.every((s) => skip.includes(s) || !s.value || hit(row, s, s.value))
    && (!query() || found(row.dataset.search, query()));
  const departmentSelect = selects.find((c) => c.dataset.filter === "department");
  const skipFor = (s) => (s.dataset.filter === "college" && departmentSelect ? [s, departmentSelect] : [s]);

  const numeric = new Set(["program", "duration"]);
  const keyOf = (row, key) => (key === "title" ? titles.get(row).toLowerCase() : row.dataset[`sort${key[0].toUpperCase()}${key.slice(1)}`] || "");
  const compare = (a, b) => {
    const x = keyOf(a, sortKey), y = keyOf(b, sortKey);
    const first = numeric.has(sortKey) ? Number(x) - Number(y) : x.localeCompare(y);
    return (sortDir === "descending" ? -first : first) || titles.get(a).localeCompare(titles.get(b));
  };
  const sort = () => {
    for (const th of heads) {
      if (th.dataset.sortKey === sortKey) th.setAttribute("aria-sort", sortDir);
      else th.removeAttribute("aria-sort");
    }
    tbody.append(...[...rows].sort(compare));
  };
  for (const th of heads) {
    const key = th.dataset.sortKey;
    if (!key) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "o5-sort";
    button.innerHTML = `<span>${escapeHtml(th.textContent.trim())}</span><span class="o5-sort__icon" aria-hidden="true"></span>`;
    th.replaceChildren(button);
    button.addEventListener("click", () => {
      if (sortKey === key) sortDir = sortDir === "ascending" ? "descending" : "ascending";
      else { sortKey = key; sortDir = "ascending"; }
      sort();
      page = 1;
      draw(true, true);
    });
  }

  const keep = (step) => {
    const q = new URLSearchParams();
    if (query()) q.set("q", query());
    for (const s of selects) if (s.value) q.set(s.name, s.value);
    if (sortKey !== defaultSort || sortDir !== "ascending") { q.set("sort", sortKey); q.set("dir", sortDir); }
    if (page > 1) q.set("page", String(page));
    const address = `${location.pathname}${q.toString() ? `?${q}` : ""}${location.hash}`;
    if (address === `${location.pathname}${location.search}${location.hash}`) return;
    if (step) history.pushState({ table: true }, "", address);
    else history.replaceState(history.state, "", address);
  };
  const said = (shown, from, to, pages) => {
    const chosen = [...(query() ? [`“${query()}”`] : []), ...selects.filter((s) => s.value).map((s) => s.selectedOptions[0].dataset.label)];
    const th = heads.find((h) => h.dataset.sortKey === sortKey);
    const order = (sortKey !== defaultSort || sortDir !== "ascending") && th
      ? `, sorted by ${th.textContent.trim()}, ${(th.dataset.sortWords || "A to Z|Z to A").split("|")[sortDir === "ascending" ? 0 : 1]}` : "";
    const words = shown === 1 ? noun[0] : noun[1];
    if (shown === 0) return `No ${noun[1]} match: ${chosen.join(", ")}`;
    const range = pages > 1 ? `Showing ${from + 1} to ${to} of ${shown} ${words}` : "";
    if (!chosen.length) return `${range || `Showing all ${rows.length} ${noun[1]}`}${order}`;
    return `${range || `Showing ${shown} of ${rows.length} ${rows.length === 1 ? noun[0] : noun[1]}`}: ${chosen.join(", ")}${order}`;
  };

  const drawPager = (pages) => {
    if (!pager) return;
    pager.hidden = pages < 2;
    if (pages < 2) { pager.replaceChildren(); return; }
    const near = narrow.matches ? 0 : 1;
    const span = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
    const startAt = Math.max(Math.min(page - near, pages - near * 2 - 2), 3);
    const endAt = Math.min(Math.max(page + near, near * 2 + 3), pages - 2);
    const items = [1,
      ...(startAt > 3 ? ["…"] : pages - 1 > 2 ? [2] : []),
      ...span(startAt, endAt),
      ...(endAt < pages - 2 ? ["…"] : pages - 1 > 1 ? [pages - 1] : []),
      pages];
    const list = document.createElement("ul");
    list.className = "o5-pager__list";
    const add = (node, hidden) => {
      const li = document.createElement("li");
      if (hidden) li.setAttribute("aria-hidden", "true");
      li.append(node);
      list.append(li);
    };
    const stepButton = (to, word, kind) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `o5-pager__step o5-pager__step--${kind}`;
      b.innerHTML = `<span class="o5-pager__word wide-only">${word}</span><span class="visually-hidden"> page</span>`;
      if (to < 1 || to > pages) b.disabled = true;
      else b.dataset.page = String(to);
      return b;
    };
    add(stepButton(page - 1, "Previous", "prev"));
    for (const n of items) {
      if (n === "…") {
        const gap = document.createElement("span");
        gap.className = "o5-pager__gap";
        gap.textContent = "…";
        add(gap, true);
        continue;
      }
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = String(n);
      b.dataset.page = String(n);
      b.setAttribute("aria-label", `Page ${n}`);
      if (n === page) b.setAttribute("aria-current", "page");
      add(b);
    }
    add(stepButton(page + 1, "Next", "next"));
    pager.replaceChildren(list);
  };

  const draw = (announce, step = false) => {
    const q = query();
    const matching = [...tbody.rows].filter((row) => passes(row));
    const shown = matching.length;
    const pages = size ? Math.max(1, Math.ceil(shown / size)) : 1;
    page = Math.min(Math.max(1, page), pages);
    const from = size ? (page - 1) * size : 0;
    const to = size ? Math.min(from + size, shown) : shown;
    const onPage = new Set(matching.slice(from, to));
    for (const row of rows) {
      row.hidden = !onPage.has(row);
      row.querySelector("th a").innerHTML = marked(titles.get(row), q);
    }
    for (const s of selects) {
      const skip = skipFor(s);
      for (const option of s.options) {
        if (!option.value) continue;
        const n = rows.filter((row) => passes(row, skip) && hit(row, s, option.value)).length;
        option.textContent = `${option.dataset.label} (${n})`;
        option.disabled = n === 0 && option.value !== s.value;
        if (option.dataset.college) option.hidden = n === 0 && option.value !== s.value;
      }
      for (const group of s.querySelectorAll("optgroup")) group.hidden = ![...group.children].some((o) => !o.hidden);
    }
    wrap.hidden = shown === 0;
    if (none) none.hidden = shown > 0;
    if (clear) clear.hidden = !(q || selects.some((s) => s.value));
    drawPager(pages);
    const text = said(shown, from, to, pages);
    if (count && (announce || count.textContent !== text)) count.textContent = text;
    keep(step);
  };

  let timer;
  input?.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => { page = 1; draw(true); }, 250);
  });
  input?.form?.addEventListener("submit", (event) => { event.preventDefault(); clearTimeout(timer); page = 1; draw(true); });
  for (const s of selects) {
    s.addEventListener("change", () => {
      const college = selects.find((c) => c.dataset.filter === "college");
      const department = selects.find((c) => c.dataset.filter === "department");
      if (s === college && department?.value) {
        const chosen = department.selectedOptions[0];
        if (college.value && chosen.dataset.college !== college.value) department.value = "";
      }
      page = 1;
      draw(true, true);
    });
  }
  const reset = () => {
    if (input) input.value = "";
    for (const s of selects) s.value = "";
    page = 1;
    draw(true, true);
    (input || selects[0])?.focus();
  };
  clear?.addEventListener("click", reset);
  box.querySelectorAll("[data-table-reset]").forEach((b) => b.addEventListener("click", (event) => { event.preventDefault(); reset(); }));
  pager?.addEventListener("click", (event) => {
    const b = event.target.closest("button[data-page]");
    if (!b || b.getAttribute("aria-current") === "page") return;
    page = Number(b.dataset.page);
    draw(true, true);
    const header = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 72;
    const top = (box.querySelector(".o5-results-bar") || wrap).getBoundingClientRect().top;
    table.focus({ preventScroll: true });
    if (top < header + 8 || top > innerHeight - 96) scrollTo({ top: scrollY + top - header - 16, behavior: reduce ? "auto" : "smooth" });
  });
  narrow.addEventListener?.("change", () => draw(false));
  addEventListener("popstate", () => {
    fromAddress(location.search);
    sort();
    draw(true);
  });
  sort();
  draw(false);
}

for (const menu of document.querySelectorAll("[data-apply-after]")) {
  const facts = document.querySelector(menu.dataset.applyAfter);
  if (!facts || !("IntersectionObserver" in window)) continue;
  menu.classList.add("is-waiting");
  new IntersectionObserver(([entry]) => menu.classList.toggle("is-waiting", entry.isIntersecting)).observe(facts);
}

const day = (iso) => new Date(`${iso}T00:00:00+03:00`);
const longDate = (iso) => {
  const d = day(iso);
  const month = d.toLocaleDateString("en-US", { month: "long", timeZone: "Asia/Riyadh" });
  const n = d.toLocaleDateString("en-US", { day: "numeric", timeZone: "Asia/Riyadh" });
  const y = d.toLocaleDateString("en-US", { year: "numeric", timeZone: "Asia/Riyadh" });
  return `${n} ${month} ${y}`;
};
for (const node of document.querySelectorAll("[data-window]")) {
  const status = node.querySelector("[data-window-status]");
  if (!status || !node.dataset.opens || !node.dataset.closes) continue;
  const now = new Date();
  const opens = day(node.dataset.opens);
  const closes = new Date(day(node.dataset.closes).getTime() + 86399000);
  const short = "windowShort" in node.dataset;
  let text;
  let state;
  if (now < opens) { text = short ? "Not Open Yet" : `Opens ${longDate(node.dataset.opens)}`; state = "soon"; }
  else if (now <= closes) { text = short ? "Open Now" : `Open Now, Until ${longDate(node.dataset.closes)}`; state = "open"; }
  else { text = short ? "Closed" : "Closed for This Year"; state = "closed"; }
  status.textContent = text;
  node.dataset.state = state;
}

for (const box of document.querySelectorAll("[data-majors]")) {
  const items = [...box.querySelectorAll("[data-item]")];
  const input = box.querySelector("[data-majors-q]");
  const fields = [...box.querySelectorAll("[data-field]")];
  const count = box.querySelector("[data-majors-count]");
  const none = box.querySelector("[data-majors-none]");
  const names = new Map(items.map((item) => [item, item.querySelector(".major__name").textContent]));
  let chosenField = "";
  const draw = (announce) => {
    const q = input ? input.value.trim() : "";
    let shown = 0;
    for (const item of items) {
      const ok = (!chosenField || item.dataset.interests.split(" ").includes(chosenField)) && (!q || found(item.dataset.search, q));
      item.hidden = !ok;
      if (ok) shown += 1;
      item.querySelector(".major__name").innerHTML = marked(names.get(item), q);
    }
    for (const group of box.querySelectorAll("[data-fgroup]")) group.hidden = !group.querySelector("[data-item]:not([hidden])");
    const text = shown === items.length ? `All ${items.length} majors` : `${shown} of ${items.length} majors`;
    if (count && (announce || count.textContent !== text)) count.textContent = text;
    if (none) none.hidden = shown > 0;
  };
  for (const b of fields) {
    b.addEventListener("click", () => {
      chosenField = b.dataset.field;
      fields.forEach((other) => other.setAttribute("aria-pressed", String(other === b)));
      draw(true);
    });
  }
  input?.addEventListener("input", () => draw(true));
  input?.form?.addEventListener("submit", (event) => { event.preventDefault(); draw(true); });
  draw(false);
}

for (const map of document.querySelectorAll("[data-degree-map]")) {
  const keys = [...map.querySelectorAll(".map-key")];
  for (const key of keys) {
    key.addEventListener("click", () => {
      const on = key.getAttribute("aria-pressed") !== "true";
      keys.forEach((k) => k.setAttribute("aria-pressed", String(k === key && on)));
      if (on) map.dataset.show = key.dataset.kind;
      else delete map.dataset.show;
    });
  }
}

for (const box of document.querySelectorAll("[data-cx-finder]")) {
  let cx = { majors: [], cx: [] };
  try { cx = JSON.parse(document.getElementById("cx-data").textContent); } catch { continue; }
  const select = box.querySelector("select");
  const list = box.querySelector("[data-cx-list]");
  const status = box.querySelector("[data-cx-status]");
  const card = (c) => {
    const li = document.createElement("li");
    li.className = "cx-card";
    li.innerHTML = `<h3 class="cx-card__title"><a href="${escapeHtml(c.u)}">${escapeHtml(c.n)}</a></h3>`
      + `<p class="cx-card__host">${escapeHtml(c.d || "Every department")}</p>`
      + `<ul class="cx-card__courses">${c.c.map((k) => `<li>${escapeHtml(k)}</li>`).join("")}</ul>`;
    return li;
  };
  const draw = (announce) => {
    const major = select.value;
    list.replaceChildren();
    if (!major) { status.textContent = "Choose your major to see its concentrations."; return; }
    const name = (cx.majors.find((m) => m.s === major) || {}).n || "";
    const open = cx.cx.filter((c) => c.m === "all" || c.m.includes(major)).sort((a, b) => Number(a.m === "all") - Number(b.m === "all") || a.n.localeCompare(b.n));
    open.forEach((c) => list.append(card(c)));
    const text = `${open.length} ${open.length === 1 ? "concentration is" : "concentrations are"} open to ${name}.`;
    if (announce || status.textContent !== text) status.textContent = text;
  };
  select.addEventListener("change", () => draw(true));
  if (params.get("major")) { select.value = params.get("major"); }
  draw(false);
}
