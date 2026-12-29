(function () {
  "use strict";

  var block = document.querySelector("[data-st-feat]");
  if (!block) return;
  var row = block.querySelector("[data-st-cards]");
  var cards = Array.prototype.slice.call(block.querySelectorAll("[data-st-choose]"));
  var panels = cards.map(function (card) { return document.getElementById(card.getAttribute("data-st-choose")); });
  if (!row || cards.length < 2 || panels.some(function (panel) { return !panel; })) return;

  var PARAM = "featured";
  var title = block.querySelector(".st-feat__title");

  row.setAttribute("role", "tablist");
  if (title && title.id) row.setAttribute("aria-labelledby", title.id);
  cards.forEach(function (card, k) {
    card.parentNode.setAttribute("role", "presentation");
    card.setAttribute("role", "tab");
    card.setAttribute("aria-controls", panels[k].id);
    panels[k].setAttribute("role", "tabpanel");
    panels[k].setAttribute("aria-labelledby", card.id);
    panels[k].hidden = false;
  });
  block.classList.add("is-live");

  function show(at, write) {
    cards.forEach(function (card, k) {
      var on = k === at;
      card.setAttribute("aria-selected", on ? "true" : "false");
      card.tabIndex = on ? 0 : -1;
      if (on) {
        panels[k].removeAttribute("data-off");
        panels[k].removeAttribute("inert");
      } else {
        panels[k].setAttribute("data-off", "");
        panels[k].setAttribute("inert", "");
      }
    });
    if (!write) return;
    var url = new URL(window.location.href);
    if (at === 0) url.searchParams.delete(PARAM);
    else url.searchParams.set(PARAM, cards[at].getAttribute("data-st-slug"));
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }

  var wanted = new URL(window.location.href).searchParams.get(PARAM);
  var start = 0;
  cards.forEach(function (card, k) { if (wanted && card.getAttribute("data-st-slug") === wanted) start = k; });
  show(start, false);

  var stage = block.querySelector(".st-feat__stage");
  function bring() {
    if (!stage) return;
    var margin = parseFloat(window.getComputedStyle(stage).scrollMarginTop) || 0;
    if (stage.getBoundingClientRect().top < margin - 1) stage.scrollIntoView({ block: "start", behavior: "instant" });
  }

  var rtl = function () { return window.getComputedStyle(row).direction === "rtl"; };
  cards.forEach(function (card, k) {
    card.addEventListener("click", function (event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(k, true);
      if (event.detail > 0) bring();   // a pointer's click (a key's Enter has detail 0: the focus stays where it is)
    });
    card.addEventListener("keydown", function (event) {
      var last = cards.length - 1;
      var to = null;
      var forward = rtl() ? "ArrowLeft" : "ArrowRight";
      var back = rtl() ? "ArrowRight" : "ArrowLeft";
      if (event.key === forward || event.key === "ArrowDown") to = k === last ? 0 : k + 1;
      else if (event.key === back || event.key === "ArrowUp") to = k === 0 ? last : k - 1;
      else if (event.key === "Home") to = 0;
      else if (event.key === "End") to = last;
      else if (event.key === " " || event.key === "Spacebar") to = k;
      if (to === null) return;
      event.preventDefault();
      show(to, true);
      cards[to].focus();
    });
  });
})();
