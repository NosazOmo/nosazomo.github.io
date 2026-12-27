/*
 * Media loader.
 * Some hosts (and Safari / the Mac app) stall, glitch or stay silent when video and
 * audio are streamed straight from the server. So every clip and the music are
 * downloaded whole first and played from memory (blob: URLs), which plays and loops
 * cleanly everywhere. If a download fails, the original file is used as before.
 */
(() => {
  const P = HTMLMediaElement.prototype;
  const origPlay = P.play, origPause = P.pause;
  // a clip asked to play before it has finished downloading starts as soon as it has
  P.play = function () {
    if (this._pending) { this._want = true; return Promise.resolve(); }
    return origPlay.call(this);
  };
  P.pause = function () {
    if (this._pending) { this._want = false; return; }
    return origPause.call(this);
  };

  const cache = new Map();
  const queue = [];
  let active = 0;
  const LIMIT = 4;
  function pump() {
    while (active < LIMIT && queue.length) {
      const job = queue.shift();
      active++;
      fetch(job.url)
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then((b) => job.ok(URL.createObjectURL(b)))
        .catch(() => job.ok(null))
        .finally(() => { active--; pump(); });
    }
  }
  function blobUrl(url, first) {
    if (!cache.has(url)) {
      cache.set(url, new Promise((ok) => { (first ? queue.unshift : queue.push).call(queue, { url, ok }); pump(); }));
    }
    return cache.get(url);
  }

  function attach(el, url, first) {
    if (!url) return;
    el._pending = true;
    blobUrl(url, first).then((b) => {
      el._pending = false;
      el.src = b || url;
      try { el.load(); } catch (_) {}
      if (el._want) { el._want = false; const p = origPlay.call(el); if (p) p.catch(() => {}); }
    });
  }
  window.mediaLoad = attach;

  // the clips written into the page carry data-src; load them in page order
  function scan() {
    document.querySelectorAll("video[data-src]").forEach((v) => {
      const u = v.getAttribute("data-src");
      v.removeAttribute("data-src");
      attach(v, u);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
})();
