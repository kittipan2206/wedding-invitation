import gsap from "gsap";
import { burstBloom } from "./bloom.js";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CONFIG_DEFAULTS } from "./config.js";
import { opener } from "./flowers-open.js";
import { BLUE, garden } from "./home.js";
import { curtainUp } from "./platform.js";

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
    async (es, io) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      await curtainUp;
      for (let i = 0; i <= last; i++) {
        frames[i] = new Image();
        frames[i].onload = () => draw();
        frames[i].src = garden(`/garden/bloom-${String(i).padStart(2, "0")}.webp`);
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

// Walking through the arches: each layer hangs at its own distance (z)
// and scrolling moves the eye forward, so size = 1 / distance — the same
// maths as a real camera. Layers fade out just before they pass the eye.
const PASS = 0.34;
export function gateLayer(z, eye) {
  const d = z - eye;
  if (d <= PASS * 0.6) return { scale: 1 / (PASS * 0.6), opacity: 0 };
  return {
    scale: 1 / d,
    // near: dissolves past the eye · far: paler, through the garden haze
    opacity: Math.min(1, (d - PASS * 0.6) / PASS) * gsap.utils.clamp(0.25, 1, 1.35 - d * 0.32),
  };
}

// All arches are painted on one screen-sized canvas. As separate scaled <img>
// layers they outgrew the graphics memory on big Retina screens, and the
// browser dropped pieces of them (straight cuts, then a flash as they returned).
const ARCHES = [3.3, 2, 1]; // far → near
const DAY_Z = 4.9; // the date stands past the last arch, in sight all the way…
const EYE_END = DAY_Z - 1; // …and the walk ends one step in front of it

// Petals shaken loose by the last arch: each flies in from outside the screen
// and settles on an oval round the date. Fixed numbers, so scrolling back
// lifts them off again along the same path.
const PETALS = Array.from({ length: 84 }, (_, i) => {
  const r = (k) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1; // −1…1
  return { a: i * 2.39996, far: 0.75 + Math.abs(r(1)) * 0.5, late: Math.abs(r(2)), off: r(3), size: 0.7 + Math.abs(r(4)) * 0.7, turn: r(5) * 7, kind: i % 3 };
});
export function petalAt(p, q, w, h) {
  const t = gsap.utils.clamp(0, 1, q * 1.6 - p.late * 0.6);
  const k = 1 - (1 - t) ** 3;
  const mix = (a, b) => a + (b - a) * k;
  const swirl = p.a - 1.5 * (1 - k);
  const far = Math.max(w, h) * p.far;
  const rx = Math.min(w * 0.46, h * 0.74) * (1 + p.off * 0.1);
  const ry = h * 0.44 * (1 + p.off * 0.12);
  return {
    x: w / 2 + Math.cos(swirl) * mix(far, rx),
    y: h * 0.49 + Math.sin(swirl) * mix(far, ry),
    turn: p.a + p.turn * (1 - k),
    alpha: Math.min(1, t * 5),
  };
}

// An arch is green from afar; its flowers open as the guest walks up to it
export const archOpen = (z, eye) => gsap.utils.clamp(0, 1, (eye - z + 2.3) / 1.1);

// Petals the arch lets go as the guest passes under it: [across, depth, start, turn]
const SHOWER = PETALS.slice(0, 22).map((p) => [p.off * 0.34, 0.12 + p.late * 0.7, p.late * 0.45, p.turn]);

// The two butterflies fly a little ahead, crossing over, and come to rest on the
// flowers of the date. x and y are in widths of the date's wreath, d is distance
const PERCH = [{ x: 0.2, y: -0.335, turn: 22 }, { x: 0.335, y: -0.225, turn: 52 }];
export function butterflyAt(i, eye) {
  const smooth = (a, b) => { const t = gsap.utils.clamp(0, 1, (eye - a) / (b - a)); return t * t * (3 - 2 * t); };
  const land = smooth(2.5, EYE_END - 0.12);
  const away = 1 - smooth(-1.15, -0.1);
  const fly = (e) => ({ x: Math.sin(e * 2.3 + i * 2.6) * 0.24 + away * (i ? 1 : -1), y: Math.sin(e * 3.7 + i * 1.7) * 0.11 - 0.04 + away * 0.3 });
  const at = fly(eye), next = fly(eye + 0.02);
  const mix = (a, b) => a + (b - a) * land;
  return {
    x: mix(at.x, PERCH[i].x),
    y: mix(at.y, PERCH[i].y),
    d: mix(1.35, DAY_Z - eye),
    turn: mix(gsap.utils.clamp(-48, 48, (next.x - at.x) * 2600), PERCH[i].turn),
    perched: land > 0.985,
  };
}

const loadPicture = (src) =>
  new Promise((done, fail) => {
    const img = Object.assign(new Image(), { onload: () => done(img), onerror: fail });
    img.src = src;
  });

// What stands on the ground, far → near: a row of grass and flowers on either
// side of the runner every few steps, one of them right at the feet of each
// arch. Those past CLEARING stand round the date, not in front of it: they come
// out of the haze once the date is in front of this canvas
const CLEARING = 4.5;
const FEET = 0.43; // the ground lies this far under the eye (in arch heights)
const ROWS = [6.7, 6, 5.4, 4.8, 4.2, 3.75, 3.28, 2.85, 2.42, 1.98, 1.65, 1.32, 0.98, 0.6, 0.25, -0.1, -0.5];
const STAND = [...ARCHES.map((z) => ({ z, arch: true })), ...ROWS.map((z, i) => ({ z, i }))].sort((a, b) => b.z - a.z);
// petals strewn on the runner: [distance, −1…1 across it, turn, kind]
const STREWN = PETALS.slice(0, 60).map((p, i) => [4.6 - i * 0.085, p.off, p.turn, p.kind]);

function initGate(scroller, still) {
  const gate = document.getElementById("gate");
  const cv = document.getElementById("gate-arches");
  const ctx = cv?.getContext("2d");
  if (!ctx) return;
  const line = gate.querySelector(".gate-line");
  const day = document.getElementById("day");
  const front = gate.querySelector(".day-flowers--front");
  const eye = { at: still ? EYE_END : -1.2 };
  const hills = gate.querySelector(".gate-hills");
  const stage = gate.querySelector(".day-stage");
  const pair = [0, 1].map(() => {
    const el = document.createElement("div");
    el.className = "butterfly";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = "<i></i><i></i><b></b>";
    cv.after(el);
    return el;
  });
  let arch = null;
  let openArch = null;
  let bed = null;
  let petals = [];

  const draw = () => {
    const d = DAY_Z - eye.at;
    // the invitation hangs over the first arch and is gone before that reaches it
    gsap.set(line, { autoAlpha: still ? 0 : gsap.utils.clamp(0, 1, (-0.5 - eye.at) / 0.35) });
    // the date: small and hazy through the arches, in front once they are passed
    gsap.set(day, { scale: 1 / d, autoAlpha: gsap.utils.clamp(0, 1, 1.45 - d * 0.13), zIndex: eye.at < ARCHES[0] ? 0 : 2 });
    gsap.set(front, { rotation: (Math.min(d, 3) - 1) * -9 });

    // so far away that they hardly come nearer
    gsap.set(hills, { scale: 1 + (eye.at + 1.2) * 0.04 });
    const span = stage.offsetWidth;
    pair.forEach((el, i) => {
      const b = butterflyAt(i, eye.at);
      gsap.set(el, { x: (b.x * span) / b.d, y: (b.y * span) / b.d, rotation: b.turn, fontSize: (span * 0.078) / b.d });
      el.classList.toggle("is-perched", b.perched);
    });

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!arch) return;
    const { width: w, height: h } = cv;
    const tall = Math.min(1.18 * h, 1.58 * w); // of an arch one step away
    const wide = (tall * arch.width) / arch.height;
    const crumb = tall * 0.022;
    STREWN.forEach(([z, across, turn, kind]) => {
      const { scale, opacity } = gateLayer(z, eye.at);
      const img = petals[kind];
      if (!opacity || !img?.naturalWidth) return;
      ctx.globalAlpha = opacity * 0.85;
      // lying flat: squashed by the slant of the view
      ctx.setTransform(scale, 0, 0, scale * 0.45, w / 2 + across * wide * 0.115 * scale, h / 2 + FEET * tall * scale);
      ctx.rotate(turn);
      ctx.drawImage(img, -crumb / 2, -crumb / 2, crumb, crumb);
    });
    STAND.forEach(({ z, i, arch: isArch }) => {
      const { scale, opacity } = gateLayer(z, eye.at);
      if (!opacity) return;
      ctx.globalAlpha = opacity;
      if (!isArch) {
        if (!bed) return;
        const round = z > CLEARING;
        if (round) ctx.globalAlpha *= gsap.utils.clamp(0, 1, (eye.at - ARCHES[0]) / 0.4);
        const long = wide * 2.3 * (1 + (i % 3) * 0.08);
        const high = (long * bed.height) / bed.width;
        [1, -1].forEach((side) => {
          ctx.setTransform(side * scale, 0, 0, scale, w / 2, h / 2);
          ctx.drawImage(bed, wide * (round ? 0.3 : 0.105), (FEET + 0.035) * tall - high, long, high);
        });
        return;
      }
      ctx.setTransform(z === 2 ? -scale : scale, 0, 0, scale, w / 2, h / 2);
      const p = archOpen(z, eye.at);
      ctx.drawImage(p < 1 && openArch ? openArch(p) : arch, -wide / 2, -tall * 0.45, wide, tall);
    });
    ARCHES.forEach((z) => {
      const q = (eye.at - z + 0.95) / 1.1; // from one step before the arch
      if (q <= 0) return;
      SHOWER.forEach(([across, depth, start, turn], i) => {
        const t = gsap.utils.clamp(0, 1, (q - start) / 0.6);
        const { scale, opacity } = gateLayer(z + depth, eye.at);
        const img = petals[i % 3];
        if (!t || !opacity || !img?.naturalWidth) return;
        const x = (across + Math.sin(t * 5 + turn) * 0.03) * wide;
        const y = (-0.36 + (FEET + 0.36) * t * (0.4 + 0.6 * t)) * tall;
        ctx.globalAlpha = opacity * Math.min(1, t * 6);
        ctx.setTransform(scale, 0, 0, scale * (t === 1 ? 0.45 : 1), w / 2 + x * scale, h / 2 + y * scale);
        ctx.rotate(turn + t * 4);
        ctx.drawImage(img, -crumb * 0.6, -crumb * 0.6, crumb * 1.2, crumb * 1.2);
      });
    });
    const q = (eye.at - 2.8) / (EYE_END - 2.8);
    if (q <= 0) return;
    const unit = Math.min(w, h) * 0.034;
    PETALS.forEach((p) => {
      const img = petals[p.kind];
      const { x, y, turn, alpha } = petalAt(p, q, w, h);
      if (!alpha || !img.naturalWidth) return;
      ctx.globalAlpha = alpha;
      ctx.setTransform(Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), x, y);
      ctx.drawImage(img, (-unit * p.size) / 2, (-unit * p.size) / 2, unit * p.size, unit * p.size);
    });
  };

  const fit = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(cv.clientWidth * dpr);
    cv.height = Math.round(cv.clientHeight * dpr);
    draw();
  };
  new ResizeObserver(fit).observe(cv);

  new IntersectionObserver(
    async (es, io) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      await curtainUp;
      petals = [1, 2, 3].map((n) => Object.assign(new Image(), { onload: draw, src: garden(`/garden/petal-${n}.webp`) }));
      // the feet melt into the grass
      const melt = (img) => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0);
        const g = x.createLinearGradient(0, c.height * 0.93, 0, c.height * 0.86);
        g.addColorStop(0, "transparent");
        g.addColorStop(1, "#000");
        x.globalCompositeOperation = "destination-in";
        x.fillStyle = g;
        x.fillRect(0, 0, c.width, c.height);
        return c;
      };
      loadPicture(garden("/garden/gate.webp")).then(async (img) => {
        arch = melt(img);
        draw();
        if (still) return;
        const leaves = await loadPicture("/garden/gate-leaves.webp");
        openArch = opener(arch, "gate", { leaves: melt(leaves), width: 1050 });
        draw();
      });
      // one strip of flower bed, its lower edge melting into the lawn
      const [grass, stems] = await Promise.all(["grass", "meadow-back"].map((n) => loadPicture(garden(`/garden/${n}.webp`))));
      const c = document.createElement("canvas");
      c.width = 1800;
      c.height = 250;
      const x = c.getContext("2d");
      x.drawImage(stems, 0, 10, 900, 262);
      x.drawImage(stems, 880, 0, 920, 268);
      x.drawImage(grass, 0, 95, 1800, 155);
      const g = x.createLinearGradient(0, 250, 0, 175);
      g.addColorStop(0, "transparent");
      g.addColorStop(1, "#000");
      x.globalCompositeOperation = "destination-in";
      x.fillStyle = g;
      x.fillRect(0, 0, 1800, 250);
      const side = x.createLinearGradient(0, 0, 70, 0); // …and into the runner
      side.addColorStop(0, "transparent");
      side.addColorStop(1, "#000");
      x.fillStyle = side;
      x.fillRect(0, 0, 1800, 250);
      bed = c;
      draw();
    },
    { root: scroller, rootMargin: "200% 0px" },
  ).observe(gate);

  if (still) return;
  gsap.to(eye, {
    at: EYE_END,
    ease: "none",
    onUpdate: draw,
    scrollTrigger: { trigger: gate, start: "top 30%", end: "bottom bottom", scrub: GLIDE },
  });
}

// The ayah: ink runs along each line from right to left as the guest scrolls,
// then its meaning comes up underneath
function initAyah() {
  const ayah = document.querySelector(".ayah");
  if (!ayah?.offsetWidth) return;
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: ayah, start: "top 78%", end: "center 50%", scrub: GLIDE },
  });
  ayah.querySelectorAll("blockquote span").forEach((line) => tl.fromTo(line, { "--ink": 0 }, { "--ink": 1, duration: 1 }));
  tl.from(ayah.querySelector("figcaption"), { opacity: 0, y: 16, duration: 0.7 }, "-=0.15");
}

// The two drives are drawn over the paper model by the scroll; flowers open
// where they pass, and the venue's arch grows when they meet there.
function initMap() {
  const card = document.getElementById("map-card");
  const masks = card?.querySelectorAll(".map-route-mask");
  if (!masks?.length) return;
  const bloom = { scale: 1, rotation: 0, duration: 0.2, ease: "back.out(1.8)" };
  const bud = { scale: 0, rotation: -120, transformOrigin: "50% 50%" };
  const arch = card.querySelector(".map-gate");
  const tl = gsap
    .timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: card, start: "top 70%", end: "bottom 90%", scrub: GLIDE },
    })
    .fromTo(card.querySelector("svg"), { rotationX: 30, scale: 0.92, transformPerspective: 1100, transformOrigin: "50% 100%" }, { rotationX: 0, scale: 1, duration: 0.6 }, 0)
    .fromTo(masks, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1 }, 0);
  card.querySelectorAll(".map-flower").forEach((f) => tl.fromTo(f, bud, bloom, +f.dataset.at));
  tl.fromTo(card.querySelector(".map-glow"), { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.9)
    .fromTo(arch, { scale: 0, transformOrigin: "50% 93%" }, { scale: 1, duration: 0.35, ease: "back.out(1.6)" }, 0.95)
    .fromTo(card.querySelector(".map-label--venue"), { opacity: 0 }, { opacity: 1, duration: 0.12 }, 1.18)
    .call(() => {
      if (tl.scrollTrigger.direction < 0) return;
      const r = arch.getBoundingClientRect();
      burstBloom(r.left + r.width / 2, r.top + r.height / 2, { n: 14, reach: 90 });
    }, null, 1.25);
}

// Sections as sheets of paper laid over the garden, every one cut with the same
// long quiet curve (garden.css turns every other one round)
const SHEETS = ["#countdown", "#details", "#rsvp", "#guestbook", "#gallery", "footer"];
const CUT = '<svg class="cut" viewBox="0 0 1200 90" preserveAspectRatio="none"><path d="M-40 90V74C300 20 760 14 1240 60V90Z"/></svg>';
function layPaper() {
  SHEETS.forEach((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.setAttribute("aria-hidden", "true");
    // the countdown's sheet ends before the arches, so it is cut there too
    sheet.innerHTML = CUT + (sel === "#countdown" ? `<div class="sheet-foot">${CUT}</div>` : "");
    el.prepend(sheet);
  });
}

export function initGarden() {
  layPaper();
  const scroller = document.querySelector(".snap-wrap");
  if (!scroller) return;
  gsap.registerPlugin(ScrollTrigger);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  ScrollTrigger.defaults({ scroller });
  initBloom(scroller, still);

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

  // The browser's own bars wear the colour of what lies under them: the garden's
  // pink, or paper (Safari takes it from the page, others from the meta tag)
  const bar = document.querySelector('meta[name="theme-color"]');
  const dress = (colour) => {
    document.body.style.backgroundColor = colour;
    bar?.setAttribute("content", colour);
  };
  ScrollTrigger.create({
    trigger: "#details",
    start: "top 40%",
    // not onToggle: the last pixel of the page would count as having left the paper
    onEnter: () => dress("#fffaf3"),
    onLeaveBack: () => dress(BLUE ? "#dce8f4" : "#f8dedb"),
  });

  // photos, wishes and config arrive late and change the page's height
  let t;
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  const grown = new ResizeObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => ScrollTrigger.refresh(), 200);
  });
  ["countdown", "guestbook-feed", "rsvp-form"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) grown.observe(el);
  });

  // sheets sink as the next one slides over them (garden.css); measure without it
  ScrollTrigger.addEventListener("refreshInit", () => scroller.classList.add("is-measuring"));
  ScrollTrigger.addEventListener("refresh", () => scroller.classList.remove("is-measuring"));

  initGate(scroller, still);
  if (still) return;
  initAyah();
  initMap();

  // a vine grows up the edge of a card as it arrives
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
