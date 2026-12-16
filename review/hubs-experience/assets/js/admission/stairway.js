const reach = document.querySelector(".reach");
const art = reach && reach.querySelector(".reach__art");

if (art) {
  let timer = 0;
  art.addEventListener("pointerdown", () => {
    reach.classList.add("is-greeting");
    clearTimeout(timer);
    timer = setTimeout(() => reach.classList.remove("is-greeting"), 1200);
  });
}

const follow = (area) => {
  let frame = 0;
  let x = 0;
  let y = 0;
  const show = () => {
    frame = 0;
    area.style.setProperty("--mx", x.toFixed(3));
    area.style.setProperty("--my", y.toFixed(3));
  };
  const clamp = (value) => Math.max(-1, Math.min(1, value));
  area.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const box = area.getBoundingClientRect();
    x = clamp(((event.clientX - box.left) / box.width) * 2 - 1);
    y = clamp(((event.clientY - box.top) / box.height) * 2 - 1);
    if (!frame) frame = requestAnimationFrame(show);
  });
  area.addEventListener("pointerleave", () => {
    x = 0;
    y = 0;
    if (!frame) frame = requestAnimationFrame(show);
  });
};

const buildWhenSeen = (drawing) => {
  const box = drawing.getBoundingClientRect();
  if ((box.bottom > 0 && box.top < innerHeight) || !("IntersectionObserver" in window)) return;
  drawing.classList.add("will-build");
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      drawing.classList.add("is-building");
      observer.disconnect();
    }
  }, { threshold: 0.4 });
  observer.observe(drawing);
};

if (art && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  buildWhenSeen(art);
  follow(reach);
}
