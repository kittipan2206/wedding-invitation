import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// The album's peak: one polaroid of the couple opens up to the whole screen as
// the guest scrolls, then settles back on the page as the first of the strip.
// It follows the scroll both ways and never holds it (garden.css: .has-moment).

const clamp01 = gsap.utils.clamp(0, 1);
const ease = gsap.parseEase("sine.inOut");
const mix = (a, b, t) => a + (b - a) * t;

// 0 = a polaroid, 1 = as large as it gets, over the scene's progress p
export const openness = (p) => ease(clamp01((p - 0.04) / 0.36)) - ease(clamp01((p - 0.58) / 0.36));

// The picture at its largest: edge to edge while at least half of it can still
// be seen, otherwise (a tall photo on a wide screen) one big print
export function largest(view, aspect) {
  const screen = view.w / view.h;
  if (screen >= aspect / 2 && screen <= aspect * 2) return { w: view.w + 2, h: view.h + 2 };
  const w = Math.min(view.w * 0.8, view.h * 0.76 * aspect);
  return { w, h: w / aspect, print: true };
}

// CSS `object-fit: cover` by hand: size and offset of a photo inside a box
export function cover(box, aspect, [fx, fy], zoom = 1) {
  const w = Math.max(box.w, box.h * aspect) * zoom;
  const h = w / aspect;
  return { w, h, x: (box.w - w) * fx, y: (box.h - h) * fy };
}

// where an element lies in `root`, whatever transforms are playing on it
function place(el, root) {
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== root; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

// The strip on its own: polaroids lie flat on the page and stand up one after
// another as the section scrolls in (resting tilt = the CSS nth-child tilt)
const FLAT = { rotationX: 64, y: 36, transformPerspective: 700, transformOrigin: "50% 100%" };
const flatTurn = (i) => (i % 2 ? 7 : -9) + (i % 3) * 2;
const restTurn = (i) => (i % 2 ? 1.6 : -2);

function rise(grid) {
  [...grid.children].forEach((el, i) =>
    gsap.fromTo(
      el,
      { ...FLAT, rotation: flatTurn(i) },
      {
        rotationX: 0,
        rotation: restTurn(i),
        y: 0,
        ease: "power1.out",
        scrollTrigger: { trigger: grid, start: `top ${98 - i * 5}%`, end: `top ${62 - i * 2}%`, scrub: 0.6 },
      },
    ),
  );
}

function moment(section, grid, card, scroller) {
  const view = section.querySelector(".album-view");
  const thumb = card.querySelector("img");
  const small = card.querySelector(".polaroid-caption");
  const focus = (thumb.style.objectPosition || "50% 50%").split(" ").map((v) => parseFloat(v) / 100);

  const el = document.createElement("div");
  el.className = "moment";
  el.innerHTML = '<div class="moment-paper"><p class="polaroid-caption"></p></div><div class="moment-pic"><img></div>';
  const [paper, pic] = el.children;
  const caption = paper.firstChild;
  const img = pic.firstChild;
  caption.textContent = small.textContent;
  img.alt = thumb.alt; // it stands in for the polaroid, which is hidden meanwhile
  img.style.backgroundImage = thumb.style.backgroundImage;
  pic.addEventListener("click", () => card.click());
  view.append(el);
  section.classList.add("has-moment");

  let aspect = 3 / 4;
  let m;
  const state = { p: 0 };

  function draw() {
    if (!m) return;
    const { p } = state;
    const open = openness(p);
    section.classList.toggle("is-open", open > 0.1);
    section.classList.toggle("is-landed", p > 0.999);
    const home = p < 0.5 ? m.start : { ...m.slot, x: m.slot.x - grid.scrollLeft };
    const x = mix(home.x, m.view.w / 2, open);
    const y = mix(home.y, m.middle, open);
    const w = mix(home.w, m.full.w, open);
    const h = mix(home.h, m.full.h, open);
    const at = `translate(${x}px, ${y}px) rotate(${mix(restTurn(0), 0, open)}deg)`;

    // the paper keeps its margins in proportion to the picture
    const k = w / m.slot.w;
    const top = m.edge * k;
    const pw = w + 2 * top;
    const ph = h + top + m.foot * k;
    paper.style.transform = `${at} translate(${-pw / 2}px, ${-h / 2 - top}px) scale(${pw / m.paper.w}, ${ph / m.paper.h})`;
    const tall = ph / m.paper.h;
    caption.style.transform = `translateY(${(top + h + m.gap * k) / tall}px) scaleY(${pw / m.paper.w / tall})`;

    // the frame is stretched, the photo inside it un-stretched: only transforms
    // move, so nothing is painted again on the way
    const sx = w / m.full.w;
    const sy = h / m.full.h;
    const c = cover({ w, h }, aspect, focus, 1 + 0.07 * open * clamp01((p - 0.04) / 0.54));
    pic.style.transform = `${at} translate(${-w / 2}px, ${-h / 2}px) scale(${sx}, ${sy})`;
    img.style.transform = `translate(${c.x / sx}px, ${c.y / sy}px) scale(${c.w / sx / m.photo.w}, ${c.h / sy / m.photo.h})`;
  }

  function measure() {
    const box = place(card, view);
    const shot = { x: thumb.offsetLeft, y: thumb.offsetTop, w: thumb.offsetWidth, h: thumb.offsetHeight };
    const screen = { w: view.clientWidth, h: scroller.clientHeight };
    const full = largest(screen, aspect);
    // a polaroid turns about its own middle, which lies below the picture's
    const lean = ((box.h - 2 * shot.y - shot.h) / 2) * Math.sin((restTurn(0) * Math.PI) / 180);
    const slot = { x: box.x + shot.x + shot.w / 2 + lean, y: box.y + shot.y + shot.h / 2, w: shot.w, h: shot.h };
    const grown = full.w / shot.w; // everything is laid out at its largest, so it is never blown up
    m = {
      view: screen,
      full,
      slot,
      start: { x: screen.w / 2, y: slot.y, w: shot.w * 1.12, h: shot.h * 1.12 },
      edge: shot.y,
      foot: box.h - shot.y - shot.h,
      gap: small.offsetTop - shot.y - shot.h,
      paper: { w: box.w * grown, h: box.h * grown },
      photo: cover(full, aspect, focus),
      // a print is centred by its paper, which is deeper at the foot
      middle: screen.h / 2 - (full.print ? ((box.h - 2 * shot.y - shot.h) * grown) / 2 : 0),
    };
    const px = (node, s) => Object.assign(node.style, { width: `${s.w}px`, height: `${s.h}px` });
    px(paper, m.paper);
    px(pic, full);
    px(img, m.photo);
    paper.style.setProperty("--k", grown);
    caption.style.fontSize = `${parseFloat(getComputedStyle(small).fontSize) * grown}px`;
    draw();
  }

  img.addEventListener("load", () => {
    aspect = img.naturalWidth / img.naturalHeight;
    measure();
  });
  // the strip's own small picture first, the sharp one as soon as it is ready
  const near = new IntersectionObserver(
    (es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      near.disconnect();
      img.src = thumb.getAttribute("src") || thumb.dataset.src;
      const sharp = new Image();
      sharp.src = card.dataset.moment;
      sharp.decode().then(() => (img.src = sharp.src), () => {});
    },
    { root: scroller, rootMargin: "200% 0px" },
  );
  near.observe(section);
  grid.addEventListener("scroll", draw, { passive: true });

  const others = [...grid.children].filter((c) => c !== card);
  gsap
    .timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: section,
        start: "top top",
        end: () => `+=${section.offsetHeight - view.offsetHeight}`,
        scrub: 0.6,
        onRefresh: measure,
      },
    })
    .to(state, { p: 1, duration: 1, onUpdate: draw }, 0)
    .fromTo(
      others,
      { ...FLAT, x: 90, opacity: 0, rotation: (i) => flatTurn(i + 1) },
      { rotationX: 0, x: 0, y: 0, opacity: 1, rotation: (i) => restTurn(i + 1), duration: 0.2, stagger: 0.03, ease: "power1.out" },
      0.68,
    );
  measure();

  return () => {
    near.disconnect();
    grid.removeEventListener("scroll", draw);
    section.classList.remove("has-moment", "is-open", "is-landed");
    el.remove();
  };
}

// gallery.js fills the strip once the photos arrive and drops a polaroid whose
// photo is gone, so the scene is set up from whatever is in the strip
export function initAlbum() {
  const section = document.getElementById("gallery");
  const grid = document.getElementById("gallery-preview-grid");
  const scroller = document.querySelector(".snap-wrap");
  if (!section || !grid || !scroller) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let ctx;
  let live = null;
  const bind = () => {
    const card = grid.querySelector("[data-moment]");
    if (live && card === live) return ScrollTrigger.refresh();
    ctx?.revert();
    // the scene makes the page longer: never under a guest who is already here
    // or further down, and not on a phone lying on its side
    const ahead = section.getBoundingClientRect().top > scroller.clientHeight;
    live = ahead && scroller.clientHeight >= 540 ? card : null;
    ctx = gsap.context(() => (live ? moment(section, grid, live, scroller) : rise(grid)));
    ScrollTrigger.refresh();
  };
  bind();
  new MutationObserver(bind).observe(grid, { childList: true });
}
