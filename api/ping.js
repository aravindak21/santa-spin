import { redis, send, wrap } from "./_lib.js";
export default wrap(async (req, res) => { redis(); send(res, 200, { ok: true }); });
