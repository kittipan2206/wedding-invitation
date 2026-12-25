import { getSizedUrl } from "./gallery.js";

// The couple's photo in its arch of flowers: on the first screen where that has
// room for it, otherwise between the ayah and the countdown.
// Source priority: config hero_photo_url → first visible pre-wedding photo →
// first photo. No photo → no frame. Its place is kept while the photo loads.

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

// Decided once, before the page is seen. Measured on the hero, which is as tall
// as the screen that is left between the browser's bars.
const ROOM = 640;
export function placeHeroPhoto() {
  const hero = document.getElementById("hero");
  if (hero.offsetHeight < ROOM) return;
  document.body.classList.add("has-photo");
  hero.querySelector(".bismillah").after(document.querySelector(".hero-photo"));
}

export function setHeroPhoto(photos) {
  const wrap = document.querySelector(".hero-photo");
  const img = document.getElementById("hero-photo-img");
  if (!wrap || !img) return;

  const none = () => {
    wrap.remove();
    document.body.classList.remove("has-photo");
  };
  const own = window.__weddingConfig?.hero_photo_url;
  const url = own || (photos?.length ? TEMP.url : null);
  if (!url) return none();
  if (!own) {
    img.style.objectPosition = img.style.transformOrigin = TEMP.focus;
    img.style.transform = `scale(${TEMP.zoom})`;
  }

  img.onload = () => wrap.classList.add("is-here");
  img.onerror = none;
  img.src = getSizedUrl(url, own ? 960 : 1280);
}
