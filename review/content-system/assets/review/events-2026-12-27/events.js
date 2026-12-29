(function () {
  "use strict";

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var WORDS = { upcoming: "Upcoming", today: "Today", past: "Past", canceled: "Canceled", postponed: "Postponed" };

  function slice(list) { return Array.prototype.slice.call(list); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function shortDay(d) { return MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate() + ", " + d.getFullYear(); }
  function longDay(d) { return DAYS[d.getDay()] + ", " + shortDay(d); }
  var today = iso(new Date());

  function stateOf(el) {
    var status = el.getAttribute("data-ev-status") || "scheduled";
    if (status !== "scheduled") return status;
    var start = el.getAttribute("data-ev-start"), end = el.getAttribute("data-ev-end") || start;
    if (end < today) return "past";
    return start <= today ? "today" : "upcoming";
  }

  function mark(el) {
    var st = stateOf(el);
    el.setAttribute("data-ev-state", st);
    slice(el.querySelectorAll("[data-ev-state-words]")).forEach(function (w) {
      w.setAttribute("data-state", st);
      if (w.textContent !== WORDS[st]) w.textContent = WORDS[st];
    });
    if (el.hasAttribute("data-period")) {
      var end = el.getAttribute("data-ev-end") || el.getAttribute("data-ev-start");
      el.setAttribute("data-period", end < today ? "all" : "upcoming all");
    }
  }

  slice(document.querySelectorAll(".ev-item[data-ev-start], [data-ev-page]")).forEach(mark);

  slice(document.querySelectorAll(".ev-row--feed[data-ev-start]")).forEach(function (row) {
    var start = row.getAttribute("data-ev-start"), end = row.getAttribute("data-ev-end") || start;
    row.setAttribute("data-when", end < today ? "past" : "upcoming");
    var badge = row.querySelector("[data-ev-mark]");
    if (!badge) return;
    var words = "";
    if (start === today) words = start === end ? "Today" : "Starts Today";
    else if (end === today && start < today) words = "Ends Today";
    else if (start < today && today < end) words = "On Now";
    var place = badge.querySelector(".ev-mark__words");
    if (place) place.textContent = words;
    badge.hidden = !words;
  });

  slice(document.querySelectorAll("[data-ev-add]")).forEach(function (menu) {
    document.addEventListener("click", function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    menu.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.open) {
        e.preventDefault();
        menu.open = false;
        menu.querySelector("summary").focus();
      }
    });
  });
  if (window.location.protocol === "https:") {
    slice(document.querySelectorAll("a[data-ev-webcal]")).forEach(function (a) {
      a.href = a.href.replace(/^https:/, "webcal:");
    });
  }

  var list = document.getElementById("events-list");
  var bar = document.querySelector('[data-cs-filter][data-cs-list="events-list"]');
  if (!list || !bar) return;
  var browse = document.getElementById("browse");
  var sortSelect = document.querySelector("[data-ev-sort]");
  var chosenBox = document.querySelector("[data-ev-chosen]");
  var chosenList = chosenBox && chosenBox.querySelector("ul");
  var views = document.querySelector("[data-ev-views]");
  var month = document.querySelector("[data-ev-month]");
  var tester = null;

  function params() { return new URLSearchParams(window.location.search); }

  function setAddress(name, value, push) {
    if (!window.history || !history.replaceState) return;
    var url = new URL(window.location.href);
    if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
    if (url.href === window.location.href) return;
    if (push && history.pushState) history.pushState({ csFilter: true }, "", url.href);
    else history.replaceState(history.state, "", url.href);
  }

  var chosenSort = null;
  var order = "earliest";
  function readSort() {
    var v = params().get("sort");
    chosenSort = v === "latest" || v === "earliest" ? v : null;
  }
  function wanted(period) {
    if (chosenSort) return chosenSort;
    return period && period !== "upcoming" ? "latest" : "earliest";
  }
  function compare(a, b, o) { return a === b ? 0 : ((a < b) === (o === "earliest") ? -1 : 1); }
  function arrange(o) {
    if (o === order) return false;
    var groups = slice(list.querySelectorAll("[data-ev-day]"));
    groups.sort(function (a, b) { return compare(a.getAttribute("data-ev-day"), b.getAttribute("data-ev-day"), o); });
    groups.forEach(function (g) {
      list.appendChild(g);
      var ol = g.querySelector("ol");
      slice(ol.children).sort(function (a, b) {
        return compare(a.getAttribute("data-ev-sort"), b.getAttribute("data-ev-sort"), o);
      }).forEach(function (row) { ol.appendChild(row); });
    });
    order = o;
    return true;
  }
  readSort();
  arrange(wanted(params().get("period") === "all" ? "all" : "upcoming"));
  if (sortSelect) {
    sortSelect.value = order;
    sortSelect.addEventListener("change", function () {
      chosenSort = sortSelect.value;
      setAddress("sort", chosenSort, true);
      if (arrange(chosenSort)) {
        bar.dispatchEvent(new CustomEvent("cs-refresh"));
        bar.dispatchEvent(new CustomEvent("cs-apply"));
      }
    });
  }

  function control(name) { return bar.querySelector('[name="' + name + '"]:not([data-cs-choice])'); }
  function labelOf(input) {
    var label = input.closest("label") || bar.querySelector('label[for="' + input.id + '"]');
    return label ? label.textContent.replace(/\s+/g, " ").trim() : input.value;
  }
  function chipsOf(s, defaults) {
    var out = [];
    Object.keys(s).forEach(function (k) {
      if (k === "q" ? !s.q : s[k] === defaults[k]) return;
      if (k === "q") {
        var q = bar.querySelector('input[name="q"]');
        out.push({ key: k, words: "Keywords: " + (q ? q.value.trim() : s.q) });
      } else if (k === "from" || k === "to") {
        out.push({ key: k, words: (k === "from" ? "From " : "To ") + shortDay(parse(s[k])) });
      } else if (k === "category") {
        var b = bar.querySelector('[data-cs-choice][name="category"][aria-pressed="true"]');
        out.push({ key: k, words: b ? b.textContent.trim() : s[k] });
      } else if (k === "period") {
        out.push({ key: k, words: "Including Past Events" });
      } else {
        var boxes = slice(bar.querySelectorAll('input[type="checkbox"][name="' + k + '"]:checked'));
        if (boxes.length) {
          boxes.forEach(function (box) { out.push({ key: k, value: box.value, words: labelOf(box) }); });
          return;
        }
        var sel = control(k);
        var opt = sel && sel.options ? slice(sel.options).filter(function (o) { return o.value === s[k]; })[0] : null;
        out.push({ key: k, words: opt ? opt.textContent.trim() : s[k] });
      }
    });
    return out;
  }
  function remove(chip) {
    var k = chip.key;
    if (k === "category") {
      slice(bar.querySelectorAll('[data-cs-choice][name="category"]')).forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.value === ""));
      });
    } else if (chip.value !== undefined || k === "period") {
      slice(bar.querySelectorAll('input[type="checkbox"][name="' + k + '"]')).forEach(function (box) {
        if (chip.value === undefined || box.value === chip.value) box.checked = false;
      });
    } else {
      var el = control(k);
      if (el) el.value = "";
    }
    bar.dispatchEvent(new CustomEvent("cs-apply"));
  }
  function drawChosen(s, defaults) {
    if (!chosenBox) return;
    var chips = chipsOf(s, defaults);
    var key = JSON.stringify(chips);
    chosenBox.hidden = !chips.length;
    if (chosenList._evKey === key) return;
    chosenList._evKey = key;
    chosenList.textContent = "";
    chips.forEach(function (chip, i) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ev-chip";
      var words = document.createElement("span");
      words.textContent = chip.words;
      var said = document.createElement("span");
      said.className = "visually-hidden";
      said.textContent = ", remove this filter";
      b.appendChild(words);
      b.appendChild(said);
      b.addEventListener("click", function () {
        remove(chip);
        var next = chosenList.querySelectorAll(".ev-chip")[i] || chosenList.querySelectorAll(".ev-chip")[i - 1];
        var start = bar.querySelector('[data-cs-choice][name="category"][aria-pressed="true"]');
        (next || start).focus();
      });
      li.appendChild(b);
      chosenList.appendChild(li);
    });
  }

  var view = "list";
  var shownMonth = null;        // "YYYY-MM"
  var chosenDay = null;
  var grid = month && month.querySelector("[data-ev-grid]");
  var dayBox = month && month.querySelector("[data-ev-day]");
  var title = month && month.querySelector(".ev-month__title");
  var wideQuery = window.matchMedia ? window.matchMedia("(min-width: 48rem)") : null;

  function rows() { return slice(list.querySelectorAll("[data-cs-item]")); }
  function bounds() {
    var first = null, last = null;
    rows().forEach(function (el) {
      var a = el.getAttribute("data-ev-start").slice(0, 7), b = (el.getAttribute("data-ev-end") || "").slice(0, 7) || a;
      if (!first || a < first) first = a;
      if (!last || b > last) last = b;
    });
    return [first, last];
  }
  function addMonths(key, n) {
    var y = +key.slice(0, 4), m = +key.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12);
    m = ((m % 12) + 12) % 12;
    return y + "-" + pad(m + 1);
  }
  function inMonth() {
    return rows().filter(function (el) { return !tester || tester(el, ["period"]); }).map(function (el) {
      var a = el.querySelector(".ev-item__title a");
      return { el: el, title: a.textContent, href: a.getAttribute("href"), start: el.getAttribute("data-ev-start"),
        end: el.getAttribute("data-ev-end") || el.getAttribute("data-ev-start"), time: el.getAttribute("data-ev-time") || "",
        sort: el.getAttribute("data-ev-sort"), state: el.getAttribute("data-ev-state") };
    });
  }
  function legendState(ev) {
    if (ev.state === "canceled" || ev.state === "postponed") return "canceled";
    return ev.state === "past" ? "past" : "scheduled";
  }
  function onDay(events, key) {
    return events.filter(function (ev) { return ev.start <= key && key <= ev.end; }).sort(function (a, b) {
      var la = a.start !== a.end, lb = b.start !== b.end;       // the bars first, so they keep their row
      if (la !== lb) return la ? -1 : 1;
      return a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0;
    });
  }

  function drawMonth() {
    if (!month || !grid) return;
    var range = bounds();
    if (!shownMonth) {
      var now = today.slice(0, 7);
      shownMonth = now < range[0] ? range[0] : (now > range[1] ? range[1] : now);
    }
    var y = +shownMonth.slice(0, 4), m = +shownMonth.slice(5, 7) - 1;
    title.textContent = MONTHS[m] + " " + y;
    month.querySelector('[data-ev-step="-1"]').disabled = shownMonth <= range[0];
    month.querySelector('[data-ev-step="1"]').disabled = shownMonth >= range[1];
    var events = inMonth();
    var first = new Date(y, m, 1);
    var days = new Date(y, m + 1, 0).getDate();
    var table = document.createElement("table");
    table.className = "ev-grid";
    var caption = document.createElement("caption");
    caption.className = "visually-hidden";
    caption.textContent = "Events in " + MONTHS[m] + " " + y;
    table.appendChild(caption);
    var head = document.createElement("thead"), hr = document.createElement("tr");
    DAYS.forEach(function (d) {
      var th = document.createElement("th");
      th.scope = "col";
      var abbr = document.createElement("abbr");
      abbr.title = d;
      abbr.textContent = d.slice(0, 3);
      th.appendChild(abbr);
      hr.appendChild(th);
    });
    head.appendChild(hr);
    table.appendChild(head);
    var body = document.createElement("tbody");
    var tr = null;
    var before = [];          // the events the day before shows, so a bar says its title where it is first seen
    var cells = first.getDay() + days;
    var weeks = Math.ceil(cells / 7);
    for (var i = 0; i < weeks * 7; i++) {
      if (i % 7 === 0) { tr = document.createElement("tr"); body.appendChild(tr); }
      var td = document.createElement("td");
      var n = i - first.getDay() + 1;
      if (n < 1 || n > days) { td.className = "is-out"; tr.appendChild(td); continue; }
      var date = new Date(y, m, n), key = iso(date);
      var todays = onDay(events, key);
      var cell = document.createElement("div");
      cell.className = "ev-cell";
      if (key === today) td.className = "is-today";
      td.setAttribute("data-date", key);
      if (todays.length) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "ev-cell__day";
        b.textContent = String(n);
        b.setAttribute("aria-label", longDay(date) + ", " + todays.length + (todays.length === 1 ? " event" : " events"));
        b.setAttribute("aria-controls", "events-month-day");
        b.setAttribute("aria-expanded", String(chosenDay === key));
        b.addEventListener("click", openDay.bind(null, key, todays, true));
        cell.appendChild(b);
        var ul = document.createElement("ul");
        ul.className = "ev-cell__events";
        var shown = pick(todays, key, date, before);
        var says = shown.some(function (ev) { return titled(ev, key, date, before); });
        shown.forEach(function (ev, k) {
          ul.appendChild(segment(ev, key, date, before, k === 0 && !says && todays.length > shown.length));
        });
        before = shown;
        cell.appendChild(ul);
        if (todays.length > shown.length) {
          var more = document.createElement("button");
          more.type = "button";
          more.className = "ev-cell__more";
          more.textContent = "+" + (todays.length - shown.length) + " more";
          var whose = document.createElement("span");
          whose.className = "visually-hidden";
          whose.textContent = " events on " + longDay(date);
          more.appendChild(whose);
          more.addEventListener("click", openDay.bind(null, key, todays, true));
          cell.appendChild(more);
        }
        var dots = document.createElement("span");
        dots.className = "ev-cell__dots";
        dots.setAttribute("aria-hidden", "true");
        todays.slice(0, 3).forEach(function (ev) {
          var dot = document.createElement("span");
          dot.setAttribute("data-state", legendState(ev));
          dots.appendChild(dot);
        });
        cell.appendChild(dots);
        td.classList.add("has-events");
      } else {
        before = [];
        var plain = document.createElement("span");
        plain.className = "ev-cell__day";
        plain.textContent = String(n);
        cell.appendChild(plain);
      }
      td.appendChild(cell);
      tr.appendChild(td);
    }
    table.appendChild(body);
    grid.textContent = "";
    grid.appendChild(table);
    if (chosenDay && chosenDay.slice(0, 7) === shownMonth) openDay(chosenDay, onDay(events, chosenDay), false);
    else if (wideQuery && !wideQuery.matches && today.slice(0, 7) === shownMonth && onDay(events, today).length) {
      openDay(today, onDay(events, today), false);
    } else closeDay();
  }

  function titled(ev, key, date, before) {
    return ev.start === ev.end || key === ev.start || date.getDay() === 0 || before.indexOf(ev) === -1;
  }
  function pick(todays, key, date, before) {
    var out = [], bare = 0;
    todays.forEach(function (ev) {
      if (out.length === 2) return;
      if (!titled(ev, key, date, before)) {
        if (bare && todays.length > 2) return;
        bare++;
      }
      out.push(ev);
    });
    return out;
  }

  function segment(ev, key, date, before, force) {
    var li = document.createElement("li");
    li.className = "ev-cell__event";
    li.setAttribute("data-state", legendState(ev));
    var long = ev.start !== ev.end;
    if (long) {
      li.classList.add("ev-cell__event--bar");
      li.setAttribute("data-span", key === ev.start ? "start" : (key === ev.end ? "end" : "mid"));
    }
    if (force || titled(ev, key, date, before)) {
      var a = document.createElement("a");
      a.href = ev.href;
      if (ev.time && !long) {
        var t = document.createElement("strong");
        t.textContent = ev.time;
        a.appendChild(t);
        a.appendChild(document.createTextNode(" "));
      }
      a.appendChild(document.createTextNode(ev.title));
      li.appendChild(a);
    } else {
      var span = document.createElement("span");
      span.setAttribute("aria-hidden", "true");
      span.textContent = "\u00a0";
      li.appendChild(span);
    }
    return li;
  }

  function openDay(key, events, focus) {
    chosenDay = key;
    dayBox.textContent = "";
    var h = document.createElement("h4");
    h.className = "ev-month__daytitle";
    h.id = "events-month-day";
    h.tabIndex = -1;
    h.textContent = longDay(parse(key));
    dayBox.appendChild(h);
    var ol = document.createElement("ol");
    ol.className = "ev-items";
    events.forEach(function (ev) {
      var copy = ev.el.cloneNode(true);
      copy.removeAttribute("data-cs-item");
      copy.hidden = false;
      ol.appendChild(copy);
    });
    dayBox.appendChild(ol);
    dayBox.hidden = false;
    slice(grid.querySelectorAll("[aria-controls]")).forEach(function (b) {
      b.setAttribute("aria-expanded", String(b.closest("td").getAttribute("data-date") === key));
    });
    slice(grid.querySelectorAll("td")).forEach(function (td) { td.classList.toggle("is-chosen", td.getAttribute("data-date") === key); });
    if (focus) h.focus();
  }
  function closeDay() {
    chosenDay = null;
    if (dayBox) { dayBox.hidden = true; dayBox.textContent = ""; }
  }

  function setView(v, push) {
    view = v;
    if (browse) browse.setAttribute("data-ev-view", v);
    if (month) month.hidden = v !== "month";
    slice(views.querySelectorAll("[data-ev-view]")).forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-ev-view") === v));
    });
    if (v === "month") drawMonth();
    if (push !== undefined) setAddress("view", v === "month" ? "month" : "", push);
  }

  if (views && month) {
    views.hidden = false;
    slice(views.querySelectorAll("[data-ev-view]")).forEach(function (b) {
      b.addEventListener("click", function () { setView(b.getAttribute("data-ev-view"), true); });
    });
    slice(month.querySelectorAll("[data-ev-step]")).forEach(function (b) {
      b.addEventListener("click", function () {
        shownMonth = addMonths(shownMonth, +b.getAttribute("data-ev-step"));
        drawMonth();
        if (b.disabled) month.querySelector("[data-ev-step]:not(:disabled)").focus();
      });
    });
    if (wideQuery) {
      var redraw = function () { if (view === "month") drawMonth(); };
      if (wideQuery.addEventListener) wideQuery.addEventListener("change", redraw); else if (wideQuery.addListener) wideQuery.addListener(redraw);
    }
  }

  bar.addEventListener("cs-change", function (e) {
    var d = e.detail;
    tester = d.test;
    var o = wanted(d.state.period);
    if (sortSelect) sortSelect.value = o;
    if (arrange(o)) {
      bar.dispatchEvent(new CustomEvent("cs-refresh"));
      return;
    }
    drawChosen(d.state, d.defaults);
    if (view === "month") drawMonth();
  });

  window.addEventListener("popstate", function () {
    readSort();
    var v = params().get("view") === "month" ? "month" : "list";
    if (v !== view) setView(v);
  });

  if (params().get("view") === "month" && views) setView("month");
})();
