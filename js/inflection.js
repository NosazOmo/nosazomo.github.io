/*
 * Screen 03: the inflection animation (plays on its own).
 *  - a first point lands on the grainy black screen
 *  - the camera zooms in to each of three points in turn
 *  - zooming back out, every point settles onto one straight line
 *  - one smooth wave is drawn through them: it crosses the line at each point,
 *    bending up then down, so every point is a real inflection point
 *  - "I looked for it in the inflection points..." is
 *    under the animation from the start
 *  - the wave and points dissolve, and the screen fades to white through fuzz
 */
(function () {
  const canvas = document.getElementById("inflection-canvas");
  const ctx = canvas.getContext("2d");

  let W, H, dpr, spots = [], dust = [], motes = [], zeros = [], amp = [];
  let prog = 0, running = false, LY = 0;

  // seeded random so the layout is the same on every visit
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // the pen sets off at once (no slow start), then eases to a stop at the end
  const ZOOM_M = 9;   // matches the zoom on each point
  const penEase = (t) => 1 - Math.pow(1 - t, 1.8);
  const easeIO = (t) => t * t * t * (t * (t * 6 - 15) + 10); // smootherstep

  // timeline in seconds, turned into fractions of DURATION
  const DURATION = 29.3;   // each point holds 1.5s longer
  const SEC = {
    textIn: 0.0,        // "I looked for it in..." comes up first, centred and large,
    textFull: 1.2,
    textOut: 2.6,       // holds, then fizzles away (gone by ~4.0s)
    textMove: 99,       // (no longer moves down; it fizzles in place)
    textLow: 100,
    firstDot: 4.2,      // only then does the first point land
    zoom0: 4.5,         // three zooms; each flies in (~1.4s) then holds so its caption can be read
    primaryEnd: 21.8,
    zoomOutEnd: 23.2,
    glideStart: 22.0,
    glideEnd: 23.0,
    curveStart: 21.8,   // as the last caption fades, the pen is already drawing the wave
    curveEnd: 26.0,     // drawn slowly, the camera drifting with the pen
    followStart: 24.6,  // before the pen reaches the end, the camera is already settling onto it
    followEnd: 27.0,    // ...and from here it rides with the light, which never stops
    swell: 27.5,        // the light swells...
    hand: 28.5,         // ...and becomes the light in the super 8 gate of the next screen
    dissolveStart: 999,  // no white-out: the graph stays on screen
  };
  // what each inflection point was, shown small under it while the camera is on it
  const CAPTIONS = [
    "At first, I thought I had to be a programmer. I came to Columbia to learn how to code.",
    "But then I started to enjoy my sociology lectures more than my computer science lectures.",
    "I suddenly realized that I didnt want to just code. I wanted to tell stories, build cool things, and impact other people.",
  ];
  const LEAD_LINE = "my interests started to connect.";
  const SEG = [0, 5.5, 11.5];   // point 01 holds a little longer so it can be read   // the first zoom is longer and gentler   // when each zoom starts, after zoom0
  const T = {};
  for (const k in SEC) T[k] = SEC[k] / DURATION;

  // each point is a little cloud of buzzing grain (like the name on screen one)
  function makeSpot(x, y, R) {
    const grains = [];
    for (let i = 0; i < 140; i++) {
      const a = rnd() * Math.PI * 2, d = (rnd() < 0.8 ? Math.sqrt(rnd()) : 1 + rnd() * 0.8) * R;
      grains.push({ ox: Math.cos(a) * d, oy: Math.sin(a) * d, a: 0.3 + rnd() * 0.7, ph: rnd() * 6.3, sz: 1 + Math.pow(rnd(), 2) * 1.8 });
    }
    return { x: x, y: y, x0: x, y0: y, R: R, grains: grains };
  }

  // the wave: between neighbouring zeros it is a half sine arch, alternating
  // up and down. Arch height is proportional to its width, so the slope matches
  // at every join, and the bend flips there: an inflection point.
  function curveY(x) {
    for (let i = 0; i < zeros.length - 1; i++) {
      const a = zeros[i], b = zeros[i + 1];
      if (x <= b || i === zeros.length - 2) {
        const t = (x - a) / (b - a);
        // past the end of the graph the line settles out straight, no more waves
        const settle = t > 1 ? Math.pow(Math.max(0, 1 - (t - 1) / 0.35), 2) : 1;
        return LY - amp[i] * Math.sin(Math.PI * t) * settle;
      }
    }
    return LY;
  }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    seed = 7;
    LY = H * 0.44;   // the line sits a little above centre: the text ends up below

    // where the points end up: uneven gaps along one horizontal line
    const N = 3;
    const lineX = [W * 0.24, W * 0.5, W * 0.76];
    // zeros of the wave: the points, plus one more off each edge
    const edgeL = lineX[0] - (lineX[1] - lineX[0]) * 1.1, edgeR = lineX[N - 1] + (lineX[N - 1] - lineX[N - 2]) * 1.1;
    zeros = [edgeL].concat(lineX, [edgeR]);
    // a gentle wave: nearly a straight line, bending only slightly at each point
    const k = Math.min(0.07, (H * 0.03) / Math.max(...zeros.slice(1).map((z, i) => z - zeros[i])));
    amp = zeros.slice(1).map((z, i) => (i % 2 ? -1 : 1) * k * (z - zeros[i]));

    // the three primary points start scattered (for the zooms), then take
    // line slots in left-to-right order so they never cross
    spots = [];
    const primary = [[0.24, 0], [0.5, 0], [0.76, 0]];   // three zooms, left to right along the line
    const slots = [0, 1, 2];
    const byX = primary.map((p, i) => ({ i: i, x: p[0] })).sort((a, b) => a.x - b.x);
    const slotOf = {};
    byX.forEach((o, n) => { slotOf[o.i] = slots[n]; });
    primary.forEach(([fx, fy], i) => {
      const c = makeSpot(lineX[slotOf[i]], LY, 7.5);   // already on the line, in order
      c.camAt = T.zoom0 + SEG[i] / DURATION;
      c.appear = i === 0 ? T.firstDot : c.camAt;
      c.primary = true;
      c.lx = lineX[slotOf[i]]; c.ly = LY;
      c.glide = [T.glideStart + i * 0.012, T.glideEnd - (2 - i) * 0.008];
      spots.push(c);
    });
    spots.forEach((s) => { s.cross = T.curveStart + ((s.lx - zeros[0]) / (zeros[zeros.length - 1] - zeros[0])) * (T.curveEnd - T.curveStart); });

    // faint dust, so the zoom is felt
    dust = [];
    for (let i = 0; i < 500; i++) dust.push({ x: (rnd() * 1.6 - 0.3) * W, y: (rnd() * 1.6 - 0.3) * H, a: 0.08 + rnd() * 0.22, s: 0.5 + rnd() * 1.2 });

    // specks the wave crumbles into at the end
    motes = [];
    for (let x = zeros[0]; x < zeros[zeros.length - 1]; x += 3) {
      const ang = rnd() * Math.PI * 2;
      motes.push({ x: x, y: curveY(x), vx: Math.cos(ang), vy: Math.sin(ang) - 0.3, v: 6 + rnd() * 28, a: 0.4 + rnd() * 0.6, del: rnd() * 0.25, sz: 0.8 + rnd() * 1.3 });
    }
  }

  // camera: where it looks and how far it's zoomed
  function camera(p) {
    const fit = { x: W / 2, y: H / 2, z: 1 };
    const ZOOM = 9;
    const prim = spots.filter((s) => s.primary);
    if (p < T.primaryEnd) {
      let from = fit;
      for (let i = 0; i < prim.length; i++) {
        const s = prim[i];
        const segStart = s.camAt;
        const segEnd = i + 1 < prim.length ? prim[i + 1].camAt : T.primaryEnd;
        const to = { x: s.x0, y: s.y0, z: ZOOM };
        if (p < segEnd) {
          const fly = (i === 0 ? 1.2 : 1.8) / DURATION;   // quick dive to 01, then a readable pace
          const raw = span(p, segStart, segStart + fly);
          // the first zoom uses a gentle sine ease: no sudden surge in the middle
          const k = i === 0 ? 0.5 - 0.5 * Math.cos(Math.PI * raw) : easeIO(raw);   // fly in, then hold
          let c = lerpCam(from, to, k);
          if (from === fit) {
            // first zoom: the point glides steadily to the centre of the frame while
            // the zoom builds, instead of swinging across the screen
            const kz = k;
            const ox = (s.x0 - W / 2) * (1 - kz), oy = (s.y0 - H / 2) * (1 - kz);
            c = { x: s.x0 - ox / c.z, y: s.y0 - oy / c.z, z: c.z };
          }
          if (from !== fit) c.z *= 1 - 0.5 * Math.pow(Math.sin(Math.PI * k), 2);   // eases back a little mid-move so the pan glides
          return c;
        }
        from = to;
      }
      return from;
    }
    const last = prim[prim.length - 1];
    // pull back at once (no slow start) so it flows straight into the drawing
    const k = penEase(span(p, T.primaryEnd, T.zoomOutEnd));
    // pull back so point 03 drifts steadily out to its place, no swing
    const c = lerpCam({ x: last.x0, y: last.y0, z: ZOOM }, fit, k);
    const ox = (last.x0 - W / 2) * k, oy = (last.y0 - H / 2) * k;
    const out = { x: last.x0 - ox / c.z, y: last.y0 - oy / c.z, z: c.z };
    // as the wave is drawn the camera leans in a little and drifts with the pen, past each point
    const cv = span(p, T.curveStart, T.curveEnd);
    const hx0 = zeros[0] + (zeros[zeros.length - 1] - zeros[0]) * cv;
    const bump = Math.pow(Math.sin(Math.PI * cv), 2);
    let pen = { x: W / 2 + (hx0 - W / 2) * 0.5 * bump, y: LY + (H / 2 - LY) * (1 - bump), z: 1 + 0.45 * bump };
    // then, without a pause, the camera settles onto the pen and rides along with its light
    const w = easeIO(span(p, T.followStart, T.followEnd));
    if (w > 0) {
      const hx = headAt(p);
      pen = lerpCam(pen, { x: hx, y: curveY(hx), z: 1.7 }, w);
    }
    if (k >= 1) return pen;
    // leaving point 03, the pull-back hands over smoothly to the pen-following camera
    return { x: out.x + (pen.x - out.x) * k, y: out.y + (pen.y - out.y) * k, z: Math.exp(Math.log(out.z) + (Math.log(pen.z) - Math.log(out.z)) * k) };
  }
  // the pen moves at one steady speed: through the three points and straight on past the end of the graph
  function headAt(p) {
    const a = zeros[0], b = zeros[zeros.length - 1], t = p * DURATION;
    if (t <= SEC.curveStart) return a;
    return a + (b - a) * (t - SEC.curveStart) / (SEC.curveEnd - SEC.curveStart);
  }
  function lerpCam(a, b, k) {
    const z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * k);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: z };
  }

  // fine grain tile for the white "fuzz" the screen dissolves through
  const fuzz = document.createElement("canvas");
  fuzz.width = fuzz.height = 256;
  (function () {
    const g = fuzz.getContext("2d"), im = g.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 0 : 255, on = Math.random() < 0.55;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
      im.data[i + 3] = on ? 40 + Math.random() * 140 : 0;
    }
    g.putImageData(im, 0, 0);
  })();
  let fuzzPat = null;

  const shaped = document.getElementById("shaped");

  // a faint memory above each point: their own clips, soft at the edges, like something half remembered
  const MEMS = ["images/film/mem1.mp4", "images/film/p2_77ee.mp4", "images/film/p3_7fed.mp4"].map((src) => {
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    if (window.mediaLoad) window.mediaLoad(v, src); else v.src = src;
    return v;
  });
  const memC = document.createElement("canvas"), memX = memC.getContext("2d");
  // a few versions of a grainy oval mask, cycled so the edge fizzes like film grain
  const maskCache = { w: 0, h: 0, frames: [] };
  function memMask(w, h, f) {
    if (maskCache.w !== w || maskCache.h !== h) {
      maskCache.w = w; maskCache.h = h; maskCache.frames = [];
      for (let n = 0; n < 4; n++) {
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        const g = c.getContext("2d"), im = g.createImageData(w, h), d = im.data;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const dx = Math.abs((x - w / 2) / (w / 2)), dy = Math.abs((y - h / 2) / (h / 2));
          const r = Math.pow(Math.pow(dx, 6) + Math.pow(dy, 6), 1 / 6);   // a softly rounded square
          let a = 1 - Math.min(1, Math.max(0, (r - 0.5) / 0.5));   // a wide, soft falloff
          a = a * a * (3 - 2 * a);
          // a light grain in the falloff only, so the edge melts into the background grain
          const edge = 1 - Math.abs(a * 2 - 1);
          const v = a + (Math.random() - 0.5) * 0.55 * edge;
          const k = (y * w + x) * 4;
          d[k + 3] = Math.max(0, Math.min(255, (0.55 * a + 0.45 * Math.max(0, Math.min(1, v))) * 255));
        }
        g.putImageData(im, 0, 0);
        maskCache.frames.push(c);
      }
    }
    return maskCache.frames[f];
  }
  // the memory is set where the point is; the camera zooms in on it
  function memSize() { const mh = Math.min(H * 0.52, 440); return { mh: mh, mw: mh }; }   // a square frame
  function drawMemory(i, v, time, x, y, scale) {
    const vid = MEMS[i];
    if (!vid || vid.readyState < 2 || !vid.videoWidth) return;
    const { mh, mw } = memSize();
    const cw = Math.round(mw), ch = Math.round(mh);
    if (memC.width !== cw || memC.height !== ch) { memC.width = cw; memC.height = ch; }
    memX.globalCompositeOperation = "source-over";
    memX.clearRect(0, 0, cw, ch);
    const drift = 1.04 + 0.03 * Math.sin(time * 0.25 + i);
    const sc = Math.max(cw / vid.videoWidth, ch / vid.videoHeight) * drift;
    const dw = vid.videoWidth * sc, dh = vid.videoHeight * sc;
    memX.filter = "saturate(.6) sepia(.28) contrast(.88) brightness(.97) blur(.5px)";
    memX.drawImage(vid, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    memX.filter = "none";
    // a soft warm haze over it, breathing slowly, like light on an old memory
    const haze = 0.1 + 0.05 * Math.sin(time * 0.9 + i);
    const hz = memX.createRadialGradient(cw * 0.4, ch * 0.35, 0, cw * 0.5, ch * 0.5, cw * 0.75);
    hz.addColorStop(0, `rgba(255,226,190,${haze * 1.6})`); hz.addColorStop(1, `rgba(255,214,170,${haze * 0.4})`);
    memX.globalCompositeOperation = "screen"; memX.fillStyle = hz; memX.fillRect(0, 0, cw, ch);
    // soft oval edges that dissolve into grain, boiling a little, like a distant memory
    memX.globalCompositeOperation = "destination-in";
    memX.drawImage(memMask(cw, ch, Math.floor(time * 12) % 4), 0, 0);
    memX.globalCompositeOperation = "source-over";
    const fl = 0.96 + 0.04 * Math.sin(time * 11.3 + i * 2) * Math.sin(time * 3.7);
    ctx.save();
    ctx.globalAlpha = 0.88 * v * fl;
    ctx.drawImage(memC, x - (cw * scale) / 2, y - (ch * scale) / 2, cw * scale, ch * scale);
    ctx.restore();
  }

  function draw(p, time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);   // see-through: the grainy screen-two background shows

    // the text under the wave: fades in while the wave bends, and is
    // covered by the white as everything dissolves
    const tin = span(p, T.textIn, T.textFull);
    const mv = easeIO(span(p, T.textMove, T.textLow));
    if (shaped) {
      // once the zooms begin, the line fizzles away
      // once it has been read, the line fades out (a CSS transition, so it is smooth)
      shaped.classList.toggle("out", p >= T.textOut);
      shaped.style.setProperty("--in", (tin * tin * (3 - 2 * tin)).toFixed(4));
      shaped.style.setProperty("--mv", mv.toFixed(4));
      // once the zooms are done, the text rises closer, to sit just under the line
      shaped.style.setProperty("--up", easeIO(span(p, T.primaryEnd + 0.01, T.glideEnd)).toFixed(4));
    }

    const dis = 0;   // no dissolve to white any more: the graph stays
    const lineGone = ease(span(dis, 0, 0.4));
    const dotGone = ease(span(dis, 0.1, 0.55));
    const cam = camera(p);
    const swell = 1 + ease(dis) * 0.1;

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.z * swell, cam.z * swell);
    ctx.translate(-cam.x, -cam.y);
    const px = 1 / cam.z;

    // dust
    const dustIn = span(p, 0.05, 0.12) * (1 - dotGone);
    if (dustIn > 0) for (const d of dust) {
      ctx.fillStyle = `rgba(255,255,255,${d.a * dustIn})`;
      const sz = d.s * (0.5 + 0.5 / cam.z);
      ctx.fillRect(d.x, d.y, sz, sz);
    }

    // a faint guide line once the points line up
    const guide = ease(span(p, T.glideEnd - 0.03, T.curveStart + 0.02)) * (1 - lineGone);
    if (false && guide > 0) {   // no straight guide line: only the wave is drawn
      ctx.strokeStyle = `rgba(255,255,255,${0.16 * guide})`;
      ctx.lineWidth = px;
      ctx.beginPath(); ctx.moveTo(zeros[0], LY); ctx.lineTo(zeros[zeros.length - 1], LY); ctx.stroke();
    }

    // the wave, drawn left to right with a soft glowing pen tip
    const cv = span(p, T.curveStart, T.curveEnd);
    if (cv > 0 && lineGone < 1) {
      const x0 = zeros[0], x1 = headAt(p);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x0, curveY(x0));
      for (let x = x0; x <= x1; x += 2) ctx.lineTo(x, curveY(x));
      ctx.lineTo(x1, curveY(x1));
      // the line fades away just before the light swells, so only the light is left
      const tail = 1 - easeIO(span(p, T.swell - 1.3 / DURATION, T.swell + 0.1 / DURATION));
      ctx.strokeStyle = `rgba(255,255,255,${0.14 * (1 - lineGone) * tail})`;
      ctx.lineWidth = 5 * px; ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - lineGone) * tail})`;
      ctx.lineWidth = 1.3 * px; ctx.stroke();
      {
        // the pen's light: at the end it swells into the light that opens the next reel
        const sw = Math.pow(span(p, T.swell, T.hand + 0.4 / DURATION), 2.2);
        const hy = curveY(x1), r = (12 + sw * Math.max(W, H) * 0.55) * px;
        const hg = ctx.createRadialGradient(x1, hy, 0, x1, hy, r);
        hg.addColorStop(0, `rgba(255,${250 - 12 * sw},${245 - 35 * sw},${0.85 + 0.15 * sw})`);
        hg.addColorStop(0.25 + 0.15 * sw, `rgba(255,236,205,${0.25 + 0.5 * sw})`);
        hg.addColorStop(1, "rgba(255,225,190,0)");
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x1, hy, r, 0, Math.PI * 2); ctx.fill();
      }
    }

    // the points
    const primAll = spots.filter((q) => q.primary);
    for (const s of spots) {
      const g = span(p, s.appear, s.appear + 0.035);
      const orbIn = ease(span(p, s.cross - 0.5 / DURATION, s.cross));   // the orbs only come with the graph
      if (g <= 0) continue;
      const grow = ease(g) * orbIn;
      const fade = (1 - dotGone) * (1 - easeIO(span(p, T.swell - 1.3 / DURATION, T.swell + 0.1 / DURATION)));
      if (s.glide) {
        const k = easeIO(span(p, s.glide[0], s.glide[1]));
        s.x = s.x0 + (s.lx - s.x0) * k; s.y = s.y0 + (s.ly - s.y0) * k;
      } else { s.x = s.x0; s.y = s.y0; }
      // before the graph is drawn, each point is a memory (their clip) instead of an orb
      if (s.primary) {
        const i = primAll.indexOf(s);
        const m0 = s.appear, m1 = (i + 1 < primAll.length ? primAll[i + 1].camAt : T.primaryEnd) + 0.5 / DURATION;
        const mv = Math.min(span(p, m0, m0 + 1.1 / DURATION), 1 - span(p, m1 - 1.2 / DURATION, m1));
        // (the memories now play in the super 8 strip above the canvas)
      }
      if (orbIn <= 0) continue;
      // when the wave passes through a point it brightens: an inflection point
      const hit = span(p, s.cross - 0.005, s.cross + 0.03);
      const flare = hit > 0 && hit < 1 ? Math.sin(Math.PI * hit) : 0;
      const marked = hit >= 1 ? 1 : hit;
      const pulse = 0.88 + 0.12 * Math.sin(time * 1.6 + s.y0);
      if (fade > 0) {
        const glowR = ((14 + 10 * flare + 4 * marked) * px + s.R * 1.7) * pulse;
        const gr = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, glowR);
        const ga = (0.42 + 0.35 * flare + 0.1 * marked) * grow * fade;
        gr.addColorStop(0, `rgba(230,240,255,${ga})`);
        gr.addColorStop(0.3, `rgba(205,225,255,${ga * 0.35})`);
        gr.addColorStop(1, "rgba(205,225,255,0)");
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(s.x, s.y, glowR, 0, Math.PI * 2); ctx.fill();
        if (flare > 0) {
          ctx.strokeStyle = `rgba(255,255,255,${0.45 * flare})`;
          ctx.lineWidth = px;
          ctx.beginPath(); ctx.arc(s.x, s.y, (8 + 26 * hit) * px, 0, Math.PI * 2); ctx.stroke();
        }
      }
      const spread = 1 + dotGone * 7;
      for (const gn of s.grains) {
        const x = s.x + gn.ox * spread * (0.88 + 0.12 * Math.sin(time * 2.4 + gn.ph)) + (Math.random() - 0.5) * 0.15;
        const y = s.y + gn.oy * spread * (0.88 + 0.12 * Math.cos(time * 2.1 + gn.ph)) + (Math.random() - 0.5) * 0.15;
        const fl = 0.7 + 0.3 * Math.sin(time * 6 + gn.ph * 7);
        ctx.fillStyle = `rgba(255,255,255,${gn.a * fl * grow * (1 - dotGone * dotGone)})`;
        const sz = gn.sz * px;
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
      const rip = span(p, s.appear, s.appear + 0.04);
      if (rip > 0 && rip < 1) {
        ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - rip)})`;
        ctx.lineWidth = px;
        ctx.beginPath(); ctx.arc(s.x, s.y, (6 + rip * 36) * px, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // the wave crumbles into drifting specks
    if (dis > 0) {
      for (const m of motes) {
        const t = span(dis, m.del, m.del + 0.6);
        if (t <= 0 || t >= 1) continue;
        const e = ease(t);
        ctx.fillStyle = `rgba(255,255,255,${m.a * Math.sin(Math.PI * t) * 0.9})`;
        const sz = m.sz * px;
        ctx.fillRect(m.x + m.vx * m.v * e - sz / 2, m.y + m.vy * m.v * e - sz / 2, sz, sz);
      }
    }
    ctx.restore();

    // corner brackets while zoomed in
    const zf = clamp((cam.z - 1.4) / 3);
    if (false && zf > 0) {   // no corner brackets: the memory is the focus
      const bw = 70 + (1 - zf) * 220, bh = 70 + (1 - zf) * 160, L = 16;
      const cx = W / 2, cy = H / 2;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * zf})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const [ix, iy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = cx + ix * bw, y = cy + iy * bh;
        ctx.moveTo(x - ix * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y - iy * L);
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.4 * zf})`;
      ctx.font = "11px Inter, system-ui, sans-serif";
      ctx.fillText(`${cam.z.toFixed(1)}x`, cx + bw - 26, cy + bh + 18);
    }

    // over the drawing of the line, one quiet sentence, carried until the light takes over
    {
      const lv = Math.min(span(p, T.curveStart + 0.5 / DURATION, T.curveStart + 2.2 / DURATION), 1 - span(p, T.swell - 0.2 / DURATION, T.hand));
      if (lv > 0) {
        const e = lv * lv * (3 - 2 * lv);
        const fs = Math.max(24, Math.min(40, W * 0.027));
        ctx.save();
        ctx.font = `italic 400 ${fs}px "EB Garamond", Garamond, Georgia, serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,.9)"; ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(255,248,236,${0.9 * e})`;
        ctx.fillText(LEAD_LINE, W / 2, H * 0.3 + (1 - e) * 10);
        ctx.restore();
      }
    }

    // the caption for the point the camera is resting on
    const prim = spots.filter((q) => q.primary);
    prim.forEach((q, i) => {
      const a0 = q.camAt + (i === 0 ? 1.3 : 1.5) / DURATION;
      const a1 = (i + 1 < prim.length ? prim[i + 1].camAt : T.primaryEnd) - 0.05 / DURATION;
      const v = Math.min(span(p, a0, a0 + 0.7 / DURATION), 1 - span(p, a1 - 0.6 / DURATION, a1));
      if (v <= 0) return;
      const fs = Math.max(26, Math.min(56, W * 0.032));   // same type as the super 8 screens' lines
      ctx.save();
      ctx.font = `400 ${fs}px "EB Garamond", Garamond, Georgia, serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.shadowColor = "rgba(0,0,0,0)"; ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255,255,255,${v})`;
      // wrap to a comfortable width
      const words = CAPTIONS[i].split(" "), maxW = W * 0.86, lines = [];
      let ln = "";
      for (const w of words) { const t = ln ? ln + " " + w : w; if (ctx.measureText(t).width > maxW && ln) { lines.push(ln); ln = w; } else ln = t; }
      lines.push(ln);
      const y0 = (stripBottom || H / 2 + 200) + Math.max(40, H * 0.065);   // fades in place, no slide   // under the super 8 frame
      lines.forEach((l, n) => ctx.fillText(l, W / 2, y0 + n * fs * 1.2));
      ctx.restore();
    });

    // the ending: white rises evenly through a light fuzz, then the fuzz clears
    if (dis > 0.25) {
      ctx.fillStyle = `rgba(255,255,255,${ease(span(dis, 0.25, 0.85))})`;
      ctx.fillRect(0, 0, W, H);
      const fz = Math.pow(Math.sin(Math.PI * span(dis, 0.25, 1)), 1.5) * 0.4;
      if (fz > 0.01) {
        if (!fuzzPat) fuzzPat = ctx.createPattern(fuzz, "repeat");
        ctx.save();
        ctx.globalAlpha = fz;
        ctx.translate(-Math.random() * 256, -Math.random() * 256);
        ctx.fillStyle = fuzzPat;
        ctx.fillRect(0, 0, W + 256, H + 256);
        ctx.restore();
      }
      ctx.fillStyle = `rgba(255,255,255,${ease(span(dis, 0.88, 1))})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---- the super 8 strip: one frame per inflection point, pulled down like a projector ----
  let stripBottom = 0;
  const s8 = document.querySelector("#inflection .infl-s8");
  const strip = s8 && s8.querySelector(".istrip");
  const s8box = s8 && s8.querySelector(".super8");
  const ifr = s8 && s8.querySelector(".ifr");
  const s8flash = s8 && s8.querySelector(".gate-flash");
  if (strip) MEMS.forEach((v) => { const f = document.createElement("div"); f.className = "iframe"; f.appendChild(v); strip.appendChild(f); });
  // frames 02 and 03 are little reels of their own: found clips cut every few seconds
  // through the same super 8 light leak as the earlier reels.
  // 02: code windows -> pages turning -> them talking in the grass (from 45s) -> bookshelf -> data lighting up
  // 03: painted figure in the green -> crayon hands
  const REEL_SRC = {
    1: ["images/film/p2_68e7.mp4", "images/film/p2_grass.mp4", "images/film/p2_4da6.mp4", "images/film/p2_5486.mp4"],
    2: ["images/film/p3_88da.mp4"],
  };
  const REEL_HOLD = 1500, REEL_PEAK = 1150;   // ~2.7s per shot, swapped at the leak's brightest
  const mkVid = (src, cls) => {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    if (cls) v.className = cls;
    if (window.mediaLoad) window.mediaLoad(v, src); else v.src = src;
    return v;
  };
  const reels = {};
  Object.keys(REEL_SRC).forEach((key) => {
    const fi = +key, fr = strip && strip.children[fi];
    if (!fr) return;
    const R = { vids: [MEMS[fi]], i: 0, timer: 0, leak: mkVid("images/film/leak.mp4", "gate-leak") };
    MEMS[fi].classList.add("p2", "cur");
    REEL_SRC[key].forEach((src) => { const v = mkVid(src, "p2"); v.loop = true; fr.appendChild(v); R.vids.push(v); });
    R.leak.addEventListener("ended", () => R.leak.classList.remove("go"));
    fr.appendChild(R.leak);
    reels[fi] = R;
  });
  const reelShow = (R, k) => {
    R.i = k;
    R.vids.forEach((v, n) => {
      v.classList.toggle("cur", n === k);
      if (n === k) { try { v.currentTime = 0; } catch (e) {} const pr = v.play(); if (pr) pr.catch(() => {}); } else v.pause();
    });
  };
  function reelStep(R) {
    R.timer = setTimeout(() => {
      try { R.leak.currentTime = 0; } catch (e) {}
      R.leak.classList.add("go"); const pr = R.leak.play(); if (pr) pr.catch(() => {});
      R.timer = setTimeout(() => { reelShow(R, (R.i + 1) % R.vids.length); reelStep(R); }, REEL_PEAK);
    }, REEL_HOLD);
  }
  function reelStart(fi) { const R = reels[fi]; if (!R || R.timer) return; reelShow(R, 0); reelStep(R); }
  function reelStop(fi) {
    const R = reels[fi]; if (!R) return;
    clearTimeout(R.timer); R.timer = 0; R.leak.pause(); R.leak.classList.remove("go");
    R.vids.forEach((v, n) => { v.classList.toggle("cur", n === 0); if (n) v.pause(); }); R.i = 0;
  }
  const reelStopAll = () => Object.keys(reels).forEach((k) => reelStop(+k));
  let s8idx = -1, s8on = false;
  function placeStrip(idx, animate) {
    if (!strip) return;
    const fr = strip.firstElementChild; if (!fr) return;
    const step = fr.offsetHeight + 12;
    strip.style.transition = animate ? "" : "none";
    strip.style.transform = `translateY(${-idx * step}px)`;
  }
  function measureStrip() { if (s8box) stripBottom = s8box.getBoundingClientRect().bottom - sec.getBoundingClientRect().top; }
  function s8update(p) {
    if (!s8) return;
    const tp = p * DURATION;
    const on = tp >= SEC.firstDot && tp < SEC.primaryEnd;
    if (on !== s8on) { s8on = on; s8.classList.toggle("on", on); if (on) setTimeout(measureStrip, 50); }
    let idx = 0;
    if (tp >= SEC.zoom0 + SEG[2]) idx = 2; else if (tp >= SEC.zoom0 + SEG[1]) idx = 1;
    if (idx !== s8idx) {
      const first = s8idx < 0; s8idx = idx;
      if (ifr) ifr.textContent = "0" + (idx + 1);
      placeStrip(idx, !first);
      // start this frame's clip from the top as it comes into the gate (browsers pause clips that were out of view)
      MEMS.forEach((v, n) => { if (n === idx) { try { v.currentTime = 0; } catch (e) {} const pr = v.play(); if (pr) pr.catch(() => {}); } else v.pause(); });
      Object.keys(reels).forEach((k) => { if (+k === idx) reelStart(+k); else reelStop(+k); });
      if (!first) {
        // the claw pulls the next frame down: a blur, a flicker of light, a click
        s8.classList.remove("pull"); void s8.offsetWidth; s8.classList.add("pull");
        if (s8flash) { s8flash.classList.remove("go"); void s8flash.offsetWidth; s8flash.classList.add("go"); }
        if (window.filmClick && running) window.filmClick();
      }
    }
    if (!stripBottom && on) measureStrip();
    // keep the clip in the gate running (looping) while it waits for "next"
    if (!on) reelStopAll();
    const cv = on && (reels[s8idx] ? reels[s8idx].vids[reels[s8idx].i] : MEMS[s8idx]);
    if (cv && cv.paused && cv.readyState >= 2) { const pr = cv.play(); if (pr) pr.catch(() => {}); }
  }
  window.addEventListener("resize", () => { measureStrip(); placeStrip(Math.max(0, s8idx), false); });

  let startAt = 0, frameT = 0;
  const sec = document.getElementById("inflection");
  const frame = sec.querySelector(".infl-frame");
  const gate = sec.querySelector(".infl-reel .gate");
  function placeFrame() {
    // one transform on the whole picture: it shrinks and settles into the super 8 gate in a single move
    const r = gate.getBoundingClientRect(), pr = sec.getBoundingClientRect();
    const sc = Math.min(r.width / W, r.height / H) * 0.97;
    const x = r.left - pr.left + (r.width - W * sc) / 2;
    const y = r.top - pr.top + (r.height - H * sc) / 2 + (H / 2 - LY) * sc;
    frame.style.transform = `translate(${x}px, ${y}px) scale(${sc})`;
    frame.style.clipPath = `inset(0 round ${20 / sc}px)`;
  }
  function frameIn() { sec.classList.add("framed"); placeFrame(); }
  function frameReset() {
    clearTimeout(frameT); sec.classList.remove("framed");
    frame.style.transform = ""; frame.style.clipPath = "";
  }
  window.addEventListener("resize", () => { if (sec.classList.contains("framed")) placeFrame(); });
  const nextBtn = document.querySelector("#inflection .film-next");
  // "next" lets the visitor click through points 01 -> 02 -> 03 at their own pace, then on into the graph
  // each point waits on screen (its clip looping) until the visitor clicks next
  const released = [false, false, false];
  const holdAt = (i) => SEC.zoom0 + SEG[i] + 2.4;
  function holdIndex(tp) {
    for (let i = 0; i < 3; i++) {
      const a = SEC.zoom0 + SEG[i] + 1.6, b = (i < 2 ? SEC.zoom0 + SEG[i + 1] : SEC.primaryEnd) - 0.4;
      if (tp >= a && tp < b) return i;
    }
    return -1;
  }
  if (nextBtn) nextBtn.addEventListener("click", () => {
    if (window.filmClick) window.filmClick();
    const tp = prog * DURATION, i = holdIndex(tp);
    if (startAt && i >= 0) {
      const target = i < 2 ? SEC.zoom0 + SEG[i + 1] : SEC.primaryEnd;
      released[i] = true;
      startAt = performance.now() - target * 1000;   // on to the next point
      nextBtn.classList.remove("show");
      return;
    }
    if (window.goToScene) window.goToScene(3);
  });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function loop(now) {
    if (startAt) {
      let tp = Math.max(0, now - startAt) / 1000;
      for (let i = 0; i < 3; i++) {
        if (!released[i] && tp > holdAt(i) && tp < holdAt(i) + 3) { tp = holdAt(i); startAt = now - tp * 1000; }   // wait here
      }
      prog = clamp(tp / DURATION);
    }
    draw(prog, now / 1000);
    s8update(prog);
    if (nextBtn && startAt) nextBtn.classList.toggle("show", holdIndex(prog * DURATION) >= 0);
    // the pull-back into the frame starts as the pen is finishing, no pause
    // no super 8 frame and no button: the camera follows the line out and the film moves on by itself
    if (startAt && prog >= T.hand && window.currentScene && window.currentScene() === 2) {
      startAt = 0; prog = Math.max(prog, 0);
      followRest();
      if (window.goToScene) window.goToScene(3);
    }
    if (running) requestAnimationFrame(loop);
  }

  // keep the pen racing on while the next screen cross-fades in
  function followRest() {
    const t0 = performance.now(), p0 = prog;
    (function tick(now) {
      if (!running) return;
      prog = Math.min(1, p0 + (now - t0) / 1000 / DURATION);
      if (prog < 1) requestAnimationFrame(tick);
    })(t0);
  }
  // started / stopped by the scene manager in main.js
  window.inflection = {
    play() {
      prog = 0; frameReset(); released.fill(false); s8idx = -1; s8on = false; if (s8) s8.classList.remove("on", "pull");
      if (nextBtn) nextBtn.classList.remove("show");
      if (shaped) shaped.classList.remove("out");
      draw(0, 0);
      // begin as the cross-fade in settles
      startAt = performance.now() + 700 - (reduced ? DURATION * 1000 : 0);
      if (!running) { running = true; requestAnimationFrame(loop); }
      MEMS.forEach((v) => { try { v.currentTime = 0; const pr = v.play(); if (pr) pr.catch(() => {}); } catch (e) {} });
    },
    stop() { setTimeout(() => { running = false; startAt = 0; reelStopAll(); s8idx = -1; MEMS.forEach((v) => v.pause()); }, 1700); },
  };

  window.addEventListener("resize", build);
  build();
  draw(0, 0);
})();
