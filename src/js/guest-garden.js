// The guests' garden: every blessing is one flower in the last meadow, around
// the two that the couple planted. Tap one to read who it is from.
import { CONFIG_DEFAULTS } from "./config.js";
import { BLUE } from "./home.js";

const MINE_KEY = "my_blessing_v1";
const KINDS = 6;
// neighbours stand at different heights so their heads never line up
// (side by side in the bed: every second one of these)
const HEIGHTS = [0.84, 0.92, 0.6, 0.68, 0.78];
// ponytail: every blessing is a DOM node; swap for a windowed list past ~400 guests
const SWAYING = 40; // only this many move in the wind (graphics memory)

const keyOf = (e) => `${e.name}\n${e.message}`;

// -1, 1, then -2.5, 2.5, -3.5 … — the couple's own two stand in the middle with a
// little air around them, and new flowers join at the edges, so nobody's flower
// moves when another guest plants theirs
export const slotOf = (i) => (i % 2 ? 1 : -1) * (i < 2 ? 1 : Math.floor(i / 2) + 1.5);

// No guest ever finds the garden empty: a rose from May, a hydrangea from Non,
// the one who hosts the day first
const couple = () => {
  const c = { ...CONFIG_DEFAULTS, ...window.__weddingConfig };
  const two = [
    { name: c.bride_name, message: "ขอบคุณที่มาเยี่ยมสวนของเรานะ", kind: 1, h: 0.86 },
    { name: c.groom_name, message: "ปลูกเพิ่มข้างๆ ได้เลย มีที่ให้ทุกคน", kind: 6, h: 0.96 },
  ];
  return BLUE ? two.reverse() : two;
};

export function kindOf(entry) {
  let h = 0;
  for (const c of keyOf(entry)) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return (h % KINDS) + 1;
}

export function rememberMine(entry) {
  try {
    localStorage.setItem(MINE_KEY, keyOf(entry));
  } catch {}
}

let entries = [];

export function closeNote() {
  const note = document.getElementById("garden-note");
  if (!note || note.hidden) return;
  note.hidden = true;
  document.querySelector(".guest-flower.is-open")?.classList.remove("is-open");
}

function openNote(flower, entry) {
  const note = document.getElementById("garden-note");
  const footer = flower.closest("footer");
  if (!note || !footer) return;
  closeNote();
  flower.classList.add("is-open");
  note.querySelector(".garden-note-msg").textContent = entry.message;
  note.querySelector(".garden-note-name").textContent = `จาก ${entry.name}`;
  note.hidden = false;
  note.scrollTop = 0;
  // stands just above its flower, kept inside the screen
  const f = flower.getBoundingClientRect();
  const box = footer.getBoundingClientRect();
  const half = note.offsetWidth / 2 + 14;
  const x = f.left + f.width / 2 - box.left;
  note.style.left = `${Math.min(Math.max(x, half), Math.max(half, box.width - half))}px`;
  note.style.bottom = `${box.bottom - f.top + 12}px`;
}

// `list` is newest first, the way the guestbook delivers it
export function showGarden(list) {
  const bed = document.getElementById("guest-garden-bed");
  if (!bed) return;
  closeNote();
  entries = (list || []).filter((e) => e && e.name && e.message);
  let mine = null;
  try {
    mine = localStorage.getItem(MINE_KEY);
  } catch {}

  const planted = [...couple(), ...[...entries].reverse()]; // oldest first
  bed.replaceChildren(
    ...planted.map((entry, i) => {
      const slot = slotOf(i);
      const ours = i < 2;
      const own = !ours && keyOf(entry) === mine;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "guest-flower";
      b.classList.toggle("is-couple", ours);
      b.classList.toggle("is-mine", own);
      b.classList.toggle("sways", i < SWAYING);
      b.setAttribute("aria-label", `${ours ? "อ่านข้อความ" : "อ่านคำอวยพร"}จาก ${entry.name}`);
      b.style.setProperty("--slot", slot);
      b.style.setProperty("--h", entry.h ?? HEIGHTS[i % HEIGHTS.length]);
      b.style.setProperty("--flip", i % 3 === 1 ? -1 : 1);
      // the pair comes up first, then the guests' flowers around it
      b.style.setProperty("--wait", `${ours ? 0 : Math.min(0.4 + Math.abs(slot) * 0.09, 1.8)}s`);
      const img = document.createElement("img");
      img.src = `/garden/stem-${entry.kind ?? kindOf(entry)}.webp`;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      b.append(img);
      if (own) {
        const tag = document.createElement("span");
        tag.textContent = "ของคุณ";
        b.append(tag);
      }
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        b.classList.contains("is-open") ? closeNote() : openNote(b, entry);
      });
      return b;
    }),
  );
  bed.style.setProperty("--reach", Math.abs(slotOf(planted.length - 1)));

  const hint = document.getElementById("garden-hint");
  if (hint)
    hint.textContent = entries.length
      ? `${entries.length} ดอกจากแขกในสวนนี้\nแตะดอกไม้เพื่ออ่านคำอวยพร`
      : "เราปลูกไว้ให้แล้วสองดอก\nดอกต่อไปเป็นของคุณ";
  centre();
}

export const plantFlower = (entry) => showGarden([entry, ...entries]);

function centre() {
  const view = document.getElementById("guest-garden");
  if (!view) return;
  const own = view.querySelector(".is-mine");
  view.scrollLeft = own
    ? own.offsetLeft - view.clientWidth / 2
    : (view.scrollWidth - view.clientWidth) / 2;
}

export function initGuestGarden() {
  const view = document.getElementById("guest-garden");
  if (!view) return;
  showGarden(); // the couple's two are there before the guests' blessings load
  const scroller = document.querySelector(".snap-wrap");
  const goTo = (id) =>
    scroller?.scrollTo({ top: document.getElementById(id).offsetTop, behavior: "smooth" });
  document.getElementById("plant-btn")?.addEventListener("click", () => goTo("guestbook"));
  document.getElementById("see-garden-btn")?.addEventListener("click", () => {
    centre();
    goTo("garden");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#garden-note")) closeNote();
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeNote());
  view.addEventListener("scroll", closeNote, { passive: true });

  // the flowers come up out of the grass when it is on screen
  new IntersectionObserver(
    ([e]) => view.classList.toggle("is-up", e.isIntersecting),
    { root: scroller, threshold: 0.15 },
  ).observe(view);
}
