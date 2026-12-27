/*
 * Super 8 screen 2: "my light." is struck through in red, becomes
 * "the thing that made me, me.", then "my spark.", which catches fire and
 * throws off a few glowing embers that rise and fade.
 */
(function () {
  window.makeEmbers = function (section) {
    const canvas = section.querySelector(".ember-canvas");
    const ctx = canvas.getContext("2d");
    const slot = section.querySelector(".swap-word");
    const spark = section.querySelector(".w-spark");
    let W = 0, H = 0, dpr = 1, fizz = [], embers = [], t0 = 0, raf = 0, lit = false;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
    }

    // turn the word "light", exactly where it sits on screen, into grain points
    function grains(el) {
      const r = el.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const off = document.createElement("canvas");
      const w = Math.ceil(r.width + 20), h = Math.ceil(r.height + 20);
      off.width = w; off.height = h;
      const o = off.getContext("2d");
      o.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      o.fillStyle = "#fff"; o.textBaseline = "middle";
      o.fillText(el.textContent, 10, h / 2);
      const d = o.getImageData(0, 0, w, h).data, pts = [];
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
        const a = d[(y * w + x) * 4 + 3];
        if (a < 80) continue;
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        pts.push({
          x: r.left - cr.left - 10 + x, y: r.top - cr.top - 10 + y,
          vx: Math.cos(ang) * (0.3 + Math.random()), vy: Math.sin(ang) * (0.4 + Math.random()),
          a: a / 255, del: Math.random() * 0.35, ph: Math.random() * 6.3, sz: 1 + Math.random() * 0.8,
        });
      }
      return pts;
    }

    function ember() {
      const r = spark.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
      return {
        x: r.left - cr.left + Math.random() * r.width, y: r.top - cr.top + r.height * (0.35 + Math.random() * 0.4),
        vx: (Math.random() - 0.5) * 12, vy: -(14 + Math.random() * 26), life: 1.4 + Math.random() * 1.8, age: 0,
        sz: 0.8 + Math.random() * 1.6, ph: Math.random() * 6.3,
      };
    }

    let last = 0;
    function frame(now) {
      const t = (now - t0) / 1000, dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // the fizz: grains of "light" jitter, drift up and fade over ~1.4s
      const ft = t / 1.4;
      for (const p of fizz) {
        const k = Math.max(0, Math.min(1, (ft - p.del) / 0.65));
        if (k >= 1) continue;
        const e = k * k * (3 - 2 * k);
        const x = p.x + p.vx * e * 34 + Math.sin(t * 6 + p.ph) * e * 3 + (Math.random() - 0.5) * (0.4 + e * 2);
        const y = p.y + p.vy * e * 34 + (Math.random() - 0.5) * (0.4 + e * 2);
        // grains warm up as they go: white -> amber
        const g = 255 - e * 90, b = 255 - e * 200;
        ctx.fillStyle = `rgba(255,${g | 0},${b | 0},${p.a * (1 - e)})`;
        ctx.fillRect(x, y, p.sz, p.sz);
      }
      // embers off "spark", once it has caught
      if (lit && t > 0.9 && Math.random() < 0.35) embers.push(ember());
      embers = embers.filter((m) => (m.age += dt) < m.life);
      for (const m of embers) {
        const k = m.age / m.life;
        m.x += (m.vx + Math.sin(m.age * 3 + m.ph) * 8) * dt; m.y += m.vy * dt;
        const a = Math.sin(Math.PI * Math.min(1, k * 1.3)) * (1 - k);
        const r = 255, g = 190 - k * 120, b = 80 - k * 70;
        const gr = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.sz * 4);
        gr.addColorStop(0, `rgba(${r},${g | 0},${Math.max(0, b) | 0},${a})`);
        gr.addColorStop(1, `rgba(255,80,0,0)`);
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.sz * 4, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }

    window.addEventListener("resize", size);
    const line = section.querySelector(".s2-line");
    const [a, b, c] = [".s2-a", ".s2-b", ".s2-c"].map((q) => line.querySelector(q));
    const only = (el) => [a, b, c].forEach((x) => x.classList.toggle("cur", x === el));
    return {
      reset() {
        cancelAnimationFrame(raf); lit = false; fizz = []; embers = [];
        [a, b, c].forEach((x) => { x.style.transition = "none"; x.classList.remove("cur", "gone", "struck", "lit"); });
        a.classList.add("cur"); void line.offsetWidth;
        [a, b, c].forEach((x) => { x.style.transition = ""; });
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      },
      // 1. a red line through "my light"
      strike() { a.classList.add("struck"); },
      // 2. the whole sentence fizzles away into grain
      fizzle() { a.classList.remove("cur"); },   // the whole sentence fades out softly
      // 3. "the thing that made me, me."  4. it fades out
      second() { only(b); },
      clear() { only(null); },
      // 5. "my spark." with spark softly glowing
      ignite() { only(c); c.classList.add("lit"); },
    };
  };
})();
