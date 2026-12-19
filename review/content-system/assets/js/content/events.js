(function () {
  "use strict";

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"];

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  var now = new Date();
  var today = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());

  function slice(nodes) { return Array.prototype.slice.call(nodes); }

  function over(el) { return (el.getAttribute("data-ev-end") || "9999") < today; }

  function mark(row) {
    var el = row.querySelector("[data-ev-mark]");
    if (!el) return;
    var start = row.getAttribute("data-ev-start"), end = row.getAttribute("data-ev-end");
    var words = "";
    if (row.getAttribute("data-when") !== "past" && start <= today && today <= end) {
      if (start === end) words = "Today";
      else if (start === today) words = "Starts Today";
      else if (end === today) words = "Ends Today";
      else words = "On Now";
    }
    (el.querySelector(".ev-mark__words") || el).textContent = words;
    el.hidden = !words;
  }

  function monthOf(key) {
    var parts = key.split("-");
    return MONTHS[parseInt(parts[1], 10) - 1] + " " + parts[0];
  }

  function group(part, when, key) {
    var found = part.querySelector('[data-ev-group="' + when + "-" + key + '"]');
    if (found) return found.querySelector("ol");
    var box = document.createElement("div");
    box.className = "ev-month";
    box.setAttribute("data-cs-group", "");
    box.setAttribute("data-ev-group", when + "-" + key);
    var title = document.createElement("h4");
    title.className = "ev-month__title";
    title.textContent = monthOf(key);
    var list = document.createElement("ol");
    list.className = "cs-rows ev-rows";
    box.appendChild(title);
    box.appendChild(list);
    var before = null;
    slice(part.querySelectorAll("[data-ev-group]")).some(function (g) {
      var other = g.getAttribute("data-ev-group").slice(when.length + 1);
      if (when === "past" ? other < key : other > key) { before = g; return true; }
      return false;
    });
    part.insertBefore(box, before);
    return list;
  }

  function place(list, row, newestFirst) {
    var sort = row.getAttribute("data-ev-sort") || "";
    var before = null;
    slice(list.children).some(function (other) {
      var o = other.getAttribute("data-ev-sort") || "";
      if (newestFirst ? o < sort : o > sort) { before = other; return true; }
      return false;
    });
    list.insertBefore(row, before);
  }

  function relayout(box) {
    var upcoming = box.querySelector('[data-ev-part="upcoming"]');
    var past = box.querySelector('[data-ev-part="past"]');
    if (!upcoming || !past) return false;
    var moved = false;
    slice(upcoming.querySelectorAll(".ev-row[data-ev-end]")).forEach(function (row) {
      var current = row.closest("[data-ev-group]").getAttribute("data-ev-group").slice("upcoming-".length);
      if (over(row)) {
        row.setAttribute("data-when", "past");
        row.setAttribute("data-ev-moved", "");
        place(group(past, "past", row.getAttribute("data-ev-start").slice(0, 7)), row, true);
        moved = true;
      } else {
        var start = row.getAttribute("data-ev-start");
        var key = (start < today ? today : start).slice(0, 7);
        if (key !== current) {
          place(group(upcoming, "upcoming", key), row, false);
          moved = true;
        }
      }
    });
    slice(box.querySelectorAll("[data-ev-group]")).forEach(function (g) {
      if (!g.querySelector(".ev-row")) g.parentNode.removeChild(g);
    });
    slice(box.querySelectorAll(".ev-row")).forEach(mark);
    return moved;
  }

  function nextUp(block) {
    var leads = slice(block.querySelectorAll("[data-ev-next]"));
    var pick = leads.filter(function (l) { return l.getAttribute("data-ev-start") >= today; })[0]
      || leads.filter(function (l) { return !over(l); })[0];
    leads.forEach(function (l) { l.hidden = l !== pick; mark(l); });
    if (!pick && block.parentNode) block.parentNode.removeChild(block);
  }

  function nothingAhead(box) {
    var line = document.querySelector("[data-ev-none]");
    var bar = document.querySelector('[data-cs-filter][data-cs-list="' + box.id + '"]');
    if (!line || !bar) return;
    var empty = bar.parentNode.querySelector("[data-cs-empty]");
    var past = bar.querySelector('[data-cs-choice][value="past"]');
    function update() {
      line.hidden = !(!bar.hidden && box.hidden && (!empty || empty.hidden));
    }
    var button = line.querySelector("[data-ev-show-past]");
    if (button && past) {
      button.addEventListener("click", function () {
        past.click();
        past.focus();
      });
    }
    if (window.MutationObserver) {
      var watch = new MutationObserver(update);
      [bar, box, empty].forEach(function (el) {
        if (el) watch.observe(el, { attributes: true, attributeFilter: ["hidden"] });
      });
    }
    update();
  }

  function subscribe() {
    var https = window.location.protocol === "https:";
    slice(document.querySelectorAll("[data-ev-webcal]")).forEach(function (link) {
      if (https) link.href = "webcal://" + link.href.replace(/^https:\/\//, "");
    });
    var canCopy = !!(navigator.clipboard && window.isSecureContext) || !!document.queryCommandSupported;
    slice(document.querySelectorAll("[data-ev-copy]")).forEach(function (button) {
      if (!canCopy) return;
      var said = button.parentNode.querySelector("[data-ev-said]");
      var timer = 0;
      function tell(words) {
        if (!said) return;
        said.textContent = words;
        clearTimeout(timer);
        timer = setTimeout(function () { said.textContent = ""; }, 6000);
      }
      function fallback(address) {
        var field = document.createElement("textarea");
        field.value = address;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(field);
        return ok;
      }
      button.hidden = false;
      button.addEventListener("click", function () {
        var address = new URL(button.getAttribute("data-ev-copy"), window.location.href).href;
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(address).then(function () { tell("Address copied"); },
            function () { tell(fallback(address) ? "Address copied" : address); });
        } else {
          tell(fallback(address) ? "Address copied" : address);
        }
      });
    });
  }

  function start() {
    var box = document.getElementById("events-list");
    if (box) {
      box.classList.add("ev-list--live");
      var moved = relayout(box);
      var bar = document.querySelector('[data-cs-filter][data-cs-list="events-list"]');
      if (moved && bar && !bar.hidden) bar.dispatchEvent(new CustomEvent("cs-refresh"));
      nothingAhead(box);
    }
    slice(document.querySelectorAll("[data-ev-next-block]")).forEach(nextUp);
    slice(document.querySelectorAll("[data-ev-page]")).forEach(function (page) {
      if (over(page)) page.setAttribute("data-when", "past");
    });
    slice(document.querySelectorAll(".ev-row[data-ev-end], .ev-row--feed[data-ev-end]")).forEach(function (row) {
      if (box && box.contains(row)) return;
      if (over(row)) row.setAttribute("data-when", "past");
      mark(row);
    });
    subscribe();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
