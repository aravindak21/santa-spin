// Organiser only: wipe this group's results and make a fresh secret draw (same names, houses and link).
// Everyone's name unlocks and everyone spins again. Still no way to read the pairs.
import { redis, send, wrap, body, loadGroup, owns, derange, TTL } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, token } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (i !== g.organiser) return send(res, 403, { error: "NOT_ORGANISER" });
  if (!(await owns(code, i, token))) return send(res, 403, { error: "TAKEN" });
  const house = g.house || g.names.map(() => null);
  await redis().set(`g:${code}`, { ...g, target: derange(g.names.length, house), redrawn: Date.now() }, { ex: TTL });
  await redis().del(`g:${code}:claims`); await redis().del(`g:${code}:done`);
  send(res, 200, { ok: true });
});
