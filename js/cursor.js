/* a soft orange glow that follows the cursor on every screen, easing behind it */
(function () {
  const el = document.getElementById("cursor-glow");
  if (!el || !matchMedia("(pointer: fine)").matches) { el && el.remove(); return; }
  let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, shown = false, raf = 0;
  const tick = () => {
    x += (tx - x) * 0.22; y += (ty - y) * 0.22;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0;
  };
  addEventListener("pointermove", (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!shown) { shown = true; x = tx; y = ty; el.classList.add("on"); }
    if (!raf) raf = requestAnimationFrame(tick);
    // brighten over anything clickable
    const hit = e.target.closest && e.target.closest("a, button, [role=button]");
    el.classList.toggle("hot", !!hit);
  }, { passive: true });
  document.addEventListener("pointerleave", () => { el.classList.remove("on"); shown = false; });
  addEventListener("blur", () => { el.classList.remove("on"); shown = false; });
})();
