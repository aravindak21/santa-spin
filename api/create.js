import { redis, send, wrap, body, newCode, derange, feasible, TTL } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  // gentle abuse guard: at most 20 new groups per hour from one connection
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  const rk = `rl:create:${ip}:${Math.floor(Date.now() / 3600000)}`;
  const n = await redis().incr(rk); if (n === 1) await redis().expire(rk, 3600);
  if (n > 20) return send(res, 429, { error: "SLOW_DOWN" });
  const { names, organiser, houses } = body(req);
  if (!Array.isArray(names) || names.length < 3 || names.length > 30) return send(res, 400, { error: "COUNT" });
  const clean = names.map(n => String(n || "").trim().replace(/\s+/g, " ").slice(0, 18));
  if (clean.some(n => !n)) return send(res, 400, { error: "EMPTY" });
  if (new Set(clean.map(n => n.toLowerCase())).size !== clean.length) return send(res, 400, { error: "DUPLICATE" });
  if (!Number.isInteger(organiser) || organiser < 0 || organiser >= clean.length) return send(res, 400, { error: "ORGANISER" });
  const house = Array.isArray(houses) && houses.length === clean.length ? houses.map(h => (Number.isInteger(h) && h >= 0 && h < 30 ? h : null)) : clean.map(() => null);
  if (!feasible(clean.length, house)) return send(res, 400, { error: "HOUSES" });
  const group = { names: clean, organiser, house, target: derange(clean.length, house), created: Date.now() };
  for (let tries = 0; tries < 8; tries++) {
    const code = newCode();
    if (await redis().set(`g:${code}`, group, { nx: true, ex: TTL })) return send(res, 200, { code });
  }
  send(res, 500, { error: "CODE" });
});
