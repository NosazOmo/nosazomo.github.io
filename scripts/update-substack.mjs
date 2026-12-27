// Pulls the latest Substack posts into index.html (between the ARTICLES markers) and substack.json.
// Run by .github/workflows/substack.yml every few hours; also fine to run by hand: node scripts/update-substack.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fetchPosts, listHtml } from "./substack-feed.mjs";

const posts = await fetchPosts();
if (!posts.length) { console.log("feed had no posts; leaving the page as it is"); process.exit(0); }

const page = readFileSync("index.html", "utf8");
const block = /(<ol class="articles" id="articles">\n)[\s\S]*?(\n\s*<\/ol>)/;
if (!block.test(page)) throw new Error("couldn't find the articles list in index.html");
const next = page.replace(block, (_, a, b) => a + listHtml(posts) + b);

writeFileSync("substack.json", JSON.stringify(posts, null, 2) + "\n");
if (next !== page) { writeFileSync("index.html", next); console.log(`updated: ${posts.length} posts`); }
else console.log("no new posts");
