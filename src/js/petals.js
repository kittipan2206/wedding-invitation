// Loose petals from the garden drifting down behind the page.
import { garden } from "./home.js";

export function initPetals() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  for (let i = 0; i < 9; i++) {
    const el = document.createElement("div");
    el.className = "petal-rain-particle";
    const size = 14 + Math.random() * 14;
    el.innerHTML = `<img src="${garden(`/garden/petal-${(i % 3) + 1}.webp`)}" alt="" />`;
    el.style.cssText = `
      left: ${Math.random() * 98}vw;
      width: ${size}px;
      height: ${size}px;
      --petal-max-opacity: ${0.65 + Math.random() * 0.3};
      animation-duration: ${17 + Math.random() * 12}s;
      animation-delay: ${i * 2 + Math.random() * 3}s;
    `;
    el.firstChild.style.animationDelay = `${-Math.random() * 3}s`;
    document.body.appendChild(el);
  }
}
