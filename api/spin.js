// Records that you've drawn and returns your (pre-made) match. Safe to call twice.
import { redis, send, wrap, body, loadGroup, checkPin, TTL } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, pin } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (!Number.isInteger(i) || i < 0 || i >= g.names.length) return send(res, 400, { error: "WHO" });
  const pinState = await checkPin(code, i, pin);
  if (pinState !== "ok") return send(res, 403, { error: pinState.toUpperCase() });
  await redis().sadd(`g:${code}:done`, String(i));
  await redis().expire(`g:${code}:done`, TTL);
  send(res, 200, { target: g.target[i] });
});
