// (confetti retired — the mail-away envelope in rsvp-send-anim.js is the
// celebratory moment now, and it's on-theme)
import { own } from "./home.js";
import { playRsvpSendAnimation } from "./rsvp-send-anim.js";
import { downloadIcs } from "./ics.js";
import { clipName } from "./letter.js";

const SHEET_URL =
  "https://script.google.com/macros/s/AKfycbx3xzXnYpTqjmhY7MjYrgQ03c_9TvtNgYtiP_afh9VbOTDt6E_8As_u32FSX7yKAoQG/exec";
const STORAGE_KEY = own("rsvp_submitted_v1");
const SEND_TIMEOUT_MS = 20_000;
const COMING = "ยินดีเข้าร่วม";

// Personalized thank-you: greet the guest by name; attendees also get the
// event date and both add-to-calendar buttons right where the decision
// just happened (the best moment for that nudge).
export function fillThankYou({ name, attending }, cfg) {
  const heading = document.getElementById("ty-heading");
  const msg = document.getElementById("ty-msg");
  const cal = document.getElementById("ty-calendar");
  const trimmed = (name || "").trim();
  const displayName =
    trimmed && (/^คุณ/.test(trimmed) ? trimmed : `คุณ${trimmed}`);

  if (attending) {
    if (heading && displayName) heading.textContent = `ขอบคุณ ${displayName} ♡`;
    if (msg)
      msg.textContent = cfg?.event_date_display
        ? `ได้รับคำยืนยันเรียบร้อยแล้ว แล้วพบกันวันที่ ${cfg.event_date_display} นะ ♡`
        : "ได้รับคำยืนยันเรียบร้อยแล้ว ดีใจมากที่จะได้พบกันในวันพิเศษนี้ ♡";
    if (cal) cal.style.display = "block";
  } else {
    if (heading)
      heading.textContent = displayName
        ? `ขอบคุณที่แจ้งให้ทราบนะ ${displayName}`
        : "ขอบคุณที่แจ้งให้ทราบนะ ♡";
    if (msg)
      msg.textContent =
        "เสียดายที่ไม่ได้เจอกันในวันงาน ขอบคุณจากใจที่ตอบกลับมา ไว้เจอกันโอกาสหน้านะ ♡";
    if (cal) cal.style.display = "none";
  }
}

// A rubber stamp pressed onto the reply paper when attendance is chosen
const STAMPS = {
  ยินดีเข้าร่วม: { text: "ยินดี ♡", tone: "yes" },
  ไม่สะดวกเข้าร่วม: { text: "เสียดายจัง", tone: "no" },
};
export function stampAttendance(value) {
  const el = document.getElementById("rsvp-stamp");
  const stamp = STAMPS[value];
  if (!el || !stamp) return;
  el.querySelector(".rsvp-stamp-text").textContent = stamp.text;
  el.dataset.tone = stamp.tone;
  // restart the press even when re-choosing
  el.classList.remove("rsvp-stamp--pressed");
  void el.offsetWidth;
  el.classList.add("rsvp-stamp--pressed");
  navigator.vibrate?.(8);
}

export function initRsvp() {
  const form = document.getElementById("rsvp-form");
  if (!form) return;
  const thankYou = document.getElementById("thank-you");
  const submitBtn = form.querySelector('button[type="submit"]');

  // iPhone calendar button inside the thank-you card
  document.getElementById("ty-ics-btn")?.addEventListener("click", downloadIcs);

  // Already submitted — show the personalized thank-you immediately
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    let saved = {};
    try {
      saved = JSON.parse(stored) || {};
    } catch {}
    // Older saves had no `attending` flag — assume attending
    fillThankYou(
      { name: saved.name, attending: saved.attending !== false },
      window.__weddingConfig,
    );
    form.style.display = "none";
    if (thankYou) thankYou.style.display = "flex";
    return;
  }

  // Deadline check — hide the form entirely when past rsvp_deadline_iso.
  // A grayed-out form reads as "broken"; a clear closed card + direct-contact
  // hint tells late guests what to do instead.
  const deadlineIso = window.__weddingConfig?.rsvp_deadline_iso;
  if (deadlineIso) {
    const deadline = new Date(`${deadlineIso}T23:59:59+07:00`);
    if (new Date() > deadline) {
      const banner = document.getElementById("rsvp-closed-banner");
      const closedDate = document.getElementById("rsvp-closed-date");
      if (banner) banner.style.display = "flex";
      if (closedDate) {
        const display =
          window.__weddingConfig?.rsvp_deadline_display || deadlineIso;
        closedDate.textContent = `หมดเขตวันที่ ${display}`;
      }
      const deadlineText = document.getElementById("rsvp-deadline-text");
      if (deadlineText) deadlineText.style.display = "none";
      const formCard = form.closest(".rsvp-form") || form;
      formCard.style.display = "none";
      return;
    }
  }

  function showError(id, show) {
    const el = document.getElementById(id);
    if (el) el.style.display = show ? "block" : "none";
  }
  function markError(el, hasError) {
    el.classList.toggle("error", hasError);
    el.setAttribute("aria-invalid", hasError);
  }
  function validateName(el) {
    const ok = el.value.trim().length >= 2;
    markError(el, !ok);
    showError("err-name", !ok);
    return ok;
  }
  function validateCount(el) {
    const ok = el.value !== "";
    markError(el, !ok);
    showError("err-count", !ok);
    return ok;
  }
  function validateAttend() {
    const ok = !!answer();
    showError("err-attend", !ok);
    return ok;
  }

  // Asked one thing at a time: the rest of the letter unfolds with the answer,
  // and only guests who are coming are asked how many. Folded parts are out of
  // reach of the keyboard and screen readers too.
  const fold = (id, open) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("is-open", open);
    el.inert = !open;
  };
  const answer = () => form.querySelector('input[name="attendance"]:checked')?.value;
  const unfold = () => {
    fold("rsvp-rest", !!answer());
    fold("rsvp-coming", answer() === COMING);
  };
  unfold(); // the browser may have kept an answer over a reload

  // An invite link already knows who it was sent to
  const nameField = document.getElementById("guest-name");
  if (nameField && !nameField.value)
    nameField.value = clipName(new URLSearchParams(window.location.search).get("to"));

  // onBlur validation
  document.getElementById("guest-name")?.addEventListener("blur", function () {
    validateName(this);
  });
  document.getElementById("guest-count")?.addEventListener("blur", function () {
    validateCount(this);
  });

  // Clear errors on input/change
  document.getElementById("guest-name")?.addEventListener("input", function () {
    if (this.value.trim().length >= 2) {
      markError(this, false);
      showError("err-name", false);
    }
  });
  document
    .getElementById("guest-count")
    ?.addEventListener("change", function () {
      markError(this, false);
      showError("err-count", false);
    });
  document
    .querySelectorAll('input[name="attendance"]')
    .forEach((r) =>
      r.addEventListener("change", () => {
        showError("err-attend", false);
        unfold();
        stampAttendance(r.value);
      }),
    );

  // Char counter
  const noteEl = document.getElementById("guest-note");
  const counter = document.getElementById("rsvp-char-counter");
  if (noteEl && counter) {
    noteEl.addEventListener("input", () => {
      counter.textContent = `${noteEl.value.length} / 300 ตัวอักษร`;
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const nameEl = document.getElementById("guest-name");
    const countEl = document.getElementById("guest-count");
    const contactEl = document.getElementById("guest-contact");

    const nameOk = validateName(nameEl);
    const attendOk = validateAttend();
    const attending = answer() === COMING;
    const countOk = !attending || validateCount(countEl);

    if (!nameOk || !countOk || !attendOk) {
      // Focus first error
      if (!nameOk) nameEl.focus();
      else if (!attendOk) document.getElementById("attend-yes")?.focus();
      else countEl.focus();
      return;
    }

    const btnLabel = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "กำลังส่ง…";
    showError("rsvp-send-err", false);

    const payload = {
      ชื่อ: nameEl.value.trim(),
      จำนวน: attending ? countEl.value : "0",
      การเข้าร่วม: answer(),
      ติดต่อ: (attending && contactEl?.value.trim()) || "",
      ข้อความ: noteEl?.value.trim() || "",
    };

    // Only a sent reply earns the thank-you: a swallowed failure used to
    // show "thanks" + lock the form while the sheet never got the row.
    // ponytail: no-cors can't see GAS-side script errors, only network
    // failures/timeouts — read the response if GAS ever returns a status.
    try {
      await fetch(SHEET_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        // GAS often takes 2–12 s; a retry after this at worst duplicates a row
        signal: AbortSignal.timeout?.(SEND_TIMEOUT_MS),
      });
    } catch {
      submitBtn.disabled = false;
      submitBtn.textContent = btnLabel;
      showError("rsvp-send-err", true);
      return;
    }

    const name = nameEl.value.trim();

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name, attending, ts: Date.now() }),
    );

    // The reply is "mailed": paper folds into an envelope, gets sealed,
    // and flies off — then the personalized thank-you takes its place
    playRsvpSendAnimation(() => {
      fillThankYou({ name, attending }, window.__weddingConfig);
      form.style.display = "none";
      if (thankYou) thankYou.style.display = "flex";
    });
  });
}
