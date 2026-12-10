"use strict";

(() => {
  const root = document.documentElement;
  const store = {
    get: (key) => { try { return sessionStorage.getItem(key); } catch { return null; } },
    set: (key, value) => { try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { /* storage off */ } },
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const motionButtons = [...document.querySelectorAll("[data-sv-motion]")];
  const paused = () => root.dataset.svMotion === "paused";
  const showMotion = () => {
    for (const button of motionButtons) {
      button.hidden = reduced;
      button.setAttribute("aria-pressed", String(paused()));
      const label = button.querySelector("[data-sv-motion-label]");
      if (label) label.textContent = paused() ? "Play" : "Pause";
    }
    for (const svg of document.querySelectorAll(".sv-crest")) {
      if (paused() || reduced) svg.pauseAnimations?.(); else svg.unpauseAnimations?.();
    }
  };
  for (const button of motionButtons) {
    button.addEventListener("click", () => {
      if (paused()) delete root.dataset.svMotion; else root.dataset.svMotion = "paused";
      store.set("sv-motion", paused() ? "paused" : null);
      showMotion();
      document.dispatchEvent(new CustomEvent("sv:motion", { detail: paused() }));
    });
  }
  showMotion();

  const arriving = [...document.querySelectorAll(".sv-foot, .sv-future, .sv-fsq, .sv-story, .sv-pf")];
  if (reduced || !("IntersectionObserver" in window)) {
    arriving.forEach((el) => el.classList.add("is-in"));
  } else {
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        watch.unobserve(entry.target);
        entry.target.classList.add("is-in");
      }
    }, { threshold: 0.2 });
    arriving.forEach((el) => watch.observe(el));
  }

  const frames = [...document.querySelectorAll(".sub-video__frame iframe")];
  document.querySelectorAll("[data-video-poster]").forEach((poster) => { poster.hidden = false; });
  if (frames.length) {
    let tabbed = -Infinity;
    document.addEventListener("keydown", (e) => { if (e.key === "Tab") tabbed = performance.now(); });
    const mark = () => frames.forEach((f) => {
      const on = document.activeElement === f;
      f.parentElement.classList.toggle("is-focused", on);
      if (on) f.parentElement.classList.add("is-open");
      if (!on || performance.now() - tabbed > 1000) return;
      const box = f.parentElement.getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight) f.parentElement.scrollIntoView({ block: "center" });
    });
    window.addEventListener("blur", () => setTimeout(mark));
    window.addEventListener("focus", mark);
    document.addEventListener("focusin", mark);
  }
})();
