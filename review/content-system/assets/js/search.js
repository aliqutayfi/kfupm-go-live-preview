(() => {
  "use strict";
  const root = document.querySelector("[data-search]");
  const form = document.querySelector("[data-search-form]");
  if (!root || !form) return;
  const input = form.querySelector('input[name="q"]');
  const status = root.querySelector("[data-search-status]");
  const filters = root.querySelector("[data-search-filters]");
  const programsNote = root.querySelector("[data-search-programs]");
  const list = root.querySelector("[data-search-list]");
  const more = root.querySelector("[data-search-more]");
  const moreButton = more.querySelector("button");
  const start = root.querySelector("[data-search-start]");
  const empty = root.querySelector("[data-search-empty]");
  const baseTitle = document.title;
  const STEP = 20;                 // results shown at a time
  const SUBS = 3;                  // a result's matching parts shown, at most
  const PARTS = { programs: "Programs", study: "Study", admission: "Admission", research: "Research", live: "Live", discover: "Discover", create: "Create", disrupt: "Disrupt" };
  const STOP = new Set(("a an and are as at be by can do does for from how i if in into is it its me my of on or our so "
    + "that the their there this to was what when where which who why will with you your").split(" "));
  const data = window.KFUPM_SEARCH;
  if (!data || !Array.isArray(data.pages)) {
    status.textContent = "The search could not load. Reload the page, or start from one of the hubs below.";
    return;
  }

  const fold = (s) => (s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const norm = (s) => fold(s).replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9+]+/g, " ")
    .replace(/\bph d\b/g, "phd").replace(/\b([bm]) (sc|s|a|eng)\b/g, "$1$2").trim();
  const pad = (s) => ` ${norm(s)} `;
  const synonyms = {};
  for (const [word, phrases] of Object.entries(data.synonyms || {})) synonyms[norm(word)] = phrases.map(norm);

  const FIELDS = [["nt", 12], ["nh", 5], ["nq", 4], ["nd", 4], ["np", 3], ["nk", 3], ["nx", 1]];
  const pages = data.pages.map((p) => ({
    ...p,
    nt: pad(p.t), np: pad((p.p || []).join(" ")), nd: pad(p.d),
    nh: pad((p.h || []).map((h) => h[1]).join(" | ")), nq: pad((p.q || []).map((q) => q[1]).join(" | ")),
    nk: pad((p.k || []).map((k) => k[1]).join(" | ")), nx: pad(p.x),
    depth: p.u.split("/").length,
  }));

  const found = (field, word, prefix) => (field.includes(` ${word} `) ? 1 : prefix && field.includes(` ${word}`) ? 0.6 : 0);
  const times = (field, word) => {
    let n = 0;
    for (let at = field.indexOf(` ${word}`); at !== -1 && n < 8; at = field.indexOf(` ${word}`, at + 1)) n += 1;
    return n;
  };
  const ENDS = ["ations", "ation", "ings", "ing", "ions", "ion", "ies", "ied", "ers", "er", "es", "ed", "s", "y", "e"];
  const stem = (w) => {
    if (w.length < 5 || /\d/.test(w) || w.endsWith("ss")) return w;
    const end = ENDS.find((e) => w.endsWith(e) && w.length - e.length >= 4);
    return end ? w.slice(0, -end.length) : w;
  };

  const termsOf = (query) => {
    const all = norm(query).split(" ").filter(Boolean);
    let words = all.filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w)));
    if (!words.length) words = all;
    words = [...new Set(words)];
    return words.map((w, i) => {
      const alts = [{ w, f: 1, prefix: w.length > 2 || i === words.length - 1, kind: "word" }];
      for (const phrase of synonyms[w] || []) if (phrase && phrase !== w) alts.push({ w: phrase, f: 0.7, prefix: true, kind: "synonym" });
      const s = stem(w);
      if (s !== w) alts.push({ w: s, f: 0.5, prefix: true, kind: "stem" });
      return { w, alts };
    });
  };
  const hasTerm = (field, term) => term.alts.some((a) => found(field, a.w, a.prefix));
  const names = (field, term) => term.alts.some((a) => a.kind !== "stem" && found(field, a.w, a.prefix));

  const score = (terms) => {
    const rows = pages.map((p) => {
      const per = terms.map((t) => {
        let best = 0;
        for (const a of t.alts) {
          let s = 0;
          for (const [key, weight] of FIELDS) s += weight * found(p[key], a.w, a.prefix);
          if (!s) continue;
          const n = times(p.nx, a.w);
          if (n > 1) s += Math.log2(n);
          best = Math.max(best, s * a.f);
        }
        return best;
      });
      return { p, per, hits: per.filter(Boolean).length };
    });
    const n = pages.length;
    const idf = terms.map((t, i) => {
      const df = rows.filter((r) => r.per[i]).length;
      return Math.log(1 + (n - df + 0.5) / (df + 0.5));
    });
    const phrase = terms.map((t) => t.w).join(" ");
    for (const r of rows) {
      let s = r.per.reduce((sum, v, i) => sum + v * idf[i], 0);
      const { nt, nh, nq, nd, nx } = r.p;
      if (terms.length > 1) {
        if (nt.includes(` ${phrase}`)) s += 20;
        else if ([nh, nq, nd].some((f) => f.includes(` ${phrase}`))) s += 8;
        else if (nx.includes(` ${phrase}`)) s += 4;
      }
      if (nt.trim() === phrase) s += 40;
      else if (nt.startsWith(` ${phrase}`)) s += 12;
      if (terms.every((t) => names(nt, t))) s += 10;
      r.score = s - r.p.depth * 0.2;
    }
    return { rows, df: idf.map((_, i) => rows.filter((r) => r.per[i]).length) };
  };
  const byScore = (a, b) => b.hits - a.hits || b.score - a.score || a.p.t.localeCompare(b.p.t);

  let vocabulary = null;
  const words = () => {
    if (vocabulary) return vocabulary;
    vocabulary = new Map();
    for (const p of pages) {
      for (const field of [p.nt, p.nh, p.nq, p.nd, p.np, p.nk, p.nx]) {
        for (const w of field.split(" ")) if (w.length > 3 && !/\d/.test(w)) vocabulary.set(w, (vocabulary.get(w) || 0) + 1);
      }
    }
    return vocabulary;
  };
  const distance = (a, b, max) => {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let before = null;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i += 1) {
      const row = [i];
      let least = i;
      for (let j = 1; j <= b.length; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
        if (before && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
        least = Math.min(least, row[j]);
      }
      if (least > max) return max + 1;
      before = prev;
      prev = row;
    }
    return prev[b.length];
  };
  const nearest = (word) => {
    if (word.length < 4 || /\d/.test(word)) return null;
    const max = word.length >= 8 ? 2 : 1;
    let best = null;
    for (const [w, n] of words()) {
      const d = distance(word, w, max);
      if (d <= max && (!best || d < best.d || (d === best.d && n > best.n))) best = { w, d, n };
    }
    return best && best.w;
  };

  const search = (query) => {
    let terms = termsOf(query);
    if (!terms.length) return null;
    let { rows, df } = score(terms);
    let results = rows.filter((r) => r.hits === terms.length).sort(byScore);
    let corrected = null;
    if (!results.length && df.some((n) => !n)) {
      const fixed = terms.map((t, i) => (df[i] ? t.w : nearest(t.w) || t.w));
      if (fixed.some((w, i) => w !== terms[i].w)) {
        const again = termsOf(fixed.join(" "));
        const second = score(again);
        const all = second.rows.filter((r) => r.hits === again.length).sort(byScore);
        if (all.length) {
          corrected = fixed.join(" ");
          terms = again;
          rows = second.rows;
          results = all;
        }
      }
    }
    let partial = false;
    if (!results.length && terms.length > 1) {
      results = rows.filter((r) => r.hits).sort(byScore);
      partial = results.length > 0;
    }
    return { terms, results, corrected, partial };
  };

  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const marker = (terms) => {
    const bits = new Set();
    for (const t of terms) for (const a of t.alts) for (const w of a.w.split(" ")) if (w.length > 1 || /\d/.test(w)) bits.add(w);
    if (!bits.size) return null;
    const alts = [...bits].sort((a, b) => b.length - a.length).map(escape).join("|");
    return new RegExp(`(^|[^\\p{L}\\p{N}])((?:${alts})[\\p{L}\\p{N}]*)`, "giu");
  };
  const withMarks = (parent, text) => {
    String(text).split("®").forEach((bit, i) => {
      if (i) {
        const reg = document.createElement("sup");
        reg.className = "reg";
        reg.textContent = "®";
        parent.append(reg);
      }
      if (bit) parent.append(bit);
    });
    return parent;
  };
  const marked = (parent, text, re) => {
    if (!re) return withMarks(parent, text);
    let last = 0;
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const at = m.index + m[1].length;
      withMarks(parent, text.slice(last, at));
      const mark = document.createElement("mark");
      withMarks(mark, m[2]);
      parent.append(mark);
      last = at + m[2].length;
    }
    withMarks(parent, text.slice(last));
    return parent;
  };
  const snippet = (p, terms, re) => {
    const blocks = [p.d, ...(p.x || "").split("\n")].filter(Boolean);
    let best = blocks[0] || "";
    let bestKey = -1;
    for (const block of blocks) {
      const field = pad(block);
      const n = terms.filter((t) => hasTerm(field, t)).length;
      const key = n * 1000 + Math.min(block.length, 120);
      if (key > bestKey) {
        best = block;
        bestKey = key;
      }
    }
    const LONG = 260;
    if (best.length <= LONG) return best;
    if (re) re.lastIndex = 0;
    const m = re && re.exec(best);
    let from = m ? Math.max(0, m.index - 90) : 0;
    if (from > 0) from = best.indexOf(" ", from) + 1 || from;
    let to = Math.min(best.length, from + LONG);
    if (to < best.length) to = best.lastIndexOf(" ", to) > from ? best.lastIndexOf(" ", to) : to;
    return `${from > 0 ? "…" : ""}${best.slice(from, to).trim()}${to < best.length ? "…" : ""}`;
  };
  const partsOf = (p, terms) => {
    const out = [];
    const seen = new Set();
    const take = (items, kind) => {
      for (const [id, text] of items || []) {
        if (out.length >= SUBS) return;
        if (!id && kind !== "Question") continue;
        const field = pad(text);
        if (!terms.every((t) => hasTerm(field, t))) continue;
        const key = `${id}|${text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ id, text, kind });
      }
    };
    take(p.q, "Question");
    take(p.h, "Section");
    take(p.k, "Course");
    return out;
  };

  const result = (r, terms, re) => {
    const p = r.p;
    const li = document.createElement("li");
    li.className = "search-result";
    const title = document.createElement("h3");
    title.className = "search-result__title";
    const a = document.createElement("a");
    a.href = p.u;
    withMarks(a, p.t);
    title.append(a);
    const where = document.createElement("p");
    where.className = "search-result__where";
    const trail = p.p && p.p.length ? p.p : [PARTS[p.c] || "Home"];
    trail.forEach((step, i) => {
      if (i) {
        const sep = document.createElement("span");       // a chevron, drawn by search.css; read as a comma
        sep.className = "search-result__sep";
        const comma = document.createElement("span");
        comma.className = "visually-hidden";
        comma.textContent = ", ";
        sep.append(comma);
        where.append(sep);
      }
      withMarks(where, step);
    });
    const text = document.createElement("p");
    text.className = "search-result__text";
    marked(text, snippet(p, terms, re), re);
    li.append(title, where, text);
    const parts = partsOf(p, terms);
    if (parts.length) {
      const ul = document.createElement("ul");
      ul.className = "search-result__parts";
      ul.setAttribute("role", "list");
      ul.setAttribute("aria-label", `Matching parts of ${p.t}`);
      for (const part of parts) {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = part.id ? `${p.u}#${part.id}` : p.u;
        const kind = document.createElement("span");
        kind.className = "search-result__kind";
        kind.textContent = `${part.kind}: `;
        link.append(kind);
        withMarks(link, part.text);
        item.append(link);
        ul.append(item);
      }
      li.append(ul);
    }
    return li;
  };

  const state = { q: "", part: "", shown: STEP, found: null };

  const address = () => {
    const params = new URLSearchParams();
    if (state.q) params.set("q", state.q);
    if (state.q && state.part) params.set("in", state.part);
    const next = `${location.pathname}${params.toString() ? `?${params}` : ""}`;
    if (next !== `${location.pathname}${location.search}`) history.replaceState(null, "", next);
    document.title = state.q ? `“${state.q}”: ${baseTitle}` : baseTitle;
  };

  const quote = (s) => `“${s}”`;
  const plural = (n, one, many) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

  const draw = (focusFrom = -1) => {
    const f = state.found;
    const has = Boolean(f && f.results.length);
    start.hidden = has;                       // before a search, and when nothing was found: where to go from here
    empty.hidden = !state.q || has;
    filters.hidden = !has;
    programsNote.hidden = true;
    if (!state.q) {
      status.textContent = "";
      list.replaceChildren();
      more.hidden = true;
      return;
    }
    if (!has) {
      status.textContent = `No results for ${quote(state.q)}.`;
      list.replaceChildren();
      more.hidden = true;
      return;
    }
    const counts = {};
    for (const r of f.results) counts[r.p.c || ""] = (counts[r.p.c || ""] || 0) + 1;
    if (state.part && !counts[state.part]) state.part = "";
    const shown = state.part ? f.results.filter((r) => r.p.c === state.part) : f.results;
    const words = f.corrected || state.q;
    let line = `${plural(shown.length, "result", "results")}${state.part ? ` in ${PARTS[state.part]}` : ""} for ${quote(words)}`;
    if (state.part) line += `, of ${f.results.length.toLocaleString("en")} on the whole website`;
    if (f.corrected) line = `No page has ${quote(state.q)}. ${line}.`;
    else if (f.partial) line = `No page has every word of ${quote(state.q)}. ${plural(shown.length, "page has", "pages have")} some of them${state.part ? ` in ${PARTS[state.part]}` : ""}.`;
    else line += ".";
    status.textContent = line;

    const used = Object.keys(PARTS).filter((k) => counts[k]);
    filters.hidden = used.length < 2;
    if (used.length >= 2) {
      const button = (key, label, n) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "search-filter";
        b.dataset.part = key;
        b.setAttribute("aria-pressed", String(state.part === key));
        const name = document.createElement("span");
        name.textContent = label;
        const count = document.createElement("span");
        count.className = "search-filter__n";
        count.textContent = n.toLocaleString("en");
        const hidden = document.createElement("span");
        hidden.className = "visually-hidden";
        hidden.textContent = n === 1 ? " result" : " results";
        count.append(hidden);
        b.append(name, count);
        return b;
      };
      filters.replaceChildren(button("", "All", f.results.length), ...used.map((k) => button(k, PARTS[k], counts[k])));
    }

    const named = f.results.filter((r) => r.p.c === "programs" && f.terms.every((t) => names(r.p.nt, t)));
    if (named.length > 1 && (!state.part || state.part === "programs")) {
      const link = document.createElement("a");
      link.href = `study/programs.html?q=${encodeURIComponent(words)}#programs`;
      link.textContent = `See the programs for ${quote(words)} side by side in Find Your Program`;
      programsNote.replaceChildren(link);
      programsNote.hidden = false;
    }

    const re = marker(f.terms);
    const from = focusFrom >= 0 ? focusFrom : 0;
    const items = shown.slice(from, state.shown).map((r) => result(r, f.terms, re));
    if (focusFrom >= 0) list.append(...items);
    else list.replaceChildren(...items);
    const left = shown.length - Math.min(state.shown, shown.length);
    more.hidden = left <= 0;
    if (left > 0) moreButton.textContent = `Show ${Math.min(STEP, left)} More Results`;
    if (focusFrom >= 0 && items[0]) items[0].querySelector("a").focus();
  };

  const run = (query, part = state.part) => {
    state.q = query.trim();
    state.part = part;
    state.shown = STEP;
    state.found = state.q ? search(state.q) : null;
    draw();
    address();
  };

  let timer = 0;
  input.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => run(input.value), 220);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    window.clearTimeout(timer);
    run(input.value);
  });
  filters.addEventListener("click", (event) => {
    const b = event.target.closest("button[data-part]");
    if (!b) return;
    state.part = b.dataset.part;
    state.shown = STEP;
    draw();
    address();
    const pressed = filters.querySelector(`button[data-part="${state.part}"]`);
    if (pressed) pressed.focus();
  });
  moreButton.addEventListener("click", () => {
    const from = state.shown;
    state.shown += STEP;
    draw(from);
  });

  const params = new URLSearchParams(location.search);
  const first = params.get("q") || "";
  input.value = first;
  const part = params.get("in") || "";
  run(first, Object.prototype.hasOwnProperty.call(PARTS, part) ? part : "");
})();
