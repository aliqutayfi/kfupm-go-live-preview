(function () {
  "use strict";

  function fold(text) {
    return String(text || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function setup(box) {
    var bar = box.querySelector("[data-register-bar]");
    var list = box.querySelector("[data-register-item]") ? box.querySelector("[data-register-item]").parentNode : null;
    if (!bar || !list) return;
    var items = Array.prototype.slice.call(list.querySelectorAll("[data-register-item]"));
    var search = bar.querySelector("[data-register-q]");
    var selects = Array.prototype.slice.call(bar.querySelectorAll("select[data-register-key]"));
    var count = bar.querySelector("[data-register-count]");
    var clears = Array.prototype.slice.call(box.querySelectorAll("[data-register-clear]"));
    var empty = box.querySelector("[data-register-empty]");
    var more = box.querySelector("[data-register-more]");
    var moreButton = more ? more.querySelector("button") : null;
    var shownText = more ? more.querySelector("[data-register-shown]") : null;
    var forms = (box.getAttribute("data-noun") || "item|items").split("|");
    var size = parseInt(box.getAttribute("data-page"), 10) || 0;
    var step = parseInt(box.getAttribute("data-step"), 10) || size;
    var limit = size;
    var timer = null;
    items.forEach(function (item) { item._text = item.getAttribute("data-text") || ""; });

    function words(n) { return n + " " + (n === 1 ? forms[0] : (forms[1] || forms[0] + "s")); }

    function matches(item) {
      var q = search ? fold(search.value) : "";
      if (q && q.split(" ").some(function (w) { return item._text.indexOf(w) === -1; })) return false;
      return selects.every(function (sel) {
        if (!sel.value) return true;
        return (item.getAttribute("data-" + sel.getAttribute("data-register-key")) || "").split(/\s+/).indexOf(sel.value) !== -1;
      });
    }

    function filtered() {
      return (search && search.value.trim() !== "") || selects.some(function (sel) { return sel.value !== ""; });
    }

    function apply() {
      var found = items.filter(matches);
      var shown = size ? found.slice(0, limit) : found;
      items.forEach(function (item) { item.hidden = shown.indexOf(item) === -1; });
      count.textContent = filtered() ? words(found.length) + " of " + items.length : words(items.length);
      var on = filtered();
      clears.forEach(function (b) { if (b.closest("[data-register-bar]")) b.hidden = !on; });
      if (empty) empty.hidden = found.length !== 0;
      if (more) {
        more.hidden = !size || found.length <= shown.length;
        if (shownText) shownText.textContent = "Showing " + shown.length + " of " + found.length + " " + (forms[1] || forms[0] + "s");
      }
      return shown;
    }

    function reset() { limit = size; apply(); }

    if (search) search.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(reset, 120); });
    selects.forEach(function (sel) { sel.addEventListener("change", reset); });
    clears.forEach(function (b) {
      b.addEventListener("click", function () {
        if (search) search.value = "";
        selects.forEach(function (sel) { sel.value = ""; });
        reset();
        if (search) search.focus();
      });
    });
    if (moreButton) {
      moreButton.addEventListener("click", function () {
        var before = apply().length;
        limit += step;
        var after = apply();
        var first = after[before];
        if (first) {
          if (!first.hasAttribute("tabindex")) first.setAttribute("tabindex", "-1");
          first.focus();
        }
      });
    }
    box._register = { select: function (key, value) {
      selects.forEach(function (sel) { if (sel.getAttribute("data-register-key") === key) sel.value = value; });
      reset();
    }, show: function (id) {
      var item = document.getElementById(id);
      if (item && items.indexOf(item) !== -1 && item.hidden) {
        if (search) search.value = "";
        selects.forEach(function (sel) { sel.value = ""; });
        limit = items.length;
        apply();
      }
    } };
    bar.hidden = !search && !selects.length;      // a short list has nothing to search: no bar
    apply();
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-register]"), setup);

  Array.prototype.forEach.call(document.querySelectorAll("[data-register-goto]"), function (link) {
    link.addEventListener("click", function () {
      var list = document.getElementById(link.getAttribute("data-register-goto"));
      var box = list && list.closest("[data-register]");
      if (box && box._register) box._register.select("lab", link.getAttribute("data-register-lab"));
    });
  });

  function reveal() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var item = document.getElementById(id);
    var part = item && item.closest("details");
    if (part && !part.open) {
      part.open = true;
      item.scrollIntoView();
    }
    var box = item && item.closest("[data-register]");
    if (box && box._register && item.hidden) {
      box._register.show(id);
      item.scrollIntoView();
    }
  }
  reveal();
  window.addEventListener("hashchange", reveal);

  var today = new Date().toISOString().slice(0, 10);
  Array.prototype.forEach.call(document.querySelectorAll("[data-closes]"), function (item) {
    if (item.getAttribute("data-closes") >= today) return;
    item.classList.add("center-entry--closed");
    var state = item.querySelector("[data-opening-state]");
    if (state) state.textContent = "Closed";
    var apply = item.querySelector("[data-opening-apply]");
    if (apply) apply.hidden = true;
  });
})();
