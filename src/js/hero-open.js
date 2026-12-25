import gsap from "gsap";
import { burstBloom } from "./bloom.js";
import { opener } from "./flowers-open.js";
import { writeNames } from "./handwriting.js";
import { garden } from "./home.js";

const NAMES_AT = 0.9; // seconds after the letter closes

// Working out the pen strokes and cutting out the flowers takes a tenth of a
// second on a phone. main.js calls this while the guest is reading the letter,
// so that closing it doesn't stutter; tapped sooner, openHero does it then.
let ready = null;
export function prepareHero() {
  if (ready) return ready;
  const front = document.querySelectorAll(".hero-arch-leaves")[1];
  let open = null;
  if (front?.offsetWidth && front.naturalWidth) {
    open = opener(front, "frame", { width: Math.round(front.offsetWidth * Math.min(devicePixelRatio || 1, 2)) });
    open(0);
  }
  return (ready = { open, names: writeNames(NAMES_AT)?.pause() });
}

const play = (el, frames, delay, duration, easing = "cubic-bezier(0.16, 1, 0.3, 1)") =>
  el?.animate(frames, { delay: delay * 1000, duration: duration * 1000, easing, fill: "backwards" });

// The couple's photo waits further down: when the guest reaches it, leaves
// climb the frame and its flowers open one by one, once.
function growArch(open) {
  const arch = document.querySelector(".hero-arch");
  if (!open || !arch) return;
  const [back, front] = arch.querySelectorAll(".hero-arch-leaves");
  const cv = open(0);
  cv.className = "hero-arch-leaves hero-arch-opening";
  front.after(cv);
  front.style.visibility = "hidden";
  back.classList.add("is-climbing");
  const at = { p: 0 };
  const show = [
    play(arch.querySelector(".hero-arch-pic"), [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], 0, 0.9),
    play(arch.querySelector("#hero-photo-img"), [{ filter: "saturate(0.15) brightness(1.5) contrast(0.6)" }, { filter: "none" }], 0.25, 1.8, "ease-out"),
    gsap.fromTo(back, { "--up": 0 }, { "--up": 1, duration: 1.3, delay: 0.1, ease: "power1.inOut", onComplete: () => back.classList.remove("is-climbing") }),
    gsap.to(at, {
      p: 1, duration: 1.8, delay: 0.35, ease: "none",
      onUpdate: () => open(at.p),
      onComplete: () => ((front.style.visibility = ""), cv.remove()),
    }),
  ];
  show.forEach((a) => a.pause());
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    show.forEach((a) => a.play());
  }, { threshold: 0.35 }).observe(arch);
}

// The first look at the invitation, as the letter melts away: a gust from the
// guest's finger, the garden stirs, then everything is still while a pen writes
// the names and the date comes up. About four seconds; nothing waits for it,
// so the guest can scroll or tap all the way.
// Returns false when it does not play (the finished page is simply there).
export function openHero(from) {
  const hero = document.getElementById("hero");
  if (!hero || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const { open, names } = prepareHero();
  if (from) burstBloom(from.x, from.y, { n: 26, reach: 240 });

  // the gust: overlay and hero hold the same bouquets, so both sway as one
  [[".g-tl", 5], [".g-tr", -5], [".g-bl", -2.4], [".g-br", 2.4]].forEach(([sel, a], i) =>
    document.querySelectorAll(`.env-garden ${sel}, #hero ${sel}`).forEach((el) =>
      play(el, [0, a, -a * 0.45, a * 0.2, 0].map((d) => ({ rotate: `${d}deg` })), 0.1 + i * 0.07, 3.2, "ease-in-out"),
    ),
  );
  // the long stems in the middle grow up from behind the roses
  play(hero.querySelector(".g-meadow img"), [{ translate: "0 75%" }, { translate: "0 0" }], 0.5, 1.9);

  growArch(open);

  // the garden is open: now the names, the date, and one last petal beside it
  names?.play();
  const date = hero.querySelector(".hero-date");
  gsap.delayedCall(NAMES_AT + (names?.duration() ?? 0) - 1.6, () => {
    date?.classList.add("is-inked");
    const petal = Object.assign(new Image(), { src: garden("/garden/petal-1.webp"), alt: "", className: "last-petal" });
    petal.setAttribute("aria-hidden", "true");
    date?.after(petal);
    play(petal, [
      { translate: "70px -300px", rotate: "-200deg", opacity: 0 },
      { translate: "-26px -205px", rotate: "-120deg", opacity: 1, offset: 0.35 },
      { translate: "34px -100px", rotate: "-20deg", offset: 0.68 },
      { translate: "0 0", rotate: "24deg" },
    ], 0.3, 2.3, "ease-in-out");
  });
  return true;
}
