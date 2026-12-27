/*
 * The opening title: "hello, im nosa" in the same serif as the line under it.
 * It clicks onto the screen (with the mouse-click sound) a beat after the
 * visitor clicks the opening card, then the whole title card floats and pans
 * slowly, like a camera drifting over it.
 */
(function () {
  const hero = document.getElementById("hero");
  const name = hero && hero.querySelector(".hello-name");
  const float = hero && hero.querySelector(".hello-float");
  if (!name || !float) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DELAY = 500;   // ms after the film starts

  (function wait(now) {
    if (!window.filmStart || now < window.filmStart + DELAY) return requestAnimationFrame(wait);
    name.classList.add("in");
    if (window.filmClick) window.filmClick();
    window.heroSettled = true;
    requestAnimationFrame(drift);
  })(performance.now());

  // a slow, wandering drift and a gentle push in, never quite repeating
  let t0 = 0;
  function drift(now) {
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    if (!reduced) {
      const x = Math.sin(t * 0.13) * 22 + Math.sin(t * 0.31 + 1.2) * 8;
      const y = Math.cos(t * 0.11) * 14 + Math.sin(t * 0.27 + 0.4) * 6;
      const s = 1 + 0.025 * Math.sin(t * 0.07) + 0.01;
      const r = Math.sin(t * 0.09) * 0.6;
      float.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(4)}) rotate(${r.toFixed(3)}deg)`;
    }
    requestAnimationFrame(drift);
  }

  // a very slight fizz once it has landed: tiny specks of the letters lift off and
  // drift away, as if the title is slowly withering, in the same warm white
  const fz = document.createElement("canvas");
  fz.className = "hello-fizz"; fz.setAttribute("aria-hidden", "true");
  float.appendChild(fz);
  const fx = fz.getContext("2d");
  let pts = [], specks = [], dpr = 1, FW = 0, FH = 0;
  function sample() {
    dpr = Math.min(2, devicePixelRatio || 1);
    FW = float.clientWidth; FH = float.clientHeight;
    fz.width = FW * dpr; fz.height = FH * dpr; fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = name.getBoundingClientRect(), fr = float.getBoundingClientRect();
    const cs = getComputedStyle(name);
    const off = document.createElement("canvas"); off.width = FW; off.height = FH;
    const o = off.getContext("2d");
    o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; o.textAlign = "center"; o.textBaseline = "middle";
    o.fillText(name.textContent, (r.left + r.width / 2) - fr.left, (r.top + r.height / 2) - fr.top);
    const d = o.getImageData(0, 0, FW, FH).data;
    pts = [];
    for (let y = 0; y < FH; y += 2) for (let x = 0; x < FW; x += 2) if (d[(y * FW + x) * 4 + 3] > 140) pts.push(x, y);
  }
  const spawn = () => {
    const k = ((Math.random() * pts.length / 2) | 0) * 2;
    return { x: pts[k], y: pts[k + 1], vx: (Math.random() - 0.3) * 14, vy: -(6 + Math.random() * 16), age: 0, life: 1.0 + Math.random() * 1.6, a: 0.25 + Math.random() * 0.35, s: Math.random() < 0.85 ? 1 : 1.6 };
  };
  let lastF = 0;
  function fizz(now) {
    requestAnimationFrame(fizz);
    if (!pts.length) return;
    const dt = Math.min(0.05, (now - (lastF || now)) / 1000); lastF = now;
    fx.clearRect(0, 0, FW, FH);
    while (specks.length < 160) specks.push(spawn());
    for (let n = specks.length - 1; n >= 0; n--) {
      const p = specks[n]; p.age += dt;
      if (p.age > p.life) { specks[n] = spawn(); continue; }
      p.x += p.vx * dt + (Math.random() - 0.5) * 0.4; p.y += p.vy * dt;
      const k = p.age / p.life, al = p.a * Math.min(1, k * 4) * (1 - k);
      fx.fillStyle = `rgba(239,233,224,${al.toFixed(3)})`;
      fx.fillRect(p.x, p.y, p.s, p.s);
    }
  }
  const startFizz = () => { sample(); requestAnimationFrame(fizz); };
  let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(sample, 200); });
  const goFizz = () => setTimeout(() => { fz.classList.add("on"); }, 900);
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    (function w() { if (window.heroSettled) { startFizz(); goFizz(); } else requestAnimationFrame(w); })();
  });

  // clicking the title moves the story on, like before
  float.addEventListener("click", () => { if (window.goIntro) window.goIntro(1); });
})();
