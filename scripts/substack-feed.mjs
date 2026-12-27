// Reads Nosa's Substack feed and turns it into a simple list of posts.
// Shared by the scheduled updater (scripts/update-substack.mjs) and the live endpoint (api/substack.js).
export const FEED_URL = "https://kingzeme.substack.com/feed";

const decode = (s) => s
  .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&amp;/g, "&").trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1].trim()) : "";
};

export function parseFeed(xml) {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/g) || [];
  return items.map((it) => {
    const date = new Date(tag(it, "pubDate"));
    return {
      title: tag(it, "title"),
      link: tag(it, "link"),
      date: isNaN(date) ? "" : date.toISOString().slice(0, 10),
    };
  }).filter((p) => p.title && /^https:\/\//.test(p.link));
}

export async function fetchPosts() {
  const r = await fetch(FEED_URL, { headers: { "user-agent": "portfolio-feed-reader" } });
  if (!r.ok) throw new Error(`feed answered ${r.status}`);
  return parseFeed(await r.text());
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nice = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function listHtml(posts) {
  return posts.map((p) =>
    `      <li><a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.title)}</a>` +
    (p.date ? `<time datetime="${p.date}">${nice(p.date)}</time>` : "") + `</li>`).join("\n");
}
