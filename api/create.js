import { redis, send, wrap, body, newCode, derange, TTL } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { names, organiser } = body(req);
  if (!Array.isArray(names) || names.length < 3 || names.length > 30) return send(res, 400, { error: "COUNT" });
  const clean = names.map(n => String(n || "").trim().replace(/\s+/g, " ").slice(0, 18));
  if (clean.some(n => !n)) return send(res, 400, { error: "EMPTY" });
  if (new Set(clean.map(n => n.toLowerCase())).size !== clean.length) return send(res, 400, { error: "DUPLICATE" });
  if (!Number.isInteger(organiser) || organiser < 0 || organiser >= clean.length) return send(res, 400, { error: "ORGANISER" });
  const group = { names: clean, organiser, target: derange(clean.length), created: Date.now() };
  for (let tries = 0; tries < 8; tries++) {
    const code = newCode();
    const ok = await redis().set(`g:${code}`, group, { nx: true, ex: TTL });
    if (ok) return send(res, 200, { code });
  }
  send(res, 500, { error: "CODE" });
});
