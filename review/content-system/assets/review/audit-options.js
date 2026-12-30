(function () {
  "use strict";
  var LIVE = "../../research/all-research/";                // the live pages' folder, from site/pages/trials/research/
  var SAMPLE = "121164357";                                 // the record this copy opens when its address names none
  var one = document.querySelector("[data-ro-record]"), bar = document.querySelector("[data-ro]");

  var tabs = document.querySelector("[data-pp-tabs]");
  if (tabs) {
    var more = function () {
      if (tabs.scrollWidth - tabs.clientWidth - tabs.scrollLeft > 4) tabs.setAttribute("data-ao-more", "");
      else tabs.removeAttribute("data-ao-more");
    };
    tabs.addEventListener("scroll", more, { passive: true });
    window.addEventListener("resize", more);
    window.addEventListener("load", more);
    more();
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function words(el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; }

  function rebase(root) {
    root.querySelectorAll("a[href]").forEach(function (a) {
      var h = a.getAttribute("href");
      if (a.hasAttribute("data-ao")) return;
      a.setAttribute("data-ao", "");
      if (/^(?:\.\.\/\.\.\/research\/all-research\/)?publication\.html\?/.test(h)) { a.setAttribute("href", "record-cite.html" + h.slice(h.indexOf("?"))); return; }
      if (/^(?:[a-z][a-z0-9+.-]*:|\/|#|\?|\.\.\/\.\.\/)/i.test(h)) return;
      a.setAttribute("href", LIVE + h);
    });
  }

  function record() {
    var body = one.querySelector("[data-ro-body]"), facts = body && body.querySelector(".rs-facts");
    if (!facts || body.querySelector(".ao-cite")) return;
    rebase(body);
    var row = {};
    facts.querySelectorAll(":scope > div").forEach(function (d) { row[words(d.querySelector("dt"))] = d.querySelector("dd"); });
    var open = body.querySelector('.rs-actions a[href^="https://doi.org/"]');
    var doi = open ? decodeURI(open.getAttribute("href")) : "", patent = words(row["Patent Number"]);
    var title = words(one.querySelector("[data-ro-title]"));
    if (doi) {                                              // the DOI in full, as a link (Crossref's display guidelines)
      var d = document.createElement("div");
      d.innerHTML = '<dt>DOI</dt><dd><a class="ao-doi hp-out" data-ao href="' + esc(encodeURI(doi)) + '">' + esc(doi) + '<span class="visually-hidden"> (another website)</span></a></dd>';
      facts.appendChild(d);
    }
    if (patent && !open) {                                  // a patent: the way to the patent itself, at a patent office's search
      var p = document.createElement("p");
      p.className = "rs-actions";
      p.innerHTML = '<a class="button hp-out" data-ao href="https://worldwide.espacenet.com/patent/search?q=' + encodeURIComponent("pn=" + patent.replace(/[\s,]/g, "")) +
        '">Open the Patent<span class="visually-hidden"> (on Espacenet, another website)</span></a>';
      facts.insertAdjacentElement("afterend", p);
    }
    var who = words(row.Authors || row.Inventors).replace(/ and [\d,]+ more$/, ", et al."), where = words(row["Published In"]);
    var year = (words(row.Date).match(/\b(?:19|20)\d\d\b/) || [""])[0];
    var parts = [];
    if (who) parts.push(who + (year ? " (" + year + ")." : (/\.$/.test(who) ? "" : ".")));
    else if (year) parts.push("(" + year + ").");
    parts.push(title + (/[.?!]$/.test(title) ? "" : "."));
    if (where) parts.push(where + ".");
    else if (patent) parts.push("Patent " + patent + ".");
    if (doi) parts.push(doi);
    var cite = parts.join(" ");
    var sec = document.createElement("section");
    sec.className = "ao-cite";
    sec.setAttribute("aria-labelledby", "ao-cite-title");
    sec.innerHTML = '<h2 class="rs-part" id="ao-cite-title">' + (patent ? "Cite This Patent" : "Cite This Publication") + "</h2>" +
      '<p class="ao-cite__words">' + esc(cite) + "</p>" +
      '<p class="ao-cite__do"><button class="button button--outline" type="button">Copy the Citation</button><span class="ao-cite__said" role="status"></span></p>';
    var last = body.querySelector(".rs-actions:last-of-type") || facts;
    last.insertAdjacentElement("afterend", sec);
    var button = sec.querySelector("button"), said = sec.querySelector(".ao-cite__said");
    if (!(navigator.clipboard && navigator.clipboard.writeText)) { button.hidden = true; return; }
    button.addEventListener("click", function () {
      navigator.clipboard.writeText(cite).then(function () { said.textContent = "Copied."; }, function () { said.textContent = "The citation could not be copied. Select the words and copy them."; });
    });
  }
  if (one) {
    if (!/[?&]id=\d/.test(window.location.search)) { window.location.replace("?id=" + SAMPLE); return; }
    new MutationObserver(function () { if (!one.hasAttribute("aria-busy")) record(); }).observe(one, { attributes: true, attributeFilter: ["aria-busy"] });
    if (!one.hasAttribute("aria-busy")) record();
  }

  function list() {
    var rows = document.getElementById(bar.getAttribute("data-ro-list"));
    var kind = bar.querySelector('select[name="kind"]'), unit = bar.querySelector('select[name="unit"]'), q = bar.querySelector('input[name="q"]');
    var empty = document.querySelector("[data-ro-empty]"), tool = bar.querySelector(".rs-tool"), head = null;
    if (!rows || !kind || !tool) return;

    var KINDS = [["", "All"], ["publication", "Publications"], ["patent", "Patents"], ["project", "Projects"], ["prototype", "Prototypes"], ["prize", "Prizes"]];
    var nav = document.createElement("div");
    nav.className = "cs-chips ao-kinds";
    nav.setAttribute("role", "group");
    nav.setAttribute("aria-label", "Kind of Record");
    nav.innerHTML = KINDS.map(function (k) { return '<button class="cs-chip" type="button" data-ao-kind="' + k[0] + '" aria-pressed="false">' + k[1] + "</button>"; }).join("");
    tool.insertAdjacentElement("afterend", nav);
    nav.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ao-kind]");
      if (!b) return;
      kind.value = b.getAttribute("data-ao-kind");
      kind.dispatchEvent(new Event("change", { bubbles: true }));
      pressed();
    });
    function pressed() {
      var now = kind.value, inRow = KINDS.some(function (k) { return k[0] === now; });
      nav.querySelectorAll("[data-ao-kind]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(inRow ? b.getAttribute("data-ao-kind") === now : false));
      });
    }

    var said = document.createElement("p");                 // the unit whose records the list shows
    said.className = "ao-unit";
    said.hidden = true;
    rows.insertAdjacentElement("beforebegin", said);
    function showUnit() {
      var u = head && unit && unit.value ? head.units.filter(function (x) { return x[0] === unit.value; })[0] : null;
      said.hidden = !u;
      if (!u) return;
      var name = esc(u[2]), the = /^(?:the|kfupm)\b/i.test(u[2]) ? "" : "the ";
      said.innerHTML = "Research of " + the + (u[4] ? '<a data-ao href="' + esc(LIVE + u[4]) + '">' + name + "</a>" : name);
    }

    function each() {
      rebase(rows);
      rows.querySelectorAll(".center-entry").forEach(function (li) {
        var t = li.querySelector(".center-entry__title"), a = li.querySelector(".center-entry__link a");
        if (!t || !a || t.querySelector("a")) return;
        var text = t.textContent;
        if (!li.querySelector(".center-entry__meta") && /\b(?:19|20)\d\d\b/.test(text) && (text.match(/,/g) || []).length >= 3) t.classList.add("ao-ref");
        var link = document.createElement("a");
        link.setAttribute("href", a.getAttribute("href"));
        link.setAttribute("data-ao", "");
        link.textContent = text;
        t.textContent = "";
        t.appendChild(link);
      });
      pressed();
      showUnit();
    }
    new MutationObserver(each).observe(rows, { childList: true });
    kind.addEventListener("change", pressed);
    each();

    if (empty) {                                            // nothing found: the words name what was searched for
      var first = empty.firstChild, plain = first && first.nodeType === 3 ? first.nodeValue : "";
      new MutationObserver(function () {
        if (empty.hidden || !first || first.nodeType !== 3) return;
        var asked = q ? q.value.replace(/\s+/g, " ").trim() : "";
        first.nodeValue = asked ? "Nothing matches \u201c" + asked + "\u201d. Try a name, the main words of a title, or fewer words. " : plain;
      }).observe(empty, { attributes: true, attributeFilter: ["hidden"] });
    }

    fetch(bar.getAttribute("data-ro") + "head.json", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { head = d; showUnit(); }).catch(function () {});
  }
  if (bar) list();
})();
