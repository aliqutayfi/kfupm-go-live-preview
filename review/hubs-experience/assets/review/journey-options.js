"use strict";

(() => {
  const script = document.currentScript;
  const section = document.querySelector("section.journey");
  if (!script || !section) return;

  const LOOKS = [
    ["a", "A. One Panel", "The call to action and the three ways in one white panel; each way with its icon"],
    ["b", "B. Photographs", "A wider call to action with its whole painting; three cards with a photograph each, without International's two links and Contact Us's second sentence"],
    ["c", "C. Painted", "A painting from the Utopia mural in every part"],
    ["d", "D. Arches", "Every picture inside KFUPM's arch"],
    ["e", "E. Painted Sky", "The call to action on the Study header's painted sky"],
    ["before", "Before: 2026-12-05", "As on 2026-12-05: the call to action at the left, the three ways at the right"],
    ["now", "Now: The Banner", "As on the Study pages now"],
  ];
  const COPIES = [
    ["The Study Hub (undergraduate words)", "trials/journey/study-journey-options.html", "apply"],
    ["Master of Science (graduate words)", "trials/journey/master-of-science-journey-options.html", "apply-now"],
  ];
  const FIRST = LOOKS[0][0];
  const STORE = "kfupm-journey-look";
  const PARAM = "journey";
  const known = (look) => LOOKS.some(([id]) => id === look);
  const nameOf = (look) => LOOKS.find(([id]) => id === look)[1];
  const pages = new URL("../../pages/", script.src);   // site/pages/, from site/assets/review/
  const title = document.title;
  let current = FIRST;

  const apply = (look) => {
    current = look;
    if (look === "now") delete section.dataset.journeyLook;
    else section.dataset.journeyLook = look;
    document.title = `${title} · Journey: ${nameOf(look)}`;
  };
  const address = (look) => {
    const url = new URL(location.href);
    if (look === FIRST) url.searchParams.delete(PARAM);
    else url.searchParams.set(PARAM, look);
    return url;
  };

  let saved = null;
  try { saved = localStorage.getItem(STORE); } catch { /* storage blocked: the address, then A */ }
  apply([new URL(location.href).searchParams.get(PARAM), saved].find(known) || FIRST);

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
    try { if (look === FIRST) localStorage.removeItem(STORE); else localStorage.setItem(STORE, look); } catch { /* this visit only */ }
    history.replaceState(history.state, "", address(look));
    say(`Your Journey Starts Here: ${nameOf(look)}`);
  };

  let menu = null, returnTo = null, openedAt = 0;
  const close = (restore) => {
    if (!menu) return;
    menu.remove();
    menu = null;
    section.classList.remove("is-choosing");
    if (restore && returnTo && document.contains(returnTo) && returnTo.offsetParent !== null) returnTo.focus({ preventScroll: true });
    returnTo = null;
  };

  const item = (tag, role, text, note) => {
    const element = document.createElement(tag);
    element.className = "jro__item";
    element.setAttribute("role", role);
    element.tabIndex = -1;
    if (tag === "button") element.type = "button";
    element.append(text);
    if (note) {
      const small = document.createElement("span");
      small.className = "jro__note";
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
  const separator = () => {
    const rule = document.createElement("div");
    rule.setAttribute("role", "separator");
    return rule;
  };

  const open = (x, y) => {
    close(false);
    menu = document.createElement("div");
    menu.className = "jro";
    const looks = document.createElement("div");
    looks.setAttribute("role", "menu");
    looks.setAttribute("aria-labelledby", "jro-title");
    const items = LOOKS.map(([id, name, note]) => {
      const button = item("button", "menuitemradio", name, note);
      button.setAttribute("aria-checked", String(id === current));
      button.addEventListener("click", () => { choose(id); close(true); });
      return button;
    });
    const reset = item("button", "menuitem", `Reset to ${nameOf(FIRST)}`, "");
    reset.classList.add("jro__item--plain");
    reset.addEventListener("click", () => { choose(FIRST); close(true); });
    const firstOld = LOOKS.findIndex(([id]) => id === "before");
    looks.append(...items.slice(0, firstOld), separator(), ...items.slice(firstOld), separator(), reset);
    items.push(reset);

    const elsewhere = document.createElement("div");
    elsewhere.setAttribute("role", "menu");
    elsewhere.setAttribute("aria-labelledby", "jro-same");
    for (const [name, path, sectionId] of COPIES) {
      const url = new URL(path, pages);
      const here = url.pathname === location.pathname;
      const link = item("a", "menuitem", name, here ? "This page" : "");
      link.classList.add("jro__item--plain");
      if (current !== FIRST) url.searchParams.set(PARAM, current);
      url.hash = sectionId;
      link.href = url.href;
      if (here) link.setAttribute("aria-current", "page");
      elsewhere.append(link);
      items.push(link);
    }

    menu.append(paragraph("jro__title", "Your Journey Starts Here: Looks", "jro-title"), looks,
      paragraph("jro__group", "The Same Look On", "jro-same"), elsewhere,
      paragraph("jro__hint", "Shift and a right click: the browser's own menu"));
    document.body.append(menu);

    const box = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - box.width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, innerHeight - box.height - 8))}px`;
    section.classList.add("is-choosing");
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
    if (!(event.target instanceof Element) || !section.contains(event.target)) return;
    event.preventDefault();
    returnTo = document.activeElement;
    let { clientX: x, clientY: y } = event;
    if (event.button !== 2 || (!x && !y)) {
      const r = (section.contains(document.activeElement) ? document.activeElement : section).getBoundingClientRect();
      x = r.left + 12;
      y = r.top + Math.min(r.height, 40);
    }
    open(x, y);
  });
  document.addEventListener("pointerdown", (event) => { if (menu && !menu.contains(event.target)) close(false); }, true);
  addEventListener("scroll", () => { if (menu && Math.abs(scrollY - openedAt) > 40) close(false); }, { passive: true });
  addEventListener("resize", () => close(false));
  addEventListener("blur", () => close(false));
})();
