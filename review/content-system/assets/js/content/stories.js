(function () {
  "use strict";

  var bar = document.querySelector('[data-cs-filter][data-cs-list="stories-list"]');
  var wrapper = document.getElementById("stories-list");
  if (!wrapper) return;
  var count = bar && bar.querySelector("[data-cs-count]");
  var clear = bar && bar.querySelector(".cs-filter__bar [data-cs-clear]");
  var slice = Array.prototype.slice;

  function across(list) {
    var n = parseInt(window.getComputedStyle(list).getPropertyValue("--across"), 10);
    return n > 0 ? n : 1;
  }

  var parts = [
    { id: "stories-cards", one: "story", many: "stories", size: function (list) { var a = across(list); return a * Math.ceil(9 / a); } },
    { id: "stories-words", one: "testimonial", many: "testimonials", size: function () { return 6; } }
  ].map(function (p) {
    p.list = document.getElementById(p.id);
    if (!p.list) return null;
    p.items = slice.call(p.list.querySelectorAll("[data-cs-item]"));
    p.close = p.list.querySelector(".cs-close");
    p.more = document.querySelector('[data-cs-more="' + p.id + '"]');
    p.button = p.more && p.more.querySelector("button");
    p.shown = p.more && p.more.querySelector("[data-cs-shown]");
    p.pages = 1;
    return p;
  }).filter(Boolean);

  function words(n, p) { return n + " " + (n === 1 ? p.one : p.many); }

  var observer = new MutationObserver(function (records) {
    if (records.length) apply({ fromFilter: true });
  });
  function watch() { observer.observe(wrapper, { subtree: true, attributes: true, attributeFilter: ["hidden"] }); }

  function apply(options) {
    options = options || {};
    observer.disconnect();
    var on = !!(clear && !clear.hidden);
    var totals = [];
    parts.forEach(function (p) {
      if (options.fromFilter) p.pages = 1;
      var matched = [];
      p.items.forEach(function (item) {
        var kept = options.fromFilter ? !item.hidden : (!item.hidden || item.hasAttribute("data-st-paged"));
        item.removeAttribute("data-st-paged");
        if (item.hasAttribute("data-cs-top") && !on) return;     // the featured story, shown above, in no count
        if (kept) matched.push(item);
      });
      var limit = p.size(p.list) * p.pages;
      var firstNew = null;
      matched.forEach(function (item, i) {
        var show = i < limit;
        if (show && item.hidden && options.reveal === p && !firstNew) firstNew = item;
        item.hidden = !show;
        if (!show) item.setAttribute("data-st-paged", "");
      });
      var visible = Math.min(limit, matched.length);
      if (p.close) p.close.hidden = matched.length === 0 || matched.length > limit;
      if (p.more) {
        p.more.hidden = matched.length <= limit;
        if (p.shown) p.shown.textContent = "Showing " + visible + " of " + words(matched.length, p);
      }
      totals.push({ n: matched.length, part: p });
      if (firstNew) {
        var target = firstNew.querySelector("a[href]");
        if (!target) {
          if (!firstNew.hasAttribute("tabindex")) firstNew.setAttribute("tabindex", "-1");
          target = firstNew;
        }
        target.focus();
      }
    });
    if (count && totals.length === 2) {
      var s = totals[0], t = totals[1], text;
      if (!on) text = words(s.n, s.part) + " and " + words(t.n, t.part);
      else if (s.n && t.n) text = words(s.n, s.part) + " and " + words(t.n, t.part) + " match";
      else if (s.n || t.n) { var x = s.n ? s : t; text = words(x.n, x.part) + (x.n === 1 ? " matches" : " match"); }
      else text = "No stories or testimonials match";
      if (count.textContent !== text) count.textContent = text;
    }
    observer.takeRecords();
    watch();
  }

  parts.forEach(function (p) {
    if (p.button) p.button.addEventListener("click", function () { p.pages++; apply({ reveal: p }); });
  });
  ["(min-width: 48rem)", "(min-width: 64rem)"].forEach(function (q) {
    var mq = window.matchMedia(q);
    var redo = function () { apply(); };
    if (mq.addEventListener) mq.addEventListener("change", redo); else if (mq.addListener) mq.addListener(redo);
  });

  apply({ fromFilter: true });
})();
