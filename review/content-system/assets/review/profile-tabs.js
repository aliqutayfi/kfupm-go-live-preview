"use strict";

(() => {
  const LOOKS = [["a", "Folders"], ["a1", "One Folder"], ["a2", "Equal Folders"], ["a3", "Folders in a Bar"], ["b", "Line"], ["c", "One Bar"], ["d", "Buttons"]];
  const root = document.documentElement;
  const asked = () => {
    const look = new URL(location.href).searchParams.get("tabs");
    return LOOKS.some(([id]) => id === look) ? look : "a";
  };
  root.setAttribute("data-tabs-look", asked());

  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("div");
    bar.className = "pt-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "The Tabs’ Looks");
    bar.innerHTML = '<p class="pt-bar__title">Tabs</p>' + LOOKS.map(([id, name]) =>
      `<button type="button" data-look="${id}">${id.toUpperCase()}<span class="pt-bar__name">. ${name}</span></button>`).join("");
    const buttons = [...bar.querySelectorAll("button")];
    const show = (look) => {
      root.setAttribute("data-tabs-look", look);
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.look === look)));
    };
    buttons.forEach((b) => b.addEventListener("click", () => {
      show(b.dataset.look);
      const to = new URL(location.href);
      to.searchParams.set("tabs", b.dataset.look);
      history.replaceState(null, "", to);
    }));
    document.body.append(bar);
    show(asked());
  });
})();
