import { own } from "./home.js";
import { burstBloom } from "./bloom.js";
import { initGuestGarden, plantFlower, rememberMine, showGarden } from "./guest-garden.js";
import {
  openComposer,
  closeComposer,
  playGuestbookSendAnimation,
} from "./gb-composer-anim.js";

const SHEET_URL =
  "https://script.google.com/macros/s/AKfycbx3xzXnYpTqjmhY7MjYrgQ03c_9TvtNgYtiP_afh9VbOTDt6E_8As_u32FSX7yKAoQG/exec";
const RSVP_KEY = own("rsvp_submitted_v1");
const FEED_LIMIT = 5;

// ── Render ──────────────────────────────────────────────────────────────────

export function makeEntryEl(e) {
  const div = document.createElement("div");
  div.className = "gb-entry";
  div.innerHTML = `
    <div class="gb-entry-avatar">${escHtml(Array.from(e.name)[0] || "♡")}</div>
    <div class="gb-entry-body">
      <p class="gb-entry-name">${escHtml(e.name)}</p>
      <p class="gb-entry-msg">${escHtml(e.message)}</p>
    </div>`;
  return div;
}

export function renderFeed(entries) {
  const feed = document.getElementById("guestbook-feed");
  const showBtn = document.getElementById("gb-show-more");
  if (!feed) return;

  if (!entries || entries.length === 0) {
    feed.innerHTML = "";
    if (showBtn) showBtn.style.display = "none";
    return;
  }

  feed.innerHTML = "";
  entries.slice(0, FEED_LIMIT).forEach((e) => feed.appendChild(makeEntryEl(e)));

  if (showBtn) {
    if (entries.length > FEED_LIMIT) {
      const remaining = entries.length - FEED_LIMIT;
      showBtn.textContent = `ดูเพิ่มอีก ${remaining} ข้อความ`;
      showBtn.style.display = "block";
      showBtn.onclick = () => {
        entries
          .slice(FEED_LIMIT)
          .forEach((e) => feed.appendChild(makeEntryEl(e)));
        showBtn.style.display = "none";
      };
    } else {
      showBtn.style.display = "none";
    }
  }
}

function renderLoading() {
  const feed = document.getElementById("guestbook-feed");
  if (feed) feed.innerHTML = '<p class="gb-loading">กำลังโหลดคำอวยพร…</p>';
}

export function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── Remote fetch ─────────────────────────────────────────────────────────────

async function fetchEntries() {
  try {
    const url = `${SHEET_URL}?type=guestbook&_t=${Date.now()}`;
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    if (!res.ok) {
      console.error("[Guestbook] GET failed, status:", res.status);
      return null;
    }
    const data = await res.json();
    if (Array.isArray(data)) return data;
    console.warn("[Guestbook] GET response is not an array:", data);
  } catch (err) {
    console.error("[Guestbook] fetchEntries error:", err);
  }
  return null;
}

// ── Init ─────────────────────────────────────────────────────────────────────

export function initGuestbook() {
  const form = document.getElementById("guestbook-form");
  const thanks = document.getElementById("guestbook-thanks");
  const submitBtn = form?.querySelector('button[type="submit"]');
  if (!form) return;

  // Composer: the empty slot on the board expands into the letter paper
  const trigger = document.getElementById("gb-composer-trigger");
  trigger?.addEventListener("click", openComposer);
  document
    .getElementById("gb-composer-close")
    ?.addEventListener("click", closeComposer);
  document
    .getElementById("gb-composer-backdrop")
    ?.addEventListener("click", closeComposer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeComposer();
  });

  // Auto-fill name from RSVP
  try {
    const rsvp = JSON.parse(localStorage.getItem(RSVP_KEY));
    if (rsvp?.name) {
      const nameEl = document.getElementById("gb-name");
      if (nameEl && !nameEl.value) nameEl.value = rsvp.name;
    }
  } catch {}

  // Load remote entries
  renderLoading();
  initGuestGarden();
  fetchEntries().then((entries) => {
    renderFeed(entries || []);
    showGarden(entries);
  });
  // left open on the venue screen (?goto=garden) the garden keeps growing
  if (new URLSearchParams(location.search).get("goto") === "garden")
    setInterval(async () => {
      const entries = await fetchEntries();
      if (entries) showGarden(entries);
    }, 60_000);

  // Char counter
  const msgEl = document.getElementById("gb-message");
  const counter = document.getElementById("gb-char-counter");
  if (msgEl && counter) {
    msgEl.addEventListener("input", () => {
      counter.textContent = `${msgEl.value.length} / 300 ตัวอักษร`;
    });
  }

  function showErr(id, show) {
    const el = document.getElementById(id);
    if (el) el.style.display = show ? "block" : "none";
  }
  function markError(el, hasError) {
    el.classList.toggle("error", hasError);
  }

  // onBlur validation
  document.getElementById("gb-name")?.addEventListener("blur", function () {
    const ok = this.value.trim().length >= 2;
    markError(this, !ok);
    showErr("gb-err-name", !ok);
  });
  document.getElementById("gb-name")?.addEventListener("input", function () {
    if (this.value.trim().length >= 2) {
      markError(this, false);
      showErr("gb-err-name", false);
    }
  });
  document.getElementById("gb-message")?.addEventListener("input", function () {
    if (this.value.trim().length >= 2) {
      markError(this, false);
      showErr("gb-err-msg", false);
    }
  });

  // Submit
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById("gb-name");
    const msgElF = document.getElementById("gb-message");
    let valid = true;

    const nameOk = nameEl.value.trim().length >= 2;
    markError(nameEl, !nameOk);
    showErr("gb-err-name", !nameOk);
    if (!nameOk) valid = false;

    const msgOk = msgElF.value.trim().length >= 2;
    markError(msgElF, !msgOk);
    showErr("gb-err-msg", !msgOk);
    if (!msgOk) valid = false;
    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "กำลังส่ง…";

    const name = nameEl.value.trim();
    const message = msgElF.value.trim();

    try {
      await fetch(SHEET_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "guestbook",
          ชื่อ: name,
          ข้อความ: message,
        }),
      });
    } catch (_) {}

    // Optimistic: the guest's letter flies onto the board as the newest
    // card (gb-entry--new also presses the wax stamp on via CSS)
    const card = makeEntryEl({ name, message });
    card.classList.add("gb-entry--new");
    rememberMine({ name, message });
    plantFlower({ name, message });
    playGuestbookSendAnimation(card, () => {
      if (trigger) trigger.style.display = "none";
      if (thanks) thanks.style.display = "flex";
      burstBloom();
    });
  });
}
