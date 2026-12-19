(function () {
  "use strict";

  function fold(text) {
    return String(text || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function plural(n, noun) {
    var forms = noun.split("|");
    return n === 1 ? forms[0] : (forms[1] || forms[0] + "s");
  }

  function setup(bar) {
    var list = document.getElementById(bar.getAttribute("data-cs-list"));
    if (!list) return;
    var listId = list.id;
    var noun = bar.getAttribute("data-noun") || "item|items";
    var page = parseInt(bar.getAttribute("data-page"), 10) || 0;
    var search = bar.querySelector('input[name="q"]');
    var selects = Array.prototype.slice.call(bar.querySelectorAll("select[name]"));
    var choices = Array.prototype.slice.call(bar.querySelectorAll("[data-cs-choice][name]"));
    var count = bar.querySelector("[data-cs-count]");
    var empty = bar.parentNode.querySelector("[data-cs-empty]");
    var more = document.querySelector('[data-cs-more="' + listId + '"]');
    var moreButton = more && more.querySelector("button");
    var shown = more && more.querySelector("[data-cs-shown]");
    var offs = Array.prototype.slice.call(document.querySelectorAll('[data-cs-off=""], [data-cs-off="' + listId + '"]'));
    var clears = Array.prototype.slice.call(document.querySelectorAll("[data-cs-clear]")).filter(function (b) {
      return bar.contains(b) || (empty && empty.contains(b));
    });
    var chips = Array.prototype.slice.call(bar.querySelectorAll("[data-cs-chip]"));
    var items = [];
    var groups = [];
    var limit = page;
    var timer = 0;

    var defaults = { q: "" };
    selects.forEach(function (s) { defaults[s.name] = s.options.length ? s.options[0].value : ""; });
    choices.forEach(function (b) { if (!(b.name in defaults)) defaults[b.name] = ""; });
    choices.forEach(function (b) { if (b.getAttribute("aria-pressed") === "true") defaults[b.name] = b.value; });

    function collect() {
      items = Array.prototype.slice.call(list.querySelectorAll("[data-cs-item]"));
      if (list.hasAttribute("data-cs-item")) items.unshift(list);
      groups = Array.prototype.slice.call(list.querySelectorAll("[data-cs-group]"));
      items.forEach(function (item) {
        item._csTop = item.hasAttribute("data-cs-top");
        item._csText = item.getAttribute("data-text") || fold(item.textContent);
      });
    }

    function state() {
      var s = { q: search ? fold(search.value) : "" };
      selects.forEach(function (sel) { s[sel.name] = sel.value; });
      choices.forEach(function (b) { if (b.getAttribute("aria-pressed") === "true") s[b.name] = b.value; });
      return s;
    }

    function isOn(s) {
      return Object.keys(s).some(function (k) { return k === "q" ? s.q !== "" : s[k] !== defaults[k]; });
    }

    function found(text, word) {
      return word.length <= 3 ? (" " + text).indexOf(" " + word) !== -1 : text.indexOf(word) !== -1;
    }

    function matches(item, s) {
      for (var k in s) {
        if (k === "q") {
          if (s.q && s.q.split(" ").some(function (w) { return !found(item._csText, w); })) return false;
        } else if (s[k] !== "") {
          var values = (item.getAttribute("data-" + k) || "").split(/\s+/);
          if (values.indexOf(s[k]) === -1) return false;
        }
      }
      return true;
    }

    function keepAddress(s, step) {
      if (!window.history || !history.replaceState) return;
      var url = new URL(window.location.href);
      Object.keys(s).forEach(function (k) {
        var value = k === "q" ? (search ? search.value.trim() : "") : s[k];
        if (value && value !== defaults[k]) url.searchParams.set(k, value); else url.searchParams.delete(k);
      });
      if (url.href === window.location.href) return;
      if (step === "push" && history.pushState) history.pushState({ csFilter: true }, "", url.href);
      else history.replaceState(history.state, "", url.href);
    }

    function offer(s) {
      var names = {};
      selects.forEach(function (sel) { names[sel.name] = true; });
      choices.forEach(function (b) { names[b.name] = true; });
      Object.keys(names).forEach(function (name) {
        var others = {}, left = {};
        Object.keys(s).forEach(function (k) { others[k] = k === name ? "" : s[k]; });
        items.forEach(function (item) {
          if (!matches(item, others)) return;
          (item.getAttribute("data-" + name) || "").split(/\s+/).forEach(function (v) { if (v) left[v] = true; });
        });
        choices.forEach(function (b) {
          if (b.name !== name) return;
          var dim = b.value !== "" && b.value !== s[name] && !left[b.value];
          if (dim) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
        });
        selects.forEach(function (sel) {
          if (sel.name !== name) return;
          Array.prototype.forEach.call(sel.options, function (o) {
            o.disabled = o.value !== "" && o.value !== sel.value && !left[o.value];
          });
        });
      });
    }

    function focusItem(item) {
      var target = item.querySelector("a[href]");
      if (!target) {
        if (!item.hasAttribute("tabindex")) item.setAttribute("tabindex", "-1");
        target = item;
      }
      target.focus();
    }

    function render(options) {
      options = options || {};
      var s = state();
      var on = isOn(s);
      var listed = 0, visible = 0, firstNew = null;
      items.forEach(function (item) {
        var ok = matches(item, s);
        if (item._csTop && !on) {               // shown above the list (Top Stories), not in it nor in its counts
          item.hidden = true;
          return;
        }
        if (!ok) { item.hidden = true; return; }
        listed++;
        var show = !page || listed <= limit;
        if (show && item.hidden && options.reveal && !firstNew) firstNew = item;
        item.hidden = !show;
        if (show) visible++;
      });
      groups.forEach(function (g) { g.hidden = !g.querySelector("[data-cs-item]:not([hidden])"); });
      offs.forEach(function (el) { el.hidden = on; });
      list.hidden = listed === 0;
      var none = listed === 0 && on;
      if (empty) empty.hidden = !none;
      clears.forEach(function (b) { if (bar.contains(b)) b.hidden = !on; });
      chips.forEach(function (chip) {
        var name = chip.getAttribute("data-cs-chip");
        var pressed = choices.filter(function (b) { return b.name === name && b.getAttribute("aria-pressed") === "true"; })[0];
        chip.hidden = !pressed || pressed.value === defaults[name];
        var value = chip.querySelector("[data-cs-chip-value]");
        var words = pressed ? pressed.textContent.replace(/\s+/g, " ").trim() : "";
        if (pressed && pressed.lastChild && pressed.lastChild.nodeType === 3) words = pressed.lastChild.nodeValue.trim();
        if (value && value.textContent !== words) value.textContent = words;
      });
      if (count) {
        var text = on
          ? (listed === 0 ? "No " + plural(2, noun) + " match" : listed + " " + plural(listed, noun) + (listed === 1 ? " matches" : " match"))
          : listed + " " + plural(listed, noun);
        if (count.textContent !== text) count.textContent = text;
        count.classList.toggle("visually-hidden", none && !!empty);
      }
      if (more) {
        more.hidden = listed <= visible;
        if (shown) shown.textContent = "Showing " + visible + " of " + listed + " " + plural(listed, noun);
      }
      offer(s);
      if (!options.quiet) keepAddress(s, options.step);
      if (firstNew) focusItem(firstNew);
    }

    function reset() {
      if (search) search.value = "";
      selects.forEach(function (sel) { sel.value = defaults[sel.name]; });
      choices.forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === defaults[b.name])); });
      limit = page;
      render({ step: "push" });
    }

    function read(again) {
      var params = new URLSearchParams(window.location.search);
      if (again) {
        if (search) search.value = "";
        selects.forEach(function (sel) { sel.value = defaults[sel.name]; });
        choices.forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === defaults[b.name])); });
      }
      if (search && params.has("q")) search.value = params.get("q");
      selects.forEach(function (sel) {
        var v = params.get(sel.name);
        if (v !== null && Array.prototype.some.call(sel.options, function (o) { return o.value === v; })) sel.value = v;
      });
      var names = {};
      choices.forEach(function (b) { names[b.name] = true; });
      Object.keys(names).forEach(function (name) {
        var v = params.get(name);
        var group = choices.filter(function (b) { return b.name === name; });
        if (v !== null && group.some(function (b) { return b.value === v; })) {
          group.forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === v)); });
        }
      });
    }

    function focusStart() {
      var start = search || choices[0] || selects[0];
      if (start) start.focus();
    }

    if (search) {
      search.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () { limit = page; render(); }, 150);
      });
      search.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && search.value) { e.preventDefault(); search.value = ""; limit = page; render(); }
        if (e.key === "Enter") e.preventDefault();
      });
    }
    selects.forEach(function (sel) { sel.addEventListener("change", function () { limit = page; render({ step: "push" }); }); });
    choices.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("aria-disabled") === "true") return;     // dimmed: it would leave nothing
        choices.forEach(function (o) { if (o.name === b.name) o.setAttribute("aria-pressed", String(o === b)); });
        limit = page;
        render({ step: "push" });
      });
    });
    clears.forEach(function (b) {
      b.addEventListener("click", function () {
        reset();
        focusStart();
      });
    });
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var name = chip.getAttribute("data-cs-chip");
        choices.forEach(function (o) { if (o.name === name) o.setAttribute("aria-pressed", String(o.value === defaults[name])); });
        limit = page;
        render({ step: "push" });
        focusStart();
      });
    });
    if (moreButton) moreButton.addEventListener("click", function () { limit += page; render({ reveal: true, quiet: true }); });
    bar.addEventListener("cs-refresh", function () { collect(); render({ quiet: true }); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) render({ quiet: true }); });
    window.addEventListener("popstate", function () {
      clearTimeout(timer);
      read(true);
      limit = page;
      render({ quiet: true });
    });

    collect();
    read();
    bar.hidden = false;
    render({ quiet: true });
    if (isOn(state()) && window.location.hash) {
      var target = document.getElementById(window.location.hash.slice(1));
      if (target) target.scrollIntoView();
    }
  }

  function start() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-cs-filter]"), setup);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
