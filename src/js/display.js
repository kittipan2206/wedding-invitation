import { qrDataUrl } from "./qr.js";
import { fetchConfig, injectConfig, scriptNames } from "./config.js";
import { kindOf } from "./guest-garden.js";

const SHEET_URL =
  "https://script.google.com/macros/s/AKfycbx3xzXnYpTqjmhY7MjYrgQ03c_9TvtNgYtiP_afh9VbOTDt6E_8As_u32FSX7yKAoQG/exec";

const POLL_INTERVAL = 30_000; // poll every 30 s
const SLIDE_INTERVAL = 10_000; // switch photo every 10 s
const PAGE_ROTATE_MS = 20_000; // auto-rotate every 20 s

function getPageSize() {
  const w = window.innerWidth;
  if (w <= 700) return 3; // mobile: 1 col × 3 rows
  // tablet, or a photo beside the blessings: 2 col × 2 rows
  if (w <= 1024 || document.body.classList.contains("has-photos")) return 4;
  return 6; // TV/desktop: 3 col × 2 rows
}

let PAGE_SIZE = getPageSize();

let allEntries = [];
let knownKeys = new Set();
let polled = false; // has the first list arrived?
const NEW_FOR_MS = 60_000;
const newUntil = new Map(); // entry key → when it stops being marked "ใหม่"
let currentPage = 0;
let pageTimer = null;
let transitioning = false;
let featuredKey = null; // tracks key of currently displayed featured entry

// ── Helpers ───────────────────────────────────────────────────────────────────

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function entryKey(e) {
  return `${e.name}||${e.message}`;
}

function totalPages() {
  const remaining = Math.max(0, allEntries.length - 1);
  return Math.max(1, Math.ceil(remaining / PAGE_SIZE));
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ── Fetch ─────────────────────────────────────────────────────────────────────

async function fetchEntries() {
  try {
    const res = await fetch(SHEET_URL, { method: "GET", redirect: "follow" });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

// The same flower the blessing planted in the site's garden
const flowerImg = (e) =>
  `<img class="display-flower" src="/garden/stem-${kindOf(e)}.webp" alt="" />`;

const isNew = (key) => (newUntil.get(key) ?? 0) > Date.now();

// Rises in with a "ใหม่" badge; whichever page shows it, for one minute in all
function markNew(card, cls) {
  if (!isNew(card.dataset.key)) return;
  card.classList.add(cls);
  card.insertAdjacentHTML("beforeend", '<span class="card-badge">ใหม่</span>');
  setTimeout(() => {
    card.classList.remove(cls);
    card.querySelector(".card-badge")?.remove();
  }, newUntil.get(card.dataset.key) - Date.now());
}

// ── Featured card builder (pinned top) ──────────────────────────────────────────────

function buildFeaturedCard(e) {
  const card = document.createElement("div");
  card.className = "featured-card";
  card.dataset.key = entryKey(e);
  card.innerHTML = `
    ${flowerImg(e)}
    <div class="display-card-body">
      <p class="featured-msg">${escHtml(e.message)}</p>
      <p class="featured-name">จาก ${escHtml(e.name)}</p>
    </div>`;
  markNew(card, "featured-card--new");
  return card;
}

function renderFeatured() {
  const el = document.getElementById("display-featured");
  if (!el) return;

  if (allEntries.length === 0) {
    el.innerHTML =
      '<p class="display-empty">สแกน QR แล้วเป็นคนแรกที่ฝากคำอวยพร</p>';
    featuredKey = null;
    return;
  }

  const entry = allEntries[0];
  const key = entryKey(entry);
  if (key === featuredKey) return; // unchanged

  featuredKey = key;
  el.replaceChildren(buildFeaturedCard(entry));
}

// ── QR Code ────────────────────────────────────────────────────────────────────────

function initQrCode() {
  const img = document.getElementById("display-qr");
  if (!img) return;
  const url = window.location.origin + "/?goto=guestbook";
  // Themed local render, big enough for a 4K screen;
  // fall back to the old external API so the venue screen never lacks a QR
  qrDataUrl(url, 560).then((dataUrl) => {
    img.src =
      dataUrl ||
      `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(url)}&bgcolor=ffffff&color=2e2a28&margin=6`;
  });
}

// ── Card builder ──────────────────────────────────────────────────────────────

function buildCard(e) {
  const card = document.createElement("div");
  card.className = "display-card";
  card.dataset.key = entryKey(e);
  card.innerHTML = `
    ${flowerImg(e)}
    <div class="display-card-body">
      <p class="display-card-msg">${escHtml(e.message)}</p>
      <p class="display-card-name">จาก ${escHtml(e.name)}</p>
    </div>`;

  markNew(card, "display-card--new");
  return card;
}

// ── Render current page ───────────────────────────────────────────────────────
// Reuses existing DOM nodes for unchanged cards → no flicker / re-animation

function renderPage() {
  const feed = document.getElementById("display-feed");
  if (!feed) return;

  if (allEntries.length <= 1) {
    // No carousel entries; featured takes the latest
    feed.replaceChildren();
    return;
  }

  const start = 1 + currentPage * PAGE_SIZE; // skip index 0 (featured)
  const visible = allEntries.slice(start, start + PAGE_SIZE);

  if (visible.length === 0) {
    feed.replaceChildren();
    return;
  }

  // Index existing cards by key so we can reuse them
  const existingCards = new Map();
  feed.querySelectorAll(".display-card[data-key]").forEach((el) => {
    existingCards.set(el.dataset.key, el);
  });

  const children = visible.map((e) => {
    const k = entryKey(e);
    if (existingCards.has(k)) {
      // Reuse unchanged node — no animation triggered
      return existingCards.get(k);
    }
    return buildCard(e);
  });

  feed.replaceChildren(...children);
}

// ── Page indicators ───────────────────────────────────────────────────────────

function updatePageDots() {
  const el = document.getElementById("display-pages");
  if (!el) return;
  updateNavButtons();
  const total = totalPages();
  if (total <= 1) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = Array.from(
    { length: total },
    (_, i) =>
      `<span class="page-dot${i === currentPage ? " page-dot--active" : ""}"></span>`,
  ).join("");
}

function updateTimestamp() {
  const el = document.getElementById("display-updated");
  if (el) {
    el.textContent =
      "อัปเดต " +
      new Date().toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
  }
}

// Screen size changed, or the photo column appeared: start from page one
function applyPageSize() {
  PAGE_SIZE = getPageSize();
  currentPage = 0;
  renderPage();
  updatePageDots();
  resetPageTimer();
}

// ── Page rotation with fade ───────────────────────────────────────────────────

async function transitionToPage(page) {
  if (transitioning || page === currentPage) return;
  transitioning = true;

  const feed = document.getElementById("display-feed");
  feed.classList.add("feed--exit");
  await delay(320);

  currentPage = page;
  renderFeatured();
  renderPage();
  updatePageDots();

  feed.classList.remove("feed--exit");
  feed.classList.add("feed--enter");
  await delay(500);
  feed.classList.remove("feed--enter");

  transitioning = false;
}

function resetPageTimer() {
  clearInterval(pageTimer);
  if (totalPages() <= 1) return;
  pageTimer = setInterval(() => {
    transitionToPage((currentPage + 1) % totalPages());
  }, PAGE_ROTATE_MS);
}

// ── Poll ──────────────────────────────────────────────────────────────────────

async function poll() {
  const entries = await fetchEntries();
  updateTimestamp();
  if (!entries) return;

  // Find new entries
  // (what is already there when the screen starts is not news)
  let news = 0;
  const first = !polled;
  polled = true;
  entries.forEach((e) => {
    const k = entryKey(e);
    if (!first && !knownKeys.has(k)) {
      newUntil.set(k, Date.now() + NEW_FOR_MS);
      news++;
    }
    knownKeys.add(k);
  });

  const changed = first || news > 0 || entries.length !== allEntries.length;
  if (!changed) return; // nothing new → no DOM update, no flicker

  allEntries = entries;

  // If new entries arrived and we're not on page 0, jump there to show them
  if (news > 0 && currentPage !== 0 && !transitioning) {
    await transitionToPage(0);
  } else {
    renderFeatured();
    renderPage();
  }

  updatePageDots();
  resetPageTimer();
}

// ── Photo Slideshow ───────────────────────────────────────────────────────────

// Ask Google Photos (lh3.googleusercontent.com) for as many pixels as the print
// shows: half the screen's width on wide screens, all of it on narrow ones
function toHiRes(url) {
  if (!url || !url.includes("googleusercontent.com")) return url;
  // Strip any existing size param (=wXXX, =sXXX, =hXXX) then append ours
  const share = matchMedia("(orientation: landscape)").matches ? 0.5 : 1;
  const w = Math.ceil(window.innerWidth * window.devicePixelRatio * share);
  return `${url.replace(/=[wsh]\d+$/, "")}=w${w}`;
}

async function fetchPhotos() {
  try {
    const res = await fetch(`${SHEET_URL}?type=photos`, { redirect: "follow" });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.photos ?? []);
    return list
      .filter((p) => p.visible !== false && p.url)
      .map((p) => ({ ...p, url: toHiRes(p.url) }));
  } catch {
    return [];
  }
}

// ── Slideshow toggle (localStorage) ─────────────────────────────────────────

const SLIDESHOW_KEY = "display_slideshow";

function isSlideshowEnabled() {
  return localStorage.getItem(SLIDESHOW_KEY) !== "0";
}

function toggleSlideshow() {
  localStorage.setItem(SLIDESHOW_KEY, isSlideshowEnabled() ? "0" : "1");
  location.reload();
}

// ── Preload helper ───────────────────────────────────────────────────────────

// Resolves true when image loads, false on error or timeout
// — prevents gray flash by waiting for the image before activating layer
function preloadImage(url, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const img = new Image();
    const t = setTimeout(() => resolve(false), timeoutMs);
    img.onload = () => {
      clearTimeout(t);
      resolve(true);
    };
    img.onerror = () => {
      clearTimeout(t);
      resolve(false);
    };
    img.src = url;
  });
}

// ── Slideshow core ───────────────────────────────────────────────────────────

function initSlideshow() {
  const layerA = document.getElementById("slide-a");
  const layerB = document.getElementById("slide-b");
  if (!layerA || !layerB) return;

  // Two prints on top of each other; CSS cross-fades whichever is active.
  // The photo is already preloaded, so it is decoded before it shows.
  async function show(layer, other, url) {
    layer.src = url;
    await layer.decode().catch(() => {});
    layer.classList.add("slide--active");
    other.classList.remove("slide--active");
  }

  // Silently preload an image into browser cache (fire-and-forget)
  function prefetch(url) {
    const img = new Image();
    img.src = url;
  }

  fetchPhotos().then(async (photos) => {
    // none yet, or the list did not arrive: ask again in a while
    if (!photos.length) return setTimeout(initSlideshow, 60_000);

    // Shuffle so repeat visits feel fresh (Fisher-Yates)
    for (let i = photos.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [photos[i], photos[j]] = [photos[j], photos[i]];
    }

    let idx = -1;
    let front = layerB;
    let busy = false;

    async function advance() {
      const started = document.body.classList.contains("has-photos");
      // hidden tab, a slow photo still on its way, or nothing to change to
      if (busy || (started && (document.hidden || photos.length === 1))) return;
      busy = true;
      // a deleted photo or a slow line: skip it, a few per turn at most
      for (let tries = 0; tries < 5; tries++) {
        idx = (idx + 1) % photos.length;
        const { url } = photos[idx];
        if (!(await preloadImage(url))) continue;
        if (!started) {
          document.body.classList.add("has-photos");
          applyPageSize();
        }
        const back = front;
        front = front === layerA ? layerB : layerA;
        await show(front, back, url);
        prefetch(photos[(idx + 1) % photos.length].url);
        break;
      }
      busy = false;
    }

    advance();
    setInterval(advance, SLIDE_INTERVAL);
  });
}

// ── Manual navigation ─────────────────────────────────────────────────────────

function navigatePage(dir) {
  const total = totalPages();
  if (total <= 1) return;
  const next = (currentPage + dir + total) % total;
  transitionToPage(next);
  resetPageTimer(); // restart auto-rotate after manual nav
}

function updateNavButtons() {
  const total = totalPages();
  const prev = document.getElementById("nav-prev");
  const next = document.getElementById("nav-next");
  if (!prev || !next) return;
  if (total <= 1) {
    prev.disabled = true;
    next.disabled = true;
  } else {
    prev.disabled = false;
    next.disabled = false;
  }
}

// ── Init ──────────────────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => {
  fetchConfig().then((cfg) => {
    injectConfig(cfg);
    const c = window.__weddingConfig;
    const names = scriptNames(c).split(" & ");
    document.querySelectorAll("#display-couple span").forEach((el, i) => (el.textContent = names[i]));
  });

  // Only start slideshow if enabled
  if (isSlideshowEnabled()) {
    initSlideshow();
  }

  // Slideshow toggle button (bottom-left, hidden until hover)
  const toggleBtn = document.getElementById("slideshow-toggle");
  if (toggleBtn) {
    const enabled = isSlideshowEnabled();
    toggleBtn.textContent = enabled ? "▣" : "▢";
    toggleBtn.title = enabled ? "ปิดสไลด์รูป" : "เปิดสไลด์รูป";
    toggleBtn.addEventListener("click", toggleSlideshow);
  }

  initQrCode();
  poll();
  setInterval(poll, POLL_INTERVAL);

  // Click buttons
  document
    .getElementById("nav-prev")
    ?.addEventListener("click", () => navigatePage(-1));
  document
    .getElementById("nav-next")
    ?.addEventListener("click", () => navigatePage(1));

  // Keyboard: ← → Space
  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      navigatePage(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      navigatePage(-1);
    }
  });

  // Scroll wheel (debounced)
  let wheelLock = false;
  document.addEventListener(
    "wheel",
    (e) => {
      if (wheelLock) return;
      wheelLock = true;
      setTimeout(() => {
        wheelLock = false;
      }, 600);
      navigatePage(e.deltaY > 0 || e.deltaX > 0 ? 1 : -1);
    },
    { passive: true },
  );

  // Touch swipe
  let touchStartX = 0;
  document.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.touches[0].clientX;
    },
    { passive: true },
  );
  document.addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) navigatePage(dx < 0 ? 1 : -1);
  });

  // Resize / orientation change — recalculate page size and re-render
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applyPageSize, 150);
  });
});
