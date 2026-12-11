// Public view of a group: names, who has drawn, who has a PIN. Never the pairs.
import { redis, send, wrap, loadGroup, doneSet } from "./_lib.js";
export default wrap(async (req, res) => {
  const code = String((req.query && req.query.g) || new URL(req.url, "http://x").searchParams.get("g") || "").toUpperCase();
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  const hasPin = ((await redis().hkeys(`g:${code}:pins`)) || []).map(Number);
  send(res, 200, { names: g.names, organiser: g.organiser, done: await doneSet(code), hasPin });
});
