import gsap from "gsap";
import Lenis from "lenis";

// Weight. Two halves:
//  1. Mouse wheel / trackpad: Lenis glides between wheel notches. Touch is
//     left alone — a phone's own momentum already feels right, and nothing
//     here ever holds or redirects a finger.
//  2. Everything on the page has mass: scroll speed pushes a damped spring,
//     so flowers trail behind the page, then swing and settle.
const STIFFNESS = 58;
const DAMPING = 7.5; // under-damped: one soft overshoot, not a wobble
const FULL_SPEED = 2600; // px/s that pushes the spring all the way

// one step of the spring; x follows `target` with inertia
export function springStep(s, target, dt) {
  s.v += ((target - s.x) * STIFFNESS - s.v * DAMPING) * dt;
  s.x += s.v * dt;
  return s;
}

// [selector, what a full push (x = 1) does]
const MASS = [
  [".snap-wrap .g-tl", (x) => ({ rotate: `${x * 6}deg` })],
  [".snap-wrap .g-tr", (x) => ({ rotate: `${x * -6}deg` })],
  [".snap-wrap .g-side-l, .snap-wrap .g-bl", (x) => ({ translate: `0 ${x * 26}px`, rotate: `${x * 2.2}deg` })],
  [".snap-wrap .g-side-r, .snap-wrap .g-br", (x) => ({ translate: `0 ${x * 26}px`, rotate: `${x * -2.2}deg` })],
  [".g-one, .g-near", (x) => ({ translate: `0 ${x * 40}px`, rotate: `${x * 24}deg` })],
  [".vine", (x) => ({ rotate: `${x * 3}deg` })],
  [".details-cards, .travel-items, .map-card, .rsvp-form, .gb-entry", (x) => ({ translate: `0 ${x * 12}px` })],
];

export function initScrollFeel() {
  const wrap = document.querySelector(".snap-wrap");
  if (!wrap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const lenis = new Lenis({
      wrapper: wrap,
      content: wrap,
      naiveDimensions: true, // the page grows as photos and wishes arrive
      allowNestedScroll: true, // text boxes and the photo strip keep their own
      lerp: 0.085,
    });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
  }

  // only what is on screen gets moved
  const bodies = new Map();
  const seen = new IntersectionObserver(
    (es) => es.forEach((e) => (bodies.get(e.target).on = e.isIntersecting)),
    { root: wrap, rootMargin: "25% 0px" },
  );
  const adopt = () =>
    MASS.forEach(([sel, move]) =>
      document.querySelectorAll(sel).forEach((el) => {
        if (bodies.has(el)) return;
        bodies.set(el, { move, on: false });
        seen.observe(el);
      }),
    );
  adopt();
  const feed = document.getElementById("guestbook-feed");
  if (feed) new MutationObserver(adopt).observe(feed, { childList: true });

  const petals = () => document.querySelectorAll(".petal-rain-particle");
  const s = { x: 0, v: 0 };
  let last = wrap.scrollTop;
  let awake = false;

  function tick(_t, ms) {
    const dt = Math.min(ms, 34) / 1000;
    const top = wrap.scrollTop;
    const speed = (top - last) / (dt || 0.016);
    last = top;
    springStep(s, gsap.utils.clamp(-1, 1, speed / FULL_SPEED), dt);
    if (!speed && Math.abs(s.x) < 0.002 && Math.abs(s.v) < 0.01) {
      s.x = s.v = 0;
      awake = false;
      gsap.ticker.remove(tick);
    }
    bodies.forEach((b, el) => b.on && Object.assign(el.style, b.move(s.x)));
    // loose petals are light: the page's draught carries them furthest
    petals().forEach((el, i) => (el.style.translate = `0 ${-s.x * (70 + (i % 4) * 45)}px`));
  }
  wrap.addEventListener(
    "scroll",
    () => {
      if (awake) return;
      awake = true;
      last = wrap.scrollTop;
      gsap.ticker.add(tick);
    },
    { passive: true },
  );
}
