export function initScrollNav() {
  const sections = ["hero", "countdown", "details", "rsvp", "guestbook"];
  const labels = ["เริ่มต้น", "นับถอยหลัง", "รายละเอียด", "RSVP", "Guestbook"];

  const nav = document.createElement("nav");
  nav.className = "scroll-nav";
  nav.setAttribute("aria-label", "ไปยัง");

  const dots = sections.map((id, i) => {
    const dot = document.createElement("button");
    dot.className = "scroll-nav-dot";
    dot.setAttribute("aria-label", labels[i]);
    dot.addEventListener("click", () => {
      const target = document.getElementById(id);
      const wrap = document.querySelector(".snap-wrap");
      if (target && wrap)
        wrap.scrollTo({ top: target.offsetTop, behavior: "smooth" });
    });
    nav.appendChild(dot);
    return dot;
  });

  document.body.appendChild(nav);

  // the hero's shortcuts glide there and leave the address (and any link
  // shared from it) as it was
  document.querySelectorAll(".hero-links a").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.querySelector(a.hash)?.scrollIntoView({ behavior: still ? "auto" : "smooth" });
    }),
  );

  const els = sections.map((id) => document.getElementById(id)).filter(Boolean);

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const i = els.indexOf(entry.target);
          dots.forEach((d, j) => d.classList.toggle("active", j === i));
        }
      });
    },
    // whichever section crosses the middle of the screen (tall ones never
    // reach a 50% visible ratio)
    { rootMargin: "-50% 0px -50% 0px" },
  );

  els.forEach((el) => observer.observe(el));
}
