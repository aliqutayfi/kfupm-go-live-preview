"use strict";

(() => {
  const script = document.currentScript;
  const section = document.getElementById("path");
  const blocks = section ? [...section.querySelectorAll("[data-path-option]")] : [];
  if (!script || blocks.length < 2) return;

  const LOOKS = [
    ["a", "A. The Timetable", "Each level at the left, its steps in rows; a shortcut is an “or” row in its level"],
    ["b", "B. Three Columns", "A column for each level; a shortcut is a card in the column it reaches"],
    ["c", "C. The List and the Shortcuts", "The five steps as one list; the two shortcuts in a panel beside it"],
    ["d", "D. Three Routes", "A table: a row for each route, a column for each level"],
    ["e", "E. The Timetable, with Pictures", "Look A, with a photograph for each level"],
    ["now", "The Arcade", "As on the Study hub now"],
  ].filter(([id]) => blocks.some((block) => block.dataset.pathOption === id));
  const FIRST = LOOKS[0][0];
  const STORE = "kfupm-path-look";
  const PARAM = "path";
  const known = (look) => LOOKS.some(([id]) => id === look);
  const nameOf = (look) => LOOKS.find(([id]) => id === look)[1];
  const title = document.title;
  let current = FIRST;

  const apply = (look) => {
    current = look;
    for (const block of blocks) block.hidden = block.dataset.pathOption !== look;
    section.dataset.pathLook = look;
    document.title = `${title} · Path: ${nameOf(look)}`;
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
    say(`Your Path Through KFUPM: ${nameOf(look)}`);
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

  const item = (role, text, note) => {
    const element = document.createElement("button");
    element.className = "ypo__item";
    element.type = "button";
    element.setAttribute("role", role);
    element.tabIndex = -1;
    element.append(text);
    if (note) {
      const small = document.createElement("span");
      small.className = "ypo__note";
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

  const open = (x, y) => {
    close(false);
    menu = document.createElement("div");
    menu.className = "ypo";
    const looks = document.createElement("div");
    looks.setAttribute("role", "menu");
    looks.setAttribute("aria-labelledby", "ypo-title");
    const items = LOOKS.map(([id, name, note]) => {
      const button = item("menuitemradio", name, note);
      button.setAttribute("aria-checked", String(id === current));
      button.addEventListener("click", () => { choose(id); close(true); });
      return button;
    });
    const rule = document.createElement("div");
    rule.setAttribute("role", "separator");
    const reset = item("menuitem", `Reset to ${nameOf(FIRST)}`, "");
    reset.classList.add("ypo__item--plain");
    reset.addEventListener("click", () => { choose(FIRST); close(true); });
    const last = items[items.length - 1];
    if (LOOKS[LOOKS.length - 1][0] === "now" && items.length > 1) {
      const before = document.createElement("div");
      before.setAttribute("role", "separator");
      looks.append(...items.slice(0, -1), before, last, rule, reset);
    } else {
      looks.append(...items, rule, reset);
    }
    items.push(reset);

    menu.append(paragraph("ypo__title", "Your Path Through KFUPM: Looks", "ypo-title"), looks,
      paragraph("ypo__hint", "Shift and a right click: the browser's own menu"));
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
