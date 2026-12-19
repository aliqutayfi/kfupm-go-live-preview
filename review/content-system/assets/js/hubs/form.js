(function () {
  "use strict";
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var PHONE = /^\+?[0-9 ()\-.]+$/;
  var MOST_FILE_FIELDS = 10;

  function setup(form) {
    var id = form.id.replace(/-form$/, "");
    var summary = document.getElementById(id + "-summary");
    var done = document.getElementById(id + "-done");
    var fields = Array.prototype.slice.call(form.querySelectorAll(".cf-field[data-field]"));

    fields.forEach(function (field) {
      var box = field.querySelector("textarea[data-limit]");
      if (!box) return;
      var limit = parseInt(box.getAttribute("data-limit"), 10);
      var count = field.querySelector(".cf-count");
      var live = field.querySelector(".cf-count-live");
      var timer;
      function left() {
        var n = limit - box.value.length;
        var many = Math.abs(n).toLocaleString("en-US") + " character" + (Math.abs(n) === 1 ? "" : "s");
        return n >= 0 ? "You have " + many + " remaining" : "You have " + many + " too many";
      }
      function show() {
        count.textContent = left();
        count.classList.toggle("cf-count--over", box.value.length > limit);
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { live.textContent = left(); }, 1000);
      }
      count.textContent = left();
      box.addEventListener("input", show);
      field.resetCount = function () { count.textContent = left(); count.classList.remove("cf-count--over"); live.textContent = ""; };
    });

    fields.forEach(function (field) {
      if (field.getAttribute("data-kind") !== "files") return;
      var first = field.querySelector('input[type="file"]');
      var extras = field.querySelector(".cf-extras");
      var addRow = field.querySelector(".cf-add");
      var add = addRow.querySelector("button");
      var made = 1;
      addRow.hidden = false;
      function many() { return extras.querySelectorAll(".cf-extra").length + 1; }
      add.addEventListener("click", function () {
        if (many() >= MOST_FILE_FIELDS) return;
        made += 1;
        var number = many() + 1;
        var row = document.createElement("div");
        row.className = "cf-extra";
        var input = document.createElement("input");
        input.type = "file";
        input.id = first.id + "-" + made;
        input.name = first.name;
        if (first.accept) input.accept = first.accept;
        var label = document.createElement("label");
        label.className = "cf-extra__label";
        label.htmlFor = input.id;
        label.textContent = "Another photo (" + number + ")";
        var remove = document.createElement("button");
        remove.type = "button";
        remove.className = "cf-plain cf-remove";
        remove.textContent = "Remove";
        var hidden = document.createElement("span");
        hidden.className = "visually-hidden";
        hidden.textContent = " another photo (" + number + ")";
        remove.appendChild(hidden);
        remove.addEventListener("click", function () {
          row.remove();
          renumber();
          add.disabled = false;
          add.focus();
        });
        row.appendChild(label);
        row.appendChild(input);
        row.appendChild(remove);
        extras.appendChild(row);
        add.disabled = many() >= MOST_FILE_FIELDS;
        input.focus();
      });
      function renumber() {
        Array.prototype.forEach.call(extras.querySelectorAll(".cf-extra"), function (row, n) {
          row.querySelector("label").textContent = "Another photo (" + (n + 2) + ")";
          row.querySelector(".cf-remove .visually-hidden").textContent = " another photo (" + (n + 2) + ")";
        });
      }
      field.resetFiles = function () { extras.textContent = ""; add.disabled = false; };
    });

    function problem(field) {
      var kind = field.getAttribute("data-kind");
      var required = field.hasAttribute("data-required");
      var empty = field.getAttribute("data-empty");
      if (kind === "checkboxes") {
        return required && !field.querySelector("input:checked") ? empty : "";
      }
      if (kind === "files") {
        var files = [];
        Array.prototype.forEach.call(field.querySelectorAll('input[type="file"]'), function (input) {
          Array.prototype.forEach.call(input.files || [], function (file) { files.push(file); });
        });
        if (!files.length) return required ? empty : "";
        var accept = (field.querySelector('input[type="file"]').accept || "").split(",").filter(Boolean);
        var wrong = accept.length && files.some(function (file) { return accept.indexOf(file.type) < 0; });
        return wrong ? field.getAttribute("data-type") : "";
      }
      var control = field.querySelector("input, textarea");
      var value = control.value.trim();
      if (!value) return required ? empty : "";
      if (kind === "email" && !EMAIL.test(value)) return field.getAttribute("data-format");
      if (kind === "tel") {
        var digits = value.replace(/\D/g, "").length;
        if (!PHONE.test(value) || digits < 7 || digits > 15) return field.getAttribute("data-format");
      }
      var limit = parseInt(control.getAttribute("data-limit"), 10);
      if (limit && control.value.length > limit) {
        return "This must be " + limit.toLocaleString("en-US") + " characters or fewer";
      }
      return "";
    }

    function setError(field, text) {
      var kind = field.getAttribute("data-kind");
      var group = kind === "checkboxes" ? field.querySelector("fieldset") : null;
      var control = field.querySelector("input, textarea");
      var described = group || control;
      var before = group ? field.querySelector(".cf-checks") : control;
      var errorId = id + "-" + field.getAttribute("data-field") + "-error";
      var error = document.getElementById(errorId);
      var ids = (described.getAttribute("aria-describedby") || "").split(/\s+/).filter(function (x) {
        return x && x !== errorId;
      });
      if (text) {
        if (!error) {
          error = document.createElement("p");
          error.className = "cf-error";
          error.id = errorId;
          before.parentNode.insertBefore(error, before);
        }
        error.textContent = "";
        var hidden = document.createElement("span");
        hidden.className = "visually-hidden";
        hidden.textContent = "Error: ";
        error.appendChild(hidden);
        error.appendChild(document.createTextNode(text));
        ids.push(errorId);
        if (!group) control.setAttribute("aria-invalid", "true");
        field.classList.add("cf-field--error");
      } else {
        if (error) error.remove();
        if (!group) control.removeAttribute("aria-invalid");
        field.classList.remove("cf-field--error");
      }
      if (ids.length) described.setAttribute("aria-describedby", ids.join(" "));
      else described.removeAttribute("aria-describedby");
    }

    summary.addEventListener("click", function (event) {
      var a = event.target.closest("a");
      if (!a) return;
      var control = document.getElementById(a.getAttribute("href").slice(1));
      if (!control) return;
      event.preventDefault();
      var field = control.closest(".cf-field");
      var label = field.querySelector("legend") || form.querySelector('label[for="' + control.id + '"]');
      (label || control).scrollIntoView({ block: "start" });
      control.focus({ preventScroll: true });
    });

    form.addEventListener("submit", function (event) {
      var errors = [];
      fields.forEach(function (field) {
        var text = problem(field);
        setError(field, text);
        if (text) errors.push([field.querySelector("input, textarea").id, text]);
      });
      if (errors.length) {
        event.preventDefault();
        var list = summary.querySelector("ul");
        list.textContent = "";
        errors.forEach(function (e) {
          var item = document.createElement("li");
          var a = document.createElement("a");
          a.href = "#" + e[0];
          a.textContent = e[1];
          item.appendChild(a);
          list.appendChild(item);
        });
        summary.hidden = false;
        summary.focus();
        return;
      }
      summary.hidden = true;
      if (form.elements.website.value) {   // only a program fills in the field no one sees
        event.preventDefault();
        return;
      }
      if (!form.hasAttribute("data-example")) return;   // IT's action receives the fields
      event.preventDefault();
      var text = done.querySelector("[data-done-text]");
      if (!text.hasAttribute("data-template")) text.setAttribute("data-template", text.textContent);
      var email = form.querySelector('input[type="email"]');
      text.textContent = text.getAttribute("data-template").replace("{email}", email ? email.value.trim() : "");
      form.hidden = true;
      done.hidden = false;
      done.focus();
    });

    done.querySelector(".cf-again").addEventListener("click", function () {
      form.reset();
      fields.forEach(function (field) {
        setError(field, "");
        if (field.resetCount) field.resetCount();
        if (field.resetFiles) field.resetFiles();
      });
      done.hidden = true;
      form.hidden = false;
      form.querySelector("input, textarea").focus();
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll("form[data-form]"), setup);
})();
