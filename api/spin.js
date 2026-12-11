// Records that you've drawn and returns your (pre-made) match. Only the phone that owns the name. Safe to call twice.
import { redis, send, wrap, body, loadGroup, owns, TTL } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, token } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (!Number.isInteger(i) || i < 0 || i >= g.names.length) return send(res, 400, { error: "WHO" });
  if (!(await owns(code, i, token))) return send(res, 403, { error: "TAKEN" });
  await redis().sadd(`g:${code}:done`, String(i)); await redis().expire(`g:${code}:done`, TTL);
  send(res, 200, { target: g.target[i] });
});
