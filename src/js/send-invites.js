// Send-invites tool (card.html) — the couple types a guest's name and gets:
//  - a preview of the chat message (the addressed garden cover from
//    /api/og-image + the same title api/og.js serves)
//  - the guest's link, sent via LINE's share sheet or copied
//  - an image card in the look they pick (card-themes.js)
import { drawInviteCard, themesFor } from "./card-themes.js";
import { coupleNames, fetchConfig, injectConfig, nameLockup } from "./config.js";
import { copyText } from "./smart-calendar.js";
import { clipName, inviteLink, previewTitle } from "./letter.js";

const ORIGIN = window.location.origin;
const COVER = "/og-cover.jpg";
const THEME_KEY = "card_theme";

// The last look picked (some in-app browsers block storage: then it is the first)
function recall(id) {
  try {
    if (id) localStorage.setItem(THEME_KEY, id);
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

// ── Page wiring ─────────────────────────────────────────────────────────
function flash(el, text) {
  const label = el.dataset.label || (el.dataset.label = el.textContent);
  el.textContent = text;
  clearTimeout(el._flash);
  el._flash = setTimeout(() => (el.textContent = label), 1800);
}

document.addEventListener("DOMContentLoaded", async () => {
  const $ = (id) => document.getElementById(id);
  const input = $("guest-name");
  const previewImg = $("line-preview-img");
  const thumb = $("card-thumb");
  // /api/og-image only exists on Vercel — dev falls back to the plain cover
  previewImg.addEventListener("error", () => {
    if (!previewImg.src.endsWith(COVER)) previewImg.src = COVER;
  });
  $("line-preview-domain").textContent = window.location.host;

  // the drawn image card and whose it is; null while another is being drawn, so
  // the download can never hand out the previous guest's card or the last look
  let card = null;
  const dlBtn = $("download-card-btn");
  const DL_LABEL = dlBtn.textContent.trim();
  dlBtn.dataset.label = DL_LABEL;

  // wired before the config wait — they don't need it, and a tap during
  // a slow GAS answer must not fall on the floor
  $("copy-link-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget; // null once the await below resumes
    const ok = await copyText(inviteLink(ORIGIN, input.value));
    flash(btn, ok ? "คัดลอกแล้ว ✓" : "คัดลอกไม่สำเร็จ");
  });

  dlBtn.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    if (!card) return drawCard(); // the last try failed
    const { canvas, name } = card;
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", 0.95));
    if (!blob) return flash(btn, "สร้างรูปไม่สำเร็จ");
    const file = new File([blob], name ? `การ์ดเชิญ-${name}.jpg` : "การ์ดเชิญ.jpg", {
      type: "image/jpeg",
    });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (err) {
      if (err?.name === "AbortError") return; // the couple closed the sheet
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  injectConfig(await fetchConfig());
  const cfg = () => window.__weddingConfig;
  $("invite-couple").innerHTML = nameLockup(cfg());
  document.title = `ส่งการ์ดเชิญ — ${coupleNames(cfg())}`;

  // the look of the card, remembered for the next guest
  const picker = $("card-themes");
  const langOf = (t) => t.lang || "th";
  let themes, theme;
  function pickTheme(t) {
    theme = t;
    picker.querySelector(`[value="${t.id}"]`).checked = true;
    document.querySelector(`[name="card-lang"][value="${langOf(t)}"]`).checked = true;
    picker.querySelectorAll(".card-theme").forEach((el) => (el.hidden = el.dataset.lang !== langOf(t)));
  }
  function listThemes() {
    themes = themesFor(cfg());
    picker.innerHTML = themes.map(
      (t) =>
        `<label class="card-theme" data-lang="${langOf(t)}"><input type="radio" name="card-theme" value="${t.id}" />` +
        `<img src="/cards/${t.id}-s.webp" width="240" height="336" alt="" /><span>${t.name}</span></label>`,
    ).join("");
    // a language may be tapped while the settings are still on their way: keep it
    const lang = document.querySelector('[name="card-lang"]:checked')?.value;
    const mine = themes.filter((t) => !lang || langOf(t) === lang);
    pickTheme(mine.find((t) => t.id === recall()) || mine[0] || themes[0]);
  }
  listThemes();
  $("card-themes-box").addEventListener("change", ({ target }) => {
    pickTheme(themes.find((t) => (target.name === "card-lang" ? langOf(t) : t.id) === target.value));
    recall(theme.id);
    clearTimeout(slow);
    thumb.classList.add("is-stale");
    drawCard();
  });

  let drawToken = 0;
  let slow = 0;

  async function drawCard() {
    const token = ++drawToken;
    const name = clipName(input.value);
    card = null;
    dlBtn.disabled = true;
    dlBtn.textContent = "กำลังวาดการ์ด…";
    const canvas = await drawInviteCard(cfg(), name, theme).catch(() => null);
    if (token !== drawToken) return; // a newer name is being drawn
    dlBtn.disabled = false;
    dlBtn.textContent = canvas ? DL_LABEL : "วาดการ์ดไม่สำเร็จ แตะเพื่อลองใหม่";
    if (!canvas) return;
    card = { canvas, name };
    thumb.src = canvas.toDataURL("image/jpeg", 0.9);
    thumb.classList.remove("is-stale");
  }

  function update() {
    const name = clipName(input.value);
    const link = inviteLink(ORIGIN, name);
    const c = cfg();
    $("line-preview-title").textContent = previewTitle(
      coupleNames(c),
      c.event_date_display,
      name,
    );
    // readable Thai on screen; the encoded link is what gets sent/copied
    $("invite-link").textContent = decodeURI(link);
    $("invite-link").dataset.href = link;
    $("send-line-btn").href = `https://line.me/R/share?text=${encodeURIComponent(link)}`;

    // images wait for a typing pause (each name is a new og-image render)
    clearTimeout(slow);
    drawToken++; // whatever is being drawn now is for the old name
    card = null;
    dlBtn.disabled = true;
    thumb.classList.add("is-stale");
    slow = setTimeout(() => {
      previewImg.src = name
        ? `/api/og-image?to=${encodeURIComponent(name)}`
        : COVER;
      drawCard();
    }, 450);
  }

  input.addEventListener("input", update);
  update();
  // the sheet answered late, or has changed: no card may leave with old facts
  document.addEventListener("weddingconfig", () => {
    listThemes();
    update();
  });
});
