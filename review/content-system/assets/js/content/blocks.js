(function () {
  "use strict";
  var synth = window.speechSynthesis;
  var READ = "h1, .cs-article__flow > :is(p, h2, h3, h4, blockquote), .cs-article__flow > :is(ul, ol) > li, .cb--keys > .cb-title, .cb-checks > li, .cb-voice__quote, .cb--path > .cb-title, .cb-path > li";
  var LONG = 200;      // characters a voice is given at once: some browsers cut a longer piece short

  function pieces(text) {
    var out = [], left = text.replace(/\s+/g, " ").trim();
    while (left.length > LONG) {
      var cut = Math.max(left.lastIndexOf(". ", LONG), left.lastIndexOf("? ", LONG), left.lastIndexOf("; ", LONG));
      if (cut < 60) cut = left.lastIndexOf(", ", LONG);
      if (cut < 60) cut = left.lastIndexOf(" ", LONG);
      out.push(left.slice(0, cut + 1).trim());
      left = left.slice(cut + 1).trim();
    }
    if (left) out.push(left);
    return out;
  }

  function best(voices) {
    function score(v) {
      return (/^en[-_]US/i.test(v.lang) ? 4 : 0) + (/natural|neural|premium|enhanced|google/i.test(v.name) ? 8 : 0) + (v.default ? 1 : 0);
    }
    return voices.filter(function (v) { return /^en\b/i.test(v.lang); }).sort(function (a, b) { return score(b) - score(a); });
  }

  function setup(box) {
    var article = box.closest("article") || document.querySelector("main");
    var play = box.querySelector("[data-cb-play]"), words = box.querySelector("[data-cb-play-words]"), stop = box.querySelector("[data-cb-stop]");
    var queue = [], at = 0, state = "off", voices = [], turn = 0, marked = null;

    function mark(el) {
      if (marked === el) return;
      if (marked) marked.classList.remove("cb-reading");
      if (el) el.classList.add("cb-reading");
      marked = el;
    }
    function set(next) {
      state = next;
      words.textContent = next === "reading" ? "Pause" : next === "paused" ? "Resume" : "Listen";
      stop.hidden = next === "off";
      if (next === "off") mark(null);
    }
    function say() {
      var mine = ++turn;
      if (at >= queue.length) { at = 0; set("off"); return; }
      var part = queue[at], voice = new SpeechSynthesisUtterance(part.text);
      voice.voice = voices[0];
      voice.lang = voices[0].lang;
      voice.onstart = function () { if (mine === turn) mark(part.el); };
      voice.onend = function () { if (mine === turn && state === "reading") { at += 1; say(); } };
      voice.onerror = function (e) {
        if (mine !== turn || state !== "reading") return;
        if (voices.length > 1 && !/cancel|interrupt/.test(e.error)) { voices.shift(); say(); } else { at = 0; set("off"); }
      };
      synth.speak(voice);
    }
    function hush() { turn += 1; synth.cancel(); }

    play.addEventListener("click", function () {
      if (state === "reading") { hush(); set("paused"); return; }
      if (state === "off") {
        queue = [];
        Array.prototype.forEach.call(article.querySelectorAll(READ), function (el) {
          if (!el.offsetParent) return;
          pieces(el.innerText || "").forEach(function (text) { queue.push({ el: el, text: text }); });
        });
        at = 0;
      }
      hush();
      set("reading");
      say();
    });
    stop.addEventListener("click", function () { hush(); at = 0; set("off"); play.focus(); });
    window.addEventListener("pagehide", function () { hush(); });

    function ready() {
      voices = best(synth.getVoices());
      if (voices.length) box.hidden = false;
    }
    ready();
    if (synth.addEventListener) synth.addEventListener("voiceschanged", ready);
  }

  function tabs(box) {
    var nav = box.querySelector(".cb-tabs"), links = Array.prototype.slice.call(box.querySelectorAll(".cb-tab"));
    var panels = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });
    function show(k) {
      links.forEach(function (a, n) {
        a.setAttribute("aria-selected", n === k ? "true" : "false");
        a.setAttribute("tabindex", n === k ? "0" : "-1");
        panels[n].hidden = n !== k;
      });
    }
    nav.setAttribute("role", "tablist");
    links.forEach(function (a, k) {
      a.setAttribute("role", "tab");
      a.setAttribute("aria-controls", panels[k].id);
      panels[k].setAttribute("role", "tabpanel");
      panels[k].setAttribute("aria-labelledby", a.id);
      panels[k].setAttribute("tabindex", "0");
      a.addEventListener("click", function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        show(k);
      });
      a.addEventListener("keydown", function (e) {
        var last = links.length - 1, to = { ArrowRight: k === last ? 0 : k + 1, ArrowLeft: k ? k - 1 : last, Home: 0, End: last, " ": k }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        show(to);
        links[to].focus();
      });
    });
    show(0);
    box.setAttribute("data-ready", "");
  }

  function start() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-cb-tabs]"), tabs);
    if (synth && typeof SpeechSynthesisUtterance === "function") {
      Array.prototype.forEach.call(document.querySelectorAll("[data-cb-listen]"), setup);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
