import { getSizedUrl } from "./gallery.js";

// Hero couple photo — arch-framed portrait above the names.
// Source priority: config hero_photo_url → first visible pre-wedding photo →
// first photo. No photo → hero keeps its floral illustration (no empty frame).

export function pickHeroPhoto(cfg, photos) {
  if (cfg?.hero_photo_url) return cfg.hero_photo_url;
  if (!Array.isArray(photos) || photos.length === 0) return null;
  const visible = photos.filter((p) => p.visible !== false && p.url);
  const pre = visible.find((p) => p.category === "pre-wedding");
  return (pre || visible[0])?.url || null;
}

// ชั่วคราว: until the real pre-wedding shoot, the couple by the flower mirror.
// Setting hero_photo_url in the sheet replaces it (no code change); then this
// block can go.
const TEMP = {
  url: "https://lh3.googleusercontent.com/pw/AP1GczM7F68XVNc2lC3QaM4HPJwA4UZ4VCBtwpLNXHr0doI70LX0I-h1xZfYNTKsqmWJX2L8dBqq5chawjoYEyPWhY3ngcmLo6210enG8_Ybj7506MnZxI1z",
  focus: "52% 66%",
  zoom: 2,
};

export function setHeroPhoto(photos) {
  const wrap = document.querySelector(".hero-photo");
  const img = document.getElementById("hero-photo-img");
  const hero = document.getElementById("hero");
  if (!wrap || !img || !hero) return;

  const own = window.__weddingConfig?.hero_photo_url;
  const url = own || (photos?.length ? TEMP.url : null);
  if (!url) return;
  if (!own) {
    img.style.objectPosition = img.style.transformOrigin = TEMP.focus;
    img.style.transform = `scale(${TEMP.zoom})`;
  }

  img.addEventListener(
    "load",
    () => {
      hero.classList.add("hero--photo");
      wrap.style.display = "flex";
    },
    { once: true },
  );
  img.src = getSizedUrl(url, own ? 640 : 1280);
}
