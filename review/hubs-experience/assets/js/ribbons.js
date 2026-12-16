"use strict";

(() => {
  const root = document.documentElement;
  const still = root.classList.contains("is-still");   // small previews: drawn at once
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SHAPES = {
    sweep: [1000, 260, "M-20 228 C 170 250 320 70 510 112 S 790 246 1020 34", 10, 96, 1.5, true],
    rise: [640, 140, "M-10 126 C 130 136 230 22 350 52 S 540 112 650 14", 8, 54, 1.2, true],
    crest: [640, 140, "M-10 122 C 120 128 220 24 360 22 S 560 92 650 100", 8, 60, 1.0, true],
    flow: [900, 140, "M-10 52 C 110 18 210 118 330 100 S 520 26 640 46 S 800 120 910 84", 8, 46, 2.2, true],
  };
  const NS = "http://www.w3.org/2000/svg";
  const TAPER = 0.22;   // over this share of the length at each end, the hairlines draw together into one fine point
  const PINCH = 0.2;    // how narrow the bundle draws in between its widest parts
  let serial = 0;

  const along = (spine, steps) => {
    const n = spine.match(/-?\d+(\.\d+)?/g).map(Number);
    const kinds = spine.match(/[CS]/g);
    const curves = [];
    let i = 2, from = [n[0], n[1]], lastHandle = from;
    for (const kind of kinds) {
      const c1 = kind === "C" ? [n[i], n[i + 1]] : [2 * from[0] - lastHandle[0], 2 * from[1] - lastHandle[1]];
      if (kind === "C") i += 2;
      const c2 = [n[i], n[i + 1]], to = [n[i + 2], n[i + 3]];
      i += 4;
      curves.push([from, c1, c2, to]);
      lastHandle = c2; from = to;
    }
    const points = [];
    for (let s = 0; s <= steps; s++) {
      const place = Math.min(curves.length - 1e-6, s / steps * curves.length);
      const [a, b, c, d] = curves[Math.floor(place)], t = place % 1, u = 1 - t;
      points.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]));
    }
    return points;
  };

  const ribbon = (el) => {
    const [width, height, spine, count, spread, twists, stretch, phase = 0.18] = SHAPES[el.dataset.ribbon] || SHAPES.sweep;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("preserveAspectRatio", stretch ? "none" : "xMidYMid slice");
    svg.setAttribute("focusable", "false");
    const steps = 96, points = along(spine, steps);
    const id = `ribbon-${++serial}`;
    svg.innerHTML = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="0">`
      + '<stop offset="0" style="stop-color: var(--ribbon-a)"/><stop offset=".5" style="stop-color: var(--ribbon-b)"/><stop offset="1" style="stop-color: var(--ribbon-c)"/></linearGradient></defs>';
    for (let s = 0; s < count; s++) {
      const side = s / (count - 1) - 0.5;
      let d = "";
      for (let i = 0; i <= steps; i++) {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(steps, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
        const t = i / steps;
        const inside = Math.min(1, t / TAPER, (1 - t) / TAPER);
        const taper = inside * inside * (3 - 2 * inside);   // eases from the point into the full spread
        const reach = side * spread * taper * (PINCH + (1 - PINCH) * Math.sin(Math.PI * (t * twists + phase)) ** 2);
        d += `${i ? "L" : "M"}${(points[i][0] - dy / n * reach).toFixed(1)} ${(points[i][1] + dx / n * reach).toFixed(1)}`;
      }
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("pathLength", "1");
      const gold = s % 7 === 3;   // one gold line
      path.style.stroke = gold ? "var(--gold)" : `url(#${id})`;
      path.setAttribute("stroke-width", gold ? "1.2" : "1");
      path.setAttribute("opacity", (0.45 + 0.4 * (1 - Math.abs(side) * 2) ** 0.7).toFixed(2));
      path.style.transitionDelay = `${s * 45}ms`;
      svg.append(path);
    }
    el.append(svg);
  };

  const idle = (run) => ("requestIdleCallback" in window ? requestIdleCallback(run, { timeout: 1200 }) : setTimeout(run, 1));
  const afterLoad = (run) => (document.readyState === "complete" ? idle(run) : addEventListener("load", () => idle(run), { once: true }));
  const ribbons = [...document.querySelectorAll("[data-ribbon]")];
  if (still || reduced || !("IntersectionObserver" in window)) {
    afterLoad(() => ribbons.forEach((el) => { ribbon(el); el.classList.add("is-in"); }));
  } else {
    const drawIn = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        drawIn.unobserve(entry.target);
        ribbon(entry.target);
        requestAnimationFrame(() => requestAnimationFrame(() => entry.target.classList.add("is-in")));
      }
    }, { rootMargin: "0px 0px -10% 0px" });
    afterLoad(() => ribbons.forEach((el) => drawIn.observe(el)));
  }
})();
