import "./styles/main.css";
import { initEnvelope } from "./js/envelope.js";
import { initPetals } from "./js/petals.js";
import { initCountdown } from "./js/countdown.js";
import { initReveal } from "./js/reveal.js";
import { initRsvp } from "./js/rsvp.js";
import { initMusic } from "./js/music.js";
import { initScrollNav } from "./js/scroll-nav.js";
import { initShare } from "./js/share.js";
import { initCursorSparkle } from "./js/cursor-sparkle.js";
import { initFullscreen } from "./js/fullscreen.js";
import { initGuestbook } from "./js/guestbook.js";
import { initGarden } from "./js/garden.js";
import { initScrollFeel } from "./js/scroll-feel.js";
import { initAlbum } from "./js/album.js";
import { initGalleryPreview } from "./js/gallery.js";
import { coupleNames, fetchConfig, injectConfig } from "./js/config.js";
import { applyMemoryMode } from "./js/memory-mode.js";
import { initHearts } from "./js/hearts.js";
import { initIcsButton } from "./js/ics.js";
import { initSmartCalendar } from "./js/smart-calendar.js";
import { initPetalNames } from "./js/petal-names.js";
import { openHero, prepareHero } from "./js/hero-open.js";
import { placeHeroPhoto } from "./js/hero-photo.js";
import { applyPaperVars, whenIdle } from "./js/paper.js";
import { guestInUrl, salutation } from "./js/letter.js";
import { fontsReady, raiseCurtain, want3D } from "./js/platform.js";
import { own } from "./js/home.js";


const OPENED = own("envelope_opened");
const THREE_D_BUDGET_MS = 4000; // past this, the classic CSS envelope plays

const loader = document.getElementById("page-loader");

// The ring round the "&" on the loader closes by one step for each part of the
// page that is really here (index.html draws it, and starts it off)
function ringFollows(parts) {
  const ring = loader?.querySelector(".loader-ring + .loader-ring");
  let left = parts.length;
  const step = () =>
    ring?.animate({ strokeDashoffset: (60 * --left) / parts.length }, { duration: 400, easing: "ease", fill: "forwards" });
  parts.forEach((part) => part.then(step, step));
}

// Lifts the loader. Onto the envelope the "&" goes to where the wax lies and
// becomes the seal; onto the page it simply fades
function hideLoader(envelope) {
  return fontsReady().then(() => {
    window.__nudge?.(); // iPhone: the page to its place behind the clock first
    if (envelope) {
      const mid = (r) => r.top + r.height / 2;
      const mark = loader.querySelector(".loader-mark").getBoundingClientRect();
      const seal = mid(envelope.getBoundingClientRect()) + (14 * mark.width) / 260;
      loader.style.setProperty("--to-seal", `${seal - mid(mark)}px`);
    }
    loader.classList.add("loader--hidden", envelope ? "loader--sealed" : "loader--page");
    if (!envelope) raiseCurtain();
    // gone for good once faded: Safari looks behind its bars again only when
    // something pinned there leaves the page
    setTimeout(() => (loader.remove(), raiseCurtain()), envelope ? 900 : 600);
  });
}

function afterEnvelope(opening = false) {
  initPetals();
  const musicBtn = document.getElementById("music-btn");
  if (musicBtn) musicBtn.style.display = "flex";
  // hero-open.js brings the date up itself, once the names are written
  if (!opening) document.querySelector(".hero-date")?.classList.add("is-inked");
}

document.addEventListener("DOMContentLoaded", async () => {
  const t0 = performance.now();
  const params = new URLSearchParams(window.location.search);
  // If ?goto=<sectionId> is in the URL, OR the envelope was already opened
  // this session, skip the envelope animation entirely. Session-scoped on
  // purpose: the envelope IS the invitation experience — a guest who comes
  // back days later should get it again.
  const gotoSection = params.get("goto");
  const alreadyOpened = sessionStorage.getItem(OPENED) === "1";
  const playEnvelope = !gotoSection && !alreadyOpened;
  // cotton stock for the page's paper surfaces: needed at once only without an envelope
  playEnvelope ? whenIdle(applyPaperVars) : applyPaperVars();
  // Download the 3D envelope while the loader waits on config — free time
  const scene3d = playEnvelope && want3D() ? import("./js/envelope3d.js") : null;

  // Fetch remote config first — injects dynamic content, sets window.__weddingConfig
  // Falls back to defaults silently if GAS is unreachable
  const config = fetchConfig();
  let sceneBuilt;
  ringFollows([config, fontsReady(), ...(scene3d ? [scene3d, new Promise((r) => (sceneBuilt = r))] : [])]);
  const cfg = await config;
  injectConfig(cfg);
  placeHeroPhoto();

  const guestName = guestInUrl();
  if (guestName) {
    // Address the envelope front to the guest — first thing they see
    // (handwritten "ถึง คุณ…", same rule as the letter and link previews)
    const envTo = document.querySelector(".env-to");
    if (envTo) {
      envTo.textContent = salutation(guestName);
      envTo.style.display = "block";
    }
    document.title = `${guestName} — ${coupleNames(window.__weddingConfig)}`;
  }

  // After the wedding day, the site flips to a keepsake-album layout — only
  // on real (network/cached) config: hardcoded defaults can't prove the
  // wedding has passed, and a wrong flip hides RSVP from invited guests
  if (cfg) applyMemoryMode(window.__weddingConfig);

  initCountdown();
  initReveal();
  initRsvp();
  initScrollNav();
  initShare();
  initMusic();
  initCursorSparkle();
  initFullscreen();
  initGuestbook();
  initGarden();
  initScrollFeel();
  initAlbum();
  initGalleryPreview();
  initHearts();
  initIcsButton();
  initSmartCalendar();
  initPetalNames();

  // Footer "เปิดซองอีกครั้ง" — clears the session flag and reloads from the
  // top (keeps ?to= personalization, drops ?goto= so the envelope plays)
  const replayBtn = document.getElementById("replay-envelope-btn");
  replayBtn?.addEventListener("click", () => {
    sessionStorage.removeItem(OPENED);
    const u = new URL(window.location.href);
    u.searchParams.delete("goto");
    u.hash = "";
    window.location.href = u.toString();
  });

  if (!playEnvelope) {
    hideLoader();
    const overlay = document.getElementById("envelope-overlay");
    if (overlay) overlay.style.display = "none";
    afterEnvelope();
    if (gotoSection) {
      const target = document.getElementById(gotoSection);
      const wrap = document.querySelector(".snap-wrap");
      if (target && wrap) {
        // Wait for fonts to load and ScrollTrigger to refresh, then scroll
        fontsReady().then(() => {
          setTimeout(
            () => wrap.scrollTo({ top: target.offsetTop, behavior: "auto" }),
            350,
          );
        });
      }
    }
  } else {
    // Keep the loader up until the 3D scene is ready (or its budget runs
    // out) so the guest never sees the CSS envelope swap into 3D
    let scene = null;
    let opening = false;
    if (scene3d) {
      const overlay = document.getElementById("envelope-overlay");
      const pending = scene3d
        .then((m) => m.createEnvelopeScene(overlay))
        .catch(() => null);
      const left = Math.max(0, THREE_D_BUDGET_MS - (performance.now() - t0));
      scene = await Promise.race([
        pending,
        new Promise((r) => setTimeout(() => r(null), left)),
      ]);
      // lost the race — a late scene must not paint over the CSS envelope
      if (!scene) pending.then((late) => late?.dispose());
      sceneBuilt();
    }
    hideLoader(document.querySelector(".envelope-body")).then(() => scene?.enter());
    initEnvelope(
      () => {
        // The personal letter is part of the envelope sequence itself —
        // by the time this fires the guest has read and closed it
        sessionStorage.setItem(OPENED, "1");
        afterEnvelope(opening);
      },
      {
        scene,
        onRead: prepareHero, // while the letter is being read
        onClosing: (from) => (opening = openHero(from)),
      },
    );
  }
});
