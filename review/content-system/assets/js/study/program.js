"use strict";

for (const box of document.querySelectorAll("[data-video]")) {
  const play = box.querySelector("[data-video-play]");
  const note = box.querySelector("[data-video-note]");
  if (!play) continue;
  play.addEventListener("click", () => {
    const src = (box.dataset.videoSrc || "").trim();
    if (!src) {
      if (note) note.textContent = "The program's video is coming soon.";
      box.classList.add("is-noted");
      return;
    }
    const youtube = src.match(/(?:youtu\.be\/|[?&]v=|\/embed\/)([\w-]{11})/);
    let player;
    if (youtube) {
      player = document.createElement("iframe");
      player.src = `https://www.youtube-nocookie.com/embed/${youtube[1]}?autoplay=1&rel=0`;
      player.title = `${(document.querySelector("h1")?.textContent || "The program").trim()} at KFUPM`;
      player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    } else {
      player = document.createElement("video");
      player.src = src;
      player.controls = true;
      player.autoplay = true;
      player.playsInline = true;
    }
    player.className = "p6-video__player";
    box.classList.add("is-playing");
    box.replaceChildren(player);
    player.focus();
  });
}

for (const list of document.querySelectorAll("[data-cxs]")) {
  const rest = [...list.querySelectorAll("[data-cx-more]")];
  const toggle = list.querySelector(".p6-cxs__toggle");
  const button = toggle && toggle.querySelector("button");
  if (!rest.length || !button) continue;
  const label = button.querySelector("[data-cx-label]");
  const count = button.querySelector(".p6-cx__count");
  const show = (open) => {
    for (const item of rest) item.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    button.classList.toggle("is-open", open);
    label.innerHTML = open ? "Show Fewer" : `<span class="visually-hidden">${rest.length} </span>More Concentrations`;
    count.textContent = open ? "−" : `+${rest.length}`;
  };
  show(false);
  toggle.hidden = false;
  button.addEventListener("click", () => show(button.getAttribute("aria-expanded") !== "true"));
}

const soons = [...document.querySelectorAll("details.soon")];
for (const soon of soons) {
  const button = soon.querySelector("summary");
  const inHero = Boolean(soon.closest(".p6-hero"));
  let kept = false;
  const show = (open, keep = false) => {
    if (open && !inHero) soon.dataset.at = button.getBoundingClientRect().top < 250 ? "below" : "above";
    soon.open = open;
    kept = open && keep;
  };
  soon.hide = () => show(false);
  soon.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse" && !soon.open) show(true); });
  soon.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse" && !kept) show(false); });
  button.addEventListener("click", (event) => { event.preventDefault(); show(!(soon.open && kept), true); });
  soon.addEventListener("focusout", (event) => { if (!soon.contains(event.relatedTarget)) show(false); });
}
if (soons.length) {
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") for (const soon of soons) if (soon.open) soon.hide(); });
  document.addEventListener("click", (event) => { for (const soon of soons) if (soon.open && !soon.contains(event.target)) soon.hide(); });
}
