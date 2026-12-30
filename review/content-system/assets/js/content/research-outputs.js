(function () {
  "use strict";

  var bar = document.querySelector("[data-ro]");
  var one = document.querySelector("[data-ro-record]");
  if (!bar && !one) return;
  var base = bar ? bar.getAttribute("data-ro") : one.getAttribute("data-ro-record");
  var cache = {}, head = null;
  var RANK = { center: 0, department: 1, college: 2, unit: 3 };
  var OWN_VIEW = { project: "View Project", prototype: "View Prototype", patent: "View Patent", prize: "View Prize" };
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function slice(x) { return Array.prototype.slice.call(x); }
  function esc(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var NOT_WORD;
  try { NOT_WORD = new RegExp("[^\\p{L}\\p{N}]+", "gu"); } catch (e) { NOT_WORD = /[^a-z0-9]+/g; }
  var RTL = /[\u0590-\u08ff\ufb1d-\ufefc]/;               // Arabic or Hebrew letters: the text runs from the right
  function rtl(text) { return RTL.test(text || "") ? ' dir="auto" lang="ar"' : ""; }
  function fold(text) {
    return String(text || "").normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "").toLowerCase().replace(NOT_WORD, " ").trim();
  }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ","); }
  function load(name) {
    if (!cache[name]) {
      cache[name] = fetch(base + name, { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error(name + ": " + r.status);
        return r.json();
      });
      cache[name].catch(function () { delete cache[name]; });
    }
    return cache[name];
  }
  function unitAt(id) {
    for (var i = 0; i < head.units.length; i++) if (head.units[i][0] === id) return i;
    return -1;
  }
  function unitsShown(places) {
    return (places || []).map(function (i, n) { return { u: head.units[i], n: n }; }).sort(function (a, b) {
      return (RANK[a.u[3]] - RANK[b.u[3]]) || ((a.u[4] ? 0 : 1) - (b.u[4] ? 0 : 1)) || (a.n - b.n);
    }).slice(0, 2).map(function (x) { return x.u; });
  }


  function setupList() {
    var list = document.getElementById(bar.getAttribute("data-ro-list"));
    var per = parseInt(bar.getAttribute("data-page"), 10) || 10;
    var pager = document.querySelector("[data-ro-pager]");
    var field = bar.querySelector('input[name="q"]');
    var selects = {};
    ["kind", "unit", "year"].forEach(function (k) { selects[k] = bar.querySelector('select[name="' + k + '"]'); });
    var box = bar.querySelector("[data-rs-chosen]"), chips = box && box.querySelector("ul");
    var count = bar.querySelector("[data-ro-count]");
    var empty = document.querySelector("[data-ro-empty]");
    var wait = document.querySelector("[data-ro-wait]");
    var clears = slice(document.querySelectorAll("[data-ro-clear]"));
    var NAMES = ["q", "kind", "unit", "year", "person", "item"];
    var state = { q: "", kind: "", unit: "", year: "", person: "", item: "", page: 1 };
    var token = 0, personName = "", whole = null, merged = {}, drawn = false, typing = 0, shownLabel = "";
    var middleQuery = window.matchMedia ? window.matchMedia("(min-width: 48rem)") : null;

    function filtered(s) { return NAMES.some(function (k) { return !!s[k]; }); }

    function read() {
      var p = new URLSearchParams(window.location.search);
      NAMES.forEach(function (k) { state[k] = (p.get(k) || "").trim(); });
      state.page = Math.max(1, parseInt(p.get("page"), 10) || 1);
      field.value = state.q;
      Object.keys(selects).forEach(function (k) { if (selects[k]) selects[k].value = state[k]; });
    }

    function keep(push) {
      var p = new URLSearchParams();
      NAMES.forEach(function (k) { if (state[k]) p.set(k, state[k]); });
      if (state.page > 1) p.set("page", state.page);
      var query = p.toString();
      var url = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
      if (url === window.location.pathname + window.location.search + window.location.hash) return;
      window.history[push ? "pushState" : "replaceState"](null, "", url);
    }

    function kindSet(code) {
      if (!code) return null;
      var set = {}, any = false;
      head.kinds.forEach(function (k, i) {
        if (k[0] === code || (code === "publication" && head.publications.indexOf(k[0]) !== -1)) { set[i] = true; any = true; }
      });
      return any ? set : {};
    }

    function textOf(row) {
      if (row._t === undefined) {
        var units = (row[5] || []).map(function (i) { return head.units[i][1] + " " + head.units[i][2]; }).join(" ");
        row._t = fold([row[3], row[4], row[6] || "", row[8] || "", row[10] || head.kinds[row[1]][1], row[2] || "", units].join(" "));
      }
      return row._t;
    }

    function gather(s) {
      var kinds = kindSet(s.kind), year = parseInt(s.year, 10) || 0, words = fold(s.q).split(" ").filter(Boolean);
      var none = { total: 0, rows: [] };
      var unit = s.unit ? unitAt(s.unit) : -1, places = null;
      if (unit !== -1) {
        places = {};
        places[unit] = true;
        head.units[unit][6].forEach(function (id) { var i = unitAt(id); if (i !== -1) places[i] = true; });
      }
      function fits(row, inUnit) {
        if (kinds && !kinds[row[1]]) return false;
        if (year && row[2] !== year) return false;
        if (inUnit && !(row[5] || []).some(function (i) { return places[i]; })) return false;
        if (words.length) {
          var t = textOf(row);
          for (var i = 0; i < words.length; i++) if (t.indexOf(words[i]) === -1) return false;
        }
        return true;
      }
      function paged(rows, inUnit) {
        var kept = kinds || year || words.length || inUnit ? rows.filter(function (r) { return fits(r, inUnit); }) : rows;
        return { total: kept.length, rows: kept.slice((s.page - 1) * per, s.page * per) };
      }
      if (s.item) {
        return load("c.json").then(function (d) { var r = d.rows[s.item]; return r ? { total: 1, rows: [r] } : none; });
      }
      if (s.unit && unit === -1) return Promise.resolve(none);
      if (s.person) {
        return load("p-" + encodeURIComponent(s.person) + ".json").then(function (d) {
          personName = d.name || "";
          return paged(d.rows, unit !== -1);
        }, function () { personName = ""; return none; });
      }
      if (unit !== -1) {
        var u = head.units[unit];
        var files = (u[7] ? ["u-" + u[0] + ".json"] : []).concat(u[6].filter(function (id) { var i = unitAt(id); return i !== -1 && head.units[i][7]; })
          .map(function (id) { return "u-" + id + ".json"; }));
        if (!files.length) return Promise.resolve(none);
        return Promise.all(files.map(load)).then(function (all) {
          if (all.length === 1) return paged(all[0].rows, false);
          if (!merged[u[0]]) {                             // a college: its departments' rows, each once, the newest first
            var seen = {}, rows = [];
            all.forEach(function (d) { d.rows.forEach(function (r) { if (!seen[r[0]]) { seen[r[0]] = true; rows.push(r); } }); });
            rows.sort(function (a, b) {                   // within a year, Pure's newest record first
              return ((b[2] || -1) - (a[2] || -1)) || (typeof a[0] === "number" && typeof b[0] === "number" ? b[0] - a[0] : 0);
            });
            merged[u[0]] = rows;
          }
          return paged(merged[u[0]], false);
        });
      }
      var shards = head.shards;
      if (words.length) {                                  // words over everything: every file of years, once
        if (!whole) {
          whole = Promise.all(shards.map(function (sh) { return load(sh[0]); })).then(function (all) {
            var rows = [];
            all.forEach(function (d) { for (var i = 0; i < d.rows.length; i++) rows.push(d.rows[i]); });
            return rows;
          });
          whole.catch(function () { whole = null; });
        }
        return whole.then(function (rows) { return paged(rows, false); });
      }
      if (year) {
        var at = -1;
        shards.forEach(function (sh, i) { if (sh[1].indexOf(year) !== -1) at = i; });
        return at === -1 ? Promise.resolve(none) : load(shards[at][0]).then(function (d) { return paged(d.rows, false); });
      }
      var counts = shards.map(function (sh) {
        if (!kinds) return sh[2];
        var n = 0;
        sh[3].forEach(function (c, k) { if (kinds[k]) n += c; });
        return n;
      });
      var total = counts.reduce(function (a, b) { return a + b; }, 0);
      var from = (s.page - 1) * per, to = from + per, need = [], offset = 0, first = -1;
      counts.forEach(function (c, i) {
        if (c && offset < to && offset + c > from) { if (first === -1) first = offset; need.push(i); }
        offset += c;
      });
      if (!need.length) return Promise.resolve({ total: total, rows: [] });
      return Promise.all(need.map(function (i) { return load(shards[i][0]); })).then(function (all) {
        var rows = [];
        all.forEach(function (d) { rows = rows.concat(kinds ? d.rows.filter(function (r) { return kinds[r[1]]; }) : d.rows); });
        return { total: total, rows: rows.slice(from - first, to - first) };
      });
    }

    function rowHtml(row) {
      var kind = head.kinds[row[1]], label = row[10] || kind[1];
      var facts = '<span class="cs-label">' + esc(label) + "</span>" + (row[9] ? "<span>" + esc(row[9]) + "</span>" : "") +
        (row[2] ? "<span>" + row[2] + "</span>" : "");
      unitsShown(row[5]).forEach(function (u) {
        facts += "<span>" + (u[4] ? '<a href="' + esc(u[4]) + '">' + esc(u[1]) + "</a>" : esc(u[1])) + "</span>";
      });
      var href = row[7] || (head.record + "?id=" + row[0]);
      var view = row[7] ? (OWN_VIEW[kind[0]] || "View Publication") : (kind[0] === "patent" ? "View Patent" : "View Publication");
      return '<li class="center-entry" data-ro-item="' + esc(row[0]) + '"><p class="cs-facts">' + facts + "</p>" +
        '<h3 class="center-entry__title"' + rtl(row[3]) + ">" + esc(row[3]) + "</h3>" +
        (row[4] ? '<p class="center-entry__meta">' + esc(row[4]) + "</p>" : "") +
        (row[6] ? '<p class="center-entry__meta center-entry__in"' + rtl(row[6]) + ">" + esc(row[6]) + "</p>" : "") +
        '<p class="center-entry__link"><a href="' + esc(href) + '">' + view + '<span class="visually-hidden">: ' + esc(row[3]) + "</span></a></p></li>";
    }

    function drawPager(pages, current) {
      if (!pager) return;
      pager.hidden = pages <= 1;
      var narrow = !!(middleQuery && !middleQuery.matches);
      var key = current + "/" + pages + (narrow ? "n" : "");
      if (pager._key === key) return;
      pager._key = key;
      var numbers = [];
      for (var n = 1; n <= pages; n++) {
        var near = narrow ? n === current : Math.abs(n - current) <= 1 || (current <= 3 && n <= 4) || (current >= pages - 2 && n >= pages - 3);
        if (pages <= 5 || n === 1 || n === pages || near) numbers.push(n);
      }
      numbers = numbers.reduce(function (all, k) {
        if (all.length && k - all[all.length - 1] === 2) all.push(k - 1);
        all.push(k);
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
      numbers.forEach(function (k, i) {
        if (i && k - numbers[i - 1] > 1) {
          var gap = document.createElement("span");
          gap.className = "cs-pager__gap";
          gap.setAttribute("aria-hidden", "true");
          gap.textContent = "\u2026";
          add(gap);
        }
        add(button(num(k), k, "Page " + num(k), ""));      // the label holds the number as it is shown ("Page 5,082")
      });
      add(button("Next", current + 1, "Next page", "cs-pager__step cs-pager__step--next"));
      pager.textContent = "";
      pager.appendChild(ul);
    }

    function go(n) {
      state.page = n;
      render({ push: true });
      var title = document.getElementById(pager.getAttribute("data-cs-focus") || "");
      if (!title) return;
      if (!title.hasAttribute("tabindex")) title.setAttribute("tabindex", "-1");
      title.setAttribute("data-cs-focused", "");
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: "start", behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }

    function wordsOf(name, value) {
      if (name === "unit") { var i = unitAt(value); return i === -1 ? value : head.units[i][1]; }
      if (name === "person") return personName || value;
      if (name === "item") return shownLabel ? "This " + shownLabel.toLowerCase() + " only" : "One record only";
      var option = selects[name] && slice(selects[name].options).filter(function (o) { return o.value === value; })[0];
      return option ? option.textContent.trim() : value;
    }
    function drawChosen(s) {
      if (!box) return;
      var names = ["unit", "person", "kind", "year", "item"].filter(function (n) { return s[n]; });
      box.hidden = !names.length;
      chips.textContent = "";
      names.forEach(function (name, i) {
        var li = document.createElement("li"), b = document.createElement("button"), said = document.createElement("span");
        b.type = "button";
        b.className = "rs-chip";
        b.textContent = wordsOf(name, s[name]);
        said.className = "visually-hidden";
        said.textContent = ", remove this filter";
        b.appendChild(said);
        b.addEventListener("click", function () {
          state[name] = "";
          state.page = 1;
          if (selects[name]) selects[name].value = "";
          render({ push: true });
          var all = chips.querySelectorAll(".rs-chip");
          (all[i] || all[i - 1] || field).focus();
        });
        li.appendChild(b);
        chips.appendChild(li);
      });
    }

    function render(options) {
      options = options || {};
      var mine = ++token, s = {};
      Object.keys(state).forEach(function (k) { s[k] = state[k]; });
      if (!drawn && !filtered(s) && s.page === 1) {         // the page as it came: its ten rows are the list's first
        drawn = true;
        drawPager(Math.ceil(head.total / per), 1);
        return;
      }
      drawn = true;
      list.setAttribute("aria-busy", "true");
      var slow = window.setTimeout(function () { if (mine === token && wait) wait.hidden = false; }, 350);
      gather(s).then(function (found) {
        window.clearTimeout(slow);
        if (mine !== token) return;
        var pages = Math.max(1, Math.ceil(found.total / per));
        if (s.page > pages) { state.page = pages; render(options); return; }
        if (wait) wait.hidden = true;
        list.innerHTML = found.rows.map(rowHtml).join("\n");
        list.hidden = !found.rows.length;
        if (empty) empty.hidden = !!found.rows.length;
        var label = list.querySelector(".cs-label");
        shownLabel = label ? label.textContent : "";
        if (count) count.textContent = num(found.total) + (found.total === 1 ? " result" : " results") + (pages > 1 ? ", page " + s.page + " of " + num(pages) : "");
        drawPager(pages, s.page);
        drawChosen(s);
        clears.forEach(function (c) { c.hidden = !filtered(s); });
        list.removeAttribute("aria-busy");
        if (!options.quiet) keep(options.push);
      }, function () {
        window.clearTimeout(slow);
        if (mine !== token) return;
        if (wait) { wait.hidden = false; wait.textContent = "The records could not be read. Check the connection and try again."; }
        list.removeAttribute("aria-busy");
      });
    }

    function changed() { state.item = ""; state.page = 1; render({}); }

    field.addEventListener("input", function () {
      window.clearTimeout(typing);
      typing = window.setTimeout(function () { state.q = field.value.trim(); changed(); }, 280);
    });
    field.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      e.preventDefault();
      window.clearTimeout(typing);
      state.q = field.value.trim();
      changed();
    });
    Object.keys(selects).forEach(function (k) {
      if (selects[k]) selects[k].addEventListener("change", function () { state[k] = selects[k].value; changed(); });
    });
    clears.forEach(function (c) {
      c.addEventListener("click", function () {
        NAMES.forEach(function (k) { state[k] = ""; });
        state.page = 1;
        field.value = "";
        Object.keys(selects).forEach(function (k) { if (selects[k]) selects[k].value = ""; });
        render({ push: true });
        field.focus();
      });
    });
    var toggle = bar.querySelector("[data-rs-toggle]");
    var filters = toggle && document.getElementById(toggle.getAttribute("aria-controls"));
    if (filters) toggle.addEventListener("click", function () {
      filters.hidden = !filters.hidden;
      toggle.setAttribute("aria-expanded", String(!filters.hidden));
    });
    var goButton = bar.querySelector("[data-rs-go]");
    if (goButton) goButton.addEventListener("click", function () {
      if (!field.value.trim()) { field.focus(); return; }
      window.clearTimeout(typing);
      state.q = field.value.trim();
      changed();
      var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      bar.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    });
    window.addEventListener("popstate", function () { read(); render({ quiet: true }); });
    if (middleQuery) {
      var again = function () { if (pager) { pager._key = ""; render({ quiet: true }); } };
      if (middleQuery.addEventListener) middleQuery.addEventListener("change", again);
    }

    load("head.json").then(function (d) {
      head = d;
      bar.hidden = false;
      read();
      render({ quiet: true });
    }, function () { /* without the data the page keeps its ten rows and the way to each center */ });
  }


  function dateWords(d) {
    var m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(d || "");
    if (!m) return "";
    if (!m[2]) return m[1];
    var month = MONTHS[parseInt(m[2], 10) - 1] || "";
    return m[3] ? month + " " + parseInt(m[3], 10) + ", " + m[1] : month + " " + m[1];
  }

  function setupRecord() {
    var title = one.querySelector("[data-ro-title]"), body = one.querySelector("[data-ro-body]");
    var back = one.querySelector(".rs-back"), home = back && back.querySelector("a");
    var id = new URLSearchParams(window.location.search).get("id") || "";

    function fail(words) {
      title.textContent = "Record Not Found";
      body.innerHTML = "<p>" + esc(words) + "</p>";
      one.removeAttribute("aria-busy");
    }
    if (!/^\d{1,12}$/.test(id)) { fail("This address does not name a record. The whole list is on All Research."); return; }

    load("head.json").then(function (d) {
      head = d;
      var k = String(parseInt(id, 10) % head.chunks);
      while (k.length < 3) k = "0" + k;
      return load("d-" + k + ".json");
    }).then(function (d) {
      var x = d.items[id];
      if (!x) { fail("This record is not in the list any more. The whole list is on All Research."); return; }
      var directory = home ? home.getAttribute("href") : "index.html";
      var rows = [["Type", esc(x.l)]];
      if (x.x) rows.push(["Status", esc(x.x)]);
      var names = (x.a || []).map(function (a) {
        return a[1] ? '<a href="' + esc(head.people + a[1] + ".html") + '">' + esc(a[0]) + "</a>" : esc(a[0]);
      });
      if (names.length) rows.push([head.kinds[x.k][0] === "patent" ? "Inventors" : "Authors", names.join(", ") + (x.m ? " and " + num(x.m) + " more" : "")]);
      if (x.i) {
        var parts = [esc(x.i)];
        if (x.v) parts.push("Volume " + esc(x.v));
        if (x.s) parts.push("Issue " + esc(x.s));
        if (x.p) parts.push((/^\d+\s*[-\u2013]\s*\d+$/.test(x.p) ? "Pages " : /^\d+$/.test(x.p) ? "Page " : "") + esc(x.p));
        rows.push(["Published In", parts.join(", ")]);
      }
      if (x.b) rows.push(["Publisher", esc(x.b)]);
      if (x.f) rows.push(["Patent Number", esc(x.f)]);
      var when = dateWords(x.d) || (x.y ? String(x.y) : "");
      if (when) rows.push(["Date", when]);
      if (x.e) rows.push(["Access", "Open Access"]);
      var units = (x.u || []).map(function (i) { return head.units[i]; });
      if (units.length) {
        rows.push([units.length === 1 ? "Research Unit" : "Research Units", units.map(function (u) {
          return '<a href="' + esc(u[4] || (directory + "?unit=" + encodeURIComponent(u[0]) + "#results")) + '">' + esc(u[2]) + "</a>";
        }).join("; ")]);
      }
      var html = '<dl class="rs-facts">' + rows.map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + r[1] + "</dd></div>"; }).join("") + "</dl>";
      if (x.o) {
        html += '<p class="rs-actions"><a class="button hp-out" href="https://doi.org/' + esc(encodeURI(x.o)) + '">Open the Publication' +
          '<span class="visually-hidden">' + esc(head.out) + "</span></a></p>";
      }
      title.textContent = x.n;
      if (RTL.test(x.n)) { title.setAttribute("dir", "auto"); title.setAttribute("lang", "ar"); }
      if (x.n.length > 140) title.className += " rs-title--long";
      body.innerHTML = html;
      var crumb = one.querySelector('.cs-crumbs [aria-current="page"]');
      if (crumb) crumb.textContent = x.n;
      document.title = (x.n.length > 90 ? x.n.slice(0, 89).replace(/\s+\S*$/, "") + "\u2026" : x.n) + " | KFUPM";
      if (back) {
        unitsShown(x.u).filter(function (u) { return u[3] === "center" || u[3] === "department"; }).reverse().forEach(function (u) {
          var a = document.createElement("a");
          a.className = "button button--outline";
          a.href = directory + "?unit=" + encodeURIComponent(u[0]) + "#results";
          a.textContent = "All Research From " + u[1];
          back.insertBefore(a, back.firstChild);
        });
      }
      one.removeAttribute("aria-busy");
    }).catch(function () { fail("The record could not be read. Check the connection and try again."); });
  }

  if (bar) setupList();
  if (one) setupRecord();
})();
