/*
 * Keeps the "how i think" list in step with Substack.
 * The list written into the page is refreshed every few hours by scripts/update-substack.mjs.
 * Where the host also runs /api/substack (Vercel), the page asks it for the very latest posts
 * so a new essay shows up right away. If neither answers, the list in the page stays as it is.
 */
(() => {
  const list = document.getElementById("articles");
  if (!list) return;
  const nice = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  function render(posts) {
    if (!Array.isArray(posts) || !posts.length) return;
    const items = posts.filter((p) => p && p.title && /^https:\/\//.test(p.link)).map((p) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = p.link; a.target = "_blank"; a.rel = "noopener"; a.textContent = p.title;
      li.appendChild(a);
      if (/^\d{4}-\d{2}-\d{2}$/.test(p.date || "")) {
        const t = document.createElement("time");
        t.dateTime = p.date; t.textContent = nice(p.date);
        li.appendChild(t);
      }
      return li;
    });
    if (items.length) list.replaceChildren(...items);
  }
  const get = (url) => fetch(url, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : Promise.reject()));
  get("api/substack").catch(() => get("substack.json")).then(render).catch(() => {});
})();
