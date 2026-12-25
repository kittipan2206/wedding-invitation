import gsap from "gsap";
import { garden } from "./home.js";

// A puff of real petals: thrown up from a point, slowed by the air, then
// drifting down as they turn. Used by the heart button, a sent blessing and
// the envelope as its flap opens.
const MAX_LIVE = 90; // a very fast tapper must not flood a cheap phone
let live = 0;

export function burstBloom(
  x = innerWidth / 2,
  y = innerHeight / 2,
  { n = 34, reach = 150, fall = 1 } = {},
) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rnd = gsap.utils.random;

  for (let i = 0; i < n && live < MAX_LIVE; i++) {
    live++;
    const size = rnd(11, 25);
    const el = document.createElement("img");
    el.src = garden(`/garden/petal-${(i % 3) + 1}.webp`);
    el.alt = "";
    el.className = "burst-petal";
    el.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    document.body.appendChild(el);

    const angle = rnd(-1.25, 1.25); // 0 = straight up
    const throwFor = rnd(0.45, 0.75);
    const fallFor = rnd(1.5, 2.6) * fall;
    const up = Math.cos(angle) * reach * rnd(0.55, 1.15);
    const side = Math.sin(angle) * reach * rnd(0.7, 1.2);
    gsap
      .timeline({
        onComplete: () => {
          el.remove();
          live--;
        },
      })
      .fromTo(el, { scale: 0.2 }, { scale: 1, duration: 0.3, ease: "power2.out" }, 0)
      .to(el, { y: -up, duration: throwFor, ease: "power3.out" }, 0)
      .to(el, { y: -up + rnd(150, 290) * fall, duration: fallFor, ease: "sine.in" }, throwFor)
      .to(el, { x: side, duration: throwFor * 1.3, ease: "power3.out" }, 0)
      .to(el, { x: `+=${rnd(-34, 34)}`, duration: fallFor / 2, ease: "sine.inOut", yoyo: true, repeat: 1 }, throwFor * 1.3)
      .to(el, { rotation: rnd(-280, 280), rotationY: rnd(120, 420), duration: throwFor + fallFor, ease: "power1.out" }, 0)
      .to(el, { opacity: 0, duration: 0.6, ease: "none" }, throwFor + fallFor - 0.6);
  }
}
