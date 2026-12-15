// Let go of a name: "that's not me" on your own phone (only before you spin), or the organiser unlocking
// someone's name (e.g. a wrong tap). If that name has already spun, the organiser can still unlock it, so
// the real person can open it on their own phone, but it's marked as reopened for everyone to see,
// so an unlock can never be a quiet way to peek. The draw itself never changes.
import { redis, send, wrap, body, loadGroup, owns, doneSet, TTL } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, token, who } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (!Number.isInteger(who) || who < 0 || who >= g.names.length) return send(res, 400, { error: "WHO" });
  const self = who === i;
  if (!(await owns(code, i, token))) return send(res, 403, { error: "TAKEN" });
  if (!self && i !== g.organiser) return send(res, 403, { error: "NOT_ORGANISER" });
  const spun = (await doneSet(code)).includes(who);
  if (spun && self) return send(res, 409, { error: "ALREADY_DREW" });
  await redis().hdel(`g:${code}:claims`, String(who));
  if (spun) { await redis().sadd(`g:${code}:reopened`, String(who)); await redis().expire(`g:${code}:reopened`, TTL); }
  send(res, 200, { ok: true, reopened: spun });
});
