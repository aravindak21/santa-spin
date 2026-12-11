// Organiser action: reset a forgotten PIN. The organiser is one of the players and signs in with their own PIN.
// There is deliberately no way to read the pairs, and a PIN can't be reset after that person has spun
// (otherwise the organiser could reset it, sign in as them and see their match).
import { redis, send, wrap, body, loadGroup, checkPin, doneSet } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, pin, action, who } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (i !== g.organiser) return send(res, 403, { error: "NOT_ORGANISER" });
  const pinState = await checkPin(code, i, pin);
  if (pinState !== "ok") return send(res, 403, { error: pinState.toUpperCase() });
  if (action !== "resetPin" || !Number.isInteger(who) || who < 0 || who >= g.names.length || who === i) return send(res, 400, { error: "WHO" });
  if ((await doneSet(code)).includes(who)) return send(res, 409, { error: "ALREADY_DREW" });
  await redis().hdel(`g:${code}:pins`, String(who)); await redis().del(`g:${code}:fail:${who}`);
  send(res, 200, { ok: true });
});
