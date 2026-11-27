/** Quick, eased scroll (≈280ms) — snappier than the browser's "smooth". Jumps
    instantly for reduced-motion users. */
export function fastScrollTo(top: number, ms = 280) {
  const start = window.scrollY;
  const dist = top - start;
  if (Math.abs(dist) < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
    return;
  }
  const t0 = performance.now();
  const ease = (t: number) => 1 - Math.pow(1 - t, 3);
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    window.scrollTo({ top: start + dist * ease(t), behavior: "instant" as ScrollBehavior });
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
