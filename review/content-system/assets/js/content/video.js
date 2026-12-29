(function () {
  "use strict";

  function setup(box) {
    var play = box.querySelector(".cs-video__play");
    var frame = box.querySelector(".cs-video__frame");
    var id = /(?:youtu\.be\/|[?&]v=|\/embed\/)([\w-]{11})/.exec(box.getAttribute("data-cs-video") || "");
    if (!play || !frame || !id) return;
    play.setAttribute("role", "button");

    function start(e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;      // opened in a new tab or window, as any link
      e.preventDefault();
      var player = document.createElement("iframe");
      player.className = "cs-video__player";
      player.title = box.getAttribute("data-title") || "Video";
      player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      player.referrerPolicy = "strict-origin-when-cross-origin";
      player.src = "https://www.youtube-nocookie.com/embed/" + id[1] + "?autoplay=1&rel=0";
      frame.replaceChildren(player);
      player.focus();
    }
    play.addEventListener("click", start);
    play.addEventListener("keydown", function (e) { if (e.key === " ") start(e); });
  }

  function start() { Array.prototype.forEach.call(document.querySelectorAll("[data-cs-video]"), setup); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
