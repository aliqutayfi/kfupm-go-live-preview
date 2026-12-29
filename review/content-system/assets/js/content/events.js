(function () {
  "use strict";

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var WORDS = { upcoming: "Upcoming", today: "Today", past: "Past", canceled: "Canceled", postponed: "Postponed" };

  function slice(list) { return Array.prototype.slice.call(list); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ","); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function shortDay(d) { return MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate() + ", " + d.getFullYear(); }
  function longDay(d) { return DAYS[d.getDay()] + ", " + shortDay(d); }
  function make(tag, cls, words) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (words !== undefined) el.textContent = words;
    if (tag === "button") el.type = "button";
    return el;
  }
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
      el.setAttribute("data-period", end < today ? "past all" : "upcoming all");
    }
  }

  slice(document.querySelectorAll(".ev-item[data-ev-start], [data-ev-page]")).forEach(mark);

  slice(document.querySelectorAll("[data-ev-opens]")).forEach(function (el) {
    if (el.getAttribute("data-ev-opens") <= today) (el.closest(".ev-info__facts > li") || el).hidden = true;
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

  var list = document.getElementById("events-list");
  var bar = document.querySelector('[data-cs-filter][data-cs-list="events-list"]');
  var browse = document.getElementById("browse");
  if (!list || !bar || !browse) return;
  var heading = document.getElementById("browse-title");
  var chosenBox = browse.querySelector("[data-ev-chosen]");
  var chosenList = chosenBox && chosenBox.querySelector("ul");
  var views = browse.querySelector("[data-ev-views]");
  var month = browse.querySelector("[data-ev-month]");
  var picks = browse.querySelector("[data-ev-picks]");
  var pastLink = browse.querySelector("[data-ev-past]");
  var none = browse.querySelector("[data-ev-none]");
  var pastMatch = browse.querySelector("[data-ev-past-match]");
  var panel = bar.querySelector("[data-cs-advanced]");
  var toggle = browse.querySelector("[data-cs-toggle]");
  var wideQuery = window.matchMedia ? window.matchMedia("(min-width: 48rem)") : null;
  var tester = null;
  var inForce = null;           // the choices in force (filter.js's state)

  function params() { return new URLSearchParams(window.location.search); }

  function setAddress(name, value, push) {
    if (!window.history || !history.replaceState) return;
    var url = new URL(window.location.href);
    if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
    if (url.href === window.location.href) return;
    if (push && history.pushState) history.pushState({ csFilter: true }, "", url.href);
    else history.replaceState(history.state, "", url.href);
  }

  function controls(name) { return slice(bar.querySelectorAll('[name="' + name + '"]')); }
  function apply() { bar.dispatchEvent(new CustomEvent("cs-apply")); }

  function toTitle() {
    if (!heading) return;
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.setAttribute("data-cs-focused", "");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start", behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  var order = "mixed";
  function wanted() { return "mixed"; }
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
    list.setAttribute("data-ev-order", o);         // filter.js draws the rows from the index in this order
    return true;
  }
  list.setAttribute("data-ev-order", order);

  function chipsOf(s, defaults) {
    var out = [];
    Object.keys(s).forEach(function (k) {
      if (k === "q" ? !s.q : s[k] === defaults[k]) return;
      var els = controls(k), el = els[0];
      if (!el || el.hasAttribute("data-cs-choice")) return;      // a row of buttons shows itself what is chosen (the categories)
      if (el.type === "checkbox") {
        els.forEach(function (box) {
          var label = box.closest("label");
          if (box.checked) out.push({ key: k, value: box.value, words: label ? label.textContent.trim() : box.value });
        });
      } else if (el.options) {
        out.push({ key: k, words: el.options[el.selectedIndex].textContent.trim() });
      } else {
        out.push({ key: k, words: "Keywords: " + el.value.trim() });
      }
    });
    return out;
  }
  function remove(chip) {
    controls(chip.key).forEach(function (el) {
      if (el.type === "checkbox") { if (el.value === chip.value) el.checked = false; }
      else if (el.options) el.selectedIndex = 0;
      else el.value = "";
    });
    apply();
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
      var li = make("li"), b = make("button", "ev-chip");
      b.appendChild(make("span", "", chip.words));
      b.appendChild(make("span", "visually-hidden", ", remove this filter"));
      b.addEventListener("click", function () {
        remove(chip);
        var left = chosenList.querySelectorAll(".ev-chip");
        var next = left[i] || left[i - 1] || (panel && !panel.hidden ? panel.querySelector("input") : toggle);
        if (next) next.focus();
      });
      li.appendChild(b);
      chosenList.appendChild(li);
    });
  }

  function setPeriod(v) {
    var el = controls("period")[0];
    if (!el) return;
    el.value = v;
    apply();
    toTitle();
  }
  if (pastLink) {
    pastLink.addEventListener("click", function (e) {
      if (bar.hidden || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setPeriod(inForce && inForce.period === "past" ? "upcoming" : "past");
    });
  }
  if (pastMatch) pastMatch.addEventListener("click", function () { setPeriod("past"); });

  function drawPast(d) {
    var over = d.state.period === "past";
    if (pastLink && !bar.hidden) {
      var words = over ? "Browse Upcoming Events" : "Browse Past Events";
      if (pastLink.textContent !== words) pastLink.textContent = words;
      pastLink.href = window.location.pathname + (over ? "" : "?period=past") + "#browse";
    }
    if (none && pastMatch) {
      var n = 0;
      if (!d.listed && d.state.period === "upcoming") rows().forEach(function (el) { if (d.test(el, ["period"])) n++; });
      none.textContent = d.state.period === "upcoming" ? "No upcoming event matches these filters." : "No event matches these filters.";
      pastMatch.hidden = !n;
      pastMatch.textContent = n === 1 ? "Show 1 Past Event" : "Show " + num(n) + " Past Events";
    }
  }

  var view = "list";
  var shownMonth = null;        // "YYYY-MM"
  var settled = false;          // the month shown holds: every event is here (the index has come), or the reader chose it
  var chosenDay = null;
  var grid = month && month.querySelector("[data-ev-grid]");
  var dayBox = month && month.querySelector("[data-ev-day]");
  var title = month && month.querySelector(".ev-month__title");

  function rows() {
    return slice(list.querySelectorAll("[data-cs-item]")).filter(function (el) {
      var need = el.getAttribute("data-cs-with");
      return !need || !!(inForce && inForce[need]);
    });
  }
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
  function off(ev) { return ev.state === "canceled" || ev.state === "postponed"; }
  function legendState(ev) { return off(ev) ? "canceled" : (ev.state === "past" ? "past" : "scheduled"); }
  function onDay(events, key) {
    function rank(ev) { return off(ev) ? 2 : (ev.start === key ? 0 : 1); }
    return events.filter(function (ev) { return ev.start <= key && key <= ev.end; }).sort(function (a, b) {
      return rank(a) - rank(b) || (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0);
    });
  }

  function soft(text) {
    return text.replace(/[A-Za-z]{11,}/g, function (w) {
      return w.replace(/(tions?|sions?|ments?|ness|ability|ography|ology|metrics?|scopy|scopic|retic|ical|ing)$/i, "\u00AD$1");
    });
  }
  function eventLine(ev, key) {
    var p = make("p", "ev-cell__event");
    p.setAttribute("data-state", legendState(ev));
    if (off(ev)) p.appendChild(make("span", "ev-cell__status", WORDS[ev.state]));
    var a = make("a");
    a.href = ev.href;
    if (ev.time && ev.start === key) {
      a.appendChild(make("strong", "", ev.time));
      a.appendChild(document.createTextNode(" "));
    }
    a.appendChild(make("span", "ev-cell__title", soft(ev.title)));
    p.appendChild(a);
    return p;
  }

  function drawMonth() {
    if (!month || !grid) return;
    var range = bounds();
    if (!settled) {
      var now = today.slice(0, 7);
      shownMonth = now < range[0] ? range[0] : (now > range[1] ? range[1] : now);
      settled = bar.hasAttribute("data-cs-ready");
    }
    var y = +shownMonth.slice(0, 4), m = +shownMonth.slice(5, 7) - 1;
    title.textContent = MONTHS[m] + " " + y;
    month.querySelector('[data-ev-step="-1"]').disabled = shownMonth <= range[0];
    month.querySelector('[data-ev-step="1"]').disabled = shownMonth >= range[1];
    var events = inMonth();
    var first = new Date(y, m, 1);
    var table = make("table", "ev-grid");
    table.appendChild(make("caption", "visually-hidden", "Events in " + MONTHS[m] + " " + y));
    var head = make("thead"), hr = make("tr");
    DAYS.forEach(function (d) {
      var th = make("th"), abbr = make("abbr", "", d.slice(0, 3));
      th.scope = "col";
      abbr.title = d;
      th.appendChild(abbr);
      hr.appendChild(th);
    });
    head.appendChild(hr);
    table.appendChild(head);
    var body = make("tbody"), tr = null;
    var cells = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7) * 7;
    for (var i = 0; i < cells; i++) {
      if (i % 7 === 0) { tr = make("tr"); body.appendChild(tr); }
      var date = new Date(y, m, i - first.getDay() + 1), key = iso(date);
      var td = make("td"), cell = make("div", "ev-cell");
      td.appendChild(cell);
      tr.appendChild(td);
      if (date.getMonth() !== m) {                // the days of the months around it: their numbers alone
        td.className = "is-out";
        cell.appendChild(make("span", "ev-cell__day", String(date.getDate())));
        continue;
      }
      td.setAttribute("data-date", key);
      if (key === today) td.className = "is-today";
      var todays = onDay(events, key);
      if (!todays.length) {
        cell.appendChild(make("span", "ev-cell__day", String(date.getDate())));
        continue;
      }
      td.classList.add("has-events");
      var b = make("button", "ev-cell__day", String(date.getDate()));
      b.setAttribute("aria-label", longDay(date) + ", " + todays.length + (todays.length === 1 ? " event" : " events"));
      b.setAttribute("aria-controls", "events-month-day");
      b.setAttribute("aria-expanded", String(chosenDay === key));
      b.addEventListener("click", openDay.bind(null, key, todays, true));
      cell.appendChild(b);
      cell.appendChild(eventLine(todays[0], key));
      if (todays.length > 1) {
        var more = make("button", "ev-cell__more", "+" + (todays.length - 1) + " more");
        more.tabIndex = -1;
        more.setAttribute("aria-hidden", "true");
        more.addEventListener("click", openDay.bind(null, key, todays, true));
        cell.appendChild(more);
      }
      var dots = make("span", "ev-cell__dots");
      dots.setAttribute("aria-hidden", "true");
      todays.slice(0, 3).forEach(function (ev) {
        var dot = make("span");
        dot.setAttribute("data-state", legendState(ev));
        dots.appendChild(dot);
      });
      cell.appendChild(dots);
    }
    table.appendChild(body);
    grid.textContent = "";
    grid.appendChild(table);
    if (chosenDay && chosenDay.slice(0, 7) === shownMonth) openDay(chosenDay, onDay(events, chosenDay), false);
    else if (wideQuery && !wideQuery.matches && today.slice(0, 7) === shownMonth && onDay(events, today).length) {
      openDay(today, onDay(events, today), false);
    } else closeDay();
  }

  function openDay(key, events, focus) {
    chosenDay = key;
    dayBox.textContent = "";
    var date = parse(key), h = make("h4", "ev-day__title");
    h.id = "events-month-day";
    h.tabIndex = -1;
    h.appendChild(make("span", "ev-day__date", shortDay(date)));
    h.appendChild(document.createTextNode(" - " + DAYS[date.getDay()]));
    dayBox.appendChild(h);
    var ol = make("ol", "ev-items");
    events.forEach(function (ev) {
      if (ev.el._csFill) { ev.el._csFill(); ev.el._csFill = null; }       // its picture, if the list has not shown it yet
      var copy = ev.el.cloneNode(true);
      copy.removeAttribute("data-cs-item");
      copy.hidden = false;
      ol.appendChild(copy);
    });
    dayBox.appendChild(ol);
    dayBox.hidden = !events.length;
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

  function openPanel(open) {
    if (!panel || !toggle) return;
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }

  function setView(v, push) {
    view = v;
    browse.setAttribute("data-ev-view", v);
    month.hidden = v !== "month";
    if (picks) picks.hidden = v !== "month";
    slice(views.querySelectorAll("[data-ev-view]")).forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-ev-view") === v));
    });
    if (v === "month") {
      openPanel(false);
      drawMonth();
    }
    if (push !== undefined) setAddress("view", v === "month" ? "month" : "", push);
  }

  if (views && month) {
    views.hidden = false;
    slice(views.querySelectorAll("[data-ev-view]")).forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-ev-view") !== view) setView(b.getAttribute("data-ev-view"), true);
      });
    });
    slice(month.querySelectorAll("[data-ev-step]")).forEach(function (b) {
      b.addEventListener("click", function () {
        settled = true;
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

  function showAll(box, open) {
    var every = box.querySelector("[data-ev-pick-all]");
    slice(box.querySelectorAll("[data-ev-pick-more]")).forEach(function (b) { b.hidden = !open; });
    if (!every) return;
    every.setAttribute("aria-expanded", String(open));
    every.textContent = every.textContent.replace(/^View \w+/, open ? "View Fewer" : "View All");
  }
  if (picks) {
    slice(picks.querySelectorAll("[data-ev-pick]")).forEach(function (b) {
      b.addEventListener("click", function () {
        var el = controls(b.getAttribute("data-ev-pick"))[0];
        el.value = b.getAttribute("aria-pressed") === "true" ? "" : b.value;
        apply();
      });
    });
    slice(picks.querySelectorAll("[data-ev-pick-all]")).forEach(function (b) {
      b.addEventListener("click", function () { showAll(b.closest(".ev-pick"), b.getAttribute("aria-expanded") !== "true"); });
    });
  }
  function drawPicks(s) {
    if (!picks) return;
    slice(picks.querySelectorAll("[data-ev-pick]")).forEach(function (b) {
      var on = s[b.getAttribute("data-ev-pick")] === b.value;
      b.setAttribute("aria-pressed", String(on));
      if (on && b.hidden) showAll(b.closest(".ev-pick"), true);
    });
  }

  bar.addEventListener("cs-change", function (e) {
    var d = e.detail;
    tester = d.test;
    inForce = d.state;
    if (arrange(wanted(d.state.period))) {
      bar.dispatchEvent(new CustomEvent("cs-refresh"));
      return;
    }
    browse.setAttribute("data-ev-period", d.state.period || "upcoming");
    drawChosen(d.state, d.defaults);
    drawPast(d);
    drawPicks(d.state);
    if (view === "month") drawMonth();
  });

  window.addEventListener("popstate", function () {
    var v = params().get("view") === "month" ? "month" : "list";
    if (v !== view && views && month) setView(v);
  });

  if (params().get("view") === "month" && views && month) setView("month");
})();
