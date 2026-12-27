(function () {
  // ---------- grain textures (generated, so no image files needed) ----------
  function noise(size, alphaMin, alphaMax, mono) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d");
    const img = x.createImageData(size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = mono === "dark" ? 0 : v;
      img.data[i + 3] = alphaMin + Math.random() * (alphaMax - alphaMin);
    }
    x.putImageData(img, 0, 0);
    return `url(${c.toDataURL("image/png")})`;
  }
  const root = document.documentElement.style;
  root.setProperty("--noise", noise(180, 0, 255));
  root.setProperty("--noise-light", noise(140, 0, 95, "dark"));
  // the old site's analog grain tile: warm specks, random per pixel
  (function () {
    const g = document.createElement("canvas"); g.width = g.height = 256;
    const x = g.getContext("2d"), img = x.createImageData(256, 256), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 248; d[i + 1] = 240; d[i + 2] = 228;
      d[i + 3] = Math.round(Math.pow(Math.random(), 3.2) * 38);
    }
    x.putImageData(img, 0, 0);
    root.setProperty("--dark-grain", `url(${g.toDataURL("image/png")})`);
  })();

  // ---------- scenes ----------
  // The site is a stack of full-screen scenes that cross-fade into each other
  // (no page scrolling), so dark and light screens never cut against each other.
  //   0 hello -> 1 super 8 reel -> 2 super 8 reel 2 (light -> spark) -> 3 inflection (+ "my life..." text)
  //   -> 4 the tv ("Now everything i create...") -> 5 orb menu
  // Leaving hello scatters the name (driven by introProgress) as the next screen fades in.
  const layers = { intro: document.getElementById("intro"), film: document.getElementById("film"), film2: document.getElementById("film2"), infl: document.getElementById("inflection"),
                   tv: document.getElementById("tv"), index: document.getElementById("index") };
  const layerOf = (i) => [layers.intro, layers.film, layers.infl, layers.film2, layers.tv, layers.index][i];
  const FADE = 1600;                     // ms, matches the CSS cross-fade
  let scene = 0, busyUntil = 0;
  window.currentScene = () => scene;

  const hint = document.querySelector(".scroll-hint");
  hint.addEventListener("click", () => { if (window.filmClick) window.filmClick(); request(1); });
  // once the name has landed: the line under it clicks in with a mouse click,
  // then "begin the film" fades in last, low on the screen
  const sub = document.querySelector(".hello-sub");
  let helloStarted = false;
  (function waitName() {
    if (window.heroSettled && !helloStarted) {
      helloStarted = true;
      setTimeout(() => { if (sub) sub.classList.add("written"); if (window.filmClick) window.filmClick(); }, 900);
      setTimeout(() => hint.classList.add("lit"), 2600);
      return;
    }
    requestAnimationFrame(waitName);
  })();
  // leaving the hello screen: a film credit card, then the story carries on as usual
  const credits = document.getElementById("credits");
  let crediting = false;
  function rollCredits() {
    if (crediting) return; crediting = true;
    credits.classList.remove("text", "out"); credits.classList.add("on"); document.body.classList.add("crediting");
    // the projector winds up under the credit, so it feels like the film is really starting
    if (window.filmProjector) { window.filmProjector.start({ windUp: 2200 }); setTimeout(() => window.filmProjector.stop(), 5600); }
    setTimeout(() => { credits.classList.add("text"); if (window.filmBlip) window.filmBlip(0); }, 1100);
    setTimeout(() => { goTo(1); }, 3200);                     // swap underneath while the card is up
    setTimeout(() => credits.classList.remove("text"), 4300);
    setTimeout(() => { credits.classList.add("out"); credits.classList.remove("on"); }, 5300);
    setTimeout(() => { credits.classList.remove("out"); crediting = false; document.body.classList.remove("crediting"); }, 7000);
  }
  const TRANSITION = 2.4;               // seconds for hello -> my life
  let introNow = 0, from = 0, to = 0, t0 = -1e9, animating = false;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let introDur = TRANSITION;
  function goIntro(state, dur) {
    if (animating || state === to) return;
    from = introNow; to = state; t0 = performance.now(); animating = true; introDur = dur || TRANSITION;
  }
  function introLoop(now) {
    if (animating) {
      const k = Math.min(1, (now - t0) / 1000 / introDur);
      // leaving the name: ease-out, so the fizz starts the instant you scroll
      introNow = from + (to - from) * (to > from ? 1 - Math.pow(1 - k, 3) : ease(k));
      if (k >= 1) animating = false;
    }
    window.introProgress = introNow;
    hint.classList.toggle("gone", introNow > 0.03);
    requestAnimationFrame(introLoop);
  }
  requestAnimationFrame(introLoop);

  function goTo(next) {
    next = Math.max(0, Math.min(5, next));
    if (next === scene) return;
    const prev = scene;
    scene = next;
    if (prev === 0 || next === 0) goIntro(next === 0 ? 0 : 1, prev === 5 && next === 0 ? 1.1 : 0); // fizz out / re-form the name
    clearTimeout(goTo.held);
    if (prev === 0) {
      // let the name fizz away on the black first, then fade the next screen in
      goTo.held = setTimeout(() => {
        if (scene !== next) return;
        layerOf(prev).classList.remove("on"); layerOf(next).classList.add("on");
        if (films[next] && prev !== 0) films[next].play();
      }, 1300);
      busyUntil = performance.now() + 1300 + FADE + 500;
    } else {
      layerOf(prev).classList.remove("on");
      layerOf(next).classList.add("on");
      busyUntil = performance.now() + FADE + 500;
      if (prev === 2 && next === 3) {
        // the pen's light from the inflection line becomes the light in the next reel: the gate opens out of it
        const N = layerOf(next), P = layerOf(prev), reel = N.querySelector(".super8");
        // the inflection screen sits above: dissolve it so the gate is seen opening inside the light
        const outA = P.animate([{ opacity: 1, visibility: "visible" }, { opacity: 0, visibility: "visible" }], { duration: 1500, easing: "ease-in-out", fill: "forwards" });
        setTimeout(() => outA.cancel(), 2200);
        N.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
        if (reel) reel.animate([
          { transform: "scale(.03)", filter: "brightness(5) blur(8px)", opacity: 0 },
          { offset: 0.2, opacity: 1 },
          { transform: "scale(1)", filter: "brightness(1) blur(0)", opacity: 1 },
        ], { duration: 1900, easing: "cubic-bezier(.2,.65,.15,1)" });
        const glow = document.createElement("div"); glow.className = "handoff-glow"; N.appendChild(glow);
        glow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 2000, easing: "ease-in", fill: "forwards" }).onfinish = () => glow.remove();
      }
      if (prev === 1 && next === 2) {
        // reel one -> inflection: only the reel scrolls up and away; the grainy background stays still,
        // and the (identical) inflection background takes over once the reel has gone
        const P = layerOf(prev), N = layerOf(next), stage = P.querySelector(".film-stage");
        P.animate([{ visibility: "visible", opacity: 1 }, { visibility: "visible", opacity: 1 }], { duration: 2300 });
        const ups = [...P.children].filter((el) => !el.classList.contains("analog")).map((el) => el.animate([{ transform: "translateY(0)" }, { transform: "translateY(-115vh)" }], { duration: 1500, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" }));
        N.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: 2200 });
        setTimeout(() => ups.forEach((a) => a.cancel()), 2400);
      }
    }
    if (films[next]) films[next].play();
    if (films[prev]) films[prev].stop();
    if (next === 4) tv.play();
    if (next === 5) { if (prev === 0) setTimeout(() => scene === 5 && voidScene.start(), 1300); else voidScene.start(); }
    clearTimeout(goTo.skipT);
    if (prev === 5 && next === 0) {
      // coming home: let "back to start" clear and the name settle before "skip the story" returns
      skipBtn.classList.add("gone");
      goTo.skipT = setTimeout(() => { if (scene === 0) skipBtn.classList.remove("gone"); }, 1800);
    } else skipBtn.classList.toggle("gone", scene !== 0);
    document.body.classList.toggle("past-start", scene !== 0);  // the cursor glow is only for the opening
    if (prev === 5) voidScene.stop();
    if (prev === 4) tv.stop();
    if (next === 2 && window.inflection) window.inflection.play();
    if (prev === 2 && window.inflection) window.inflection.stop();
  }
  window.goToScene = goTo;
  // "skip the story": straight to zemes world (starts the music too if the visitor hasn't yet)
  const skipBtn = document.getElementById("skip-story");
  skipBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const gate = document.getElementById("gate");
    if (gate && !gate.classList.contains("gone")) gate.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    if (window.closePage) window.closePage(true);
    goTo(5);
  });

  // ---------- 01 + 02: the super 8 reels ----------
  function makeFilm(section, opts) {
    const reels = [...section.querySelectorAll(".reel")];
    const flash = section.querySelector(".gate-flash");
    const line = section.querySelector(".film-line");
    const cue = section.querySelector(".film-cue");
    const burn = section.querySelector(".gate-burn");
    cue.addEventListener("click", () => { if (window.filmClick) window.filmClick(); request(1); });
    let idx = 0, timer = null, timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const leak = section.querySelector(".gate-leak");
    const show = (i, splice) => {
      reels.forEach((v, k) => { v.classList.toggle("cur", k === i); if (k !== i) v.pause(); });
      if (reels[i].classList.contains("clip")) reels[i].currentTime = 0;
      reels[i].play().catch(() => {});
      if (splice) { flash.classList.remove("go"); void flash.offsetWidth; flash.classList.add("go"); }
    };
    // each change: the super 8 light leak washes over the frame and the shot swaps at its brightest
    const LEAK_PEAK = 1150;
    const step = () => {
      const hold = +reels[idx].dataset.hold || 2300;
      timer = setTimeout(() => {
        if (leak) {
          leak.currentTime = 0; leak.classList.add("go"); leak.play().catch(() => {});
          timer = setTimeout(() => { idx = (idx + 1) % reels.length; show(idx); step(); }, LEAK_PEAK);
        } else { idx = (idx + 1) % reels.length; show(idx, true); step(); }
      }, hold);
    };
    if (leak) leak.addEventListener("ended", () => leak.classList.remove("go"));
    return {
      play() {
        clearTimeout(timer);
        idx = 0; show(0, true);
        if (burn) { burn.currentTime = 0; burn.play().catch(() => {}); }
        step();   // gifs hold ~2.3s, the film clips their own 2-3s
        timers.forEach(clearTimeout); timers = [];
        line.classList.remove("in"); cue.classList.remove("show");
        later(() => { line.classList.add("in"); if (window.filmClick) window.filmClick(); }, 1900);
        later(() => cue.classList.add("show"), opts.cueAt);
        if (opts.onPlay) opts.onPlay(later);
      },
      stop() {
        clearTimeout(timer); timers.forEach(clearTimeout); timers = [];
        setTimeout(() => {
          if (leak) { leak.pause(); leak.classList.remove("go"); }
          reels.forEach((v) => v.pause()); if (burn) burn.pause(); line.classList.remove("in"); cue.classList.remove("show");
          if (opts.onReset) opts.onReset();
        }, 1700);
      },
    };
  }
  const film1 = makeFilm(document.getElementById("film"), { cueAt: 4500 });
  const film2Sec = document.getElementById("film2");
  const embers = window.makeEmbers ? window.makeEmbers(film2Sec) : null;
  const film2 = makeFilm(film2Sec, {
    cueAt: 7000,     // shortly after the second line
    // "by leading with passion..." appears at 1.9s, fades, then "i ended up finding myself in the process."
    onPlay(later) {
      if (!embers) return;
      embers.reset();
      const blip = (k) => window.filmBlip && window.filmBlip(k);
      later(() => embers.fizzle(), 4300);                    // the first line fades out softly
      later(() => { embers.second(); blip(1); }, 5500);      // "i ended up finding myself in the process."
    },
    onReset() { embers && embers.reset(); },
  });
  const films = { 1: film1, 3: film2 };   // the inflection animation (2) now sits between the two reels
  window.goIntro = () => request(1);

  // a scroll during the name's formation is remembered and acted on once it has formed
  let queued = 0;
  function request(dir) {
    if (window.pageOpen) return;               // a linked page is open: it scrolls on its own
    if (window.filmBegun && !window.filmBegun()) return; // still on the opening card
    const now = performance.now();
    if (scene === 0 && dir > 0 && !window.heroSettled) { queued = 1; return; }
    if (now < busyUntil) return;
    if (scene === 0 && dir > 0) { rollCredits(); return; }  // the credits come first
    if (scene === 2 && dir > 0) return;          // the inflection animation moves on by itself
    if (scene === 5 && window.orbTurn && window.orbTurn(dir)) return; // orb uses the wheel first
    goTo(scene + dir);
  }
  setInterval(() => { if (queued && window.heroSettled) { queued = 0; request(1); } }, 100);

  const gesture = (dir, e) => { if (window.pageOpen) return; if (e && e.cancelable) e.preventDefault(); request(dir); };
  window.addEventListener("wheel", (e) => { if (e.deltaY) gesture(Math.sign(e.deltaY), e); }, { passive: false });
  let ty = null;
  window.addEventListener("touchstart", (e) => { ty = e.touches[0].clientY; }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (ty == null || window.pageOpen) return;
    const dy = ty - e.touches[0].clientY;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(dy) > 24) { request(Math.sign(dy)); ty = null; }
  }, { passive: false });
  window.addEventListener("keydown", (e) => {
    if (window.pageOpen) { if (e.key === "Escape") window.closePage(); return; }
    if (["ArrowDown", "PageDown", " ", "ArrowRight"].includes(e.key)) gesture(1, e);
    if (["ArrowUp", "PageUp", "ArrowLeft"].includes(e.key)) gesture(-1, e);
  });

  // ---------- 05: the tv ----------
  // VHS textures: horizontal streaks for the picture, sparkle for the tracking band
  (function () {
    const c = document.createElement("canvas"); c.width = 512; c.height = 260;
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, 512, 260);
    for (let y = 0; y < 260; y++) {
      const base = Math.random() < 0.12 ? 140 + Math.random() * 60 : 215 + Math.random() * 40;
      for (let px = 0; px < 512;) {
        const len = 8 + Math.random() * 120;
        const v = Math.max(0, Math.min(255, base + (Math.random() - 0.5) * 50));
        x.fillStyle = `rgb(${v},${v * 0.96},${v * 0.9})`;
        x.fillRect(px, y, len, 1);
        px += len;
      }
    }
    root.setProperty("--streaks", `url(${c.toDataURL("image/png")})`);
    const sp = document.createElement("canvas"); sp.width = 300; sp.height = 40;
    const y2 = sp.getContext("2d");
    for (let i = 0; i < 70; i++) {
      y2.fillStyle = `rgba(255,${200 + Math.random() * 55},255,${0.4 + Math.random() * 0.6})`;
      y2.fillRect(Math.random() * 300, Math.random() * 40, 1 + Math.random() * 4, 1 + Math.random() * 2);
    }
    root.setProperty("--sparkle", `url(${sp.toDataURL("image/png")})`);
  })();
  // the end-of-reel picture: their three light clips (lens flare, sun, moon through leaves),
  // cutting from one to the next until the reel starts winding down
  const tvStatic = (function () {
    const vs = [...document.querySelectorAll("#tv .end-clip")];
    if (!vs.length) return { start() {}, stop() {}, hold() {}, cur: () => null };
    let i = 0, t = null;
    const show = (k) => { i = k; vs.forEach((v, n) => { v.classList.toggle("cur", n === k); if (n === k) { try { v.currentTime = 0; v.playbackRate = 1; const p = v.play(); if (p) p.catch(() => {}); } catch (_) {} } }); };
    return {
      start() { clearInterval(t); show(0); t = setInterval(() => { if (i < vs.length - 1) show(i + 1); else clearInterval(t); }, 3000); },   // ends on the last one as the reel winds down
      hold() { clearInterval(t); },
      stop() { clearInterval(t); vs.forEach((v) => v.pause()); },
      cur: () => vs[i],
    };
  })();

  const tv = (function () {
    const sec = document.getElementById("tv");
    const reel = sec.querySelector(".s8-tv");
    const sprk = reel.querySelector(".sprockets");
    const l0 = sec.querySelector(".tv-line-0"), l1 = sec.querySelector(".tv-line-1"), l2 = sec.querySelector(".tv-line-2");
    const words = [...sec.querySelectorAll(".tv-swap-1 > span")], words0 = [...sec.querySelectorAll(".tv-swap-0 > span")];
    const enter = sec.querySelector(".tv-enter");
    // the reel blows out and zemes world is behind the light
    let blasting = false;
    enter.addEventListener("click", () => {
      if (blasting) return;
      if (!window.filmBlast) return goTo(5);
      blasting = true; enter.classList.remove("show", "restless");
      if (window.filmProjector) window.filmProjector.stop();
      sec.classList.add("leaking");
      window.filmBlast(() => { document.body.classList.add("blast-cut"); goTo(5); setTimeout(() => document.body.classList.remove("blast-cut"), 300); });
      setTimeout(() => { blasting = false; sec.classList.remove("leaking"); }, 11300);
    });
    let timers = [], wordT = null, wi = 0;
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const click = () => window.filmClick && window.filmClick();
    // perforations advance like the film runs at 18fps (steps of a third of a hole), slowing as it winds down
    const WIND = 4600;
    let speed = 1, windAt = 0, off = 0, lastT = 0, raf = 0;
    const run = () => {
      cancelAnimationFrame(raf); lastT = performance.now();
      const f = (now) => {
        const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
        if (windAt) { const k = Math.min(1, (now - windAt) / WIND); speed = Math.pow(1 - k, 1.6); if (k >= 1) { speed = 0; sec.classList.add("wound"); } }
        off = (off + 98 * speed * dt) % 44;
        sprk.style.setProperty("--so", (Math.floor(off / (44 / 3)) * (44 / 3)).toFixed(1));
        const vid = tvStatic.cur(); if (vid) { if (speed < 0.07) vid.pause(); else vid.playbackRate = Math.max(0.0625, speed); }
        if (speed > 0) raf = requestAnimationFrame(f); else raf = 0;
      };
      raf = requestAnimationFrame(f);
    };
    return {
      play() {
        timers.forEach(clearTimeout); timers = []; clearInterval(wordT);
        [l0, l1, l2].forEach((l) => l && l.classList.remove("in", "in2")); enter.classList.remove("show", "restless");
        wi = 0; words.forEach((w, k) => w.classList.toggle("cur", k === 0)); words0.forEach((w, k) => w.classList.toggle("cur", k === 0));
        sec.classList.remove("arrive", "wound");
        void sec.offsetWidth; sec.classList.add("arrive");
        tvStatic.start(); speed = 1; windAt = 0; run();
        if (window.filmProjector) window.filmProjector.start();
        // the story on the tv
        const blip = (k) => window.filmBlip && window.filmBlip(k);
        // first: "im not a programmer. im a storyteller -> designer -> writer."
        // one word at a time: the old word fades out completely, the line glides to the new
        // word's width while nothing is showing, and only then the new word clicks in
        const swap0 = words0.length ? words0[0].parentNode : null;
        const fitSwap0 = (k) => { if (swap0 && words0[k]) swap0.style.width = words0[k].offsetWidth + "px"; };
        fitSwap0(0);
        const word0 = (k) => {
          words0.forEach((w) => w.classList.remove("cur"));
          later(() => fitSwap0(k), 480);
          later(() => { words0[k].classList.add("cur"); click(); blip(k > 1 ? 1 : 0); }, 850);
        };
        later(() => { if (l0) l0.classList.add("in"); click(); }, 1200);           // "im not a programmer." on its own
        later(() => { if (l0) l0.classList.add("in2"); click(); }, 3100);          // then "im a storyteller." under it
        later(() => word0(1), 4300);
        later(() => word0(2), 5800);
        later(() => word0(3), 7300);
        later(() => { if (l0) l0.classList.remove("in", "in2"); }, 9300);
        // then: "Now everything i create -> build -> write comes from my sense of self."
        later(() => { l1.classList.add("in"); click(); }, 10100);
        const word = (k) => { wi = k; words.forEach((w, n) => w.classList.toggle("cur", n === k)); click(); blip(k > 1 ? 1 : 0); };
        // (the second line was removed: the first line stays up as the reel winds down)
        // the reel winds down as the story does: picture, perforations and sound slow to a stop
        later(() => { tvStatic.hold(); windAt = performance.now(); if (window.filmProjector) window.filmProjector.windDown(WIND); }, 12000);
        later(() => enter.classList.add("show"), 11500);
        // the button can't hold it in: it starts to glow and tremble, wanting to blow
        later(() => enter.classList.add("restless"), 13000);
      },
      stop() {
        timers.forEach(clearTimeout); timers = []; clearInterval(wordT);
        if (window.filmProjector) window.filmProjector.stop();
        setTimeout(() => { cancelAnimationFrame(raf); raf = 0; tvStatic.stop(); sec.classList.remove("arrive", "wound"); [l0, l1, l2].forEach((l) => l && l.classList.remove("in")); enter.classList.remove("show", "restless"); }, 1700);
      },
    };
  })();

  // ---------- 05: the void ("my world") ----------
  // a deep dark space with drifting dust coming toward the viewer; four doors
  // float in it at different depths and lead to the pages
  const ITEMS = [
    { title: "how i think", page: "how-i-think" },
    { title: "how i see", page: "how-i-see" },
    { title: "spark", page: "spark" },
    { title: "my index", page: "work-index" },
  ];
  const voidSec = document.getElementById("index");
  const voidBtns = [...voidSec.querySelectorAll(".void-btn")];
  voidBtns.forEach((b) => b.addEventListener("click", () => { window.filmBlip && window.filmBlip(0); openPage(b.dataset.page); }));

  const voidScene = (function () {
    const c = voidSec.querySelector(".void-canvas"), g = c.getContext("2d");
    let W = 0, H = 0, dpr = 1, raf = 0, mx = 0, my = 0, px = 0, py = 0, t0 = 0;
    const rnd = Math.random;
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (ringLayer) { ringLayer.width = W * dpr; ringLayer.height = H * dpr; rg.setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    // light leaks: warm glows that bleed in from the edges of the frame, swell,
    // drift and burn away, like light getting into the camera
    const LEAK_COLS = [[255, 150, 60], [255, 96, 40], [255, 196, 110], [235, 70, 50], [255, 175, 90]];
    const leaks = [];
    const newLeak = (L, delay) => {
      L.side = (rnd() * 4) | 0;                    // which corner it glows in
      L.along = rnd() * 0.04;
      L.col = LEAK_COLS[(rnd() * LEAK_COLS.length) | 0];
      L.size = 0.16 + rnd() * 0.1; L.stretch = 1 + rnd() * 0.5;
      L.life = 6 + rnd() * 6; L.age = -(delay || 0); L.peak = 0.07 + rnd() * 0.05;
      L.drift = (rnd() - 0.5) * 0.18; L.flick = rnd() * 6.3;
      return L;
    };
    for (let k = 0; k < 4; k++) leaks.push(newLeak({}, k * 2.6));
    let flare = 0;
    // the orb ring: one looping clip, tinted per orb on a small offscreen canvas
    const RING_COLS = { "spark": [255, 140, 60], "how-i-think": [255, 140, 60], "how-i-see": [255, 140, 60], "work-index": [255, 140, 60] };
    const ringVid = document.createElement("video");
    ringVid.muted = true; ringVid.loop = true; ringVid.playsInline = true; ringVid.setAttribute("muted", ""); ringVid.setAttribute("playsinline", "");
    if (window.mediaLoad) window.mediaLoad(ringVid, "images/ring.mp4"); else ringVid.src = "images/ring.mp4";
    const ringC = document.createElement("canvas"); ringC.width = 150; ringC.height = 165;
    const rx = ringC.getContext("2d", { willReadFrequently: true });
    const tintC = {};
    const ringLayer = document.createElement("canvas"); ringLayer.className = "void-rings"; ringLayer.setAttribute("aria-hidden", "true");
    voidSec.querySelector(".void-canvas").after(ringLayer);
    const rg = ringLayer.getContext("2d");
    addEventListener("resize", size); size();
    addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const t = (now - t0) / 1000, dt = 1 / 60;
      px += (mx - px) * 0.04; py += (my - py) * 0.04;
      g.clearRect(0, 0, W, H);
      voidSec.style.setProperty("--vx", (px * 24).toFixed(1)); voidSec.style.setProperty("--vy", (py * 18).toFixed(1));
      // orbs rise out of the brightest patch of light, a little left of centre
      const ex = W * 0.46 - px * 24, ey = H * 0.5 - py * 18;
      g.globalCompositeOperation = "lighter";
      const M = Math.max(W, H);
      for (const L of leaks) {
        L.age += dt;
        if (L.age > L.life) { newLeak(L, 0.5 + rnd() * 2.5); continue; }
        if (L.age < 0) continue;
        const k = L.age / L.life;
        // swell in, hold, burn away, with a projector-ish flicker
        const env = Math.sin(Math.PI * Math.min(1, k)) ** 1.6;
        const a = L.peak * env * (0.85 + 0.15 * Math.sin(t * 9 + L.flick) * Math.sin(t * 2.3 + L.flick));
        if (a < 0.003) continue;
        // anchored just outside an edge, creeping inward as it swells
        // tucked into a corner, barely creeping in as it swells
        const inset = (L.along + 0.02 * env) * M;
        const cxL = L.side & 1 ? W - inset : inset, cyL = L.side & 2 ? H - inset : inset;
        const x = cxL, y = cyL, rot = (L.side & 1 ? -1 : 1) * (L.side & 2 ? -1 : 1) * 0.78;
        const r = L.size * M * (0.75 + 0.35 * env);
        const [cr, cg, cb] = L.col;
        g.save(); g.translate(x, y); g.rotate(rot); g.scale(L.stretch, 1);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
        gr.addColorStop(0, `rgba(255,${Math.min(255, cg + 50)},${Math.min(255, cb + 40)},${a})`);
        gr.addColorStop(0.25, `rgba(${cr},${cg},${cb},${a * 0.75})`);
        gr.addColorStop(0.6, `rgba(${cr},${(cg * 0.5) | 0},${(cb * 0.35) | 0},${a * 0.3})`);
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2);
        g.restore();
      }
      // now and then the whole frame flashes warm as a big leak rolls through
      // (the occasional full-frame warm sweep was removed: they wanted the leaks much lighter)
      if (flare > 0) {
        flare -= dt / 2.2;
        const fa = Math.sin(Math.PI * (1 - Math.max(0, flare))) * 0.16;
        const fx = W * (0.15 + 0.7 * (1 - flare));
        const fg = g.createLinearGradient(fx - W * 0.35, 0, fx + W * 0.35, 0);
        fg.addColorStop(0, "rgba(0,0,0,0)"); fg.addColorStop(0.5, `rgba(255,170,90,${fa})`); fg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = fg; g.fillRect(0, 0, W, H);
      }
      g.globalCompositeOperation = "source-over";
      // the doors bob on their own and drift with the mouse by their depth
      const ORB_ORDER = ["spark", "how-i-think", "how-i-see", "work-index"];
      // after rising, the orbs settle into one loose row across the middle of the screen,
      // each free to drift around its own spot
      const free = Math.max(0, Math.min(1, (t - 3.5) / 3)), fe = free * free * (3 - 2 * free);
      const spots = voidBtns.map((b, i) => {
        const ph = parseFloat(b.style.getPropertyValue("--ph")) || i;
        const hx = (parseFloat(b.style.getPropertyValue("--x")) / 100) * W, hy = (parseFloat(b.style.getPropertyValue("--y")) / 100) * H;
        const slot = ORB_ORDER.indexOf(b.dataset.page) >= 0 ? ORB_ORDER.indexOf(b.dataset.page) : i;
        const rx = W * (0.2 + slot * 0.2), ry = H * 0.5;
        const wx = rx + Math.sin(t * 0.23 + ph * 2) * W * 0.03 + Math.sin(t * 0.61 + ph) * W * 0.01;
        const wy = ry + Math.cos(t * 0.19 + ph * 1.6) * H * 0.05 + Math.sin(t * 0.47 + ph) * H * 0.015;
        return { hx, hy, x: hx + (wx - hx) * fe, y: hy + (wy - hy) * fe };
      });
      // keep them from bumping into each other: they drift apart when they get close
      for (let a = 0; a < spots.length; a++) for (let c = a + 1; c < spots.length; c++) {
        const A = spots[a], C = spots[c], dx = C.x - A.x, dy = C.y - A.y, dd = Math.hypot(dx, dy) || 1, min = Math.min(W, H) * 0.24;
        if (dd < min) { const push = (min - dd) / 2; A.x -= dx / dd * push; A.y -= dy / dd * push; C.x += dx / dd * push; C.y += dy / dd * push; }
      }
      voidBtns.forEach((b, i) => {
        const d = parseFloat(b.style.getPropertyValue("--d")) || 1, ph = parseFloat(b.style.getPropertyValue("--ph")) || 0;
        // each orb floats up out of the light, one after another
        const slot = ORB_ORDER.indexOf(b.dataset.page) >= 0 ? ORB_ORDER.indexOf(b.dataset.page) : i;   // spark rises first
        const k = Math.max(0, Math.min(1, (t - 0.9 - slot * 0.55) / 2.6));
        const e = 1 - Math.pow(1 - k, 3);
        const S = spots[i];
        const bob = e * e;
        const bx = (ex - S.hx) * (1 - e) + (S.x - S.hx + Math.sin(t * 0.35 + ph) * 10 - px * 50 * d) * bob;
        const by = (ey - S.hy) * (1 - e) + (S.y - S.hy + Math.cos(t * 0.28 + ph * 1.3) * 12 - py * 40 * d) * bob;
        b.style.transform = `translate(-50%, -50%) translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) scale(${(d * (0.08 + 0.92 * e)).toFixed(3)})`;
        b.style.opacity = (Math.min(1, k * 2.2) * (0.7 + d * 0.3)).toFixed(3);
        b.style.pointerEvents = k > 0.6 ? "auto" : "none";
      });
      // the orbs: a breathing ring of light (their reference clip), each in its own colour,
      // drawn on their own layer with the clip's brightness as transparency so they hold
      // up over the bright patches of the photo
      rg.clearRect(0, 0, W, H);
      if (ringVid.readyState >= 2) {
        const rw = ringC.width, rh = ringC.height;
        rx.drawImage(ringVid, 0, 0, rw, rh);
        const src = rx.getImageData(0, 0, rw, rh).data;
        voidBtns.forEach((b) => {
          const op = Math.min(1, (parseFloat(b.style.opacity) || 0) * 1.4);
          if (op < 0.01) return;
          const [cr, cg, cb] = RING_COLS[b.dataset.page] || [255, 255, 255];
          const out = tintC[b.dataset.page] || (tintC[b.dataset.page] = (() => { const c = document.createElement("canvas"); c.width = rw; c.height = rh; return c; })());
          const ox = out.getContext("2d"), im = ox.createImageData(rw, rh), d = im.data;
          for (let n = 0; n < d.length; n += 4) {
            const l = src[n] / 255, hot = l * l;
            d[n] = cr + (255 - cr) * hot; d[n + 1] = cg + (255 - cg) * hot; d[n + 2] = cb + (255 - cb) * hot;
            d[n + 3] = Math.min(255, Math.sqrt(l) * 420);
          }
          ox.putImageData(im, 0, 0);
          const dot = b.querySelector(".vb-dot").getBoundingClientRect();
          const h = dot.height * 2.3, w = h * (rw / rh);
          const cx = dot.left + dot.width / 2, cy = dot.top + dot.height * 0.3;
          // a soft shadow to seat it, then the ring and a wider glow of its colour
          const sg = rg.createRadialGradient(cx, cy, 0, cx, cy, h * 0.55);
          sg.addColorStop(0, `rgba(8,6,4,${0.6 * op})`); sg.addColorStop(1, "rgba(8,6,4,0)");
          rg.fillStyle = sg; rg.fillRect(cx - h, cy - h, h * 2, h * 2);
          rg.globalAlpha = 0.6 * op; rg.drawImage(out, cx - w * 0.62, cy - h * 0.62, w * 1.24, h * 1.24);
          rg.globalAlpha = op; rg.drawImage(out, cx - w / 2, cy - h / 2, w, h);
          rg.globalCompositeOperation = "lighter"; rg.globalAlpha = 0.5 * op; rg.drawImage(out, cx - w / 2, cy - h / 2, w, h); rg.globalCompositeOperation = "source-over";
          rg.globalAlpha = 1;
        });
      }
    }
    return {
      start() { window.leafBg && window.leafBg.start(); { const pr = ringVid.play(); if (pr) pr.catch(() => {}); } restartBtn && restartBtn.classList.remove("leaving"); voidSec.querySelectorAll("video").forEach((v) => { const pp = v.play(); if (pp) pp.catch(() => {}); }); if (!raf) { t0 = performance.now(); voidSec.classList.remove("in"); void voidSec.offsetWidth; voidSec.classList.add("in"); raf = requestAnimationFrame(frame); } },
      stop() { setTimeout(() => { if (window.currentScene && window.currentScene() === 5) return; cancelAnimationFrame(raf); raf = 0; window.leafBg && window.leafBg.stop(); ringVid.pause(); voidSec.classList.remove("in"); voidSec.querySelectorAll("video").forEach((v) => v.pause()); }, 1800); },
    };
  })();
  window.voidScene = voidScene;
  // back to start: a quick, clean cut home (the button fades straight away so it never overlaps "skip the story")
  const restartBtn = voidSec.querySelector(".void-restart");
  restartBtn.addEventListener("click", () => {
    if (scene !== 5) return;
    restartBtn.classList.add("leaving");
    document.body.classList.add("quick-return");
    closePage(true); goTo(0);
    setTimeout(() => document.body.classList.remove("quick-return"), 1400);
  });

  // ---------- linked pages: fade in over the void, back fades out ----------
  let openEl = null;
  function openPage(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (openEl && openEl !== el) closePage(true);
    openEl = el; window.pageOpen = true;
    el.scrollTop = 0;
    el.classList.add("open"); el.setAttribute("aria-hidden", "false");
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    setTimeout(() => el.querySelector(".back")?.focus({ preventScroll: true }), 50);
  }
  function closePage(silent) {
    if (!openEl) return;
    openEl.classList.remove("open"); openEl.setAttribute("aria-hidden", "true");
    openEl = null; window.pageOpen = false;
    if (!silent && location.hash) history.pushState(null, "", location.pathname + location.search);
  }
  window.closePage = closePage;
  // my index: chapters reveal as they scroll into view, and the thread draws down with you
  (function () {
    const pg = document.getElementById("work-index");
    if (!pg) return;
    const parts = [...pg.querySelectorAll(".ix-ch, .ix-skills")];
    const list = pg.querySelector(".ix-chapters");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("seen"); } }), { root: pg, threshold: 0.25 });
    parts.forEach((p) => io.observe(p));
    const draw = () => {
      const r = list.getBoundingClientRect();
      const d = Math.max(0, Math.min(1, (innerHeight * 0.65 - r.top) / r.height));
      list.style.setProperty("--drawn", d.toFixed(3));
    };
    pg.addEventListener("scroll", draw, { passive: true });
    new MutationObserver(() => {
      if (!pg.classList.contains("open")) { parts.forEach((p) => p.classList.remove("seen")); list.style.setProperty("--drawn", 0); }
      else draw();
    }).observe(pg, { attributes: true, attributeFilter: ["class"] });
  })();
  document.querySelectorAll(".page .back").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); closePage(); }));
  const fromHash = () => {
    const id = location.hash.slice(1);
    if (ITEMS.some((x) => x.page === id)) {
      if (window.currentScene() !== 5) window.goToScene(5);
      openPage(id);
    } else closePage(true);
  };
  window.addEventListener("popstate", fromHash);
  if (location.hash) setTimeout(fromHash, 0);
  window.orbTurn = () => false;

})();

// only one film on "how i see" plays at a time, and leaving the page stops them
(() => {
  const vids = () => [...document.querySelectorAll(".clips video")];
  document.addEventListener("play", (e) => {
    if (!e.target.closest || !e.target.closest(".clips")) return;
    vids().forEach((v) => { if (v !== e.target && !v.paused) v.pause(); });
  }, true);
  document.querySelectorAll("#how-i-see .back").forEach((b) => b.addEventListener("click", () => vids().forEach((v) => v.pause())));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") vids().forEach((v) => v.pause()); });
})();
