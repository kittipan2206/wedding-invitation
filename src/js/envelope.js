// Envelope opening — one continuous GSAP timeline instead of chained
// setTimeouts, so every beat lands exactly where the previous one ends.
// Story: the seal gives under the thumb and goes up with the flap, whole
// (liner revealed by backface culling) → the letter rises from the pocket →
// the SAME card expands (GSAP Flip hero transition) into the readable personal
// letter → guest taps "เปิดการ์ดเชิญ" and it melts into the invitation page.
//
// onComplete(skipped) — skipped=true when the guest used the skip button.
// opts.scene     — optional 3D controller (envelope3d.js). When present it
//                  draws the envelope, unfolds the letter onto its place and
//                  dissolves it away; the DOM here keeps the tap target, the
//                  readable letter and all reading logic.
// opts.onRead() — called in idle time once the letter is written, to get the
// page behind it ready.
// opts.onClosing(origin) — called the moment the guest closes the letter (the pen
//                  starts on the hero's names).
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { guestInUrl, letterContent } from "./letter.js";
import { autoplayMusic } from "./music.js";
import { letterPaper, letterCover, canvasURL, crestPath, whenIdle } from "./paper.js";
import { fontsReady } from "./platform.js";
import { scriptNames } from "./config.js";
import {
  needsMotionPrompt,
  onTilt,
  primeMotion,
  requestMotion,
} from "./tilt.js";
import { writeTween, loadScriptFont } from "./handwriting.js";
import { burstBloom } from "./bloom.js";

gsap.registerPlugin(Flip);

export function initEnvelope(onComplete, { scene = null, onRead, onClosing } = {}) {
  const overlay = document.getElementById("envelope-overlay");
  if (!overlay) {
    onComplete(false);
    return;
  }

  const body = overlay.querySelector(".envelope-body");
  // Motion target — the body itself stays still so the tap area is stable
  const stage = overlay.querySelector(".env-stage");
  const flap = overlay.querySelector(".env-flap");
  const linerShade = overlay.querySelector(".env-flap-shade");
  const letter = overlay.querySelector(".env-letter");
  const letterInner = overlay.querySelector(".env-letter-inner");
  const seal = overlay.querySelector(".env-seal");
  const label = overlay.querySelector(".envelope-label");
  const lowFlowers = overlay.querySelectorAll(".env-garden .g-bl, .env-garden .g-br");
  const skipBtn = document.getElementById("env-skip-btn");

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  // Personalize from live config: names on the card + letter text (?to= greeting)
  const c = window.__weddingConfig;
  const names = c ? scriptNames(c) : "May & Non";
  const namesEl = overlay.querySelector(".env-letter-names");
  if (namesEl) namesEl.textContent = names;
  const guestName = guestInUrl();
  const content = letterContent(c, guestName);
  const toEl = overlay.querySelector(".letter-to");
  const bodyEl = overlay.querySelector(".letter-body");
  const signEl = overlay.querySelector(".letter-sign");
  const continueBtn = overlay.querySelector(".letter-continue");
  // Salutation + signature stay empty — the pen writes them when the
  // letter opens (script font loads meanwhile)
  if (bodyEl) bodyEl.textContent = content.body;
  loadScriptFont();

  let opened = false;
  let closing = false;
  let revealTl = null;
  let revealed = false;
  let canClose = false; // the button is up, the pen may still be writing
  let growing = null; // the CSS card on its way to the full sheet

  // ── Idle life: gentle float (transform-only = GPU) ──
  const idle = gsap.timeline({
    repeat: -1,
    yoyo: true,
    defaults: { ease: "sine.inOut" },
  });
  if (!reduceMotion && !scene) {
    idle.to(stage, { y: -6, duration: 1.9 }, 0);
  }

  // ── Pointer tilt: the envelope leans toward the cursor like a held object ──
  const tiltY = gsap.quickTo(stage, "rotationY", {
    duration: 0.6,
    ease: "power2.out",
  });
  const tiltX = gsap.quickTo(stage, "rotationX", {
    duration: 0.6,
    ease: "power2.out",
  });
  // nx, ny in roughly [-1, 1]: right / down positive
  function setTilt(nx, ny) {
    if (scene) return scene.setTilt(nx, ny);
    tiltY(gsap.utils.clamp(-10, 10, nx * 10));
    tiltX(gsap.utils.clamp(-8, 8, -ny * 8));
  }
  function onMove(e) {
    if (opened || e.pointerType !== "mouse") return;
    const r = body.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
    const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
    setTilt(dx * 1.2, dy * 1.2);
  }
  // Touch: drag a finger to tilt the envelope (a drag never opens it —
  // the browser drops the click once the finger travels)
  let drag = null;
  function onDown(e) {
    if (opened || e.pointerType === "mouse") return;
    drag = { x: e.clientX, y: e.clientY };
  }
  function onDrag(e) {
    if (!drag || opened || e.pointerType === "mouse") return;
    setTilt((e.clientX - drag.x) / 110, (e.clientY - drag.y) / 110);
  }
  function onUp() {
    if (!drag) return;
    drag = null;
    setTilt(0, 0);
  }
  // Phone tilt (tilt.js): Android follows for free; iPhone after the pill
  let offEnvTilt = null;
  if (!reduceMotion) {
    primeMotion();
    offEnvTilt = onTilt((x, y) => {
      if (!opened && !drag) setTilt(x, y);
    });
    initTiltPill();
  }
  if (!reduceMotion) {
    overlay.addEventListener("pointermove", onMove);
    overlay.addEventListener("pointerdown", onDown);
    overlay.addEventListener("pointermove", onDrag);
    overlay.addEventListener("pointerup", onUp);
    overlay.addEventListener("pointercancel", onUp);
    // pointer events keep flowing during a drag instead of turning into a pan
    overlay.style.touchAction = "none";
  }

  // iPhone opt-in: "เอียงมือถือดูซอง" → iOS prompt. Granted: the pill fades
  // and the envelope wiggles hello; declined / blocked: it just fades.
  function initTiltPill() {
    const pill = document.getElementById("env-tilt-btn");
    if (!pill || !needsMotionPrompt()) return;
    if (sessionStorage.getItem("motion_asked") === "denied") return;
    pill.hidden = false;
    const hide = () => fadePill(pill);
    // permission remembered from earlier in the session → readings flow
    const off = onTilt(() => {
      off();
      if (!pill.hidden) hide();
    });
    pill.addEventListener("click", async (e) => {
      e.stopPropagation(); // never opens the envelope
      const ok = await requestMotion();
      try {
        sessionStorage.setItem("motion_asked", ok ? "granted" : "denied");
      } catch {}
      hide();
      if (!ok) return;
      const w = { t: 0 };
      gsap.to(w, {
        t: 1,
        duration: 0.7,
        ease: "power1.out",
        onUpdate: () =>
          setTilt(Math.sin(w.t * Math.PI * 2) * 0.55 * (1 - w.t), 0),
      });
    });
  }
  // (its CSS entrance holds opacity via fill-mode — release it first, as
  // with the label)
  function fadePill(pill) {
    if (!pill || pill.hidden) return;
    pill.style.animation = "none";
    gsap.fromTo(
      pill,
      { opacity: 1 },
      { opacity: 0, duration: 0.35, onComplete: () => (pill.hidden = true) },
    );
  }

  // ── Letter sheet: smooth wedding card. The DOM letter and the WebGL
  // card draw the SAME generated canvases (paper.js), so the hand-off and
  // the dissolve are pixel-identical ──
  const sheen = document.createElement("span");
  sheen.className = "letter-sheen";
  sheen.setAttribute("aria-hidden", "true");
  letter.appendChild(sheen);
  let paperSize = "";
  function measureOpenLetter() {
    const probe = letter.cloneNode(true);
    probe.classList.add("env-letter--open");
    probe.style.cssText = "visibility:hidden;transform:none";
    probe.querySelector(".env-letter-inner")?.remove();
    overlay.appendChild(probe);
    const r = probe.getBoundingClientRect();
    probe.remove();
    return r;
  }
  function applyLetterPaper(r) {
    const key = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (!r.width || key === paperSize) return;
    paperSize = key;
    const paper = letterPaper(r.width, r.height, crestPath());
    scene?.setLetterPaper({ ...paper, cover: letterCover(paper.w, paper.h / 2, names.split(" & ")) });
    // two PNG encodes (the sheet needs alpha: it's also the mask) — one
    // per idle slice rather than one long block
    canvasURL(paper.face).then((face) => {
      if (face) letter.style.setProperty("--letter-face", `url("${face}")`);
      whenIdle(() =>
        canvasURL(paper.shadow).then((shadow) => {
          if (shadow)
            letter.style.setProperty("--letter-shadow", `url("${shadow}")`);
        }),
      );
    });
  }
  // after webfonts settle — Thai line breaks decide the sheet's height.
  // Built in idle time (the texture + PNG encodes are the heaviest thing
  // on load); open() builds it on the spot if the guest taps first.
  fontsReady().then(() =>
    whenIdle(() => applyLetterPaper(measureOpenLetter())),
  );

  // ── Letter tilt: the sheet leans toward the pointer / finger (Android
  // also follows the gyroscope), with a moving sheen and shadow ──
  const lt = { x: 0, y: 0 };
  function paintLetterTilt() {
    const st = letter.style;
    st.setProperty("--tilt-x", `${(-lt.y * 7).toFixed(2)}deg`);
    st.setProperty("--tilt-y", `${(lt.x * 9).toFixed(2)}deg`);
    st.setProperty("--sheen-x", `${(35 - lt.x * 45).toFixed(1)}%`);
    st.setProperty("--sheen-y", `${(20 - lt.y * 35).toFixed(1)}%`);
    st.setProperty("--shadow-dx", `${(lt.x * 7).toFixed(1)}px`);
    st.setProperty("--shadow-dy", `${(lt.y * 5).toFixed(1)}px`);
  }
  function letterTiltTo(x, y, duration = 0.6) {
    return gsap.to(lt, {
      x: gsap.utils.clamp(-1, 1, x),
      y: gsap.utils.clamp(-1, 1, y),
      duration,
      ease: "power2.out",
      overwrite: true,
      onUpdate: paintLetterTilt,
    });
  }
  let letterDrag = null;
  let offLetterTilt = null;
  function onLetterMove(e) {
    if (e.pointerType === "mouse") {
      const r = letter.getBoundingClientRect();
      letterTiltTo(
        (e.clientX - (r.left + r.width / 2)) / (r.width * 0.8),
        (e.clientY - (r.top + r.height / 2)) / (r.height * 0.8),
      );
    } else if (letterDrag) {
      letterTiltTo(
        (e.clientX - letterDrag.x) / 120,
        (e.clientY - letterDrag.y) / 120,
      );
    }
  }
  function onLetterDown(e) {
    if (e.pointerType !== "mouse") letterDrag = { x: e.clientX, y: e.clientY };
  }
  function onLetterUp() {
    if (!letterDrag) return;
    letterDrag = null;
    letterTiltTo(0, 0, 0.9);
  }

  function wireLetterTilt(on) {
    if (reduceMotion) return;
    const fn = on ? "addEventListener" : "removeEventListener";
    overlay[fn]("pointermove", onLetterMove);
    overlay[fn]("pointerdown", onLetterDown);
    overlay[fn]("pointerup", onLetterUp);
    overlay[fn]("pointercancel", onLetterUp);
    offLetterTilt?.();
    offLetterTilt = on
      ? onTilt((x, y) => !letterDrag && letterTiltTo(x * 1.1, y * 1.1))
      : null;
    overlay.style.touchAction = on ? "none" : "";
  }

  // Skip affordance appears once the moment has had a chance to land
  if (skipBtn) gsap.to(skipBtn, { opacity: 1, duration: 0.5, delay: 1.4 });

  function finish(skipped) {
    overlay.style.display = "none";
    scene?.dispose();
    onComplete(skipped);
  }

  function teardownIdle() {
    overlay.removeEventListener("pointermove", onMove);
    overlay.removeEventListener("pointerdown", onDown);
    overlay.removeEventListener("pointermove", onDrag);
    overlay.removeEventListener("pointerup", onUp);
    overlay.removeEventListener("pointercancel", onUp);
    offEnvTilt?.();
    fadePill(document.getElementById("env-tilt-btn"));
    overlay.style.touchAction = "";
    idle.kill();
    body.style.cursor = "default";
    // CSS entrance animation holds opacity via fill-mode — release it so
    // the GSAP fade below actually wins
    if (label) label.style.animation = "none";
  }

  // ── Reading state: close the letter into the page ──
  function onLetterKeydown(e) {
    if (e.key === "Enter" || e.key === "Escape" || e.key === " ") {
      e.preventDefault();
      closeLetter();
    }
  }
  function onOverlayTap(e) {
    // Tapping outside the paper also continues — never trap the guest
    if (e.target === overlay) closeLetter(e);
  }

  // Where the dissolve starts: the tap, or the button for keyboard closes
  function closeOrigin(e) {
    if (e && e.detail > 0 && (e.clientX || e.clientY))
      return { x: e.clientX, y: e.clientY };
    const r = (continueBtn || letter).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function closeLetter(e) {
    if (closing) return;
    closing = true;
    document.removeEventListener("keydown", onLetterKeydown);
    overlay.removeEventListener("click", onOverlayTap);
    const origin = closeOrigin(e);
    // to exactly where the hero's own flowers stand, in one move: on a phone with
    // its bars showing the hero is taller than the screen, so that is lower down
    const hero = document.getElementById("hero");
    const below = hero ? hero.offsetHeight - overlay.clientHeight : 0;
    gsap.to(lowFlowers, { yPercent: 0, y: below, duration: 0.9, ease: "power2.inOut", overwrite: true });
    wireLetterTilt(false);

    if (scene && !reduceMotion) {
      // the sheet settles flat first — the WebGL copy is drawn untilted
      letterTiltTo(0, 0, 0.18).then(() => {
        onClosing?.(origin);
        // WebGL repaints overlay + sheet and melts them away from the
        // tap; the DOM keeps only the text floating above, which fades out
        const rect = letter.getBoundingClientRect();
        const done = scene.dissolve(origin, rect);
        overlay.classList.add("env-dissolving");
        gsap.to(letter, { opacity: 0, duration: 0.45, ease: "power1.in" });
        // …and the bouquets hand over to the hero's, standing on the same spot
        gsap.to(overlay.querySelector(".env-garden"), { opacity: 0, duration: 0.25, delay: 0.95, ease: "none" });
        // (the music button stays: the page's own stands on the same spot)
        gsap.to(overlay.querySelector("#env-fullscreen-btn"), { opacity: 0, duration: 0.3 });
        done.then(() => finish(false));
      });
      return;
    }

    onClosing?.(origin);
    // The letter grows toward the viewer and melts into the invitation
    gsap
      .timeline({ onComplete: () => finish(false) })
      .to(
        letter,
        { scale: 1.15, opacity: 0, duration: 0.6, ease: "power2.in" },
        0,
      )
      .to(overlay, { opacity: 0, duration: 0.55, ease: "power1.inOut" }, 0.15);
  }

  function wireReadingState() {
    wireLetterTilt(true);
    continueBtn?.addEventListener("click", closeLetter);
    overlay.addEventListener("click", onOverlayTap);
    document.addEventListener("keydown", onLetterKeydown);
    // Tapping the paper before the text has finished writing itself
    // completes everything instantly — the reveal never traps the reader.
    // Capture phase so it also intercepts the (still invisible) button.
    letter.addEventListener(
      "click",
      (e) => {
        if (revealed || (canClose && continueBtn?.contains(e.target))) return;
        e.stopPropagation();
        completeReveal();
      },
      true,
    );
  }

  // ── Letter text choreography: write → read → sign ──
  // Every step is a tween on one timeline, so revealTl.progress(1)
  // (tap-to-complete) finishes the handwriting instantly too.
  function completeReveal() {
    if (!revealTl) growing?.progress(1); // (its end starts the pen)
    if (revealTl && !revealed) revealTl.progress(1);
  }

  function revealLetterText() {
    revealTl = gsap.timeline({
      paused: true,
      onComplete: () => {
        revealed = true;
        if (onRead) whenIdle(() => closing || onRead());
      },
    });
    // a long name is written faster, not for longer
    const pen = (el, text) => {
      if (!el) return gsap.timeline();
      const tw = writeTween(el, text);
      return tw.duration(Math.min(tw.duration(), 1.1));
    };
    revealTl
      // your name is written onto the paper in front of you, pen on paper
      .add(pen(toEl, content.to), 0.05)
      // the message is there to read while the pen is still moving…
      .to(bodyEl, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, 0.3)
      // …and so is the way on: nobody has to wait for the signature
      .call(() => (canClose = true), null, 0.8)
      .to(continueBtn, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 0.8)
      // it is signed by hand
      .add(pen(signEl, content.sign), 1);
  }

  // Reduced motion / instant paths show everything at once
  function showLetterTextInstant() {
    if (toEl) toEl.textContent = content.to;
    if (signEl) signEl.textContent = content.sign;
    gsap.set([bodyEl, continueBtn], { opacity: 1, y: 0 });
    revealed = true;
  }

  // ── Hero transition: the risen card expands into the readable letter ──
  function expandLetter() {
    const state = Flip.getState(letter);
    letter.classList.add("env-letter--open");
    // Re-parent out of the 3D stage so the letter escapes the envelope's
    // perspective (and survives the stage sinking away underneath)
    overlay.appendChild(letter);
    gsap.set(letter, { clearProps: "transform", zIndex: 9 });
    growing = Flip.from(state, {
      duration: 0.95,
      ease: "power3.inOut",
      absolute: true,
      props: "borderRadius",
      // the pen follows the lines as they lie on the full sheet
      onComplete: () => closing || (revealLetterText(), revealTl.play()),
    });
    // The names give way to the letter text (its own staggered
    // line reveals start as soon as the content becomes visible)
    gsap.to(letterInner, {
      opacity: 0,
      duration: 0.3,
      onComplete: () => gsap.set(letterInner, { display: "none" }),
    });
    // The emptied envelope bows out beneath the growing letter
    gsap.to(stage, {
      y: 46,
      opacity: 0,
      scale: 0.94,
      duration: 0.85,
      ease: "power2.inOut",
    });
    wireReadingState();
  }

  function open() {
    if (opened) return;
    opened = true;
    teardownIdle();
    applyLetterPaper(measureOpenLetter()); // no-op if idle time built it

    // Haptic tick as the wax gives (Android)
    if (navigator.vibrate) navigator.vibrate(10);
    if (!reduceMotion) {
      // petals kept inside with the letter puff out as the flap goes over,
      // and the garden leans back to make room for the letter
      // (few and light: they are down again before there is something to read)
      gsap.delayedCall(0.72, () => {
        const r = body.getBoundingClientRect();
        burstBloom(r.left + r.width / 2, r.top + 10, { n: 16, reach: 170, fall: 0.6 });
      });
      gsap.to(lowFlowers, { yPercent: 22, duration: 1.3, delay: 1.7, ease: "power2.inOut" });
    }
    // This tap is the user gesture iOS needs, so music must start here,
    // synchronously; it swells in while the envelope opens
    autoplayMusic({ duration: 3000 });

    if (reduceMotion) {
      // No theatrics — jump straight to the readable letter
      gsap.set([label, skipBtn], { opacity: 0 });
      gsap.set(stage, { opacity: 0 });
      gsap.set(letterInner, { display: "none" });
      letter.classList.add("env-letter--open");
      overlay.appendChild(letter);
      gsap.set(letter, { clearProps: "transform", zIndex: 9 });
      showLetterTextInstant();
      wireReadingState();
      return;
    }

    if (scene) {
      openInScene();
      return;
    }

    const tl = gsap.timeline({ defaults: { force3D: true } });
    tl.timeScale(1.2);

    tl
      // settle any pointer tilt so the flap rotation reads clean
      .to(
        stage,
        {
          rotationX: 0,
          rotationY: 0,
          y: 0,
          duration: 0.3,
          ease: "power2.out",
        },
        0,
      )
      // the wax gives under the thumb, and stays on the flap
      .to(seal, { scale: 0.94, duration: 0.13, ease: "power2.out" }, 0)
      .to(seal, { scale: 1, duration: 0.3, ease: "power2.out" }, 0.13)
      .to([label, skipBtn], { opacity: 0, duration: 0.4 }, 0.1)
      // flap swings open about the fold line and flops back with a soft
      // settle: back.out overshoots past -160° (max ~-176°, safely short of
      // flat) then eases home — that bounce is what sells the paper fold.
      // Stopping at -160° keeps the opened flap slightly tilted, so
      // perspective foreshortens it and it still reads as 3D at rest.
      .to(
        flap,
        {
          rotationX: -160,
          transformOrigin: "50% 0%",
          duration: 1.15,
          ease: "back.out(1.4)",
        },
        0.45,
      )
      // the liner starts in shadow and brightens as the flap opens up
      .fromTo(
        linerShade,
        { opacity: 0.3 },
        { opacity: 0, duration: 0.7, ease: "power1.out" },
        0.85,
      )
      // once past vertical the flap tucks behind the letter
      .set(flap, { zIndex: 1 }, 0.82)
      // letter rises out of the pocket, unhurried, with a soft overshoot
      .to(letter, { y: -132, duration: 1.0, ease: "back.out(1.1)" }, 1.15)
      .set(letter, { zIndex: 8 }, 2.2)
      // a small beat, then the card expands into the readable letter —
      // the guest closes it themselves with the "เปิดการ์ดเชิญ" button
      .add(expandLetter, 2.35);
  }

  // 3D path: WebGL plays the opening and lays the unfolded letter on the (still
  // hidden) DOM letter's exact rect; then DOM takes over
  function openInScene() {
    letter.classList.add("env-letter--open");
    overlay.appendChild(letter);
    gsap.set(letterInner, { display: "none" });
    // see-through, not hidden: the browser paints the sheet during the flight,
    // so showing it on landing costs nothing (painting it then dropped frames)
    gsap.set(letter, { clearProps: "transform", zIndex: 9, opacity: 0.001, pointerEvents: "none" });
    const target = letter.getBoundingClientRect();
    applyLetterPaper(target); // no-op unless the layout changed since init
    // working out the pen strokes now, not as the paper lands: it dropped frames
    revealLetterText();
    gsap.to([label, skipBtn], { opacity: 0, duration: 0.4, delay: 0.15 });
    scene.open(target).then(() => {
      gsap.set(letter, { opacity: 1, clearProps: "pointerEvents" });
      // the drawn sheet stays under the real one until that has been painted
      requestAnimationFrame(() => requestAnimationFrame(() => scene.handOff()));
      revealTl.play();
      wireReadingState();
    });
  }

  // role="button" divs don't fire click on Enter/Space — wire it manually
  function onKeydown(e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  }

  body.addEventListener("click", open);
  body.addEventListener("keydown", onKeydown);

  skipBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (opened) return;
    opened = true;
    teardownIdle();
    gsap.to(overlay, {
      opacity: 0,
      duration: 0.3,
      onComplete: () => finish(true),
    });
  });
}
