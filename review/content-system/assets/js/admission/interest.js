(function () {
  "use strict";
  var ENDPOINT = "";   // the address that keeps the registrations: empty until one is chosen

  var SAY = {
    placeholder: "Thank you. This form is a placeholder for now, so your email wasn't saved.",
    sent: "Thank you. We'll email you admission updates.",
    failed: "Sorry, your registration didn't go through. Please try again later."
  };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  each(document.querySelectorAll("form[data-interest]"), function (form) {
    var status = form.querySelector(".interest__status");
    var button = form.querySelector("button[type=submit]");
    var email = form.querySelector("input[type=email]");
    var picker = form.querySelector("select[name=level]");   // the hub's "Are you a..."
    var steps = form.querySelectorAll("[data-interest-step]");

    function say(words, kind) {
      if (!status) return;
      status.textContent = words;
      if (kind) status.setAttribute("data-kind", kind); else status.removeAttribute("data-kind");
    }
    function show() {
      var level = picker.value;
      each(steps, function (step) {
        var off = step.getAttribute("data-interest-step") !== level;
        step.hidden = off;
        each(step.querySelectorAll("input, select, textarea, button"), function (field) { field.disabled = off; });
      });
    }
    if (picker) {
      picker.addEventListener("change", function () { say("", ""); show(); });
      show();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (picker && picker.value !== "graduate") return;   // only the graduate step has a form to send
      if (!form.checkValidity()) { form.reportValidity(); return; }
      if (!ENDPOINT) { say(SAY.placeholder, "placeholder"); if (email) email.value = ""; return; }
      var data = new FormData(form);
      data.append("page", window.location.pathname);
      if (button) button.disabled = true;
      fetch(ENDPOINT, { method: "POST", body: data })
        .then(function (r) { if (!r.ok) throw new Error(r.status); say(SAY.sent, "sent"); if (email) email.value = ""; })
        .catch(function () { say(SAY.failed, "failed"); })
        .then(function () { if (button) button.disabled = false; });
    });
  });
})();
