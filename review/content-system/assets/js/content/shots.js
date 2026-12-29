(function () {
  "use strict";

  function el(tag, cls, words) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (words) e.textContent = words;
    return e;
  }

  function setup(list) {
    var shots = Array.prototype.slice.call(list.querySelectorAll("a.cb-shot"));
    if (!shots.length || typeof HTMLDialogElement !== "function") return;
    var box, stage, caption, count, at = 0;

    function key(words, act) {
      var b = el("button", "cb-viewer__key", words);
      b.type = "button";
      b.addEventListener("click", act);
      return b;
    }

    function build() {
      box = el("dialog", "cb-viewer");
      box.setAttribute("aria-label", "Gallery");
      stage = el("div", "cb-viewer__stage");
      caption = el("p", "cb-viewer__caption");
      count = el("p", "cb-viewer__count");
      caption.setAttribute("aria-live", "polite");
      var bar = el("div", "cb-viewer__bar"), keys = el("div", "cb-viewer__keys");
      if (shots.length > 1) {
        keys.appendChild(key("Previous", function () { show(at - 1); }));
        keys.appendChild(key("Next", function () { show(at + 1); }));
      }
      keys.appendChild(key("Close", function () { box.close(); }));
      bar.appendChild(caption);
      if (shots.length > 1) bar.appendChild(count);
      bar.appendChild(keys);
      box.appendChild(stage);
      box.appendChild(bar);
      box.addEventListener("close", function () { stage.replaceChildren(); shots[at].focus(); });
      box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
      box.addEventListener("keydown", function (e) {
        if (shots.length < 2) return;
        if (e.key === "ArrowRight") { e.preventDefault(); show(at + 1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); show(at - 1); }
      });
      document.body.appendChild(box);
    }

    function show(n) {
      at = (n + shots.length) % shots.length;
      var shot = shots[at], small = shot.querySelector("img"), words = shot.getAttribute("data-caption") || "";
      var id = /(?:youtu\.be\/|[?&]v=|\/embed\/)([\w-]{11})/.exec(shot.getAttribute("data-cb-film") || "");
      var what;
      if (id) {
        what = el("iframe");
        what.title = words || "Video";
        what.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        what.referrerPolicy = "strict-origin-when-cross-origin";
        what.src = "https://www.youtube-nocookie.com/embed/" + id[1] + "?autoplay=1&rel=0";
      } else {
        what = el("img");
        what.alt = small ? small.alt : "";
        what.src = shot.href;
      }
      stage.replaceChildren(what);
      caption.textContent = words;
      count.textContent = (at + 1) + " of " + shots.length;
    }

    shots.forEach(function (shot, n) {
      shot.addEventListener("click", function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;      // opened in a new tab or window, as any link
        e.preventDefault();
        if (!box) build();
        show(n);
        box.showModal();
        box.querySelector(".cb-viewer__key").focus();      // not the film, which would keep the arrow keys to itself
      });
    });
  }

  function start() { Array.prototype.forEach.call(document.querySelectorAll("[data-cb-shots]"), setup); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
