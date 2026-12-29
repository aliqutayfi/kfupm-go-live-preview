(function () {
  "use strict";

  function each(nodes, f) { Array.prototype.forEach.call(nodes, f); }
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  each(document.querySelectorAll("[data-pp-copy]"), function (button) {
    if (!navigator.clipboard) return;
    var said = document.createElement("span");
    said.className = "visually-hidden";
    said.setAttribute("role", "status");
    button.parentNode.appendChild(said);
    button.hidden = false;
    button.addEventListener("click", function () {
      navigator.clipboard.writeText(button.getAttribute("data-pp-copy")).then(function () {
        button.classList.add("is-done");
        button.title = "Copied";
        said.textContent = button.getAttribute("data-pp-said");
        setTimeout(function () { button.classList.remove("is-done"); button.title = "Copy"; said.textContent = ""; }, 2200);
      });
    });
  });

  each(document.querySelectorAll("[data-pp-print]"), function (button) {
    button.hidden = false;
    button.addEventListener("click", function () { window.print(); });
  });

  each(document.querySelectorAll("[data-pp-viewall]"), function (button) {
    var list = button.closest(".pp-list"), words = button.textContent;
    list.classList.add("is-ready");
    button.hidden = false;
    button.addEventListener("click", function () {
      var open = list.classList.toggle("is-open");
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.textContent = open ? "Show Fewer" : words;
      if (open) {                                   // the reader goes on from the first entry that was waiting
        var first = list.querySelector("[data-pp-extra]");
        first.setAttribute("tabindex", "-1");
        first.focus({ preventScroll: true });
      } else button.scrollIntoView({ block: "center", behavior: "auto" });
    });
  });

  each(document.querySelectorAll("[data-pp-tabs]"), function (nav) {
    var links = Array.prototype.slice.call(nav.querySelectorAll(".pp-tab"));
    var panels = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });

    function show(k) {
      links.forEach(function (a, n) {
        a.setAttribute("aria-selected", n === k ? "true" : "false");
        a.setAttribute("tabindex", n === k ? "0" : "-1");
        panels[n].hidden = n !== k;
      });
    }
    function named(hash) {
      var target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      var k = -1;
      if (target) panels.forEach(function (p, n) { if (p.contains(target)) k = n; });
      return { k: k, inside: k >= 0 && target !== panels[k] ? target : null };
    }
    function choose(k) {
      show(k);
      if (window.location.hash !== links[k].hash) history.pushState(null, "", links[k].hash);
    }
    function follow() {
      var to = named(window.location.hash);
      if (to.k >= 0) show(to.k); else if (window.location.hash.length < 2) show(0);
      if (to.inside) to.inside.scrollIntoView();
    }

    nav.setAttribute("role", "tablist");
    links.forEach(function (a, k) {
      a.setAttribute("role", "tab");
      a.setAttribute("aria-controls", panels[k].id);
      panels[k].setAttribute("role", "tabpanel");
      panels[k].setAttribute("aria-labelledby", a.id);
      panels[k].setAttribute("tabindex", "0");
      a.addEventListener("click", function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        choose(k);
      });
      a.addEventListener("keydown", function (event) {
        var to = -1, last = links.length - 1;
        if (event.key === "ArrowRight") to = k === last ? 0 : k + 1;
        else if (event.key === "ArrowLeft") to = k ? k - 1 : last;
        else if (event.key === "Home") to = 0;
        else if (event.key === "End") to = last;
        else if (event.key === " ") to = k;
        if (to < 0) return;
        event.preventDefault();
        choose(to);
        links[to].focus();
      });
    });
    show(0);
    follow();
    nav.parentNode.setAttribute("data-ready", "");
    window.addEventListener("popstate", follow);
    document.addEventListener("keydown", function (event) { if (event.key === "Tab") nav.parentNode.setAttribute("data-keys", ""); });
  });

  var box = document.querySelector("[data-pp-directory]");
  if (!box) return;

  function one(selector) { return document.querySelector(selector); }
  var SIZE = parseInt(box.getAttribute("data-pp-size"), 10) || 18;
  var BASE = box.getAttribute("data-pp-base") || "";     // a review copy in another folder says where the profiles are
  var tool = one("[data-pp-tool]"), form = one("[data-pp-search]"), field = one("#pp-q");
  var toggle = one("[data-pp-toggle]"), filters = one("[data-pp-filters]"), chipsBox = one("[data-pp-chips]");
  var list = one("#people-list"), results = one("[data-pp-results]"), countText = one("[data-pp-count-text]");
  var pager = one("[data-pp-pager]"), emptyBox = one("[data-pp-empty]"), emptyWords = one("[data-pp-empty-words]");
  var allLink = one("[data-pp-everyone]");

  var FACETS = ["college", "department", "rank", "category", "area", "center"];
  var FACET_WORDS = { college: "College", department: "Department", rank: "Academic Rank", category: "Staff Category", area: "Research Area", center: "Research Center" };
  var AREA_SHOWN = 120;
  var phone = window.matchMedia("(max-width: 47.99rem)");
  var state = null, panels = {}, items = [], U = {}, R = [], T = [], A = [], AREA = {}, IMG = "", findText = "", lastCounts = {};
  var untouched = true;           // the page still shows its own first page of cards
  var ASKS = ["q", "unit", "type"].concat(FACETS);
  var ALL = box.hasAttribute("data-pp-all");   // the page lists everyone, not only the people chosen for it
  var everyone = ALL || (function () {   // the address asks for everyone of a unit, an area or a name
    var p = new URLSearchParams(window.location.search);
    return p.get("show") === "all" && ASKS.some(function (k) { return (p.get(k) || "").trim(); });
  })();

  var VARIANTS = [
    [/\b(?:muhammad|mohammad|mohammed|muhammed|mohamed|mohamad|muhamad|mohd|mohmmad|mhmd)\b/g, "muhammad"],
    [/\b(?:ahmed|ahmad)\b/g, "ahmad"], [/\b(?:hussein|hussain|husain|husein)\b/g, "hussein"],
    [/\b(?:khalid|khaled)\b/g, "khalid"], [/\b(?:abdullah|abdallah|abdulla|abdalla)\b/g, "abdullah"],
    [/\b(?:yousef|yousuf|youssef|yusuf|yousif|yusef)\b/g, "yusuf"], [/\b(?:ibrahim|ebrahim)\b/g, "ibrahim"],
    [/\b(?:sulaiman|sulayman|suleiman|sulaman)\b/g, "sulaiman"], [/\b(?:saleh|salih)\b/g, "saleh"],
    [/\b(?:omar|umar)\b/g, "omar"], [/\b(?:osama|usama)\b/g, "osama"], [/\b(?:mustafa|mostafa)\b/g, "mustafa"],
    [/\b(?:abdulrahman|abdelrahman|abdurrahman|abd alrahman)\b/g, "abdulrahman"], [/\b(?:abdulaziz|abdelaziz|abdul aziz)\b/g, "abdulaziz"]
  ];
  function norm(text) {
    var s = String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u064b-\u065f]/g, "");
    s = s.replace(/[’'`´]/g, "").replace(/[-_.,/()&:;]+/g, " ").replace(/\s+/g, " ").trim();
    VARIANTS.forEach(function (v) { s = s.replace(v[0], v[1]); });
    return s;
  }
  function esc(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function csv(v) { return v ? v.split(",").map(function (x) { return x.trim(); }).filter(Boolean) : []; }

  toggle.addEventListener("click", function () {
    var open = filters.hidden;
    filters.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) openFacet(null, false);
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!state) return;
    search("push");
    toResults();
  });
  field.addEventListener("input", function () {
    if (state && !(everyone && !ALL && !field.value.trim() && nothing(true))) search("replace");
  });

  function own() { everyone = false; start(JSON.parse(one("[data-pp-listed]").textContent)); }
  if (!everyone) own();
  else {
    list.setAttribute("aria-busy", "true");
    fetch(box.getAttribute("data-pp-index"), { credentials: "same-origin" })
      .then(function (response) { if (!response.ok) throw new Error(response.status); return response.json(); })
      .then(start, own)
      .then(function () { list.removeAttribute("aria-busy"); });
  }

  function start(data) {
    U = data.units; R = data.ranks; T = data.types; A = data.areas; IMG = data.img;
    A.forEach(function (a) { AREA[a[0]] = a[1]; });
    items = data.people.map(function (row, n) {
      var lin = {}, by = { college: [], department: [], center: [] }, unit = [], names = [];
      row[6].forEach(function (u) { while (u && !lin[u]) { lin[u] = 1; u = U[u] ? U[u][2] : ""; } });
      Object.keys(lin).forEach(function (u) {
        if (!U[u]) return;
        if (by[U[u][0]]) by[U[u][0]].push(u);
        unit.push(u);
        names.push(U[u][1], U[u][4] || "");
      });
      var rank = row[4] >= 0 ? R[row[4]] : null, type = T[row[5]], name = norm(row[1]);
      return {
        n: n, row: row, off: row[14] === 1, college: by.college, department: by.department, center: by.center, unit: unit,
        rank: rank ? [rank[0]] : [], category: [type[0]], area: row[7].map(function (i) { return A[i][0]; }), ar: row[12],
        name: " " + name, joined: name.replace(/ /g, ""),
        words: " " + norm([row[1], row[3], row[11], rank ? rank[1] : "", type[1]].concat(names, row[7].map(function (i) { return A[i][1]; })).join(" "))
      };
    });
    buildOptions();
    state = readAddress();
    if (field.value.trim()) state.q = field.value.trim(); else field.value = state.q;
    wire();
    untouched = isDefault();
    render();
  }

  function blank() {
    var s = { q: "", page: 1, unit: [] };
    FACETS.forEach(function (f) { s[f] = []; });
    return s;
  }
  function nothing(butTheName) {  // no name typed, no filter chosen
    return !(state.q && !butTheName) && !state.unit.length && FACETS.every(function (f) { return !state[f].length; });
  }
  function isDefault() { return state.page === 1 && nothing(); }
  function readAddress() {
    var p = new URLSearchParams(window.location.search), s = blank();
    s.q = p.get("q") || "";
    FACETS.forEach(function (f) { s[f] = csv(p.get(f)); });
    if (!s.category.length && p.get("type")) s.category = csv(p.get("type"));
    csv(p.get("unit")).forEach(function (u) {
      var kind = U[u] && U[u][0];
      if (kind && s[kind] && FACETS.indexOf(kind) >= 0) { if (s[kind].indexOf(u) < 0) s[kind].push(u); }
      else s.unit.push(u);
    });
    s.page = Math.max(1, parseInt(p.get("page"), 10) || 1);
    return s;
  }
  function query(all) {
    var p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    FACETS.forEach(function (f) { if (state[f].length) p.set(f, state[f].join(",")); });
    if (state.unit.length) p.set("unit", state.unit.join(","));
    if (state.page > 1) p.set("page", state.page);
    if (all && !nothing()) p.set("show", "all");
    var q = p.toString().replace(/%2C/g, ",");
    return q ? "?" + q : "";
  }
  function writeAddress(push) {
    var url = window.location.pathname + query(everyone && !ALL) + window.location.hash;
    if (url !== window.location.pathname + window.location.search + window.location.hash) {
      history[push ? "pushState" : "replaceState"](null, "", url);
    }
  }
  function search(how) {
    var q = field.value.trim();
    if (q !== state.q) { state.q = q; state.page = 1; }
    render(how);
  }

  var tokens = [];
  function inName(it) {
    return tokens.length > 0 && tokens.every(function (t) { return it.name.indexOf(" " + t) >= 0 || (t.length > 3 && it.joined.indexOf(t) >= 0); });
  }
  function textOk(it) {
    if (!tokens.length) return true;
    var ok = tokens.every(function (t) { return it.words.indexOf(" " + t) >= 0 || (t.length > 3 && it.joined.indexOf(t) >= 0); });
    return ok || (state.q.length > 1 && it.ar && it.ar.indexOf(state.q) >= 0);
  }
  function fails(it) {
    var key = null;
    function miss(k) { if (key === null) { key = k; return true; } key = false; return false; }
    if ((!textOk(it) || (state.unit.length && !state.unit.some(function (u) { return it.unit.indexOf(u) >= 0; }))) && !miss("other")) return key;
    for (var i = 0; i < FACETS.length; i++) {
      var f = FACETS[i];
      if (state[f].length && !state[f].some(function (v) { return it[f].indexOf(v) >= 0; }) && !miss(f)) return key;
    }
    return key;
  }

  function option(f, value, words, college) {
    var label = document.createElement("label"), input = document.createElement("input");
    label.className = "pp-opt";
    input.type = "checkbox";
    input.value = value;
    if (college) input.setAttribute("data-college", college);
    var name = document.createElement("span"), count = document.createElement("span");
    name.className = "pp-opt__label";
    name.textContent = words;
    count.className = "pp-opt__count";
    label.appendChild(input);
    label.appendChild(name);
    label.appendChild(count);
    input.addEventListener("change", function () {
      var at = state[f].indexOf(value);
      if (input.checked && at < 0) state[f].push(value);
      if (!input.checked && at >= 0) state[f].splice(at, 1);
      state.page = 1;
      render("push");
    });
    return label;
  }
  function byName(a, b) { return U[a][1] < U[b][1] ? -1 : U[a][1] > U[b][1] ? 1 : 0; }
  function buildOptions() {
    var kinds = { college: [], department: [], center: [] };
    Object.keys(U).forEach(function (u) { if (kinds[U[u][0]]) kinds[U[u][0]].push(u); });
    var lists = {
      college: kinds.college.sort(byName).map(function (u) { return [u, U[u][1], ""]; }),
      department: kinds.department.sort(byName).map(function (u) { return [u, U[u][1], U[u][2]]; }),
      center: kinds.center.sort(byName).map(function (u) { return [u, U[u][1], ""]; }),
      rank: R.map(function (x) { return [x[0], x[1], ""]; }),
      category: T.map(function (x) { return [x[0], x[1], ""]; })
    };
    FACETS.forEach(function (f) {
      var b = one('[data-pp-facet="' + f + '"]');
      var p = { box: b, button: b.querySelector(".pp-facet__button"), panel: b.querySelector(".pp-facet__panel"), value: b.querySelector("[data-pp-value]"),
                options: b.querySelector(".pp-facet__options"), none: b.querySelector("[data-pp-none]"), find: b.querySelector("[data-pp-find]"), inputs: [] };
      panels[f] = p;
      if (lists[f]) {
        lists[f].forEach(function (o) { p.options.appendChild(option(f, o[0], o[1], o[2])); });
        p.inputs = Array.prototype.slice.call(p.options.querySelectorAll("input"));
      }
      p.button.addEventListener("click", function () { openFacet(f, p.panel.hidden); });
      b.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !p.panel.hidden) { openFacet(f, false); p.button.focus(); event.stopPropagation(); }
      });
      if (p.find) p.find.addEventListener("input", function () { findText = norm(p.find.value); refreshOptions("area", lastCounts.area); });
    });
    document.addEventListener("click", function (event) { if (!event.target.closest(".pp-facet")) openFacet(null, false); });
    document.addEventListener("focusin", function (event) { if (!event.target.closest(".pp-facet")) openFacet(null, false); });
  }
  function openFacet(f, open) {
    Object.keys(panels).forEach(function (g) {
      var p = panels[g], want = g === f && open;
      if (p.panel.hidden === !want) return;
      p.panel.hidden = !want;
      p.button.setAttribute("aria-expanded", want ? "true" : "false");
      if (want) refreshOptions(g, lastCounts[g]);
    });
  }
  function nameOf(f, value) {
    var found = f === "area" ? AREA[value] : f === "rank" ? (R.filter(function (x) { return x[0] === value; })[0] || [])[1]
      : f === "category" ? (T.filter(function (x) { return x[0] === value; })[0] || [])[1] : U[value] && U[value][1];
    return found || value;
  }
  function refreshOptions(f, counts) {
    var p = panels[f], chosen = state[f];
    counts = counts || {};
    p.value.textContent = !chosen.length ? p.value.getAttribute("data-pp-value") : chosen.length === 1 ? nameOf(f, chosen[0]) : chosen.length + " Chosen";
    p.button.classList.toggle("is-on", chosen.length > 0);
    if (p.panel.hidden) return;
    var shown = 0;
    if (f === "area") {
      var pool = A.map(function (a) { return a[0]; }).filter(function (a) {
        return chosen.indexOf(a) < 0 && counts[a] > 0 && (!findText || norm(AREA[a]).indexOf(findText) >= 0);
      });
      pool.sort(function (a, b) { return counts[b] - counts[a] || (AREA[a] < AREA[b] ? -1 : 1); });
      var more = pool.length > AREA_SHOWN, had = document.activeElement && p.options.contains(document.activeElement) ? document.activeElement.value : null;
      p.options.textContent = "";
      chosen.concat(pool.slice(0, AREA_SHOWN)).forEach(function (a) {
        var label = option("area", a, AREA[a] || a, "");
        label.firstChild.checked = chosen.indexOf(a) >= 0;
        label.lastChild.textContent = counts[a] || 0;
        p.options.appendChild(label);
        if (a === had) label.firstChild.focus();
        shown++;
      });
      if (more) {
        var note = document.createElement("p");
        note.className = "pp-facet__none";
        note.textContent = "Type to find more.";
        p.options.appendChild(note);
      }
    } else {
      p.inputs.forEach(function (input) {
        var label = input.parentNode, n = counts[input.value] || 0;
        label.lastChild.textContent = n;
        input.checked = chosen.indexOf(input.value) >= 0;
        label.hidden = f === "department" && state.college.length > 0 && !input.checked && state.college.indexOf(input.getAttribute("data-college")) < 0;
        label.classList.toggle("is-empty", n === 0 && !input.checked);
        if (!label.hidden) shown++;
      });
    }
    p.none.hidden = shown > 0;
  }

  function chips() {
    chipsBox.textContent = "";
    function button(cls, words, hidden, act) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = cls;
      if (hidden) {
        var span = document.createElement("span");
        span.className = "visually-hidden";
        span.textContent = hidden;
        b.appendChild(span);
      }
      b.appendChild(document.createTextNode(words));
      b.addEventListener("click", act);
      chipsBox.appendChild(b);
    }
    function chip(words, remove) { button("pp-chip", words, "Remove ", function () { remove(); state.page = 1; render("push"); field.focus({ preventScroll: true }); }); }
    FACETS.forEach(function (f) {
      state[f].forEach(function (v) { chip(FACET_WORDS[f] + ": " + nameOf(f, v), function () { state[f].splice(state[f].indexOf(v), 1); }); });
    });
    state.unit.forEach(function (u) { chip("Unit: " + (U[u] ? U[u][1] : u), function () { state.unit.splice(state.unit.indexOf(u), 1); }); });
    chipsBox.hidden = !chipsBox.firstChild;
    if (chipsBox.firstChild) button("pp-clearall", "Clear All", "", clearAll);
  }
  function clearAll() {
    state = blank();
    field.value = "";
    findText = "";
    panels.area.find.value = "";
    render("push");
    field.focus();
  }

  function pages(total) {
    var count = Math.max(1, Math.ceil(total / SIZE));
    pager.hidden = count <= 1;
    pager.textContent = "";
    if (count <= 1) return;
    var current = state.page, numbers = [], ul = document.createElement("ul");
    for (var n = 1; n <= count; n++) {
      var near = phone.matches ? n === current : Math.abs(n - current) <= 1 || (current <= 3 && n <= 4) || (current >= count - 2 && n >= count - 3);
      if (count <= 5 || n === 1 || n === count || near) numbers.push(n);
    }
    function add(el) { var li = document.createElement("li"); li.appendChild(el); ul.appendChild(li); }
    function button(words, to, aria, cls) {
      var b = document.createElement("button");
      b.type = "button";
      if (cls) {
        var word = document.createElement("span");
        word.className = "cs-pager__word";
        word.textContent = words;
        b.appendChild(word);
        b.className = cls;
      } else b.textContent = words;
      b.setAttribute("aria-label", aria);
      if (to === current && !cls) b.setAttribute("aria-current", "page");
      if (to < 1 || to > count) b.disabled = true;
      else b.addEventListener("click", function () {
        state.page = to;
        render("push");
        var first = list.querySelector("a");
        if (first) first.focus({ preventScroll: true });
        toResults();
      });
      return b;
    }
    add(button("Previous", current - 1, "Previous page", "cs-pager__step cs-pager__step--prev"));
    numbers.forEach(function (n, k) {
      if (k && n - numbers[k - 1] > 1) {
        var gap = document.createElement("span");
        gap.className = "cs-pager__gap";
        gap.setAttribute("aria-hidden", "true");
        gap.textContent = "…";
        add(gap);
      }
      add(button(String(n), n, "Page " + n, ""));
    });
    add(button("Next", current + 1, "Next page", "cs-pager__step cs-pager__step--next"));
    pager.appendChild(ul);
  }
  function toResults() { results.scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" }); }

  function words(text) { return esc(text).replace(/\//g, "/<wbr>"); }
  function card(it) {
    var row = it.row, slug = row[0], face;
    if (row[8]) {
      var stem = row[8] === "=" ? "content/people/" + slug : row[8], w = row[9].split(",");
      var set = function (kind) { return esc(w.map(function (x) { return IMG + stem + "-" + x + "." + kind + " " + x + "w"; }).join(", ")); };
      face = '<span class="pp-face"><picture><source type="image/avif" srcset="' + set("avif") + '" sizes="6.5rem"><img src="' + esc(IMG + stem + "-" + w[0] + ".webp") +
        '" srcset="' + set("webp") + '" sizes="6.5rem" width="' + w[0] + '" height="' + w[0] + '" alt="" loading="lazy" decoding="async"></picture></span>';
    } else face = '<span class="pp-face pp-face--wait"><span class="pp-face__initials">' + esc(row[13]) + "</span></span>";
    var dept = U[row[10]] ? '<p class="pp-card__unit">' + words(U[row[10]][3]) + "</p>" : "";
    return '<li class="pp-card">' + face + '<div class="pp-card__words"><h3 class="pp-card__name"><a href="' + esc(BASE + slug) + '.html">' +
      esc((row[2] ? row[2] + " " : "") + row[1]) + '</a></h3><p class="pp-card__lead">' + words(row[3]) + "</p>" + dept +
      '<p class="pp-card__cue" aria-hidden="true">View Profile</p></div></li>';
  }

  function render(how) {
    tokens = norm(state.q).split(" ").filter(Boolean);
    if (everyone && !ALL && nothing()) {          // nothing is chosen any more: back to the page's own people
      window.location.assign(window.location.pathname);
      return;
    }
    var found = [], counts = {}, plain = nothing();
    FACETS.forEach(function (f) { counts[f] = {}; });
    items.forEach(function (it) {
      var miss = fails(it);
      if (miss === null && !(plain && it.off)) found.push(it);
      FACETS.forEach(function (f) {
        if (miss === null || miss === f) it[f].forEach(function (v) { counts[f][v] = (counts[f][v] || 0) + 1; });
      });
    });
    if (tokens.length) {                          // those the search names come first, then those it describes
      var named = found.filter(inName);
      if (named.length) found = named.concat(found.filter(function (it) { return named.indexOf(it) < 0; }));
    }
    var total = found.length;
    state.page = Math.min(state.page, Math.max(1, Math.ceil(total / SIZE)));
    if (!(untouched && isDefault())) {            // the page's own first page stays while the view is the default
      list.innerHTML = found.slice((state.page - 1) * SIZE, state.page * SIZE).map(card).join("");
      untouched = false;
    }
    countText.textContent = total.toLocaleString("en-US") + (total === 1 ? " person found" : " people found");
    emptyBox.hidden = total > 0;
    list.hidden = total === 0;
    if (!total) {
      var bits = state.q ? ["“" + state.q + "”"] : [];
      FACETS.forEach(function (f) { if (state[f].length) bits.push(FACET_WORDS[f] + ": " + state[f].map(function (v) { return nameOf(f, v); }).join(", ")); });
      state.unit.forEach(function (u) { bits.push("Unit: " + (U[u] ? U[u][1] : u)); });
      emptyWords.textContent = "No one " + (everyone ? "" : "on this page ") + "matches " + (bits.length ? bits.join("; ") : "these filters") + ".";
      allLink.hidden = everyone;
      if (!everyone) allLink.href = window.location.pathname + query(true);
    }
    lastCounts = counts;
    FACETS.forEach(function (f) { refreshOptions(f, counts[f]); });
    chips();
    pages(total);
    if (how) writeAddress(how === "push");
  }

  function wire() {
    one("[data-pp-empty] [data-pp-clear]").addEventListener("click", clearAll);
    window.addEventListener("popstate", function () { state = readAddress(); field.value = state.q; untouched = false; render(); });
    if (phone.addEventListener) phone.addEventListener("change", function () { render(); });
  }
})();
