// Organiser-only actions, gated by the secret organiser key made at creation.
import crypto from "node:crypto";
import { redis, send, wrap, body, loadGroup } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, a, action, i } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  const ok = typeof a === "string" && a.length === g.admin.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(g.admin));
  if (!ok) return send(res, 403, { error: "NOT_ORGANISER" });
  if (action === "check") return send(res, 200, { ok: true });
  if (action === "resetPin") {
    if (!Number.isInteger(i) || i < 0 || i >= g.names.length) return send(res, 400, { error: "WHO" });
    await redis().hdel(`g:${code}:pins`, String(i)); await redis().del(`g:${code}:fail:${i}`);
    return send(res, 200, { ok: true });
  }
  if (action === "pairs") return send(res, 200, { pairs: g.target });
  send(res, 400, { error: "ACTION" });
});
