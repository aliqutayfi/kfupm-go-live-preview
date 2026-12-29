(function () {
  "use strict";

  function copied(button, words) {
    var said = button.parentNode.querySelector("[data-cs-said]");
    if (!said) return;
    said.textContent = words;
    clearTimeout(button._csTimer);
    button._csTimer = setTimeout(function () { said.textContent = ""; }, 4000);
  }

  function fallback(text) {
    var field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(field);
    return ok;
  }

  function setup(button) {
    var url = button.getAttribute("data-cs-copy") || window.location.href;
    button.hidden = false;
    button.addEventListener("click", function () {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(function () { copied(button, "Link copied"); },
          function () { copied(button, fallback(url) ? "Link copied" : "Copy the address from the address bar"); });
      } else {
        copied(button, fallback(url) ? "Link copied" : "Copy the address from the address bar");
      }
    });
  }

  function mail(button) {
    var url = button.getAttribute("data-cs-mail") || window.location.href;
    var subject = button.getAttribute("data-cs-subject") || document.title;
    button.hidden = false;
    button.addEventListener("click", function () {
      window.location.href = "mail" + "to:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(subject + "\n\n" + url);
    });
  }

  function paper(button) {
    button.hidden = false;
    button.addEventListener("click", function () { window.print(); });
  }

  function start() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-cs-print]"), paper);
    Array.prototype.forEach.call(document.querySelectorAll("[data-cs-copy]"), setup);
    Array.prototype.forEach.call(document.querySelectorAll("[data-cs-mail]"), mail);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
