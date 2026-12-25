import gsap from "gsap";
import { burstBloom } from "./bloom.js";
import { BLUE } from "./home.js";

const SHEET_URL =
  "https://script.google.com/macros/s/AKfycbx3xzXnYpTqjmhY7MjYrgQ03c_9TvtNgYtiP_afh9VbOTDt6E_8As_u32FSX7yKAoQG/exec";

const FLUSH_DELAY_MS = 900;
const WREATH_KEY = "heart_wreath_v1";

// Where each flower sits: evenly spaced points round a heart, bottom tip first
// and then up both sides, so the wreath grows like a climbing plant.
export const WREATH = [
  [0, 17],
  [4.9, 10.2],
  [-4.9, 10.2],
  [11.3, 4.6],
  [-11.3, 4.6],
  [15.8, -2.5],
  [-15.8, -2.5],
  [13.0, -10.0],
  [-13.0, -10.0],
  [5.0, -11.4],
  [-5.0, -11.4],
  [0, -7.5],
];
const KINDS = BLUE ? ["sky", "lilac", "butter", "sky", "mint", "sky"] : ["pink", "lilac", "butter", "pink", "sky", "mint"];

// IMPORTANT: the POST fires ONLY after GET ?type=hearts confirms the backend
// supports hearts. The GAS doPost treats any unrecognized POST as an RSVP
// (blank row + Telegram notification), so an unguarded send is NOT harmless.
export function initHearts() {
  const btn = document.getElementById("send-heart-btn");
  if (!btn) return;

  const countEl = document.getElementById("heart-count");
  const countWrap = document.querySelector(".heart-count-wrap");
  const hintEl = document.getElementById("heart-hint");
  const wreath = document.getElementById("heart-wreath");

  let heartsSupported = false;
  let pending = 0;
  let flushTimer = null;
  const flowers = [];

  // a garland of leaves is there from the start, one sprig from each spot to
  // the next one up its side; taps open the flowers on it
  const place = (el, [x, y]) => {
    el.style.left = `${50 + x * 2.55}%`;
    el.style.top = `${46 + y * 2.65}%`;
    wreath?.appendChild(el);
  };
  WREATH.slice(0, -1).forEach((from, i) => {
    for (const next of i ? [i + 2] : [1, 2]) {
      const to = WREATH[Math.min(next, WREATH.length - 1)];
      const leaf = document.createElement("img");
      leaf.className = "wreath-leaf";
      leaf.src = "/garden/one-leaf.webp";
      leaf.alt = "";
      leaf.style.rotate = `${(Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI + 90}deg`;
      place(leaf, from);
    }
  });

  // Capability probe — backend must answer {count: N} to unlock sending
  fetch(`${SHEET_URL}?type=hearts`, { redirect: "follow" })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && typeof data.count === "number") {
        heartsSupported = true;
        if (countEl) countEl.textContent = data.count;
        if (countWrap) countWrap.style.display = "inline";
      }
    })
    .catch(() => {});

  function hint() {
    if (!hintEl) return;
    const left = WREATH.length - flowers.length;
    hintEl.textContent = !flowers.length
      ? "แตะหัวใจให้ดอกไม้บาน"
      : left
        ? `อีก ${left} ดอกจะเต็มวง`
        : "เต็มวงแล้ว ขอบคุณนะ";
  }

  function plant(animate = true) {
    const i = flowers.length;
    if (!wreath || i >= WREATH.length) return;
    const el = document.createElement("div");
    el.className = "wreath-flower";
    el.innerHTML = `<img class="wreath-head" src="/garden/one-${KINDS[i % KINDS.length]}.webp" alt="" style="scale:${i % 3 ? 0.84 : 1.1}" />`;
    place(el, WREATH[i]);
    flowers.push(el);
    if (!animate) return;
    // the head opens with a slow quarter-turn
    gsap.from(el.querySelector(".wreath-head"), { scale: 0, rotation: -110, duration: 1.1, ease: "back.out(1.4)", delay: 0.08 });
  }

  for (let n = Math.min(WREATH.length, Number(localStorage.getItem(WREATH_KEY)) || 0); n > 0; n--)
    plant(false);
  hint();

  function flush() {
    if (!pending) return;
    const count = pending;
    pending = 0;
    fetch(SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "heart", count }),
    }).catch(() => {});
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      clearTimeout(flushTimer);
      flush();
    }
  });

  btn.addEventListener("click", () => {
    if (navigator.vibrate) navigator.vibrate(8);

    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const wasFull = flowers.length >= WREATH.length;

    if (!wasFull) {
      plant();
      localStorage.setItem(WREATH_KEY, flowers.length);
      hint();
    }
    if (!wasFull && flowers.length === WREATH.length) {
      // the last flower closes the ring: petals everywhere, and a slow wave
      // runs round the wreath
      burstBloom(x, y, { n: 46, reach: 230 });
      gsap.to(flowers, { scale: 1.16, duration: 0.45, ease: "sine.inOut", yoyo: true, repeat: 1, stagger: 0.05, delay: 0.35 });
    } else {
      burstBloom(x, y, { n: 5, reach: 120 });
      if (wasFull)
        gsap.fromTo(gsap.utils.random(flowers), { rotation: 0 }, { rotation: 360, duration: 1.4, ease: "power3.out" });
    }

    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, FLUSH_DELAY_MS);

    if (!heartsSupported) return;
    pending++;
    // the total ticks up in place
    countEl.textContent = Number(countEl.textContent || 0) + 1;
  });
}
