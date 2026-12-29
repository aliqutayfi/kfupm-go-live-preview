(() => {
  "use strict";
  const main = document.querySelector("main[data-eo]");
  if (!main) return;

  const $ = (selector, from = main) => from.querySelector(selector);
  const $$ = (selector, from = main) => [...from.querySelectorAll(selector)];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const over = (node) => node.dataset.end < today;
  const count = (n) => `${n} ${n === 1 ? "event" : "events"}`;
  const given = new URL(window.location.href).searchParams;
  const address = (values) => {
    const url = new URL(window.location.href);
    Object.entries(values).forEach(([name, value]) => { if (value) url.searchParams.set(name, value); else url.searchParams.delete(name); });
    window.history.replaceState(null, "", url);
  };

  const status = document.createElement("p");
  status.className = "visually-hidden";
  status.setAttribute("role", "status");
  main.append(status);
  const say = (text) => { status.textContent = text; };

  function pager(host, page, pages, go) {
    host.textContent = "";
    if (pages < 2) return;
    const nav = document.createElement("nav"), list = document.createElement("ul");
    nav.className = "cs-pager";
    nav.setAttribute("aria-label", "Pages");
    const add = (words, to, label, cls) => {
      const li = document.createElement("li"), b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", label);
      if (cls) { b.className = `cs-pager__step ${cls}`; b.append(Object.assign(document.createElement("span"), { className: "cs-pager__word", textContent: words })); }
      else { b.textContent = words; if (to === page) b.setAttribute("aria-current", "page"); }
      b.disabled = to < 1 || to > pages;
      b.addEventListener("click", () => go(to));
      li.append(b);
      list.append(li);
    };
    add("Previous", page - 1, "Previous page", "cs-pager__step--prev");
    for (let n = 1; n <= pages; n += 1) add(String(n), n, `Page ${n}`);
    add("Next", page + 1, "Next page", "cs-pager__step--next");
    nav.append(list);
    host.append(nav);
  }

  const program = $("[data-eo-program]");
  if (program) {
    const ask = $("[data-eo-ask]"), note = $("[data-eo-note]"), title = $("#answer-title"), pages = $("[data-eo-pages]");
    const size = Number(program.dataset.page), lines = $$(".eo-line", program), fields = [...ask.elements].filter((f) => f.name);
    const coming = lines.filter((l) => !over(l)).sort((a, b) => a.dataset.start.localeCompare(b.dataset.start));
    const past = lines.filter(over).sort((a, b) => b.dataset.start.localeCompare(a.dataset.start));
    program.append(...coming, ...past);

    const show = (row) => lines.forEach((l) => l.classList.toggle("is-current", l === row));
    const point = (event) => { const row = event.target.closest(".eo-line__row"); if (row) show(row.parentElement); };
    program.addEventListener("pointerover", point);
    program.addEventListener("focusin", point);

    const ruler = document.createElement("b");
    ruler.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
    $(".eo-ask__line").append(ruler);
    const fit = () => {
      if (window.CSS?.supports?.("field-sizing", "content")) return;
      fields.forEach((select) => {
        ruler.textContent = select.selectedOptions[0].textContent;
        select.style.inlineSize = `calc(${Math.ceil(ruler.getBoundingClientRect().width)}px + 1.35em)`;
      });
      ruler.textContent = "";
    };

    let page = 1;
    const value = (name) => fields.find((f) => f.name === name)?.value || "";
    const word = (name) => fields.find((f) => f.name === name)?.selectedOptions[0].textContent || "";
    const draw = (moved) => {
      fit();
      const kind = value("kind"), who = value("audience"), when = value("when");
      address({ when: when === "upcoming" ? "" : when, kind, audience: who });
      const fits = (l) => (!kind || l.dataset.kind === kind) && (!who || l.dataset.audience.split(" ").includes(who));
      const named = (time) => `${time} ${kind ? word("kind") : "events"}${who ? ` for ${word("audience")}` : ""}`;
      let time = when, found = (when === "upcoming" ? coming : past).filter(fits);
      note.hidden = found.length > 0;
      if (!found.length) {
        const other = when === "upcoming" ? "past" : "upcoming", rest = (when === "upcoming" ? past : coming).filter(fits);
        note.textContent = `There are no ${named(when)}.${rest.length ? ` These are the ${named(other)}.` : ""}`;
        if (rest.length) { time = other; found = rest; }
      }
      const all = Math.max(1, Math.ceil(found.length / size));
      page = Math.min(page, all);
      const shown = found.slice((page - 1) * size, page * size);
      lines.forEach((l) => l.classList.toggle("eo-off", !shown.includes(l)));
      show(shown[0]);
      program.hidden = !shown.length;
      program.dataset.count = shown.length;
      const words = named(time);
      title.textContent = words.charAt(0).toUpperCase() + words.slice(1);
      pager(pages, page, all, (to) => { page = to; draw(true); $(".eo-line:not(.eo-off) .eo-title a", program)?.focus(); });
      if (!moved) say(note.hidden ? `${title.textContent}: ${count(found.length)}` : note.textContent);
    };
    ask.addEventListener("change", () => { page = 1; draw(); });
    ask.addEventListener("submit", (event) => event.preventDefault());
    ask.hidden = false;
    fields.forEach((select) => {
      const asked = given.get(select.name);
      if (asked && [...select.options].some((o) => o.value === asked)) select.value = asked;
    });
    draw(true);
    document.fonts?.ready.then(fit);
  }

  const kinds = $("[data-eo-kinds]");
  if (kinds) {
    const next = $("[data-eo-next]"), ahead = $("[data-eo-ahead]"), gone = $("[data-eo-past]"), overs = $("[data-eo-over]");
    const more = $("[data-eo-more]"), show = $("[data-eo-show]"), step = Number(ahead.dataset.page);
    let kind = [...kinds.children].some((b) => b.value && b.value === given.get("kind")) ? given.get("kind") : "", limit = step, past = false;
    if (overs) $$(".eo-tile", ahead).filter(over).forEach((t) => overs.prepend(t));

    const rows = (n) => n % 3 === 0 ? Array(n / 3).fill(3) : n % 3 === 1 && n !== 4 ? [1, ...Array((n - 1) / 3).fill(3)]
      : n % 2 === 0 ? Array(n / 2).fill(2) : [1, ...Array((n - 1) / 2).fill(2)];
    const arrange = (list, most = Infinity) => {
      const found = $$(".eo-tile", list).filter((t) => !kind || t.dataset.kind === kind), shown = found.slice(0, most);
      const places = rows(shown.length).flatMap((w) => Array(w).fill(w));
      $$(".eo-tile", list).forEach((t) => t.classList.toggle("eo-off", !shown.includes(t)));
      shown.forEach((t, k) => { t.dataset.across = places[k]; });
      list.toggleAttribute("data-odd", shown.length % 2 === 1);
      return found.length;
    };
    const draw = (quiet) => {
      [...kinds.children].forEach((b) => b.setAttribute("aria-pressed", String(b.value === kind)));
      address({ kind });
      const n = arrange(ahead, limit), p = overs ? arrange(overs) : 0, open = p > 0 && (past || !!kind);
      next.classList.toggle("eo-off", !n);
      more.hidden = n <= limit;
      if (gone) gone.classList.toggle("eo-off", !open);
      if (show) show.hidden = open || !p;
      if (!quiet) say(`${n} upcoming, ${p} past`);
    };
    kinds.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (b && b.value !== kind) { kind = b.value; limit = step; past = false; draw(); }
    });
    more.addEventListener("click", () => {
      const first = $$(".eo-tile", ahead).filter((t) => t.classList.contains("eo-off") && (!kind || t.dataset.kind === kind))[0];
      limit += step; draw(); $(".eo-title a", first)?.focus();
    });
    show?.addEventListener("click", () => { past = true; draw(); $(".eo-tile:not(.eo-off) .eo-title a", overs)?.focus(); });
    kinds.hidden = false;
    draw(true);
  }

  const year = $("[data-eo-year]");
  if (year) {
    const list = $("[data-eo-months]"), months = $$(".eo-month", list), title = $("#months-title"), name = $(".eo-year__name", year);
    const steps = $$(".eo-year__step", year), buttons = $$(".eo-year__months button", year);
    const keys = months.map((m) => m.dataset.month), years = [...new Set(keys.map((k) => Number(k.slice(0, 4))))];
    $$(".eo-day.is-on", list).forEach((d) => d.classList.toggle("is-gone", `${d.closest(".eo-month").dataset.month}-${d.firstChild.data.padStart(2, "0")}` < today));
    const point = (on) => (event) => {
      const d = event.target.closest(".eo-day.is-on");
      if (d) d.dataset.of.split(" ").forEach((id) => document.getElementById(id)?.classList.toggle("is-pointed", on));
    };
    [["pointerover", true], ["pointerout", false], ["focusin", true], ["focusout", false]].forEach(([what, on]) => list.addEventListener(what, point(on)));
    let now = Number(name.textContent), chosen = "";
    const asked = given.get("month") || "";
    if (keys.includes(asked)) { now = Number(asked.slice(0, 4)); chosen = asked; } else if (years.includes(Number(given.get("year")))) now = Number(given.get("year"));
    const draw = (quiet) => {
      const shown = months.filter((m) => chosen ? m.dataset.month === chosen : m.dataset.month.startsWith(`${now}-`));
      months.forEach((m) => m.classList.toggle("eo-off", !shown.includes(m)));
      list.toggleAttribute("data-one", !!chosen);
      name.textContent = now;
      steps.forEach((b) => { b.disabled = !years.includes(now + Number(b.value)); });
      buttons.forEach((b) => {
        const key = `${now}-${b.value}`;
        b.setAttribute("aria-pressed", String(key === chosen));
        if (keys.includes(key)) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true");
      });
      title.textContent = `Events in ${chosen ? $(".eo-leaf__title", shown[0]).textContent : now}`;
      address({ month: chosen, year: chosen || now === start ? "" : String(now) });
      if (!quiet) say(`${title.textContent}: ${count($$(".eo-month:not(.eo-off) .eo-card").length)}`);
    };
    const start = Number(name.textContent);
    year.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (!b || b.disabled || b.hasAttribute("aria-disabled")) return;
      if (steps.includes(b)) { now += Number(b.value); chosen = ""; } else chosen = `${now}-${b.value}` === chosen ? "" : `${now}-${b.value}`;
      draw();
    });
    year.hidden = false;
    draw(true);
  }
  const list = $("[data-eo-list]");
  if (list) {
    const cats = $("[data-eo-cats]"), form = $("[data-eo-search]"), toggle = $("[data-eo-toggle]"), note = $("[data-eo-note]"), pages = $("[data-eo-pages]");
    const size = Number(list.dataset.page), items = $$("[data-eo-item]", list), chapters = $$(".eo-chapter", list);
    const known = (value, nodes) => (nodes.some((n) => n.value === value) ? value : "");
    let kind = known(given.get("category") || "", [...cats.children]), who = known(given.get("audience") || "", [...form.elements.audience.options]);
    let q = (given.get("q") || "").trim(), page = Math.max(1, Number(given.get("page")) || 1);
    form.elements.q.value = q;
    form.elements.audience.value = who;

    const draw = (moved) => {
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      const found = items.filter((it) => (!kind || it.dataset.kind === kind) && (!who || it.dataset.audience.split(" ").includes(who))
        && terms.every((term) => it.dataset.words.includes(term)));
      const all = Math.max(1, Math.ceil(found.length / size));
      page = Math.min(page, all);
      const shown = found.slice((page - 1) * size, page * size);
      items.forEach((it) => it.classList.toggle("eo-off", !shown.includes(it)));
      chapters.forEach((chapter) => {
        const here = $$("[data-eo-item]", chapter).filter((it) => shown.includes(it));
        chapter.classList.toggle("eo-off", !here.length);
        const framed = here.filter((it) => !it.classList.contains("eo-bill--plain"));     // one without a photograph is a line across the row
        framed.forEach((it, k) => { it.dataset.across = framed.length % 2 === 1 && k === 0 ? "1" : "2"; });
      });
      [...cats.children].forEach((b) => b.setAttribute("aria-pressed", String(b.value === kind)));
      note.hidden = found.length > 0;
      note.textContent = found.length ? "" : "No event matches these filters.";
      address({ category: kind, audience: who, q, page: page > 1 ? String(page) : "" });
      pager(pages, page, all, (to) => {
        page = to;
        draw(true);
        items.find((it) => !it.classList.contains("eo-off"))?.querySelector("a")?.focus();
      });
      if (!moved) say(found.length ? count(found.length) : note.textContent);
    };

    cats.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (b && b.value !== kind) { kind = b.value; page = 1; draw(); }
    });
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      form.hidden = !open;
      if (open) form.elements.q.focus();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      q = form.elements.q.value.trim(); who = form.elements.audience.value; page = 1;
      draw();
    });
    form.addEventListener("reset", () => window.setTimeout(() => { q = ""; who = ""; page = 1; draw(); }));
    cats.hidden = false;
    toggle.hidden = false;
    draw(true);
  }
})();
