// Public view of a group: names, households, who has joined, who has drawn. Never the pairs.
import { redis, send, wrap, loadGroup, doneSet } from "./_lib.js";
export default wrap(async (req, res) => {
  const code = String((req.query && req.query.g) || new URL(req.url, "http://x").searchParams.get("g") || "").toUpperCase();
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  const claimed = ((await redis().hkeys(`g:${code}:claims`)) || []).map(Number);
  const reopened = ((await redis().smembers(`g:${code}:reopened`)) || []).map(Number);
  send(res, 200, { names: g.names, organiser: g.organiser, house: g.house || g.names.map(() => null), done: await doneSet(code), claimed, reopened });
});
