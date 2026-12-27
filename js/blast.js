/*
 * The end of the reel: light leaks into the camera, rolls in from the edges and
 * overtakes the whole frame. In that warm light the words fade in:
 *   "ive finally found my spark."
 *   "and im going to help other people do the same."
 * then the light drains away and zemes world is underneath.
 *
 * The leaks are their two reference photos (images/leakA.png, leakB.png),
 * blurred to pure light with the darks made transparent so they glow like
 * real film leaks.
 *
 * window.filmBlast(onPeak) plays it over everything; onPeak runs while the
 * screen is fully covered so the scene underneath can switch unseen.
 */
(function () {
  const cv = document.createElement("canvas");
  cv.className = "blast-canvas";
  document.body.appendChild(cv);
  const ctx = cv.getContext("2d");

  const TITLE = "ive finally found my spark.";
  const SUB = "and im going to help other students do the same.";

  const load = (src) => { const im = new Image(); im.src = src; return im; };
  const LA = load("images/leakA.png");   // golden flare through leaves
  const LB = load("images/leakB.png");   // orange-red burn

  let W = 0, H = 0, dpr = 1, raf = 0, t0 = 0, peaked = false, cb = null;
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // timeline (seconds)
  const FULL = 3.0;        // the light has taken the whole frame
  const T_IN = 4.0;        // a second after the light has filled the frame        // title starts to fade in
  const S_IN = 5.9;        // a second after the title has settled        // the second line follows
  const OUT = 8.8;        // words fade, the light starts to drain
  const SWAP = 9.2;       // scene underneath switches (still covered)
  const END = 10.8;        // light gone

  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

  // one leak: an image that slides in from somewhere, swells and keeps drifting
  // [img, from x,y, to x,y (fractions of the screen), width from/to (x screen width), start, rotation, flip]
  const LEAKS = [
    [LB, -0.55, 0.55, 0.18, 0.55, 1.5, 2.3, 0.0, 0.0, false],
    [LA, 1.25, 0.15, 0.62, 0.32, 1.3, 2.1, 0.5, -0.12, false],
    [LB, 1.35, 0.85, 0.8, 0.62, 1.2, 2.0, 1.1, 0.25, true],
    [LA, 0.2, -0.45, 0.35, 0.2, 1.1, 1.9, 1.6, 0.4, true],
  ];
  function drawLeak(L, t, a) {
    const [im, fx, fy, tx, ty, s0, s1, st, rot, flip] = L;
    if (!im.complete || !im.naturalWidth) return;
    const k = smooth((t - st) / 2.6);
    if (k <= 0) return;
    // keeps drifting slowly after it arrives, so the light is never still
    const dr = Math.max(0, t - st - 2.6);
    const x = (fx + (tx - fx) * k) * W + Math.sin(dr * 0.4 + st) * W * 0.04;
    const y = (fy + (ty - fy) * k) * H + Math.cos(dr * 0.33 + st) * H * 0.04;
    const w = (s0 + (s1 - s0) * k + dr * 0.04) * W, h = w * (im.naturalHeight / im.naturalWidth);
    const flick = 0.88 + 0.12 * Math.sin(t * 7.3 + st * 3) * Math.sin(t * 2.1 + st);
    ctx.save();
    ctx.globalAlpha = clamp(k * 1.4) * a * flick;
    ctx.translate(x, y); ctx.rotate(rot + dr * 0.01); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function frame(now) {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    const drain = smooth((t - SWAP - 0.2) / (END - SWAP - 0.2));   // 0 -> 1 as the light leaves
    const live = 1 - drain;

    // the warm light field that floods the frame as the leaks take over
    const f = smooth((t - 1.2) / (FULL - 1.2)) * live;
    if (f > 0.002) {
      const g = ctx.createRadialGradient(W * 0.45, H * 0.45, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
      g.addColorStop(0, `rgba(236,138,62,${f})`);
      g.addColorStop(0.45, `rgba(190,84,36,${f})`);
      g.addColorStop(1, `rgba(92,30,14,${f})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    // the leaks themselves, glowing on top
    ctx.globalCompositeOperation = "screen";
    for (const L of LEAKS) drawLeak(L, t, (0.9 - 0.3 * f) * live);
    // a soft bloom that breathes in the middle once the frame is full
    if (f > 0.05) {
      const b = (0.1 + 0.05 * Math.sin(t * 0.9)) * f;
      const g = ctx.createRadialGradient(W * 0.5, H * 0.46, 0, W * 0.5, H * 0.46, Math.max(W, H) * 0.5);
      g.addColorStop(0, `rgba(255,236,200,${b})`); g.addColorStop(1, "rgba(255,236,200,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    ctx.globalCompositeOperation = "source-over";

    // the words, fading in through the light
    const out = 1 - smooth((t - OUT) / 0.6);
    const ta = smooth((t - T_IN) / 0.9) * out, sa = smooth((t - S_IN) / 0.9) * out;
    if (ta > 0.005) {
      const fs = Math.max(34, Math.min(W * 0.062, 112));
      ctx.save();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(70,22,6,.45)"; ctx.shadowBlur = 16;
      ctx.font = `500 ${fs}px "EB Garamond", Garamond, Georgia, serif`;
      let fsz = fs; const tw = ctx.measureText(TITLE).width;
      if (tw > W * 0.86) { fsz = fs * (W * 0.86) / tw; ctx.font = `500 ${fsz}px "EB Garamond", Garamond, Georgia, serif`; }
      const ty = Math.round(H / 2 - fsz * 0.4);
      ctx.fillStyle = `rgba(255,248,236,${ta})`;
      ctx.fillText(TITLE, W / 2, ty);
      if (sa > 0.005) {
        let ss = Math.max(20, fsz * 0.5);
        ctx.font = `500 ${ss}px "EB Garamond", Garamond, Georgia, serif`;
        const sw = ctx.measureText(SUB).width;
        if (sw > W * 0.86) { ss *= (W * 0.86) / sw; ctx.font = `500 ${ss}px "EB Garamond", Garamond, Georgia, serif`; }
        ctx.fillStyle = `rgba(255,248,236,${0.95 * sa})`;
        ctx.fillText(SUB, W / 2, Math.round(ty + fsz * 1.05));
      }
      ctx.restore();
    }

    if (!peaked && t >= SWAP) { peaked = true; cb && cb(); }
    if (t < END) raf = requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, W, H); cv.classList.remove("on"); raf = 0; }
  }

  window.filmBlast = function (onPeak) {
    cancelAnimationFrame(raf);
    size(); peaked = false; cb = onPeak;
    cv.classList.add("on");
    if (window.filmBlip) window.filmBlip(1);   // a soft breath of noise as the light comes in
    t0 = performance.now();
    raf = requestAnimationFrame(frame);
  };
})();
