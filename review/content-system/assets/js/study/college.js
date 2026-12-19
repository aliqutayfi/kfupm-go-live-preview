(function () {
  "use strict";

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var link = e.target.closest && e.target.closest("a[data-cg-department]");
    if (!link) return;
    var bar = document.querySelector('[data-cs-filter][data-cs-list="college-programs"]');
    var select = bar && bar.querySelector('select[name="department"]');
    var value = link.getAttribute("data-cg-department");
    if (!bar || bar.hidden || !select) return;
    if (!Array.prototype.some.call(select.options, function (o) { return o.value === value; })) return;
    e.preventDefault();
    var search = bar.querySelector('input[name="q"]');
    if (search) search.value = "";
    Array.prototype.forEach.call(bar.querySelectorAll('[data-cs-choice][name="level"]'), function (b) {
      b.setAttribute("aria-pressed", String(b.value === ""));
    });
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    var section = document.getElementById("programs");
    if (section) section.scrollIntoView();
    select.focus({ preventScroll: true });
  });
})();
