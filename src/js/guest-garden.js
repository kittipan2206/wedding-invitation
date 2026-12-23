// The guests' garden: every blessing is one flower in the last meadow.
// Tap a flower to read who planted it and what they wrote.
const MINE_KEY = "my_blessing_v1";
const KINDS = 6;
// neighbours stand at different heights so their heads never line up
const HEIGHTS = [0.8, 1, 0.62, 0.9, 0.7];
// ponytail: every blessing is a DOM node; swap for a windowed list past ~400 guests
const SWAYING = 40; // only this many move in the wind (graphics memory)

const keyOf = (e) => `${e.name}\n${e.message}`;

// 0, 1, -1, 2, -2 … — the oldest flower stands in the middle and new ones join
// at the edges, so nobody's flower moves when another guest plants theirs
export const slotOf = (i) => (i % 2 ? (i + 1) / 2 : -i / 2);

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

  bed.replaceChildren(
    ...entries.map((entry, n) => {
      const i = entries.length - 1 - n;
      const slot = slotOf(i);
      const own = keyOf(entry) === mine;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "guest-flower";
      b.classList.toggle("is-mine", own);
      b.classList.toggle("sways", i < SWAYING);
      b.setAttribute("aria-label", `อ่านคำอวยพรจาก ${entry.name}`);
      b.style.setProperty("--slot", slot);
      b.style.setProperty("--h", HEIGHTS[i % HEIGHTS.length]);
      b.style.setProperty("--flip", i % 3 === 1 ? -1 : 1);
      b.style.setProperty("--wait", `${Math.min(Math.abs(slot) * 0.09, 1.4)}s`);
      const img = document.createElement("img");
      img.src = `/garden/stem-${kindOf(entry)}.webp`;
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
  bed.style.setProperty("--reach", Math.floor(entries.length / 2));

  const hint = document.getElementById("garden-hint");
  if (hint)
    hint.textContent = entries.length
      ? `${entries.length} คำอวยพรในสวนนี้ แตะดอกไม้เพื่ออ่าน`
      : "สวนนี้รอดอกแรกจากคุณ";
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

  // the flowers come up out of the grass when it is on screen; the petals
  // falling through the rest of the page stop here
  new IntersectionObserver(
    ([e]) => {
      view.classList.toggle("is-up", e.isIntersecting);
      document.body.classList.toggle("at-garden", e.isIntersecting);
    },
    { root: scroller, threshold: 0.15 },
  ).observe(view);
}
