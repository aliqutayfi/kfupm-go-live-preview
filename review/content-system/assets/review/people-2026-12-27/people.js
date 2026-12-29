(function () {
  "use strict";

  Array.prototype.forEach.call(document.querySelectorAll("[data-pp-copy]"), function (button) {
    var text = button.getAttribute("data-pp-copy");
    var said = document.createElement("span");
    said.className = "visually-hidden";
    said.setAttribute("role", "status");
    button.parentNode.appendChild(said);
    if (!navigator.clipboard) return;
    button.hidden = false;
    button.addEventListener("click", function () {
      navigator.clipboard.writeText(text).then(function () {
        var was = button.firstChild.nodeValue;
        button.firstChild.nodeValue = "Copied";
        said.textContent = button.getAttribute("data-pp-said") || "Copied";
        setTimeout(function () { button.firstChild.nodeValue = was; said.textContent = ""; }, 2200);
      });
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-pp-print]"), function (button) {
    button.hidden = false;
    button.addEventListener("click", function () { window.print(); });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-pp-viewall]"), function (button) {
    var list = button.parentNode.previousElementSibling;
    var extra = list.querySelectorAll("[data-pp-extra]");
    var words = button.textContent;
    button.hidden = false;
    button.addEventListener("click", function () {
      var open = button.getAttribute("aria-expanded") !== "true";
      Array.prototype.forEach.call(extra, function (li) { li.hidden = !open; });
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.textContent = open ? "Show Fewer" : words;
    });
  });

  var box = document.querySelector("[data-pp-directory]");
  if (!box) return;
  var root = document;

  var tool = root.querySelector("[data-pp-tool]");
  var list = root.querySelector("#people-list");
  var field = root.querySelector("#pp-q");
  var searchBlock = root.querySelector(".pp-search");
  var controls = root.querySelector("[data-pp-controls]");
  var countText = root.querySelector("[data-pp-count-text]");
  var sortSelect = root.querySelector("#pp-sort");
  var sizeSelect = root.querySelector("#pp-size");
  var pager = root.querySelector("[data-pp-pager]");
  var emptyBox = root.querySelector("[data-pp-empty]");
  var emptyWords = root.querySelector("[data-pp-empty-words]");
  var chipsBox = root.querySelector("[data-pp-chips]");
  var az = root.querySelector("[data-pp-az]");
  var moreToggle = root.querySelector(".pp-more-toggle");
  var morePanel = root.querySelector("#pp-more-filters");

  var FACETS = ["college", "department", "rank", "category", "area", "center"];
  var FACET_WORDS = { college: "College", department: "Department", rank: "Academic Rank", category: "Staff Category", area: "Research Area", center: "Research Center" };
  var AREA_SHOWN = 120;
  var SIZES = "(max-width: 47.99rem) 7rem, (max-width: 74.99rem) 24vw, 320px";
  var phone = window.matchMedia("(max-width: 47.99rem)");
  var state, panels = {}, items = [], U = {}, R = [], T = [], A = [], IMG = "", findText = "";
  var untouched = true;           // the page still shows its own first page of cards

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
    var s = String(text || "").toLowerCase().normalize("NFD").replace(/[̀-ًͯ-ٟ]/g, "");
    s = s.replace(/[’'`´]/g, "").replace(/[-_.,/()&:;]+/g, " ").replace(/\s+/g, " ").trim();
    VARIANTS.forEach(function (v) { s = s.replace(v[0], v[1]); });
    return s;
  }
  function esc(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function csv(v) { return v ? v.split(",").map(function (x) { return x.trim(); }).filter(Boolean) : []; }

  fetch(box.getAttribute("data-pp-index"), { credentials: "same-origin" })
    .then(function (response) { if (!response.ok) throw new Error(response.status); return response.json(); })
    .then(start)
    .catch(function () { /* the letters stay links to the letter pages, and the first page stays */ });

  function start(data) {
    U = data.units; R = data.ranks; T = data.types; A = data.areas; IMG = data.img;
    var areaSlugs = A.map(function (a) { return a[0]; });
    items = data.people.map(function (row, n) {
      var lin = {};
      row[6].forEach(function (u) { while (u && !lin[u]) { lin[u] = 1; u = U[u] ? U[u][2] : ""; } });
      var college = [], department = [], center = [], unit = [], names = [];
      Object.keys(lin).forEach(function (u) {
        if (!U[u]) return;
        var kind = U[u][0];
        if (kind === "college") college.push(u); else if (kind === "department") department.push(u);
        else if (kind === "center") center.push(u);
        unit.push(u);
        names.push(U[u][1]);
      });
      var areaWords = row[7].map(function (i) { return A[i][1]; });
      var rank = row[4] >= 0 ? R[row[4]] : null, type = T[row[5]];
      var words = norm([row[1], row[12], rank ? rank[1] : "", type[1]].concat(names, areaWords, [row[13]]).join(" "));
      return {
        n: n, row: row, college: college, department: department, center: center, unit: unit,
        rank: rank ? [rank[0]] : [], category: [type[0]], area: row[7].map(function (i) { return areaSlugs[i]; }),
        letter: row[14], words: words, squashed: words.replace(/ /g, ""), ar: row[13]
      };
    });
    buildOptions();
    state = readAddress();
    field.value = state.q;
    searchBlock.hidden = false;
    controls.hidden = false;
    Array.prototype.forEach.call(root.querySelectorAll("[data-pp-facet]"), function (b) { b.hidden = false; });
    if (moreToggle) moreToggle.hidden = false;
    wire();
    untouched = isDefault();
    render();
  }

  function blank() {
    var s = { q: "", letter: "", sort: "az", size: 24, page: 1 };
    FACETS.forEach(function (f) { s[f] = []; });
    s.unit = [];
    return s;
  }
  function isDefault() {
    if (state.q || state.letter || state.sort !== "az" || state.size !== 24 || state.page !== 1 || state.unit.length) return false;
    return FACETS.every(function (f) { return !state[f].length; });
  }
  function readAddress() {
    var p = new URLSearchParams(window.location.search), s = blank();
    s.q = p.get("q") || "";
    s.letter = (p.get("letter") || "").toLowerCase().slice(0, 1);
    FACETS.forEach(function (f) { s[f] = csv(p.get(f)); });
    if (!s.category.length && p.get("type")) s.category = csv(p.get("type"));
    csv(p.get("unit")).forEach(function (u) {
      var kind = U[u] && U[u][0];
      if (kind && s[kind] && FACETS.indexOf(kind) >= 0) { if (s[kind].indexOf(u) < 0) s[kind].push(u); }
      else s.unit.push(u);
    });
    s.sort = p.get("sort") === "za" ? "za" : "az";
    var size = parseInt(p.get("size"), 10);
    s.size = size === 12 || size === 48 ? size : 24;
    s.page = Math.max(1, parseInt(p.get("page"), 10) || 1);
    return s;
  }
  function writeAddress(push) {
    var p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.letter) p.set("letter", state.letter);
    FACETS.forEach(function (f) { if (state[f].length) p.set(f, state[f].join(",")); });
    if (state.unit.length) p.set("unit", state.unit.join(","));
    if (state.sort !== "az") p.set("sort", state.sort);
    if (state.size !== 24) p.set("size", state.size);
    if (state.page > 1) p.set("page", state.page);
    var q = p.toString().replace(/%2C/g, ",");
    var url = window.location.pathname + (q ? "?" + q : "") + window.location.hash;
    if (url !== window.location.pathname + window.location.search + window.location.hash) {
      history[push ? "pushState" : "replaceState"](null, "", url);
    }
  }

  var tokens = [];
  function textOk(it) {
    if (!tokens.length) return true;
    var ok = tokens.every(function (t) { return it.words.indexOf(t) >= 0 || it.squashed.indexOf(t) >= 0; });
    return ok || (state.q.length > 1 && it.ar && it.ar.indexOf(state.q.trim()) >= 0);
  }
  function fails(it) {
    var key = null;
    function miss(k) { if (key === null) { key = k; return true; } key = false; return false; }
    if (state.letter && it.letter !== state.letter && !miss("letter")) return key;
    if ((!textOk(it) || (state.unit.length && !state.unit.some(function (u) { return it.unit.indexOf(u) >= 0; }))) && !miss("other")) return key;
    for (var i = 0; i < FACETS.length; i++) {
      var f = FACETS[i];
      if (state[f].length && !state[f].some(function (v) { return it[f].indexOf(v) >= 0; }) && !miss(f)) return key;
    }
    return key;
  }

  function option(f, value, words, extra) {
    var label = document.createElement("label");
    label.className = "pp-opt";
    var input = document.createElement("input");
    input.type = "checkbox";
    input.value = value;
    if (extra) input.setAttribute("data-college", extra);
    var span = document.createElement("span");
    span.className = "pp-opt__label";
    span.textContent = words;
    var count = document.createElement("span");
    count.className = "pp-opt__count";
    count.setAttribute("data-pp-count", "");
    count.textContent = "0";
    label.appendChild(input);
    label.appendChild(span);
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
      var b = root.querySelector('[data-pp-facet="' + f + '"]');
      if (!b) return;
      var p = { box: b, button: b.querySelector(".pp-facet__button"), panel: b.querySelector(".pp-facet__panel"),
                options: b.querySelector(".pp-facet__options"), count: b.querySelector("[data-pp-facet-count]"),
                none: b.querySelector("[data-pp-none]"), find: b.querySelector("[data-pp-find]"), inputs: [] };
      panels[f] = p;
      if (lists[f]) {
        var frag = document.createDocumentFragment();
        lists[f].forEach(function (o) { frag.appendChild(option(f, o[0], o[1], o[2])); });
        p.options.appendChild(frag);
        p.inputs = Array.prototype.slice.call(p.options.querySelectorAll("input"));
      }
      p.button.addEventListener("click", function () { toggle(f); });
      b.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !p.panel.hidden) { toggle(f, false); p.button.focus(); event.stopPropagation(); }
      });
      if (p.find) p.find.addEventListener("input", function () { findText = norm(p.find.value); refreshOptions("area", lastCounts.area); });
    });
  }
  function toggle(f, open) {
    Object.keys(panels).forEach(function (g) {
      var p = panels[g], want = g === f ? (open === undefined ? p.panel.hidden : open) : false;
      p.panel.hidden = !want;
      p.button.setAttribute("aria-expanded", want ? "true" : "false");
      p.box.classList.toggle("is-open", want);
    });
  }
  document.addEventListener("click", function (event) { if (!event.target.closest(".pp-facet")) toggle(null, false); });
  document.addEventListener("focusin", function (event) { if (!event.target.closest(".pp-facet")) toggle(null, false); });
  function setMore(open) {
    morePanel.hidden = !open;
    moreToggle.setAttribute("aria-expanded", open ? "true" : "false");
    moreToggle.classList.toggle("is-open", open);
  }

  var lastCounts = {};
  function refreshOptions(f, counts) {
    var p = panels[f];
    if (!p) return;
    counts = counts || {};
    if (f === "area") {
      var chosen = state.area.slice(), pool = [];
      A.forEach(function (a, i) { if (chosen.indexOf(a[0]) < 0 && (counts[a[0]] || 0) > 0) pool.push(i); });
      if (findText) pool = pool.filter(function (i) { return norm(A[i][1]).indexOf(findText) >= 0; });
      pool.sort(function (a, b) { return (counts[A[b][0]] || 0) - (counts[A[a][0]] || 0) || (A[a][1] < A[b][1] ? -1 : 1); });
      var more = pool.length > AREA_SHOWN;
      pool = pool.slice(0, AREA_SHOWN);
      var byslug = {};
      A.forEach(function (a) { byslug[a[0]] = a[1]; });
      var frag = document.createDocumentFragment();
      chosen.concat(pool.map(function (i) { return A[i][0]; })).forEach(function (s) {
        var label = option("area", s, byslug[s] || s, "");
        label.querySelector("input").checked = chosen.indexOf(s) >= 0;
        label.querySelector("[data-pp-count]").textContent = counts[s] || 0;
        frag.appendChild(label);
      });
      p.options.textContent = "";
      p.options.appendChild(frag);
      p.inputs = Array.prototype.slice.call(p.options.querySelectorAll("input"));
      if (p.none) p.none.hidden = chosen.length + pool.length > 0;
      if (more && !findText) {
        var note = document.createElement("p");
        note.className = "pp-facet__none";
        note.textContent = "Type to find more.";
        p.options.appendChild(note);
      }
    } else {
      var shown = 0;
      p.inputs.forEach(function (input) {
        var label = input.parentNode, n = counts[input.value] || 0;
        label.querySelector("[data-pp-count]").textContent = n;
        input.checked = state[f].indexOf(input.value) >= 0;
        var hide = false;
        if (f === "department" && state.college.length) hide = state.college.indexOf(input.getAttribute("data-college")) < 0 && !input.checked;
        label.hidden = hide;
        label.classList.toggle("is-empty", n === 0 && !input.checked);
        if (!hide) shown++;
      });
      if (p.none) p.none.hidden = shown > 0;
    }
    p.count.textContent = state[f].length ? state[f].length : "";
    p.button.classList.toggle("is-on", state[f].length > 0);
    p.count.hidden = !state[f].length;
  }

  var letters = az ? Array.prototype.slice.call(az.querySelectorAll("[data-pp-letter]")) : [];
  function refreshLetters(have) {
    letters.forEach(function (b) {
      var x = b.getAttribute("data-pp-letter");
      var current = x === state.letter;
      if (current) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      if (x) {
        var on = have[x] || current;
        if (on) b.removeAttribute("aria-disabled"); else b.setAttribute("aria-disabled", "true");
      }
    });
  }
  function wireLetters() {
    letters.forEach(function (b) {
      b.addEventListener("click", function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
        event.preventDefault();
        if (b.getAttribute("aria-disabled") === "true") return;
        state.letter = b.getAttribute("data-pp-letter");
        state.page = 1;
        render("push");
      });
    });
  }

  function label(f, value) {
    if (f === "area") { for (var i = 0; i < A.length; i++) if (A[i][0] === value) return A[i][1]; }
    var p = panels[f], input = p && p.inputs.filter(function (i) { return i.value === value; })[0];
    if (input) return input.parentNode.querySelector(".pp-opt__label").textContent;
    return U[value] ? U[value][1] : value;
  }
  function chips() {
    chipsBox.textContent = "";
    var any = false;
    function chip(words, remove) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pp-chip";
      var span = document.createElement("span");
      span.className = "visually-hidden";
      span.textContent = "Remove ";
      b.appendChild(span);
      b.appendChild(document.createTextNode(words));
      b.addEventListener("click", function () { remove(); state.page = 1; render("push"); });
      chipsBox.appendChild(b);
      any = true;
    }
    FACETS.forEach(function (f) {
      state[f].forEach(function (v) {
        chip(FACET_WORDS[f] + ": " + label(f, v), function () { state[f].splice(state[f].indexOf(v), 1); });
      });
    });
    state.unit.forEach(function (u) { chip("Unit: " + (U[u] ? U[u][1] : u), function () { state.unit.splice(state.unit.indexOf(u), 1); }); });
    if (state.letter) chip("Family Name: " + state.letter.toUpperCase(), function () { state.letter = ""; });
    if (any) {
      var clear = document.createElement("button");
      clear.type = "button";
      clear.className = "pp-clearall";
      clear.setAttribute("data-pp-clear", "");
      clear.textContent = "Clear All";
      clear.addEventListener("click", clearAll);
      chipsBox.appendChild(clear);
    }
    chipsBox.hidden = !any;
  }
  function clearAll() {
    var keep = { sort: state.sort, size: state.size };
    state = blank();
    state.sort = keep.sort;
    state.size = keep.size;
    field.value = "";
    findText = "";
    if (panels.area && panels.area.find) panels.area.find.value = "";
    render("push");
    field.focus();
  }

  function pages(total) {
    var count = Math.max(1, Math.ceil(total / state.size));
    pager.hidden = count <= 1;
    if (count <= 1) { pager.textContent = ""; return; }
    var current = state.page, narrow = phone.matches, numbers = [];
    for (var n = 1; n <= count; n++) {
      var near = narrow ? n === current : Math.abs(n - current) <= 1 || (current <= 3 && n <= 4) || (current >= count - 2 && n >= count - 3);
      if (count <= 5 || n === 1 || n === count || near) numbers.push(n);
    }
    var ul = document.createElement("ul");
    function add(el) { var li = document.createElement("li"); li.appendChild(el); ul.appendChild(li); }
    function button(words, to, aria, cls) {
      var b = document.createElement("button");
      b.type = "button";
      if (cls) {
        var w = document.createElement("span");
        w.className = "cs-pager__word";
        w.textContent = words;
        b.appendChild(w);
        b.className = cls;
      } else b.textContent = words;
      b.setAttribute("aria-label", aria);
      if (to === current && !cls) b.setAttribute("aria-current", "page");
      if (to < 1 || to > count) b.disabled = true;
      else b.addEventListener("click", function () { go(to); });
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
    pager.textContent = "";
    pager.appendChild(ul);
  }
  function go(n) {
    state.page = n;
    render("push");
    var first = list.querySelector("a");
    if (first) first.focus({ preventScroll: true });
    root.querySelector(".pp-status").scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function card(it) {
    var row = it.row, slug = row[0], face;
    if (row[8]) {
      var stem = row[8] === "=" ? "content/people/" + slug : row[8], w = row[9].split(",");
      var avif = w.map(function (x) { return IMG + stem + "-" + x + ".avif " + x + "w"; }).join(", ");
      var webp = w.map(function (x) { return IMG + stem + "-" + x + ".webp " + x + "w"; }).join(", ");
      face = '<span class="pp-face"><picture><source type="image/avif" srcset="' + esc(avif) + '" sizes="' + SIZES + '"><img src="' + esc(IMG + stem + "-" + w[0] + ".webp") +
        '" srcset="' + esc(webp) + '" sizes="' + SIZES + '" width="' + w[0] + '" height="' + w[0] + '" alt="" loading="lazy" decoding="async"></picture></span>';
    } else face = '<span class="pp-face pp-face--wait"><span class="pp-face__initials">' + esc(row[15]) + "</span></span>";
    var name = (row[2] ? row[2] + " " : "") + row[1];
    var dept = row[11] && U[row[11]] ? U[row[11]][3] : "";
    var areas = row[7].slice(0, 3).map(function (i) { return A[i][1]; }).join(", ");
    return '<li class="pp-card"><div class="pp-card__media">' + face + "</div>" +
      '<h3 class="pp-card__name"><a href="../../discover/people/' + esc(slug) + '.html">' + esc(name) + "</a></h3>" +
      '<p class="pp-card__rank">' + esc(row[3]) + "</p>" + '<p class="pp-card__dept">' + esc(dept) + "</p>" +
      '<p class="pp-card__areas">' + esc(areas) + "</p>" + '<p class="pp-card__mail">' + esc(row[10]).replace("@", "@<wbr>") + "</p></li>";
  }

  function render(how) {
    tokens = norm(state.q).split(" ").filter(Boolean);
    var found = [], counts = {}, have = {};
    FACETS.forEach(function (f) { counts[f] = {}; });
    items.forEach(function (it) {
      var miss = fails(it);
      if (miss === null) found.push(it);
      if (miss === null || miss === "letter") have[it.letter] = true;
      FACETS.forEach(function (f) {
        if (miss === null || miss === f) it[f].forEach(function (v) { counts[f][v] = (counts[f][v] || 0) + 1; });
      });
    });
    if (state.sort === "za") found.reverse();
    var pageCount = Math.max(1, Math.ceil(found.length / state.size));
    if (state.page > pageCount) state.page = pageCount;
    var from = (state.page - 1) * state.size;
    var total = found.length;
    if (!(untouched && isDefault())) {            // the page's own first page stays while the view is the default
      list.innerHTML = found.slice(from, from + state.size).map(card).join("");
      untouched = false;
    }
    countText.textContent = total.toLocaleString("en-US") + (total === 1 ? " person found" : " people found");
    emptyBox.hidden = total > 0;
    list.hidden = total === 0;
    if (!total) {
      var bits = [];
      if (state.q) bits.push("“" + state.q + "”");
      FACETS.forEach(function (f) { if (state[f].length) bits.push(FACET_WORDS[f] + ": " + state[f].map(function (v) { return label(f, v); }).join(", ")); });
      if (state.letter) bits.push("Family Name: " + state.letter.toUpperCase());
      state.unit.forEach(function (u) { bits.push("Unit: " + (U[u] ? U[u][1] : u)); });
      emptyWords.textContent = "No one matches " + (bits.length ? bits.join("; ") : "these filters") + ".";
    }
    lastCounts = counts;
    FACETS.forEach(function (f) { refreshOptions(f, counts[f]); });
    refreshLetters(have);
    chips();
    sortSelect.value = state.sort;
    sizeSelect.value = String(state.size);
    pages(total);
    if (moreToggle && state.center.length && morePanel.hidden) setMore(true);
    if (how) writeAddress(how === "push");
  }

  function wire() {
    wireLetters();
    Array.prototype.forEach.call(root.querySelectorAll("[data-pp-clear]"), function (b) { b.addEventListener("click", clearAll); });
    if (moreToggle && morePanel) moreToggle.addEventListener("click", function () { setMore(morePanel.hidden); });
    field.addEventListener("input", function () { state.q = field.value.trim(); state.page = 1; render("replace"); });
    field.addEventListener("keydown", function (e) { if (e.key === "Enter") e.preventDefault(); });
    sortSelect.addEventListener("change", function () { state.sort = sortSelect.value; state.page = 1; render("push"); });
    sizeSelect.addEventListener("change", function () { state.size = parseInt(sizeSelect.value, 10); state.page = 1; render("push"); });
    window.addEventListener("popstate", function () { state = readAddress(); field.value = state.q; untouched = false; render(); });
    if (phone.addEventListener) phone.addEventListener("change", function () { render(); });
  }
})();
