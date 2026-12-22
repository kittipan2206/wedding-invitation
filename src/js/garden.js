import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CONFIG_DEFAULTS } from "./config.js";

// The garden: photographed 3D flowers (scripts/garden → public/garden) on
// layers that drift at their own pace. Scrolling only moves finished images —
// transform and opacity, nothing repaints — and `scrub` lets every layer
// glide to rest a beat after the finger stops.
const FRAMES = 28;
const GLIDE = 1; // seconds a layer takes to catch up with the scroll

// 0 = bud, 1 = full bloom. Opens over the last 150 days.
export function bloomProgress(isoDate, now = new Date()) {
  const days = (new Date(`${isoDate}T00:00:00+07:00`) - now) / 864e5;
  if (Number.isNaN(days)) return 1;
  return Math.min(1, Math.max(0.12, 1 - days / 150));
}

function initBloom(scroller, still) {
  const cv = document.getElementById("bloom");
  const ctx = cv?.getContext("2d");
  if (!ctx) return;
  const iso =
    window.__weddingConfig?.event_date_iso || CONFIG_DEFAULTS.event_date_iso;
  const open = bloomProgress(iso);
  const last = Math.round(open * (FRAMES - 1));
  if (open === 1)
    document.querySelector(".bloom-note").textContent = "ดอกไม้ของเราบานเต็มที่แล้ว";
  const frames = [];
  const at = { f: still ? last : 0 };
  const ready = (i) => frames[i]?.complete && frames[i].naturalWidth > 0;

  // cross-fade neighbouring frames so 28 pictures open like one flower
  const draw = (f = at.f) => {
    const i = Math.floor(f);
    if (!ready(i)) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.globalAlpha = 1;
    ctx.drawImage(frames[i], 0, 0);
    if (f > i && ready(i + 1)) {
      ctx.globalAlpha = f - i;
      ctx.drawImage(frames[i + 1], 0, 0);
    }
  };

  new IntersectionObserver(
    (es, io) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      for (let i = 0; i <= last; i++) {
        frames[i] = new Image();
        frames[i].onload = () => draw();
        frames[i].src = `/garden/bloom-${String(i).padStart(2, "0")}.webp`;
      }
    },
    { root: scroller, rootMargin: "150% 0px" },
  ).observe(cv);

  if (still) return;
  gsap.to(at, {
    f: last,
    ease: "none",
    onUpdate: () => draw(),
    scrollTrigger: {
      trigger: cv,
      start: "top 90%",
      end: "center 62%",
      scrub: GLIDE,
      // at rest, never leave two half-transparent flowers on screen
      onScrubComplete: () => draw(Math.round(at.f)),
    },
  });
}

// Walking through the arches: each layer hangs at its own distance (data-z)
// and scrolling moves the eye forward, so size = 1 / distance — the same
// maths as a real camera. Layers fade out just before they pass the eye.
const PASS = 0.34;
export function gateLayer(z, eye, isText) {
  const d = z - eye;
  if (d <= PASS * 0.6) return { scale: 1 / (PASS * 0.6), opacity: 0 };
  return {
    scale: 1 / d,
    // near: dissolves past the eye · far: paler, through the garden haze
    // (words wait until they are big enough to read)
    opacity: Math.min(1, (d - PASS * 0.6) / PASS) * (isText ? gsap.utils.clamp(0, 1, 2.6 - d) : gsap.utils.clamp(0.25, 1, 1.35 - d * 0.32)),
  };
}

function initGate() {
  const gate = document.getElementById("gate");
  if (!gate) return;
  const layers = [...gate.querySelectorAll(".gate-layer")].map((el) => ({
    el,
    z: +el.dataset.z,
    isText: !el.querySelector("img"),
  }));
  const eye = { at: -1.2 };
  const draw = () =>
    layers.forEach(({ el, z, isText }) => {
      const { scale, opacity } = gateLayer(z, eye.at, isText);
      gsap.set(el, { scale, autoAlpha: opacity });
    });
  draw();
  gsap.to(eye, {
    at: 3.3,
    ease: "none",
    onUpdate: draw,
    scrollTrigger: { trigger: gate, start: "top 30%", end: "bottom bottom", scrub: GLIDE },
  });
}

export function initGarden() {
  const scroller = document.querySelector(".snap-wrap");
  if (!scroller) return;
  gsap.registerPlugin(ScrollTrigger);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  ScrollTrigger.defaults({ scroller });
  initBloom(scroller, still);

  // the light of the day: one sky melts into the next as its section arrives
  document.querySelectorAll(".sky").forEach((sky) => {
    const section = document.querySelector(`#${sky.dataset.sky}, ${sky.dataset.sky}`);
    if (!section) return;
    gsap.fromTo(sky, { opacity: 0 }, {
      opacity: 1,
      ease: "none",
      scrollTrigger: { trigger: section, start: "top 95%", end: "top 15%", scrub: still ? true : GLIDE },
    });
  });

  // on a phone the music button steps aside while there are cards to read
  const music = document.getElementById("music-btn");
  if (music)
    ScrollTrigger.create({
      trigger: "#details",
      endTrigger: "#gallery",
      start: "top 70%",
      end: "bottom 60%",
      toggleClass: { targets: music, className: "music-btn--tucked" },
    });

  // photos, wishes and config arrive late and change the page's height
  let t;
  new ResizeObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => ScrollTrigger.refresh(), 200);
  }).observe(document.getElementById("guestbook-feed") || scroller);

  if (still) return;

  initGate();

  // vines grow up the edge of a card as it arrives
  document.querySelectorAll(".vine").forEach((el) =>
    gsap.fromTo(
      el,
      { clipPath: "inset(100% -20% 0% -20%)" },
      {
        clipPath: "inset(0% -20% 0% -20%)",
        ease: "none",
        scrollTrigger: { trigger: el, start: "top 100%", end: "bottom 72%", scrub: GLIDE },
      },
    ),
  );

  // data-move="y%,x%,scale": where a layer has drifted to once its section has
  // left. On the hero you walk INTO the garden — the bouquets part and grow.
  document.querySelectorAll(".g[data-move]").forEach((el) => {
    const [yPercent, xPercent, scale] = el.dataset.move.split(",").map(Number);
    const hero = !!el.closest("#hero");
    gsap.fromTo(
      el,
      hero ? { yPercent: 0, xPercent: 0, scale: 1 } : { yPercent: -yPercent, xPercent: -xPercent, scale: 1 },
      {
        yPercent,
        xPercent,
        scale,
        ease: "none",
        scrollTrigger: {
          trigger: el.closest("section, footer"),
          start: hero ? "top top" : "top bottom",
          end: hero || !el.closest("footer") ? "bottom top" : "bottom bottom",
          scrub: GLIDE,
        },
      },
    );
  });
}
