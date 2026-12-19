(function () {
  "use strict";

  function norm(text) {
    return (text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function matches(text, query) {
    if (!query) return true;
    var hay = " " + text + " ";
    return query.split(" ").every(function (word) { return hay.indexOf(" " + word) !== -1; });
  }

  function all(root, selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  var finder = document.querySelector("[data-finder]");
  var list = document.querySelector("[data-list]");
  if (finder && list) {
    var items = all(list, "[data-item]");
    var parent = items.length ? items[0].parentNode : list;
    var query = finder.querySelector("[data-query]");
    var selects = all(finder, "select[data-filter]");
    var count = finder.querySelector("[data-count]");
    var chips = finder.querySelector("[data-chips]");
    var clear = finder.querySelector("[data-clear]");
    var none = document.querySelector("[data-none]");
    var also = finder.querySelector("[data-also]");
    var alsoNames = also ? JSON.parse(finder.querySelector("[data-also-data]").textContent) : [];
    var nouns = finder.getAttribute("data-nouns");
    var sorted = false;
    var timer = 0;

    var chip = function (label, control) {
      var item = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      var hint = document.createElement("span");
      hint.className = "visually-hidden";
      hint.textContent = ": remove this filter";
      button.appendChild(hint);
      button.addEventListener("click", function () {
        control.value = "";
        apply();
        control.focus();
      });
      item.appendChild(button);
      chips.appendChild(item);
    };

    var remember = function (q, active) {
      var params = [];
      if (q) params.push("q=" + encodeURIComponent(query.value.trim()));
      active.forEach(function (select) { params.push(select.name + "=" + encodeURIComponent(select.value)); });
      try {
        history.replaceState(null, "", location.pathname + (params.length ? "?" + params.join("&") : "") + location.hash);
      } catch (error) { /* a page opened from disk may not rewrite its address */ }
    };

    var apply = function () {
      var q = norm(query.value);
      var active = selects.filter(function (select) { return select.value; });
      var shown = 0;
      items.forEach(function (item) {
        var ok = matches(item.getAttribute("data-search"), q) && active.every(function (select) {
          var words = (item.getAttribute("data-" + select.getAttribute("data-filter")) || "").split(" ");
          return words.indexOf(select.value) !== -1 || words.indexOf("all") !== -1;
        });
        item.hidden = !ok;
        if (ok) shown += 1;
      });
      if (q || sorted) {
        var order = items.slice();
        if (q) {
          order.sort(function (a, b) {
            return (matches(a.getAttribute("data-name"), q) ? 0 : 1) - (matches(b.getAttribute("data-name"), q) ? 0 : 1)
              || items.indexOf(a) - items.indexOf(b);
          });
        }
        order.forEach(function (item) { parent.appendChild(item); });
        sorted = Boolean(q);
      }
      var filtered = Boolean(q || active.length);
      var text = filtered ? "Showing " + shown + " of " + items.length + " " + nouns : items.length + " " + nouns;
      if (count.textContent !== text) count.textContent = text;
      chips.textContent = "";
      if (q) chip("Search: " + query.value.trim(), query);
      active.forEach(function (select) { chip(select.options[select.selectedIndex].textContent, select); });
      clear.hidden = !filtered;
      none.hidden = shown !== 0;
      if (also) {
        var n = q ? alsoNames.filter(function (name) { return matches(name, q); }).length : 0;
        also.hidden = n === 0;
        also.textContent = "";
        if (n) {
          also.appendChild(document.createTextNode((n === 1 ? "1 concentration also matches. " : n + " concentrations also match. ")));
          var link = document.createElement("a");
          link.href = "study-concentrations.html?q=" + encodeURIComponent(query.value.trim());
          link.textContent = n === 1 ? "See the Concentration" : "See the Concentrations";
          also.appendChild(link);
        }
      }
      remember(q, active);
    };

    location.search.replace(/^\?/, "").split("&").forEach(function (pair) {
      var at = pair.indexOf("=");
      if (at < 1) return;
      var name = pair.slice(0, at);
      var value = "";
      try { value = decodeURIComponent(pair.slice(at + 1).replace(/\+/g, " ")); } catch (error) { return; }
      if (name === "q") query.value = value;
      selects.forEach(function (select) {
        if (select.name === name && all(select, "option").some(function (option) { return option.value === value; })) select.value = value;
      });
    });

    query.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(apply, 150);
    });
    selects.forEach(function (select) { select.addEventListener("change", apply); });
    finder.addEventListener("submit", function (event) {
      event.preventDefault();
      apply();
    });
    clear.addEventListener("click", function () {
      query.value = "";
      selects.forEach(function (select) { select.value = ""; });
      apply();
      query.focus();
    });
    apply();
  }

  var search = document.querySelector("[data-search]");
  var indexData = document.getElementById("study-index");
  if (search && indexData) {
    var input = search.querySelector("[data-search-input]");
    var box = search.querySelector("[data-search-list]");
    var status = search.querySelector("[data-search-status]");
    var index = JSON.parse(indexData.textContent);
    var found = [];
    var at = -1;

    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", box.id);

    var close = function () {
      box.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      at = -1;
    };

    var mark = function (next) {
      var options = all(box, "[role=option]");
      options.forEach(function (option, i) { option.setAttribute("aria-selected", i === next ? "true" : "false"); });
      at = next;
      if (next >= 0) {
        input.setAttribute("aria-activedescendant", options[next].id);
        if (options[next].scrollIntoView) options[next].scrollIntoView({ block: "nearest" });
      } else {
        input.removeAttribute("aria-activedescendant");
      }
    };

    var open = function () {
      var q = norm(input.value);
      box.textContent = "";
      if (q.length < 2) {
        close();
        status.textContent = "";
        return;
      }
      var first = q.split(" ")[0];
      found = index.filter(function (entry) { return matches(entry.w, q); });
      found.sort(function (a, b) {
        return (norm(a.n).indexOf(first) === 0 ? 0 : 1) - (norm(b.n).indexOf(first) === 0 ? 0 : 1) || index.indexOf(a) - index.indexOf(b);
      });
      found = found.slice(0, 8);
      if (!found.length) {
        close();
        status.textContent = "No program by that name. Press Enter to search all programs.";
        return;
      }
      found.forEach(function (entry, i) {
        var option = document.createElement("li");
        option.id = "hub-q-option-" + i;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        var name = document.createElement("b");
        name.textContent = entry.n;
        var kind = document.createElement("small");
        kind.textContent = entry.k;
        option.appendChild(name);
        option.appendChild(kind);
        option.addEventListener("mousedown", function (event) {
          event.preventDefault();
          location.href = entry.u;
        });
        box.appendChild(option);
      });
      at = -1;
      box.hidden = false;
      input.setAttribute("aria-expanded", "true");
      status.textContent = found.length === 1 ? "1 suggestion. Use the down arrow to choose it." : found.length + " suggestions. Use the arrow keys to choose one.";
    };

    input.addEventListener("input", open);
    input.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (box.hidden) open();
        if (!box.hidden) mark((at + 1) % found.length);
      } else if (event.key === "ArrowUp") {
        if (box.hidden) return;
        event.preventDefault();
        mark(at <= 0 ? found.length - 1 : at - 1);
      } else if (event.key === "Enter") {
        if (!box.hidden && at >= 0) {
          event.preventDefault();
          location.href = found[at].u;
        }
      } else if (event.key === "Escape") {
        if (!box.hidden) {
          event.preventDefault();
          close();
        }
      }
    });
    input.addEventListener("blur", close);
  }

  var builder = document.querySelector("[data-builder]");
  var builderData = builder && builder.querySelector("[data-builder-data]");
  if (builderData) {
    var data = JSON.parse(builderData.textContent);
    var major = builder.querySelector("[data-major]");
    var cx = builder.querySelector("[data-cx]");

    var set = function (selector, text) {
      var node = builder.querySelector(selector);
      if (node && node.textContent !== text) node.textContent = text;
    };
    var openTo = function (symbol) {
      return data.cx.filter(function (entry) { return entry.a || entry.m.indexOf(symbol) !== -1; });
    };
    var byId = function (id) {
      return data.cx.filter(function (entry) { return entry.i === id; })[0];
    };

    var fill = function (keep) {
      var entries = openTo(major.value);
      cx.textContent = "";
      entries.forEach(function (entry) {
        var option = document.createElement("option");
        option.value = entry.i;
        option.textContent = entry.n;
        cx.appendChild(option);
      });
      var named = entries.filter(function (entry) { return !entry.a; });
      var next = entries.some(function (entry) { return entry.i === keep; }) ? keep : (named[0] || entries[0]).i;
      cx.value = next;
    };

    var show = function () {
      var m = data.majors.filter(function (entry) { return entry.s === major.value; })[0];
      var c = byId(cx.value);
      var entries = openTo(m.s);
      var named = entries.filter(function (entry) { return !entry.a; });
      set("[data-major-name]", m.n);
      set("[data-cx-name]", c.n);
      set("[data-major-value]", m.n);
      set("[data-cx-value]", c.n);
      set("[data-major-hint]", m.c);
      set("[data-cx-hint]", c.a ? "Hosted by a department of your choice" : "Hosted by " + c.d);
      set("[data-major-text]", m.n + " is a four-year Bachelor of Science in the " + m.c + ". " +
        (named.length ? (entries.length === 1 ? "1 concentration is" : entries.length + " concentrations are") + " open to it." : data.note));
      set("[data-cx-text]", c.t);
      builder.querySelector("[data-major-link]").href = m.u;
      builder.querySelector("[data-cx-link]").href = c.u;
      var courses = builder.querySelector("[data-cx-courses]");
      courses.textContent = "";
      c.k.forEach(function (course) {
        var item = document.createElement("li");
        item.textContent = course;
        courses.appendChild(item);
      });
    };

    all(builder, "[data-major-value], [data-cx-value]").forEach(function (node) { node.setAttribute("aria-hidden", "true"); });
    major.hidden = false;
    cx.hidden = false;
    major.addEventListener("change", function () {
      fill(cx.value);
      show();
    });
    cx.addEventListener("change", show);
  }
})();
