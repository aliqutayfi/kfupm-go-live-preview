(function () {
  "use strict";

  var bar = document.querySelector('[data-cs-filter][data-cs-list="people-list"]');
  if (!bar) return;

  (function () {
    if (!window.URL || !window.history || !history.replaceState) return;
    var url = new URL(window.location.href);
    var unit = url.searchParams.get("unit");
    if (!unit) return;
    var holds = function (select) {
      return Array.prototype.some.call(select.options, function (o) { return o.value === unit; });
    };
    var colleges = bar.querySelector('select[name="unit"]');
    if (colleges && holds(colleges)) return;
    var lists = Array.prototype.slice.call(bar.querySelectorAll("select[name]")).filter(function (s) {
      return s.name !== "unit" && holds(s);
    });
    if (!lists.length) return;
    url.searchParams.delete("unit");
    url.searchParams.set(lists[0].name, unit);
    history.replaceState(history.state, "", url.href);
  })();

  var toggle = bar.querySelector(".pp-lists-toggle");
  var panel = toggle && document.getElementById(toggle.getAttribute("aria-controls"));
  if (!toggle || !panel || !window.matchMedia) return;
  var phone = window.matchMedia("(max-width: 47.99rem)");
  var counter = toggle.querySelector("[data-pp-in-use]");
  var selects = Array.prototype.slice.call(panel.querySelectorAll("select[name]"));

  var params = new URLSearchParams(window.location.search);
  var open = selects.some(function (s) { return params.get(s.name); });

  function inUse() {
    return selects.filter(function (s) { return s.value; }).length;
  }

  function count() {
    var n = inUse();
    var text = n ? " (" + n + " in use)" : "";
    if (counter.textContent !== text) counter.textContent = text;
  }

  function show() {
    var closed = phone.matches && !open;
    toggle.hidden = !phone.matches;
    toggle.setAttribute("aria-expanded", String(!closed));
    panel.hidden = closed;
  }

  toggle.addEventListener("click", function () {
    open = toggle.getAttribute("aria-expanded") !== "true";
    show();
  });
  panel.addEventListener("change", count);
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-cs-clear]")) setTimeout(count, 0);
  });
  window.addEventListener("pageshow", count);
  window.addEventListener("popstate", function () { setTimeout(count, 0); });
  if (phone.addEventListener) phone.addEventListener("change", show); else if (phone.addListener) phone.addListener(show);
  show();
  if (document.readyState === "complete") setTimeout(count, 0);
  else document.addEventListener("DOMContentLoaded", count);
})();
