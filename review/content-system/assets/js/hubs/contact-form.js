(function () {
  "use strict";
  var form = document.querySelector("[data-contact-form]");
  if (!form) return;
  var id = form.id.replace(/-form$/, "");
  var summary = document.getElementById(id + "-summary");
  var done = document.getElementById(id + "-done");
  var topic = form.elements.topic;
  var office = document.getElementById(id + "-topic-office");
  var officeFirst = office.textContent;
  var message = form.elements.message;
  var count = document.getElementById(id + "-message-count");
  var countLive = form.querySelector(".cf-count-live");
  var limit = parseInt(message.getAttribute("data-limit"), 10) || 2000;
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function chosen() {
    var option = topic.options[topic.selectedIndex];
    return option && option.value ? option : null;
  }

  function showOffice() {
    var option = chosen();
    office.textContent = option ? "Your message goes to " + option.getAttribute("data-office") + "." : officeFirst;
  }

  var params = new URLSearchParams(window.location.search);
  var asked = params.get("topic");
  var about = (params.get("for") || "").replace(/\s+/g, " ").trim().slice(0, 160);
  var opening = about ? "About: " + about + "\n\n" : "";
  if (opening && !message.value) message.value = opening;
  if (asked) {
    for (var i = 0; i < topic.options.length; i++) {
      if (topic.options[i].value === asked) { topic.selectedIndex = i; break; }
    }
  }
  showOffice();
  topic.addEventListener("change", showOffice);

  var timer;
  function left() {
    var n = limit - message.value.length;
    var many = Math.abs(n).toLocaleString("en-US") + " character" + (Math.abs(n) === 1 ? "" : "s");
    return n >= 0 ? "You have " + many + " remaining" : "You have " + many + " too many";
  }
  function showCount() {
    count.textContent = left();
    count.classList.toggle("cf-count--over", message.value.length > limit);
    window.clearTimeout(timer);
    timer = window.setTimeout(function () { countLive.textContent = left(); }, 1000);
  }
  count.textContent = left();
  message.addEventListener("input", showCount);

  var checks = [
    ["topic", function (v) { return v ? "" : "Choose what your message is about"; }],
    ["name", function (v) { return v.trim() ? "" : "Enter your full name"; }],
    ["email", function (v) {
      v = v.trim();
      if (!v) return "Enter your email address";
      return EMAIL.test(v) ? "" : "Enter an email address in the correct format, like name@example.com";
    }],
    ["message", function (v) {
      if (!v.trim() || v.trim() === opening.trim()) return "Enter your message";
      return v.length > limit ? "Your message must be " + limit.toLocaleString("en-US") + " characters or fewer" : "";
    }]
  ];

  function setError(name, text) {
    var control = form.elements[name];
    var field = control.closest(".cf-field");
    var errorId = id + "-" + name + "-error";
    var error = document.getElementById(errorId);
    var described = (control.getAttribute("aria-describedby") || "").split(/\s+/).filter(function (x) {
      return x && x !== errorId;
    });
    if (text) {
      if (!error) {
        error = document.createElement("p");
        error.className = "cf-error";
        error.id = errorId;
        field.insertBefore(error, control);
      }
      error.textContent = "";
      var hidden = document.createElement("span");
      hidden.className = "visually-hidden";
      hidden.textContent = "Error: ";
      error.appendChild(hidden);
      error.appendChild(document.createTextNode(text));
      described.push(errorId);
      control.setAttribute("aria-invalid", "true");
      field.classList.add("cf-field--error");
    } else {
      if (error) error.remove();
      control.removeAttribute("aria-invalid");
      field.classList.remove("cf-field--error");
    }
    if (described.length) control.setAttribute("aria-describedby", described.join(" "));
    else control.removeAttribute("aria-describedby");
  }

  summary.addEventListener("click", function (event) {
    var a = event.target.closest("a");
    if (!a) return;
    var control = document.getElementById(a.getAttribute("href").slice(1));
    if (!control) return;
    event.preventDefault();
    var label = form.querySelector('label[for="' + control.id + '"]');
    (label || control).scrollIntoView({ block: "start" });
    control.focus({ preventScroll: true });
  });

  form.addEventListener("submit", function (event) {
    var errors = [];
    checks.forEach(function (check) {
      var text = check[1](form.elements[check[0]].value);
      setError(check[0], text);
      if (text) errors.push([check[0], text]);
    });
    if (errors.length) {
      event.preventDefault();
      var list = summary.querySelector("ul");
      list.textContent = "";
      errors.forEach(function (e) {
        var item = document.createElement("li");
        var a = document.createElement("a");
        a.href = "#" + id + "-" + e[0];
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
    var option = chosen();
    var text = done.querySelector("[data-done-text]");
    if (!text.hasAttribute("data-template")) text.setAttribute("data-template", text.textContent);
    text.textContent = text.getAttribute("data-template")
      .replace("{topic}", option.textContent)
      .replace("{office}", option.getAttribute("data-office"))
      .replace("{email}", form.elements.email.value.trim());
    form.hidden = true;
    done.hidden = false;
    done.focus();
  });

  done.querySelector(".cf-again").addEventListener("click", function () {
    form.reset();
    message.value = opening;
    showOffice();
    count.textContent = left();
    countLive.textContent = "";
    done.hidden = true;
    form.hidden = false;
    topic.focus();
  });
})();
