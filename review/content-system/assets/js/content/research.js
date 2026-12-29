(function () {
  "use strict";

  var bar = document.querySelector('[data-cs-index-kind="research"]');
  if (!bar) return;
  var item = bar.querySelector("[data-rs-item]");
  var list = document.getElementById(bar.getAttribute("data-cs-list"));
  var box = document.querySelector("[data-rs-chosen]");
  var row = box && box.querySelector("ul");

  function slice(x) { return Array.prototype.slice.call(x); }


  function know(id) {
    if (!id || slice(item.options).some(function (o) { return o.value === id; })) return;
    var o = document.createElement("option");
    o.value = id;
    o.textContent = id;
    item.appendChild(o);
  }
  know(new URLSearchParams(window.location.search).get("item"));

  function whole(e) { if (e.target !== item) item.value = ""; }
  ["input", "change"].forEach(function (type) { bar.addEventListener(type, whole, true); });
  bar.addEventListener("click", function (e) { if (e.target.closest("[data-cs-choice]")) item.value = ""; }, true);


  function wordsOf(name, value) {
    if (name === "item") {
      var label = list.querySelector("[data-cs-item]:not([hidden]) .cs-label");      // "This journal paper only"
      return label ? "This " + label.textContent.toLowerCase() + " only" : "One record only";
    }
    if (name === "unit") {                       // the short name, as the list's lines have it
      var line = list.querySelector('[data-unit="' + value + '"] .cs-facts a');
      if (line) return line.textContent;
    }
    var button = bar.querySelector('[data-cs-choice][name="' + name + '"][value="' + value + '"]');
    if (button) return button.textContent.trim();
    var option = slice(bar.querySelectorAll('select[name="' + name + '"] option')).filter(function (o) { return o.value === value; })[0];
    return option ? option.textContent.trim() : value;
  }

  function remove(name) {
    var select = bar.querySelector('select[name="' + name + '"]');
    if (select) select.value = "";
    else slice(bar.querySelectorAll('[data-cs-choice][name="' + name + '"]')).forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === "")); });
    bar.dispatchEvent(new CustomEvent("cs-apply"));
  }

  bar.addEventListener("cs-change", function (e) {
    var s = e.detail.state;
    if (!box) return;
    var names = ["unit", "kind", "year", "item"].filter(function (n) { return s[n] && s[n] !== e.detail.defaults[n]; });
    box.hidden = !names.length;
    row.textContent = "";
    names.forEach(function (name, i) {
      var li = document.createElement("li"), b = document.createElement("button"), said = document.createElement("span");
      b.type = "button";
      b.className = "rs-chip";
      b.textContent = wordsOf(name, s[name]);
      said.className = "visually-hidden";
      said.textContent = ", remove this filter";
      b.appendChild(said);
      b.addEventListener("click", function () {
        remove(name);
        var next = row.querySelectorAll(".rs-chip")[i] || row.querySelectorAll(".rs-chip")[i - 1] || bar.querySelector('input[name="q"]');
        next.focus();
      });
      li.appendChild(b);
      row.appendChild(li);
    });
  });


  var toggle = bar.querySelector("[data-rs-toggle]");
  var filters = toggle && document.getElementById(toggle.getAttribute("aria-controls"));
  if (filters) toggle.addEventListener("click", function () {
    filters.hidden = !filters.hidden;
    toggle.setAttribute("aria-expanded", String(!filters.hidden));
  });

  var go = bar.querySelector("[data-rs-go]"), field = bar.querySelector('input[name="q"]');
  if (go) go.addEventListener("click", function () {
    if (!field.value.trim()) { field.focus(); return; }
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    bar.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
  });
})();
