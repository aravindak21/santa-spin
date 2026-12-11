// "I'm this person": the first phone to tap a name owns it; any other phone is refused.
// Returns your result if you've already drawn. It never says who is still available.
import { send, wrap, body, loadGroup, claim, doneSet } from "./_lib.js";
export default wrap(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "METHOD" });
  const { g: code, i, token } = body(req);
  const g = await loadGroup(code);
  if (!g) return send(res, 404, { error: "NOT_FOUND" });
  if (!Number.isInteger(i) || i < 0 || i >= g.names.length) return send(res, 400, { error: "WHO" });
  const c = await claim(code, i, token);
  if (c === "taken") return send(res, 403, { error: "TAKEN" });
  if (c === "bad") return send(res, 400, { error: "BAD" });
  const done = await doneSet(code);
  send(res, 200, done.includes(i) ? { done: true, target: g.target[i] } : { done: false });
});
