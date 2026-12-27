/*
 * Sound for the whole site, like a short film.
 *  - An opening card ("click anywhere to begin") is needed because browsers
 *    won't play sound until the visitor interacts with the page.
 *  - On that click the music fades in on a loop, and a moment later the name
 *    flashes on with a computer-click sound.
 *  - The button in the top-left turns the music on and off.
 *
 * Music: audio/music.mp3 ("The Sound of Myself"), looping the whole time.
 * (If that file were missing, the YouTube track below would be used instead.)
 */
(function () {
  const YT_ID = "_ANWTKznExU";
  const LOCAL = "audio/music.mp3";
  const VOL = 0.55;                // music level when on (0..1)
  const TITLE_DELAY = 900;         // ms of black between the click and the name

  const gate = document.getElementById("gate");
  const btn = document.getElementById("sound-toggle");
  let actx = null, musicOn = true, started = false;

  // ---------- the click: synthesised, so no file is needed ----------
  function click() {
    if (!actx) return;
    const t = actx.currentTime + 0.005;
    const hit = (at, gain, freq) => {
      // a tiny burst of filtered noise plus a short tick: a mouse / key click
      const len = Math.floor(actx.sampleRate * 0.03);
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.08));
      const src = actx.createBufferSource(); src.buffer = buf;
      const bp = actx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = freq; bp.Q.value = 1.2;
      const g = actx.createGain(); g.gain.value = gain;
      src.connect(bp).connect(g).connect(actx.destination);
      src.start(at);
      const o = actx.createOscillator(); o.type = "square"; o.frequency.value = freq * 0.6;
      const og = actx.createGain();
      og.gain.setValueAtTime(gain * 0.25, at);
      og.gain.exponentialRampToValueAtTime(0.0001, at + 0.012);
      o.connect(og).connect(actx.destination);
      o.start(at); o.stop(at + 0.02);
    };
    hit(t, 0.9, 3200);           // press
    hit(t + 0.045, 0.45, 2600);  // release
  }
  window.filmClick = () => { if (musicOn) click(); };

  // ---------- the transition sound: an ambient brown-noise swell, like a
  // soft breath of tape hiss / wind. Brown noise (integrated white noise) runs
  // through a gently opening lowpass, swells in and fades out slowly, with a
  // barely-there low hum underneath. step opens the filter a touch more each
  // time so the three changes feel like they build.
  let brown = null;
  function makeBrown() {
    if (brown) return;
    const len = Math.floor(actx.sampleRate * 2.5);
    brown = actx.createBuffer(1, len, actx.sampleRate);
    const d = brown.getChannelData(0); let last = 0;
    for (let k = 0; k < len; k++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[k] = last * 3.5; }
  }
  function blip(step) {
    if (!actx) return;
    makeBrown();
    const t0 = actx.currentTime + 0.01, dur = 1.0, s = Math.min(2, step || 0);
    const n = actx.createBufferSource(); n.buffer = brown;
    const lp = actx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(300, t0);
    lp.frequency.exponentialRampToValueAtTime(480 + s * 40, t0 + 0.25);
    lp.frequency.exponentialRampToValueAtTime(260, t0 + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.11, t0 + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    n.connect(lp).connect(g).connect(actx.destination);
    n.start(t0); n.stop(t0 + dur + 0.05);
    // a faint low hum so it sits with the music
    const o = actx.createOscillator(); o.type = "sine";
    o.frequency.value = 98 * Math.pow(2, [0, 2, 7][s] / 12);
    const og = actx.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.008, t0 + 0.25);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(og).connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // ---------- the super 8 projector: claw clatter + motor hum, which can wind down ----------

  // a faint pen-on-paper scratch, one little stroke per letter (the hello subtitle being written)
  window.filmWrite = function (letters, times, widths) {
    if (!actx || !musicOn) return;
    const sr = actx.sampleRate, len = Math.floor(sr * 0.12);
    const buf = actx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.random());
    const out = actx.createGain(); out.gain.value = 0.018; out.connect(actx.destination);   // very quiet
    const t0 = actx.currentTime + 0.02;
    for (let i = 0; i < letters.length; i++) {
      if (letters[i] === " ") continue;
      const t = t0 + times[i] / 1000;
      const strokes = 2 + (Math.random() < 0.4 ? 1 : 0), span = (widths[i] || 110) / 1000;
      for (let k = 0; k < strokes; k++) {
        const st = t + (k / strokes) * span, du = span / strokes + 0.02;
        const n = actx.createBufferSource(); n.buffer = buf; n.playbackRate.value = 0.8 + Math.random() * 0.5;
        const hp = actx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 2600 + Math.random() * 1800; hp.Q.value = 0.9;
        const g = actx.createGain();
        g.gain.setValueAtTime(0, st);
        g.gain.linearRampToValueAtTime(0.5 + Math.random() * 0.5, st + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, st + du);
        n.connect(hp).connect(g).connect(out);
        n.start(st, Math.random() * 0.05); n.stop(st + du + 0.02);
      }
    }
  };
  window.filmProjector = (function () {
    let tick = null, hum = null, humG = null, rate = 18, t0 = 0, wind = 0, windDur = 0, nextAt = 0, up = 0, upDur = 0;
    const VOL = 0.05;
    function clack(when, v) {
      const len = Math.floor(actx.sampleRate * 0.018);
      const buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
      for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3);
      const n = actx.createBufferSource(); n.buffer = buf;
      const bp = actx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1700 + Math.random() * 500; bp.Q.value = 1.4;
      const g = actx.createGain(); g.gain.value = v;
      n.connect(bp).connect(g).connect(actx.destination); n.start(when);
    }
    function stopAll(fade) {
      clearInterval(tick); tick = null;
      if (hum && actx) { const t = actx.currentTime; humG.gain.cancelScheduledValues(t); humG.gain.setValueAtTime(humG.gain.value, t); humG.gain.linearRampToValueAtTime(0, t + (fade || 0.3)); hum.stop(t + (fade || 0.3) + 0.05); hum = null; }
    }
    return {
      start(opts) {
        if (!actx || !musicOn) return;
        stopAll(0.05); rate = 18; wind = 0; up = 0;
        // winding up: the claw starts slow and the motor climbs to speed, like a projector starting a reel
        if (opts && opts.windUp) { up = performance.now(); upDur = opts.windUp; rate = 1.5; clack(actx.currentTime + 0.01, VOL * 2.2); }
        hum = actx.createOscillator(); hum.type = "sawtooth"; hum.frequency.value = 54;
        const lp = actx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 220;
        humG = actx.createGain(); humG.gain.setValueAtTime(0, actx.currentTime); humG.gain.linearRampToValueAtTime(VOL * 0.35, actx.currentTime + 0.8);
        hum.connect(lp).connect(humG).connect(actx.destination); hum.start();
        nextAt = actx.currentTime + 0.05;
        tick = setInterval(() => {            // schedule clicks a little ahead, at the current rate
          const now = actx.currentTime;
          if (up) {
            const k = Math.min(1, (performance.now() - up) / upDur), sp = 1 - Math.pow(1 - k, 2);
            rate = 1.5 + 16.5 * sp; hum.frequency.value = 20 + 34 * sp;
            if (k >= 1) up = 0;
          }
          if (wind) {
            const k = Math.min(1, (performance.now() - wind) / windDur);
            const sp = Math.pow(1 - k, 1.6);
            rate = 18 * sp; hum.frequency.value = 18 + 36 * sp;
            if (k >= 1) { stopAll(0.6); return; }
          }
          while (nextAt < now + 0.12) { if (rate > 0.6) clack(nextAt, VOL * (0.6 + Math.random() * 0.4)); nextAt += 1 / Math.max(0.6, rate); }
        }, 40);
      },
      windDown(ms) {
        if (!tick) return; wind = performance.now(); windDur = ms;
        if (humG) { const t = actx.currentTime; humG.gain.setValueAtTime(humG.gain.value, t); humG.gain.linearRampToValueAtTime(0.0001, t + ms / 1000); }
      },
      stop() { stopAll(0.4); },
    };
  })();
  window.filmBlip = (step) => { if (musicOn) blip(step); };
  // the reel blowing out: a low rumble that builds, then a deep soft boom and a long tail
  function boom(peak) {
    if (!actx) return;
    makeBrown();
    const t0 = actx.currentTime + 0.02, tp = t0 + peak;
    const n = actx.createBufferSource(); n.buffer = brown; n.loop = true;
    const lp = actx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(90, t0);
    lp.frequency.exponentialRampToValueAtTime(260, tp);
    lp.frequency.setValueAtTime(1400, tp + 0.02);
    lp.frequency.exponentialRampToValueAtTime(120, tp + 3.2);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.12, tp - 0.02);
    g.gain.linearRampToValueAtTime(0.5, tp + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, tp + 3.6);
    n.connect(lp).connect(g).connect(actx.destination);
    n.start(t0); n.stop(tp + 3.7);
    const o = actx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(72, tp); o.frequency.exponentialRampToValueAtTime(26, tp + 2.6);
    const og = actx.createGain();
    og.gain.setValueAtTime(0.0001, tp); og.gain.linearRampToValueAtTime(0.42, tp + 0.04);
    og.gain.exponentialRampToValueAtTime(0.0001, tp + 2.8);
    o.connect(og).connect(actx.destination); o.start(tp); o.stop(tp + 2.9);
  }
  window.filmBoom = (peak) => { if (musicOn) boom(peak || 0); };

  // ---------- music ----------
  let audio = null, yt = null, ytReady = false, level = 0, target = 0;
  function setLevel(v) {
    level = v;
    const out = v * duck;
    if (audio) audio.volume = Math.max(0, Math.min(1, out));
    if (yt && ytReady) yt.setVolume(Math.round(out * 100));
  }
  // the music ducks out while one of the films on "how i see" is playing, then comes back
  let duck = 1, duckTarget = 1;
  function filmsPlaying() { return [...document.querySelectorAll(".clips video")].some((v) => !v.paused && !v.ended); }
  document.addEventListener("play", (e) => { if (e.target.closest && e.target.closest(".clips")) duckTarget = 0; }, true);
  ["pause", "ended"].forEach((ev) => document.addEventListener(ev, (e) => {
    if (e.target.closest && e.target.closest(".clips") && !filmsPlaying()) duckTarget = 1;
  }, true));
  // smooth fades, like a mix
  function fadeLoop() {
    if (Math.abs(duck - duckTarget) > 0.002) { duck += (duckTarget - duck) * 0.06; setLevel(level); }
    else if (duck !== duckTarget) { duck = duckTarget; setLevel(level); }
    if (Math.abs(level - target) > 0.002) setLevel(level + (target - level) * 0.04);
    else if (level !== target) setLevel(target);
    requestAnimationFrame(fadeLoop);
  }
  requestAnimationFrame(fadeLoop);

  function loadYouTube() {
    const holder = document.createElement("div");
    holder.className = "yt-holder";
    holder.innerHTML = '<div id="yt-player"></div>';
    document.body.appendChild(holder);
    window.onYouTubeIframeAPIReady = () => {
      yt = new YT.Player("yt-player", {
        width: 200, height: 200, videoId: YT_ID,
        playerVars: { autoplay: 0, controls: 0, loop: 1, playlist: YT_ID, playsinline: 1, disablekb: 1, modestbranding: 1 },
        events: {
          onReady: () => {
            ytReady = true; yt.setVolume(0);
            const ifr = yt.getIframe && yt.getIframe();
            if (ifr) ifr.setAttribute("allow", "autoplay; encrypted-media");
            if (started && musicOn) yt.playVideo();
          },
          onStateChange: (e) => { if (e.data === 0) { yt.seekTo(0); yt.playVideo(); } }, // keep looping
        },
      });
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  }

  // the local file, loaded up front so it can start the instant the visitor clicks;
  // YouTube only if the file is missing
  audio = new Audio();
  audio.preload = "auto";
  audio.loop = true;
  audio.volume = 0;
  audio.addEventListener("error", () => { audio = null; if (!yt) loadYouTube(); }, { once: true });
  if (window.mediaLoad) window.mediaLoad(audio, LOCAL, true); else { audio.src = LOCAL; audio.load(); }

  function playMusic(instant) {
    if (instant) setLevel(VOL * 0.7);      // audible right away, then settles to full level
    if (audio) audio.play().catch(() => {});
    else if (yt && ytReady) yt.playVideo();
    target = VOL;
  }
  function pauseMusic() {
    target = 0;
    setTimeout(() => {
      if (musicOn) return;
      if (audio) audio.pause();
      else if (yt && ytReady) yt.pauseVideo();
    }, 1200);
  }

  function render() {
    btn.classList.toggle("on", musicOn);
    btn.setAttribute("aria-pressed", String(musicOn));
    btn.setAttribute("aria-label", musicOn ? "turn music off" : "turn music on");
    btn.querySelector(".snd-state").textContent = musicOn ? "on" : "off";
  }
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    musicOn = !musicOn;
    render();
    if (musicOn) playMusic(); else pauseMusic();
    try { localStorage.setItem("nosa-sound", musicOn ? "on" : "off"); } catch (_) {}
  });
  try { if (localStorage.getItem("nosa-sound") === "off") musicOn = false; } catch (_) {}
  render();

  // ---------- the opening card ----------
  function begin() {
    if (started) return;
    started = true;
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
    if (musicOn) playMusic(true);          // starts on the click itself
    gate.classList.add("gone");
    // a beat of black, then the name streams in (it clicks + flashes as it locks in: hero.js)
    window.filmStart = performance.now() + TITLE_DELAY;
    setTimeout(() => gate.remove(), 1400);
  }
  gate.addEventListener("pointerdown", begin);
  gate.addEventListener("click", begin);
  window.addEventListener("keydown", (e) => { if (!started && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopImmediatePropagation(); begin(); } });
  window.filmBegun = () => started;
})();
