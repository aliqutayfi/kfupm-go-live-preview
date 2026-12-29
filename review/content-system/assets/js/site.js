"use strict";

const header = document.querySelector("[data-header]");
const menu = document.getElementById("site-menu");
const menuButton = document.querySelector("[data-menu-button]");
const panelOf = (button) => document.getElementById(button.getAttribute("aria-controls"));
const small = matchMedia("(max-width: 63.99rem)");

const disclosures = [...document.querySelectorAll("[data-menu]")];
const closeDisclosures = (except) => {
  for (const button of disclosures) {
    if (button === except) continue;
    button.setAttribute("aria-expanded", "false");
    panelOf(button).hidden = true;
  }
};
for (const button of disclosures) {
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") === "true";
    closeDisclosures(button);
    button.setAttribute("aria-expanded", String(!open));
    panelOf(button).hidden = open;
  });
}

const setMenu = (open) => {
  if (!menuButton || !menu) return;
  document.documentElement.style.setProperty("--header-h", `${Math.round(header.querySelector(".header__bar").getBoundingClientRect().height)}px`);
  menuButton.setAttribute("aria-expanded", String(open));
  menu.dataset.open = String(open);
  document.body.style.overflow = open && small.matches ? "hidden" : "";
  if (open) closeDisclosures();
};
menuButton?.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
small.addEventListener("change", () => { if (menu?.dataset.open === "true") setMenu(true); });

{
  const groups = [...(menu?.querySelectorAll("details.menu-group") ?? [])];
  const phone = matchMedia("(max-width: 39.99rem)");
  const setGroups = () => {
    for (const group of groups) {
      const title = group.querySelector("summary");
      if (phone.matches) {
        group.open = false;
        group.setAttribute("name", "site-menu-groups");
        title.removeAttribute("tabindex");
      } else {
        group.removeAttribute("name");
        group.open = true;
        title.tabIndex = -1;
      }
    }
  };
  for (const group of groups) {
    group.querySelector("summary").addEventListener("click", (event) => { if (!phone.matches) event.preventDefault(); });
  }
  if (groups.length) {
    setGroups();
    phone.addEventListener("change", setGroups);
  }
}

document.addEventListener("click", (event) => {
  if (!event.target.closest(".tool-menu")) closeDisclosures();
  if (menu?.dataset.open === "true" && !event.target.closest("[data-header]")) setMenu(false);
});

header?.addEventListener("focusout", (event) => {
  if (menu?.dataset.open === "true" && event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const open = disclosures.find((button) => button.getAttribute("aria-expanded") === "true");
  if (open) { closeDisclosures(); open.focus(); return; }
  if (menuButton?.getAttribute("aria-expanded") === "true") { setMenu(false); menuButton.focus(); return; }
  if (searchToggle?.getAttribute("aria-expanded") === "true") { toggleSearch(false); searchToggle.focus(); }
});

const searchToggle = document.querySelector("[data-search-toggle]");
const toggleSearch = (open) => {
  const panel = panelOf(searchToggle);
  searchToggle.setAttribute("aria-expanded", String(open));
  panel.hidden = !open;
  if (open) panel.querySelector("input")?.focus();
};
searchToggle?.addEventListener("click", () => toggleSearch(searchToggle.getAttribute("aria-expanded") !== "true"));

let lastY = scrollY;
addEventListener("scroll", () => {
  const y = scrollY;
  header.dataset.scrolled = String(y > 8);
  const busy = menu?.dataset.open === "true" || disclosures.some((b) => b.getAttribute("aria-expanded") === "true")
    || searchToggle?.getAttribute("aria-expanded") === "true";
  if (!busy && Math.abs(y - lastY) > 4) header.dataset.hidden = String(y > lastY && y > 320);
  lastY = y;
}, { passive: true });
header.addEventListener("focusin", () => { header.dataset.hidden = "false"; });

for (const tabs of document.querySelectorAll("[data-tabs]")) {
  const list = [...tabs.querySelectorAll('[role="tab"]')];
  const select = (tab, focus) => {
    for (const other of list) {
      const on = other === tab;
      other.setAttribute("aria-selected", String(on));
      other.tabIndex = on ? 0 : -1;
      document.getElementById(other.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) tab.focus();
  };
  tabs.addEventListener("click", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tab, false);
  });
  tabs.addEventListener("keydown", (event) => {
    const index = list.indexOf(event.target);
    if (index < 0) return;
    const moves = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: list.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    select(list[(moves[event.key] + list.length) % list.length], true);
  });
}

{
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
    status.dataset.status = state;
    node.dataset.state = state;
  }
}
