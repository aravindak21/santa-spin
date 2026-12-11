// Sign in with name + PIN. Returns your result if you've drawn. It never says who is still available,
// so nobody can work out pairs by watching names disappear.
import { send, wrap, body, loadGroup, checkPin, doneSet } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, pin } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (!Number.isInteger(i) || i < 0 || i >= g.names.length) return send(res, 400, { error: "WHO" });
  const pinState = await checkPin(code, i, pin);
  if (!["ok", "set"].includes(pinState)) return send(res, 403, { error: pinState.toUpperCase() });
  const done = await doneSet(code);
  if (done.includes(i)) return send(res, 200, { pin: pinState, done: true, target: g.target[i] });
  send(res, 200, { pin: pinState, done: false });
});
