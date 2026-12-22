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

  // the music button must not sit on the reply form's fields on a phone
  const music = document.getElementById("music-btn");
  if (music)
    ScrollTrigger.create({
      trigger: "#rsvp",
      start: "top 50%",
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
