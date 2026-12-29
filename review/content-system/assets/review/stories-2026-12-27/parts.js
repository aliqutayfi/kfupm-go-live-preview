(function () {
  "use strict";

  var slice = function (list) { return Array.prototype.slice.call(list); };
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function feature(root) {
    var box = root.querySelector("[data-cs-tabs]");
    var tabs = box ? slice(box.querySelectorAll("[data-cs-tab]")) : [];
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("data-cs-tab")); });
    if (!tabs.length || panels.some(function (p) { return !p; })) return;
    var chosen = 0;

    function choose(i, focus) {
      chosen = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, k) {
        var on = k === chosen;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
      });
      if (focus) tabs[chosen].focus();
    }

    root.classList.add("is-tabbed");
    box.hidden = false;
    box.setAttribute("role", "tablist");
    box.setAttribute("aria-orientation", "horizontal");
    box.setAttribute("aria-label", box.getAttribute("data-label") || "Featured");
    tabs.forEach(function (t, k) {
      t.setAttribute("role", "tab");
      t.setAttribute("aria-controls", panels[k].id);
      panels[k].setAttribute("role", "tabpanel");
      panels[k].setAttribute("aria-labelledby", t.id);
    });
    choose(chosen, false);

    tabs.forEach(function (t, k) {
      t.addEventListener("click", function () { choose(k, false); });
      t.addEventListener("keydown", function (e) {
        var to = null;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") to = k + 1;
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") to = k - 1;
        else if (e.key === "Home") to = 0;
        else if (e.key === "End") to = tabs.length - 1;
        if (to === null) return;
        e.preventDefault();
        choose(to, true);
      });
    });
  }

  function swipe(row) {
    var dots = document.createElement("div");
    dots.className = "cs-dots";
    dots.setAttribute("role", "group");
    dots.setAttribute("aria-label", (row.getAttribute("data-label") || "Items") + ": choose an item");
    dots.hidden = true;
    row.parentNode.insertBefore(dots, row.nextSibling);
    var frame = 0;

    function items() { return slice(row.children).filter(function (c) { return !c.hidden; }); }
    function place(item) {
      return item.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    }

    function draw() {
      var list = items();
      if (dots.childElementCount !== list.length) {
        dots.textContent = "";
        list.forEach(function (item, k) {
          var b = document.createElement("button");
          b.type = "button";
          b.setAttribute("aria-label", "Show item " + (k + 1) + " of " + list.length);
          b.addEventListener("click", function () {
            var now = items()[k];
            if (now) row.scrollTo({ left: place(now) - (row.firstElementChild ? place(row.firstElementChild) : 0), behavior: calm ? "auto" : "smooth" });
          });
          dots.appendChild(b);
        });
      }
      mark();
    }

    function mark() {
      frame = 0;
      var wide = row.scrollWidth > row.clientWidth + 2;
      dots.hidden = !wide;
      if (!wide) return;
      var list = items();
      if (!list.length) return;
      var start = place(list[0]);
      var at = 0, best = Infinity;
      list.forEach(function (item, k) {
        var d = Math.abs(place(item) - start - row.scrollLeft);
        if (d < best) { best = d; at = k; }
      });
      if (row.scrollLeft + row.clientWidth >= row.scrollWidth - 2) at = list.length - 1;
      slice(dots.children).forEach(function (b, k) {
        if (k === at) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      });
    }

    row.addEventListener("scroll", function () { if (!frame) frame = window.requestAnimationFrame(mark); }, { passive: true });
    window.addEventListener("resize", function () { if (!frame) frame = window.requestAnimationFrame(draw); });
    if (window.ResizeObserver) new ResizeObserver(function () { if (!frame) frame = window.requestAnimationFrame(draw); }).observe(row);
    draw();
  }

  function start() {
    slice(document.querySelectorAll("[data-cs-feature]")).forEach(feature);
    slice(document.querySelectorAll("[data-cs-swipe]")).forEach(swipe);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
