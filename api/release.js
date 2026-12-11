// Let go of a name before spinning: "that's not me" (your own phone), or the organiser unlocking someone
// who changed phones. Never after that person has spun, so nobody can take over a name to peek at its result.
import { redis, send, wrap, body, loadGroup, owns, doneSet } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, token, who } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (!Number.isInteger(who) || who < 0 || who >= g.names.length) return send(res, 400, { error: "WHO" });
  const self = who === i;
  if (!(await owns(code, i, token))) return send(res, 403, { error: "TAKEN" });
  if (!self && i !== g.organiser) return send(res, 403, { error: "NOT_ORGANISER" });
  if ((await doneSet(code)).includes(who)) return send(res, 409, { error: "ALREADY_DREW" });
  await redis().hdel(`g:${code}:claims`, String(who));
  send(res, 200, { ok: true });
});
