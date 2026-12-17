(function () {
  var THEME = "mixed";

  var NAMES = { mixed: "Mixed", kfupm: "KFUPM", utopia: "Utopia" };
  var KEY = "kfupm-website-theme";
  var root = document.documentElement;
  var asked = null;
  var review = null;
  try {
    asked = new URLSearchParams(window.location.search).get("theme");
    if (asked === "off") window.localStorage.removeItem(KEY);
    else if (NAMES[asked]) window.localStorage.setItem(KEY, asked);
    review = window.localStorage.getItem(KEY);
  } catch (error) {
    review = asked === "off" ? null : asked;   // no storage (a private window, a file): the address alone decides
  }
  if (!NAMES[review]) review = null;

  function show(theme) {
    if (theme === "mixed") root.removeAttribute("data-theme");   // Mixed is tokens.css as it stands
    else root.setAttribute("data-theme", theme);
  }
  show(review || (NAMES[THEME] ? THEME : "mixed"));
  if (!review) return;

  function chooser() {
    var bar = document.createElement("aside");   // a landmark of its own, so no part of the page stands outside one
    bar.setAttribute("aria-label", "Theme, for review");
    bar.style.cssText = "position:fixed;z-index:2147483000;left:16px;bottom:16px;display:flex;flex-wrap:wrap;align-items:center;gap:4px;" +
      "box-sizing:border-box;max-width:calc(100vw - 32px);padding:6px 6px 6px 16px;border-radius:24px;background:#FFFFFF;color:#1A1A1A;" +
      "box-shadow:0 2px 14px rgba(0,0,0,.3);font:600 14px/1 'Open Sans','Segoe UI',system-ui,sans-serif";
    var label = document.createElement("span");
    label.textContent = "Theme";
    label.style.cssText = "margin-right:6px";
    bar.appendChild(label);
    var narrow = window.matchMedia ? window.matchMedia("(max-width: 420px)") : null;
    function fit() {
      label.style.display = narrow.matches ? "none" : "";
      bar.style.paddingLeft = narrow.matches ? "6px" : "16px";
    }
    if (narrow) {
      fit();
      if (narrow.addEventListener) narrow.addEventListener("change", fit);
    }
    var buttons = {};
    function press(current) {
      Object.keys(buttons).forEach(function (name) {
        var on = name === current;
        buttons[name].setAttribute("aria-pressed", on ? "true" : "false");
        buttons[name].style.background = on ? "#1A1A1A" : "transparent";
        buttons[name].style.color = on ? "#FFFFFF" : "#1A1A1A";
      });
    }
    function button(text) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.style.cssText = "min-height:36px;padding:0 14px;border:0;border-radius:999px;background:transparent;color:#1A1A1A;font:inherit;cursor:pointer";
      bar.appendChild(b);
      return b;
    }
    Object.keys(NAMES).forEach(function (name) {
      buttons[name] = button(NAMES[name]);
      buttons[name].addEventListener("click", function () {
        try { window.localStorage.setItem(KEY, name); } catch (error) { /* the page still changes */ }
        show(name);
        press(name);
      });
    });
    var close = button("Close");
    close.setAttribute("aria-label", "Close the theme chooser and return to the website's theme");
    close.style.fontWeight = "400";
    close.addEventListener("click", function () {
      try { window.localStorage.removeItem(KEY); } catch (error) { /* nothing was kept */ }
      show(NAMES[THEME] ? THEME : "mixed");
      bar.remove();
    });
    press(review);
    document.body.appendChild(bar);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", chooser);
  else chooser();
})();
