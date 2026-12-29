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

  function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ","); }      // 1,744

  function setup(bar) {
    var list = document.getElementById(bar.getAttribute("data-cs-list"));
    if (!list) return;
    var listId = list.id;
    var noun = bar.getAttribute("data-noun") || "item|items";
    var basePage = parseInt(bar.getAttribute("data-page"), 10) || 0;
    var tabletPage = parseInt(bar.getAttribute("data-page-tablet"), 10) || basePage;
    var phonePage = parseInt(bar.getAttribute("data-page-phone"), 10) || tabletPage;
    var wideQuery = window.matchMedia ? window.matchMedia("(min-width: 64rem)") : null;
    var middleQuery = window.matchMedia ? window.matchMedia("(min-width: 48rem)") : null;
    function size() {
      if (!wideQuery) return basePage;
      return wideQuery.matches ? basePage : (middleQuery.matches ? tabletPage : phonePage);
    }
    var page = size();
    var step = parseInt(bar.getAttribute("data-more"), 10) || 0;      // what Show More adds; without it, a page
    var panel = bar.querySelector("form[data-cs-advanced]");
    var ranges = Array.prototype.slice.call(bar.querySelectorAll("input[data-cs-from], input[data-cs-to]"));
    var rangeOf = {};
    ranges.forEach(function (r) {
      rangeOf[r.name] = { attr: r.getAttribute("data-cs-from") || r.getAttribute("data-cs-to"), from: r.hasAttribute("data-cs-from") };
    });
    var toggles = panel ? Array.prototype.slice.call(document.querySelectorAll("[data-cs-toggle]")).filter(function (t) {
      return t.getAttribute("aria-controls") === panel.id;
    }) : [];
    var pager = document.querySelector('[data-cs-pager="' + list.id + '"]');
    var current = 1;
    function inPanel(el) { return !!(panel && panel.contains(el)); }
    var search = bar.querySelector('input[name="q"]');
    var selects = Array.prototype.slice.call(bar.querySelectorAll("select[name]"));
    var choices = Array.prototype.slice.call(bar.querySelectorAll("[data-cs-choice][name]"));
    var count = bar.querySelector("[data-cs-count]");
    var heard = !!count && count.classList.contains("visually-hidden");       // a count that is never seen, only heard
    var empty = bar.parentNode.querySelector("[data-cs-empty]");
    var more = document.querySelector('[data-cs-more="' + listId + '"]');
    var moreButton = more && more.querySelector("button");
    var shown = more && more.querySelector("[data-cs-shown]");
    var offs = Array.prototype.slice.call(document.querySelectorAll('[data-cs-off=""], [data-cs-off="' + listId + '"]'));
    var clears = Array.prototype.slice.call(document.querySelectorAll("[data-cs-clear]")).filter(function (b) {
      return bar.contains(b) || (empty && empty.contains(b));
    });
    var chips = Array.prototype.slice.call(bar.querySelectorAll("[data-cs-chip]"));
    var boxes = Array.prototype.slice.call(bar.querySelectorAll('input[type="checkbox"][name]'));
    var boxNames = {};
    boxes.forEach(function (b) {
      if (!(b.name in boxNames)) boxNames[b.name] = "";
      if (b.hasAttribute("data-cs-else")) boxNames[b.name] = b.getAttribute("data-cs-else");
    });
    var items = [];
    var groups = [];
    var limit = page;
    var timer = 0;
    var allUrl = bar.getAttribute("data-cs-all");
    var indexUrl = bar.getAttribute("data-cs-index") || allUrl;
    var draw = indexUrl && DRAW[bar.getAttribute("data-cs-index-kind")];
    var all = false;            // every item of data-cs-all is listed, not only the page's own
    var ready = !draw || !!allUrl;          // without an index the list is whole now; with one, once it has loaded
    var deferred = null;        // what a render asked for before then

    var defaults = { q: "" };
    ranges.forEach(function (r) { defaults[r.name] = ""; });
    selects.forEach(function (s) { defaults[s.name] = s.options.length ? s.options[0].value : ""; });
    choices.forEach(function (b) { if (!(b.name in defaults)) defaults[b.name] = ""; });
    choices.forEach(function (b) { if (b.getAttribute("aria-pressed") === "true") defaults[b.name] = b.value; });
    Object.keys(boxNames).forEach(function (n) { defaults[n] = boxNames[n]; });

    function collect() {
      items = Array.prototype.slice.call(list.querySelectorAll("[data-cs-item]"));
      if (list.hasAttribute("data-cs-item")) items.unshift(list);
      groups = Array.prototype.slice.call(list.querySelectorAll("[data-cs-group]"));
      items.forEach(function (item) {
        item._csTop = item.hasAttribute("data-cs-top");
        item._csText = item._csIndexText || item.getAttribute("data-text") || fold(item.textContent);
      });
    }

    function field(name) {
      return selects.concat(ranges, search ? [search] : []).filter(function (el) { return el.name === name; })[0];
    }

    function state() {
      var s = { q: search ? fold(search.value) : "" };
      ranges.forEach(function (r) { s[r.name] = /^\d{4}-\d{2}-\d{2}$/.test(r.value) ? r.value : ""; });
      selects.forEach(function (sel) { s[sel.name] = sel.value; });
      choices.forEach(function (b) { if (b.getAttribute("aria-pressed") === "true") s[b.name] = b.value; });
      Object.keys(boxNames).forEach(function (n) {
        var on = boxes.filter(function (b) { return b.name === n && b.checked; }).map(function (b) { return b.value; });
        s[n] = on.length ? on.join(",") : boxNames[n];
      });
      return s;
    }

    function isOn(s) {
      return Object.keys(s).some(function (k) { return k === "q" ? s.q !== "" : s[k] !== defaults[k]; });
    }

    function found(text, word) {
      return word.length <= 3 ? (" " + text).indexOf(" " + word) !== -1 : text.indexOf(word) !== -1;
    }

    function matches(item, s) {
      var need = item.getAttribute("data-cs-with");
      if (need && !s[need]) return false;
      for (var k in s) {
        if (k === "q") {
          if (s.q && s.q.split(" ").some(function (w) { return !found(item._csText, w); })) return false;
        } else if (rangeOf[k]) {
          if (!s[k]) continue;
          var days = (item.getAttribute("data-" + rangeOf[k].attr) || "").split(/\s+/).filter(Boolean).sort();
          if (!days.length) return false;
          if (rangeOf[k].from ? days[days.length - 1] < s[k] : days[0] > s[k]) return false;
        } else if (s[k] !== "") {
          var values = (item.getAttribute("data-" + k) || "").split(/\s+/);
          if (!s[k].split(",").some(function (v) { return values.indexOf(v) !== -1; })) return false;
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
      if (pager) {
        if (current > 1) url.searchParams.set("page", String(current)); else url.searchParams.delete("page");
      }
      if (allUrl) {
        if (all) url.searchParams.set("show", "all"); else url.searchParams.delete("show");
      }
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
          if ((item._csMore && !all) || !matches(item, others)) return;
          (item.getAttribute("data-" + name) || "").split(/\s+/).forEach(function (v) { if (v) left[v] = true; });
        });
        choices.forEach(function (b) {
          if (b.name !== name) return;
          var dim = b.value !== "" && b.value !== s[name] && !left[b.value];
          if (dim) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
        });
        selects.forEach(function (sel) {
          if (sel.name !== name || sel.hasAttribute("data-cs-free")) return;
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
      if (!ready) {             // the index is still loading: this render waits for it (a step in the history stays one)
        deferred = { step: options.step || (deferred && deferred.step), quiet: !!options.quiet && (!deferred || deferred.quiet) };
        return;
      }
      var s = state();
      var on = isOn(s);
      if (!on) all = false;                     // nothing is chosen any more: the page's own list again
      var matched = [], visible = 0, firstNew = null;
      items.forEach(function (item) {
        if (item._csTop && !on) {               // shown above the list (a featured item), not in it nor in its counts
          item.hidden = true;
          return;
        }
        if ((item._csMore && !all) || !matches(item, s)) { item.hidden = true; return; }
        matched.push(item);
      });
      var listed = matched.length;
      var pages = pager && page ? Math.max(1, Math.ceil(listed / page)) : 1;
      current = Math.min(Math.max(1, current), pages);
      matched.forEach(function (item, i) {
        var n = i + 1;
        var show = !page || (pager ? n > (current - 1) * page && n <= current * page : n <= limit);
        if (show && item.hidden && options.reveal && !firstNew) firstNew = item;
        if (show && item._csFill) { item._csFill(); item._csFill = null; }     // its picture, the first time it shows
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
        var name = chip.getAttribute("data-cs-chip"), el = field(name);
        var pressed = choices.filter(function (b) { return b.name === name && b.getAttribute("aria-pressed") === "true"; })[0];
        chip.hidden = el ? !s[name] || s[name] === defaults[name] : !pressed || pressed.value === defaults[name];
        var value = chip.querySelector("[data-cs-chip-value]");
        var words = pressed ? pressed.textContent.replace(/\s+/g, " ").trim() : "";
        if (el && !chip.hidden) words = el.options ? el.options[el.selectedIndex].text.replace(" (All)", "") : rangeOf[name] ? day(dateOf(el.value)) : el.value.trim();
        if (pressed && pressed.lastChild && pressed.lastChild.nodeType === 3) words = pressed.lastChild.nodeValue.trim();
        if (value && value.textContent !== words) value.textContent = words;
      });
      if (count) {
        var text = on
          ? (listed === 0 ? "No " + plural(2, noun) + " match" : num(listed) + " " + plural(listed, noun) + (listed === 1 ? " matches" : " match"))
          : num(listed) + " " + plural(listed, noun);
        if (count.hasAttribute("data-cs-showing") && visible < listed) {
          text = "Showing " + num(visible) + " of " + num(listed) + " " + plural(listed, noun);
          if (count.textContent !== text) count.innerHTML = text.replace(num(visible), "<strong>$&</strong>");
        } else {
          if (pages > 1) text += ", page " + current + " of " + pages;
          if (count.textContent !== text) count.textContent = text;
        }
        if (!heard) count.classList.toggle("visually-hidden", none && !!empty);
      }
      if (more) {
        more.hidden = listed <= visible;
        if (shown) shown.textContent = "Showing " + num(visible) + " of " + num(listed) + " " + plural(listed, noun);
      }
      drawPager(pages);
      offer(s);
      if (!options.quiet) keepAddress(s, options.step);
      if (firstNew) focusItem(firstNew);
      if (typeof window.CustomEvent === "function") {
        bar.dispatchEvent(new CustomEvent("cs-change", { detail: { state: s, defaults: defaults, on: on, listed: listed,
          test: function (el, skip) {
            if (el._csText === undefined) el._csText = el.getAttribute("data-text") || fold(el.textContent);
            var t = {};
            Object.keys(s).forEach(function (k) { t[k] = skip && skip.indexOf(k) !== -1 ? "" : s[k]; });
            return matches(el, t);
          } } }));
      }
    }

    function drawPager(pages) {
      if (!pager) return;
      pager.hidden = pages <= 1;
      var narrow = !!(middleQuery && !middleQuery.matches);
      var key = current + "/" + pages + (narrow ? "n" : "");
      if (pager._csKey === key) return;
      pager._csKey = key;
      var numbers = [];
      for (var n = 1; n <= pages; n++) {
        var near = narrow ? n === current : Math.abs(n - current) <= 1 || (current <= 3 && n <= 4) || (current >= pages - 2 && n >= pages - 3);
        if (pages <= 5 || n === 1 || n === pages || near) numbers.push(n);
      }
      numbers = numbers.reduce(function (all, n) {
        if (all.length && n - all[all.length - 1] === 2) all.push(n - 1);
        all.push(n);
        return all;
      }, []);
      var ul = document.createElement("ul");
      function add(el) { var li = document.createElement("li"); li.appendChild(el); ul.appendChild(li); }
      function button(words, to, label, cls) {
        var b = document.createElement("button");
        b.type = "button";
        if (cls) {
          var word = document.createElement("span");
          word.className = "cs-pager__word";
          word.textContent = words;
          b.appendChild(word);
          b.className = cls;
        } else {
          b.textContent = words;
        }
        if (label) b.setAttribute("aria-label", label);
        if (to === current && !cls) b.setAttribute("aria-current", "page");
        if (to < 1 || to > pages) b.disabled = true;
        else b.addEventListener("click", function () { go(to); });
        return b;
      }
      add(button("Previous", current - 1, "Previous page", "cs-pager__step cs-pager__step--prev"));
      numbers.forEach(function (n, k) {
        if (k && n - numbers[k - 1] > 1) {
          var gap = document.createElement("span");
          gap.className = "cs-pager__gap";
          gap.setAttribute("aria-hidden", "true");
          gap.textContent = "\u2026";
          add(gap);
        }
        add(button(String(n), n, "Page " + n, ""));
      });
      add(button("Next", current + 1, "Next page", "cs-pager__step cs-pager__step--next"));
      pager.textContent = "";
      pager.appendChild(ul);
    }

    function go(n) {
      current = n;
      render({ step: "push" });
      var head = document.getElementById(pager.getAttribute("data-cs-focus") || "");
      if (!head) return;
      if (!head.hasAttribute("tabindex")) head.setAttribute("tabindex", "-1");
      head.setAttribute("data-cs-focused", "");
      head.focus({ preventScroll: true });
      head.scrollIntoView({ block: "start", behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }

    function restart() { limit = page; current = 1; }

    function openPanel(open) {
      if (!panel) return;
      panel.hidden = !open;
      toggles.forEach(function (t) { t.setAttribute("aria-expanded", String(open)); });
    }

    function panelSet() {
      if (!panel) return false;
      if (search && inPanel(search) && search.value.trim()) return true;
      if (ranges.some(function (r) { return r.value; })) return true;
      if (boxes.some(function (b) { return inPanel(b) && b.checked; })) return true;
      return selects.some(function (sel) { return inPanel(sel) && sel.value !== defaults[sel.name]; });
    }

    function reset() {
      if (search) search.value = "";
      ranges.forEach(function (r) { r.value = ""; });
      boxes.forEach(function (b) { b.checked = false; });
      selects.forEach(function (sel) { sel.value = defaults[sel.name]; });
      choices.forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === defaults[b.name])); });
      restart();
      render({ step: "push" });
    }

    function read(again) {
      var params = new URLSearchParams(window.location.search);
      if (again) {
        if (search) search.value = "";
        ranges.forEach(function (r) { r.value = ""; });
        selects.forEach(function (sel) { sel.value = defaults[sel.name]; });
        choices.forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === defaults[b.name])); });
        boxes.forEach(function (b) { b.checked = false; });
      }
      if (search && params.has("q")) search.value = params.get("q");
      Object.keys(boxNames).forEach(function (n) {
        var v = params.get(n);
        if (v === null) return;
        var wanted = v.split(",");
        boxes.forEach(function (b) { if (b.name === n) b.checked = wanted.indexOf(b.value) !== -1; });
      });
      ranges.forEach(function (r) {
        var v = params.get(r.name);
        if (v !== null && /^\d{4}-\d{2}-\d{2}$/.test(v)) r.value = v;
      });
      current = pager ? Math.max(1, parseInt(params.get("page"), 10) || 1) : 1;
      all = !!(allUrl && draw) && params.get("show") === "all";
      selects.forEach(function (sel) {
        var v = params.get(sel.name);
        if (v !== null && Array.prototype.some.call(sel.options, function (o) { return o.value === v; })) sel.value = v;
        else if (v && allUrl && draw) all = true;         // no item of the page's own has it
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
      var start = [search].concat(choices, selects).filter(function (el) {
        return el && !(inPanel(el) && panel.hidden);
      })[0];
      if (start) start.focus();
    }

    if (search && !inPanel(search)) {
      search.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () { restart(); render(); }, 150);
      });
      search.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && search.value) { e.preventDefault(); search.value = ""; restart(); render(); }
        if (e.key === "Enter") e.preventDefault();
      });
    }
    selects.forEach(function (sel) {
      if (inPanel(sel)) return;                 // the panel's lists apply when it is sent
      sel.addEventListener("change", function () { restart(); render({ step: "push" }); });
    });
    boxes.forEach(function (b) {
      if (inPanel(b)) return;                   // the panel's boxes apply when it is sent
      b.addEventListener("change", function () { restart(); render({ step: "push" }); });
    });
    bar.addEventListener("cs-apply", function () { restart(); render({ step: "push" }); });
    if (panel) {
      panel.addEventListener("submit", function (e) { e.preventDefault(); restart(); render({ step: "push" }); });
      panel.addEventListener("reset", function () { setTimeout(function () { restart(); render({ step: "push" }); }, 0); });
    }
    toggles.forEach(function (t) {
      t.hidden = false;
      t.addEventListener("click", function () { openPanel(panel.hidden); });
    });
    [wideQuery, middleQuery].forEach(function (mq) {
      if (!mq) return;
      var changed = function () {
        var first = (current - 1) * page, was = page;
        page = size();
        if (page !== was) limit = page;
        current = page ? Math.floor(first / page) + 1 : 1;
        render({ quiet: true });
      };
      if (mq.addEventListener) mq.addEventListener("change", changed); else if (mq.addListener) mq.addListener(changed);
    });
    choices.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("aria-disabled") === "true") return;     // dimmed: it would leave nothing
        choices.forEach(function (o) { if (o.name === b.name) o.setAttribute("aria-pressed", String(o === b)); });
        restart();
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
        var name = chip.getAttribute("data-cs-chip"), el = field(name);
        if (el) el.value = defaults[name];
        choices.forEach(function (o) { if (o.name === name) o.setAttribute("aria-pressed", String(o.value === defaults[name])); });
        restart();
        render({ step: "push" });
        focusStart();
      });
    });
    if (moreButton) moreButton.addEventListener("click", function () { limit += step || page; render({ reveal: true, quiet: true }); });
    bar.addEventListener("cs-refresh", function () { collect(); render({ quiet: true }); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) render({ quiet: true }); });
    window.addEventListener("popstate", function () {
      clearTimeout(timer);
      read(true);
      limit = page;
      if (panelSet() && panel.getAttribute("data-cs-open") !== "no") openPanel(true);
      render({ quiet: true });
    });

    function arrive() {
      if ((isOn(state()) || current > 1) && window.location.hash) {
        var target = document.getElementById(window.location.hash.slice(1));
        if (target) target.scrollIntoView();
      }
    }

    function waiting() {
      var on = all || isOn(state());
      list.setAttribute("aria-busy", "true");
      offs.forEach(function (el) { el.hidden = on; });
      if (on || current > 1) { list.hidden = true; return; }
      items.forEach(function (item, i) { item.hidden = i >= page; });
      groups.forEach(function (g) { g.hidden = !g.querySelector("[data-cs-item]:not([hidden])"); });
    }

    function everyItem(own, data) {
      var params = new URLSearchParams(window.location.search), names = { unit: data.units, topic: data.topics };
      items.forEach(function (item) { item._csMore = own.indexOf(item) === -1; });
      selects.forEach(function (sel) {
        var v = params.get(sel.name), name = v && names[sel.name] && names[sel.name][v];
        if (!name || sel.value !== defaults[sel.name]) return;
        sel.add(new Option(typeof name === "string" ? name : name[0], v));
        sel.value = v;
      });
    }

    function load() {
      var own = items;
      var fetched = window.fetch ? fetch(indexUrl, { credentials: "same-origin" }) : Promise.reject(new Error("no fetch"));
      fetched.then(function (response) {
        if (!response.ok) throw new Error(response.status);
        return response.json();
      }).then(function (data) {
        var active = document.activeElement;
        var activeHref = active && list.contains(active) ? active.getAttribute("href") : null;
        var old = {};
        items.forEach(function (item) {
          var a = item.querySelector("a[href]"), on = item.getAttribute("data-ev-start");
          if (a) old[a.getAttribute("href") + (on ? " " + on : "")] = item;      // the academic dates share one address
        });
        draw(list, data, old);
        ready = true;
        list.removeAttribute("aria-busy");
        collect();
        if (allUrl) everyItem(own, data);
        bar.setAttribute("data-cs-ready", "");
        var asked = deferred || { quiet: true };
        deferred = null;
        render(asked);
        if (activeHref && document.activeElement !== active) {
          var again = active.isConnected ? active : list.querySelector('a[href="' + activeHref.replace(/"/g, '\\"') + '"]');
          if (again) again.focus();
        }
        arrive();
      }).catch(function () {
        ready = true;
        if (allUrl) {           // no index: the page's own list, with its bar
          all = false;
          list.removeAttribute("aria-busy");
          render(deferred || { quiet: true });
          return;
        }
        bar.hidden = true;
        toggles.forEach(function (t) { t.hidden = true; });
        list.hidden = false;
        list.removeAttribute("aria-busy");
        items.forEach(function (item) { item.hidden = false; });
        groups.forEach(function (g) { g.hidden = false; });
        offs.forEach(function (el) { el.hidden = false; });
      });
    }

    collect();
    read();
    var opens = panel && panel.getAttribute("data-cs-open");
    if (panel && (!toggles.length || (opens !== "no" && (panelSet() ||
        (opens && window.matchMedia && window.matchMedia("(min-width: " + opens + ")").matches))))) openPanel(true);
    bar.hidden = false;
    if (all) ready = false;                     // the page's own list waits for every item
    if (ready) {
      render({ quiet: true });
      arrive();
    } else {
      waiting();
      load();
    }
  }


  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function esc(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function dateOf(iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function mon(d) { return MONTHS[d.getMonth()].slice(0, 3); }
  function day(d) { return mon(d) + " " + d.getDate() + ", " + d.getFullYear(); }      // Mar 27, 2026

  function picture(d, stem, slug, folder, widths, w, h, alt, sizes) {
    var src = d.img + (stem === "=" ? folder + slug : stem);
    var list = widths.split(",");
    function set(ext) { return list.map(function (x) { return src + "-" + x + "." + ext + " " + x + "w"; }).join(", "); }
    return '<picture><source type="image/avif" srcset="' + set("avif") + '" sizes="' + sizes + '"><img src="' + src + "-" +
      list[0] + '.webp" srcset="' + set("webp") + '" sizes="' + sizes + '" width="' + w + '" height="' + h + '" alt="' +
      esc(alt) + '" loading="lazy" decoding="async"></picture>';
  }

  var WHOLE = { card: 1.5 * 0.8, row: 16 / 9 * 0.8 };
  function fitOf(w, h, frame) { return w && h && w / h < WHOLE[frame] ? ' data-fit="whole"' : ""; }

  function art(date) {
    var parts;
    if (date.length === 10) { var d = dateOf(date); parts = [["top", mon(d)], ["mid", d.getDate()], ["low", d.getFullYear()]]; }
    else if (date.length === 7) parts = [["mid", MONTHS[+date.slice(5) - 1].slice(0, 3)], ["low", date.slice(0, 4)]];
    else if (date.length === 4) parts = [["mid", date]];
    else return '<span class="cs-art" aria-hidden="true"><span class="cs-strands cs-strands--fill" aria-hidden="true"></span></span>';
    return '<span class="cs-art" aria-hidden="true">' + parts.map(function (p) {
      return '<span class="cs-art__' + p[0] + '">' + p[1] + "</span>";
    }).join("") + "</span>";
  }

  function lineage(units, table) {
    var out = [];
    units.forEach(function (u) {
      while (u && out.indexOf(u) === -1) { out.push(u); u = table[u] ? table[u][2] : ""; }
    });
    return out;
  }
  function unitWords(units, table) {
    return units.map(function (u) { return table[u] ? table[u][0] + " " + table[u][1] : ""; }).join(" ");
  }

  function fill(list, html, entries, old, where) {
    var tpl = document.createElement("template");
    tpl.innerHTML = html;
    var nodes = tpl.content.querySelectorAll("[data-cs-item], [data-cs-keep]");
    entries.forEach(function (e, i) {
      var node = nodes[i];
      if (node.hasAttribute("data-cs-keep")) {
        var kept = old[e.key || e.href];
        node.parentNode.replaceChild(kept, node);
        node = kept;
      } else if (e.pic || (e.parts && e.parts.length)) {
        node._csFill = function () {
          (e.parts || [[where, e.pic]]).forEach(function (p) {
            var box = node.querySelector(p[0]);
            if (box) box.insertAdjacentHTML("afterbegin", p[1]);
          });
        };
      }
      node._csIndexText = e.text;
    });
    list.textContent = "";
    list.appendChild(tpl.content);
  }

  function covering(sizes, w, h) {
    var k = w / h / 1.5;
    return k > 1.08 ? sizes.replace(/([\d.]+)(rem|px|vw)(?=,|$)/g, function (m, n, unit) { return +(n * k).toFixed(1) + unit; }) : sizes;
  }

  var DRAW = {
    news: function (list, d, old) {
      var html = [], entries = [];
      d.items.forEach(function (it) {
        var slug = it[0], title = it[1], text = it[2], date = it[3], cat = it[4], units = it[5], topics = it[6];
        var href = slug + ".html", catName = d.cats[cat] || "";
        var words = [title, text, catName, unitWords(units, d.units)]
          .concat(topics.map(function (t) { return d.topics[t] || ""; }), [it[12]]).join(" ");
        var e = { href: href, text: fold(words), pic: it[7] ? picture(d, it[7], slug, "content/news/", it[8], it[9], it[10], it[11], covering(d.sizes, it[9], it[10])) : "" };
        entries.push(e);
        if (old[href]) { html.push("<li data-cs-keep></li>"); return; }
        var when = "", span = "";
        if (date.length === 10) { when = day(dateOf(date)); span = date; }
        else if (date.length === 7) {
          when = MONTHS[+date.slice(5) - 1] + " " + date.slice(0, 4);
          span = date + "-01 " + date + "-" + pad(new Date(+date.slice(0, 4), +date.slice(5), 0).getDate());
        } else if (date.length === 4) { when = date; span = date + "-01-01 " + date + "-12-31"; }
        var time = when ? '<time datetime="' + date + '">' + when + "</time>" : "";
        var pill = catName ? '<span class="cs-pill">' + esc(catName) + "</span>" : "";
        var head = e.pic ? '<div class="cs-entry__media"' + fitOf(it[9], it[10], "card") + ">" + pill + "</div>\n"
          : '<div class="cs-entry__media cs-entry__media--art">' + art(date) + pill + "</div>\n";
        var meta = time ? '<p class="cs-entry__meta">' + time + "</p>" : "";
        html.push('<li class="cs-entry" data-cs-item data-category="' + esc(cat) +
          '" data-unit="' + esc(lineage(units, d.units).join(" ")) + '" data-topic="' + esc(topics.join(" ")) +
          '" data-date="' + span + '">\n' + head + '<div class="cs-entry__body">' + meta + '<h3 class="cs-entry__title"><a href="' +
          esc(href) + '">' + esc(title) + "</a></h3>" + (text ? '<p class="cs-entry__text">' + esc(text) + "</p>" : "") +
          '<span class="cs-entry__cue" aria-hidden="true">Read Article</span></div>\n</li>');
      });
      fill(list, html.join("\n"), entries, old, ".cs-entry__media");
    },

    events: function (list, d, old) {
      var now = today();
      var order = list.getAttribute("data-ev-order");
      var latest = order === "latest";
      var groups = [], byDay = {};
      d.items.forEach(function (it) {
        var first = it[9].slice(0, 10);
        if (!byDay[first]) { byDay[first] = []; groups.push(first); }
        byDay[first].push(it);
      });
      if (latest) {
        groups.reverse();
        groups.forEach(function (g) { byDay[g].sort(function (a, b) { return a[9] === b[9] ? 0 : (a[9] < b[9] ? 1 : -1); }); });
      } else if (order === "mixed") {
        var open = function (g) { return byDay[g].some(function (it) { return (it[10] || it[9]).slice(0, 10) >= now; }); };
        var ahead = groups.filter(open).sort();
        var over = groups.filter(function (g) { return !open(g); }).sort().reverse();
        over.forEach(function (g) { byDay[g].sort(function (a, b) { return a[9] === b[9] ? 0 : (a[9] < b[9] ? 1 : -1); }); });
        groups = ahead.concat(over);
      }
      var html = [], entries = [], flat = list.hasAttribute("data-ev-flat");
      if (flat) html.push('<ol class="ev-items">');
      groups.forEach(function (g) {
        var gd = dateOf(g);
        if (!flat) {
          html.push('<div class="ev-day" data-cs-group data-ev-day="' + g + '"><h3 class="ev-day__title"><span class="ev-day__date">' + day(gd) +
            "</span> - " + DAYS[gd.getDay()] + '</h3>\n<ol class="ev-items">');
        }
        byDay[g].forEach(function (it) {
          var row = eventRow(d, it, now, old, entries);
          html.push(flat ? row.replace('<h4 class="ev-item__title">', '<h3 class="ev-item__title">').replace("</a></h4>", "</a></h3>") : row);
        });
        if (!flat) html.push("</ol></div>");
      });
      if (flat) html.push("</ol>");
      fill(list, html.join("\n"), entries, old, ".ev-media");
    },

    research: function (list, d) {
      var html = [], entries = [];
      function plain(text) { return text.replace(/<[^>]*>|&[a-z#0-9]+;/g, " "); }
      d.items.forEach(function (it) {
        var unit = d.units[it[0]], more = it[8], link = it[9], lead = it[11] || "", pic = it[12], parts = [];
        var facts = '<span class="cs-label">' + esc(it[3]) + "</span>" + (it[4] ? "<span>" + esc(it[4]) + "</span>" : "") +
          (it[5] ? "<span>" + it[5] + "</span>" : "") + '<span><a href="' + esc(unit[2]) + '">' + esc(unit[0]) + "</a></span>";
        if (pic) parts.push([".center-figure", pic[1]]);
        if (more) parts.push([".center-more__body", more[1]]);
        entries.push({ href: it[1], parts: parts, text: fold([it[6], it[3], it[5] || "", unit[0], unit[1], it[10]].concat(it[7],
          plain(lead), more ? plain(more[1]) : "").join(" ")) });
        var inner = '<p class="cs-facts">' + facts + '</p><h3 class="center-entry__title">' + esc(it[6]) + "</h3>" +
          it[7].map(function (x) { return '<p class="center-entry__meta">' + esc(x) + "</p>"; }).join("") + lead +
          (more ? '<details class="center-more"><summary><span>' + more[0] + '</span></summary><div class="center-more__body"></div></details>' : "") +
          (link ? '<p class="center-entry__link"><a' + (link[2] ? ' class="hp-out"' : "") + ' href="' + esc(link[0]) + '">' + link[1] +
            '<span class="visually-hidden">: ' + esc(it[6]) + (link[2] ? d.out : "") + "</span></a></p>" : "");
        if (pic) inner = '<div class="center-flow"><figure class="center-figure center-figure--side center-figure--' + pic[0] + '"></figure>' + inner + "</div>";
        html.push('<li class="center-entry" data-cs-item data-unit="' + it[0] + '" data-kind="' + it[2] + '" data-year="' + (it[5] || "") +
          '" data-item="' + esc(it[1]) + '">' + inner + "</li>");
      });
      fill(list, html.join("\n"), entries, {});
    }
  };

  function eventRow(d, it, now, old, entries) {
    var href = it[0], title = it[1] + (it[3] ? ": " + it[3] : ""), type = it[4], units = it[6], start = it[9], end = it[10];
    var timed = !!it[11], status = it[12] || "scheduled", place = it[13];
    var typeName = d.types[type] || "";
    var words = [it[1], it[2], typeName, place, unitWords(units, d.units)]
      .concat(it[7].map(function (t) { return d.topics[t] || ""; }), [it[19]]).join(" ");
    var pic = it[14] ? picture(d, it[14], href.replace(/\.html$/, ""), "content/events/", it[15], it[16], it[17], it[18], d.sizes) : "";
    var first = start.slice(0, 10), last = end ? end.slice(0, 10) : first, key = href + " " + first;
    entries.push({ href: href, key: key, text: fold(words), pic: pic });
    if (old[key] && !old[key]._csKept) { old[key]._csKept = true; return "<li data-cs-keep></li>"; }
    var a = dateOf(first), b = dateOf(last);
    var state = status !== "scheduled" ? status : (last < now ? "past" : (first <= now ? "today" : "upcoming"));
    var sameYear = a.getFullYear() === b.getFullYear(), sameMonth = sameYear && a.getMonth() === b.getMonth();
    var when = first === last ? day(a)
      : sameMonth ? mon(a) + " " + a.getDate() + " to " + b.getDate() + ", " + b.getFullYear()
      : sameYear ? mon(a) + " " + a.getDate() + " to " + mon(b) + " " + b.getDate() + ", " + b.getFullYear()
      : day(a) + " to " + day(b);
    if (timed) {
      var endTime = end && end.indexOf("T") !== -1 ? end.slice(11, 16) : "";
      when += first !== last ? ", from " + start.slice(11, 16) + " " + d.zone
        : ", " + start.slice(11, 16) + (endTime ? " to " + endTime : "") + " " + d.zone;
    }
    var media = '<div class="ev-media' + (it[14] ? '"' + fitOf(it[16], it[17], "row") + (it[20] ? ' style="--photo-at: ' + esc(it[20]) + '"' : "")
      : ' ev-media--date"') + ">" + (it[14] ? "" : '<span class="ev-date" aria-hidden="true"><span class="ev-date__month">' + mon(a) +
        '</span><span class="ev-date__day">' + a.getDate() + '</span><span class="ev-date__more">' +
        (first === last ? a.getFullYear() : "to " + mon(b) + " " + b.getDate() + ", " + b.getFullYear()) + "</span></span>") +
      '<span class="cs-pill">' + esc(typeName) + "</span></div>";
    return '<li class="ev-item" data-cs-item' + (it[22] ? ' data-cs-with="unit"' : "") + ' data-category="' + esc(type) +
      '" data-audience="' + esc(it[5].join(" ")) + '" data-unit="' + esc(lineage(units, d.units).join(" ")) +
      '" data-partners="' + (it[8] ? "yes" : "") + '" data-period="' + (last < now ? "past all" : "upcoming all") + '" data-date="' + first + " " + last +
      '" data-ev-start="' + first + '" data-ev-end="' + last + '" data-ev-time="' + (timed ? start.slice(11, 16) : "") +
      '" data-ev-sort="' + start.slice(0, 16) + '" data-ev-state="' + state + '" data-ev-status="' + status + '"><div class="ev-item__body">' +
      '<h4 class="ev-item__title"><a href="' + esc(href) + '">' + esc(title) + '</a></h4><p class="ev-badges"><span class="ev-state" data-state="' +
      state + '" data-ev-state-words>' + d.states[state] + '</span></p><p class="ev-facts"><span class="ev-sign ev-sign--date">' + when +
      '</span><span class="ev-sign ev-sign--place">' + esc(place) + "</span></p></div>" + media + "</li>";
  }

  function start() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-cs-filter]"), setup);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
