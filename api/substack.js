// Live list of Substack posts for hosts that run serverless functions (Vercel).
// The page asks /api/substack when it opens "how i think"; cached for 30 minutes.
import { fetchPosts } from "../scripts/substack-feed.mjs";

export default async function handler(req, res) {
  try {
    const posts = await fetchPosts();
    res.setHeader("cache-control", "s-maxage=1800, stale-while-revalidate=86400");
    res.status(200).json(posts);
  } catch (e) {
    res.status(502).json({ error: "feed unavailable" });
  }
}
