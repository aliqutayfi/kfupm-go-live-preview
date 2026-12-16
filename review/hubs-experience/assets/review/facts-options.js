"use strict";

(() => {
  const script = document.currentScript;
  const main = document.querySelector("main");
  const top = main && main.querySelector(".page-top");
  const hero = top && top.querySelector(":scope > .page-hero");
  const facts = top && top.querySelector(":scope > :is(.fx-facts--band, .p6-facts, .hp-facts)");
  if (!script || !hero || !facts) return;
  facts.classList.add("ff");
  const values = [...facts.querySelectorAll("dl:not(.ff-better) dd")].map((dd) => dd.textContent.trim());
  if (values.length && values.every((value) => /^[\d.,]+%?$/.test(value))) facts.classList.add("ff--numbers");
  const home = facts.nextSibling;   // its place under the header, to put it back
  const intro = () => main.querySelector(".o5-about__copy, .p6-overview, .hp-prose__text");

  const LOOKS = [
    ["band", "The Yellow Band", "As on the website now"],
    ["line", "1. One Line in the Header", "No band: what the facts say, as words under the title"],
    ["tile", "2. A Tile Beside the Header", "The facts in a tile of their own, next to the header"],
    ["intro", "3. In the First Section", "The facts beside the words that introduce the page"],
    ["none", "4. Without the Facts", "Nothing between the header and the page"],
  ];
  const COPIES = [
    ["Bachelor of Science (a level page)", "study/bachelor-of-science/bachelor-of-science-facts-options.html"],
    ["Software Engineering (a program)", "study/bachelor-of-science/software-engineering-facts-options.html"],
    ["Research Centers (a hub's page)", "research/research-centers-facts-options.html"],
  ];
  const STORE = "kfupm-facts-idea";
  const PARAM = "facts";
  const known = (look) => LOOKS.some(([id]) => id === look);
  const nameOf = (look) => LOOKS.find(([id]) => id === look)[1];
  const pages = new URL("../../pages/", script.src);   // site/pages/, from site/assets/review/
  let current = "band";

  const place = () => {
    const there = current === "intro" ? intro() : null;
    if (there) {
      if (facts.parentNode !== there) there.append(facts);
    } else if (facts.parentNode !== top) {
      top.insertBefore(facts, home && home.parentNode === top ? home : null);
    }
  };
  const apply = (look) => {
    current = look;
    if (look === "band") delete main.dataset.factsLook;
    else main.dataset.factsLook = look;
    place();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place, { once: true });
  const address = (look) => {
    const url = new URL(location.href);
    if (look === "band") url.searchParams.delete(PARAM);
    else url.searchParams.set(PARAM, look);
    return url;
  };

  let saved = null;
  try { saved = localStorage.getItem(STORE); } catch { /* storage blocked: the address, then the yellow band */ }
  apply([new URL(location.href).searchParams.get(PARAM), saved].find(known) || "band");

  let status = null;
  const say = (text) => {
    if (!status) {
      status = document.createElement("p");
      status.className = "visually-hidden";
      status.setAttribute("role", "status");
      document.body.append(status);
    }
    status.textContent = text;
  };
  const choose = (look) => {
    apply(look);
    try { if (look === "band") localStorage.removeItem(STORE); else localStorage.setItem(STORE, look); } catch { /* this visit only */ }
    history.replaceState(history.state, "", address(look));
    say(`Key facts: ${nameOf(look)}`);
  };

  let menu = null, returnTo = null, openedAt = 0, marked = null;
  const close = (restore) => {
    if (!menu) return;
    menu.remove();
    menu = null;
    if (marked) marked.classList.remove("is-choosing");
    marked = null;
    if (restore && returnTo && document.contains(returnTo)) returnTo.focus({ preventScroll: true });
    returnTo = null;
  };

  const item = (tag, role, text, note) => {
    const element = document.createElement(tag);
    element.className = "ffo__item";
    element.setAttribute("role", role);
    element.tabIndex = -1;
    if (tag === "button") element.type = "button";
    element.append(text);
    if (note) {
      const small = document.createElement("span");
      small.className = "ffo__note";
      small.textContent = note;
      element.append(small);
    }
    return element;
  };
  const paragraph = (className, text, id) => {
    const p = document.createElement("p");
    p.className = className;
    p.textContent = text;
    if (id) p.id = id;
    return p;
  };

  const open = (x, y, target) => {
    close(false);
    menu = document.createElement("div");
    menu.className = "ffo";
    const looks = document.createElement("div");
    looks.setAttribute("role", "menu");
    looks.setAttribute("aria-labelledby", "ffo-title");
    const items = LOOKS.map(([id, name, note]) => {
      const button = item("button", "menuitemradio", name, note);
      button.setAttribute("aria-checked", String(id === current));
      button.addEventListener("click", () => { choose(id); close(true); });
      return button;
    });
    const rule = document.createElement("div");
    rule.setAttribute("role", "separator");
    const reset = item("button", "menuitem", "Reset to the Yellow Band", "");
    reset.classList.add("ffo__item--plain");
    reset.addEventListener("click", () => { choose("band"); close(true); });
    looks.append(...items, rule, reset);
    items.push(reset);

    const elsewhere = document.createElement("div");
    elsewhere.setAttribute("role", "menu");
    elsewhere.setAttribute("aria-labelledby", "ffo-same");
    for (const [name, path] of COPIES) {
      const url = new URL(path, pages);
      const here = url.pathname === location.pathname;
      const link = item("a", "menuitem", name, here ? "This page" : "");
      link.classList.add("ffo__item--plain");
      if (current !== "band") url.searchParams.set(PARAM, current);
      link.href = url.href;
      if (here) link.setAttribute("aria-current", "page");
      elsewhere.append(link);
      items.push(link);
    }

    menu.append(paragraph("ffo__title", "Key Facts: Ideas", "ffo-title"), looks,
      paragraph("ffo__group", "The Same Idea On", "ffo-same"), elsewhere,
      paragraph("ffo__hint", "This menu: a right click on the facts, or on the line under the title. Shift and a right click: the browser's own menu."));
    document.body.append(menu);

    const box = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - box.width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, innerHeight - box.height - 8))}px`;
    marked = target;
    marked.classList.add("is-choosing");
    openedAt = scrollY;
    (items.find((i) => i.getAttribute("aria-checked") === "true") || items[0]).focus({ preventScroll: true });

    menu.addEventListener("keydown", (event) => {
      const index = items.indexOf(document.activeElement);
      const moves = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 };
      if (event.key in moves) {
        event.preventDefault();
        items[(moves[event.key] + items.length) % items.length].focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      } else if (event.key === "Tab") {
        close(true);
      }
    });
  };

  document.addEventListener("contextmenu", (event) => {
    if (event.shiftKey && event.button === 2) return;   // the browser's own menu
    const target = event.target instanceof Element ? event.target.closest(".ff dl, .ff-line, .page-hero__lead") : null;
    if (!target) return;
    event.preventDefault();
    returnTo = document.activeElement;
    let { clientX: x, clientY: y } = event;
    if (event.button !== 2 || (!x && !y)) {
      const r = (target.contains(document.activeElement) ? document.activeElement : target).getBoundingClientRect();
      x = r.left + 12;
      y = r.top + Math.min(r.height, 40);
    }
    open(x, y, target.closest(".ff") || target);
  });
  document.addEventListener("pointerdown", (event) => { if (menu && !menu.contains(event.target)) close(false); }, true);
  addEventListener("scroll", () => { if (menu && Math.abs(scrollY - openedAt) > 40) close(false); }, { passive: true });
  addEventListener("resize", () => close(false));
  addEventListener("blur", () => close(false));
})();
