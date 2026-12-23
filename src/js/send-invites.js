// Send-invites tool (card.html) — the couple types a guest's name and gets:
//  - a preview of the chat message (the addressed garden cover from
//    /api/og-image + the same title api/og.js serves)
//  - the guest's link, sent via LINE's share sheet or copied
//  - an image card with the site's flowers, drawn on canvas (no html2canvas)
import { fetchConfig, injectConfig, nameLockup, scriptNames } from "./config.js";
import { qrDataUrl } from "./qr.js";
import { copyText } from "./smart-calendar.js";
import {
  INK_PEN,
  clipName,
  inviteLink,
  previewTitle,
  salutation,
} from "./letter.js";
import { drawNames } from "./paper.js";

const ORIGIN = window.location.origin;
const COVER = "/og-cover.jpg";
const SERIF = `"Trirong", serif`;
const SANS = `"IBM Plex Sans Thai Looped", sans-serif`;
const SCRIPT = `"Charm", "Trirong", serif`;
const MUTED = "#786470";
const INK = "#43303f";
const ROSE = "#a84f6d";

// ── Image card: 540×675 CSS px drawn at 2× → 1080×1350 ──────────────────
const CW = 540;
const CH = 675;

async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

let flowers; // loaded once, reused for every name
const loadFlowers = () =>
  (flowers ??= Promise.all(
    ["hang-a", "hang-b", "corner-a", "corner-b"].map((n) =>
      loadImage(`/garden/${n}.webp`),
    ),
  ).catch((err) => {
    flowers = null; // a dropped connection must not be remembered
    throw err;
  }));

export async function drawInviteCard(c, guestName) {
  const to = salutation(guestName);
  await Promise.all(
    [
      `italic 400 50px "Cormorant Garamond"`,
      `400 50px "Pinyon Script"`,
      `500 20px ${SERIF}`,
      `400 15px ${SANS}`,
      `400 26px ${SCRIPT}`,
    ].map((f) =>
      document.fonts.load(f, `${scriptNames(c)}${c.groom_name}${c.bride_name}${to}กขค`),
    ),
  ).catch(() => {});
  // big source: the code snaps to whole pixels per module — a long Thai
  // ?to= makes it dense, and a small canvas shrinks it
  const [qrSrc, [hangA, hangB, cornerA, cornerB]] = await Promise.all([
    qrDataUrl(inviteLink(ORIGIN, guestName), 640),
    loadFlowers(),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = CW * 2;
  canvas.height = CH * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  const bg = ctx.createRadialGradient(CW / 2, CH * 0.44, CW * 0.2, CW / 2, CH / 2, CH * 0.68);
  bg.addColorStop(0, "#fffdf8");
  bg.addColorStop(1, "#fdeee6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CW, CH);

  // right-hand bouquets are mirrored, as on the page
  const flower = (img, x, y, w, mirror) => {
    ctx.save();
    if (mirror) {
      ctx.translate(CW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, x, y, w, (w * img.height) / img.width);
    ctx.restore();
  };
  flower(hangA, -44, -34, 218);
  flower(hangB, -44, -34, 218, true);
  flower(cornerA, -50, CH - 208, 256);
  flower(cornerB, -50, CH - 208, 256, true);

  const line = (text, y, font, color, max = 400) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(text, CW / 2, y, max);
  };

  if (to) line(to, 62, `400 26px ${SCRIPT}`, INK_PEN, 236);
  drawNames(ctx, c, CW / 2, to ? 94 : 62, to ? 95 : 112);

  line("ขอเรียนเชิญร่วมงานแต่งงาน", 344, `500 19px ${SERIF}`, INK);
  line(c.event_date_display, 378, `500 21px ${SERIF}`, ROSE);
  line(
    `เริ่มพิธี ${c.event_time_ceremony} น. · รับประทานอาหาร ${c.event_time_lunch} น.`,
    408,
    `400 15px ${SANS}`,
    INK,
  );
  const venue = c.venue_name.match(/^(.+?)\s+(จังหวัด.+)$/);
  (venue ? [venue[1], venue[2]] : [c.venue_name]).forEach((v, i) =>
    line(i ? v : `ณ ${v.replace(/,\s*$/, "")}`, 432 + i * 22, `400 15px ${SANS}`, INK),
  );
  line(`การแต่งกาย: ${c.dress_code}`, 480, `400 14px ${SANS}`, MUTED, 300);
  line(
    `กรุณาตอบรับภายในวันที่ ${c.rsvp_deadline_display}`,
    502,
    `500 13px ${SANS}`,
    ROSE,
    290,
  );

  const qr = await loadImage(qrSrc);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(CW / 2 - 62, 514, 124, 124, 10);
  ctx.clip();
  ctx.drawImage(qr, CW / 2 - 62, 514, 124, 124);
  ctx.restore();
  line("สแกนเพื่อเปิดการ์ดและตอบรับ", 658, `400 12px ${SANS}`, MUTED, 170);
  return canvas;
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

  // the drawn image card and whose it is; null while a new name is being drawn,
  // so the download can never hand out the previous guest's card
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
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
    if (!blob) return flash(btn, "สร้างรูปไม่สำเร็จ");
    const file = new File([blob], name ? `การ์ดเชิญ-${name}.png` : "การ์ดเชิญ.png", {
      type: "image/png",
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
  document.title = `ส่งการ์ดเชิญ — ${cfg().groom_name} & ${cfg().bride_name}`;

  let drawToken = 0;
  let slow = 0;

  async function drawCard() {
    const token = ++drawToken;
    const name = clipName(input.value);
    card = null;
    dlBtn.disabled = true;
    dlBtn.textContent = "กำลังวาดการ์ด…";
    const canvas = await drawInviteCard(cfg(), name).catch(() => null);
    if (token !== drawToken) return; // a newer name is being drawn
    dlBtn.disabled = false;
    dlBtn.textContent = canvas ? DL_LABEL : "วาดการ์ดไม่สำเร็จ แตะเพื่อลองใหม่";
    if (!canvas) return;
    card = { canvas, name };
    thumb.src = canvas.toDataURL("image/png");
    thumb.classList.remove("is-stale");
  }

  function update() {
    const name = clipName(input.value);
    const link = inviteLink(ORIGIN, name);
    const c = cfg();
    $("line-preview-title").textContent = previewTitle(
      `${c.groom_name} & ${c.bride_name}`,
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
});
