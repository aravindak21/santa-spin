// Shared helpers for the Santa Spin API (Vercel serverless functions + Upstash Redis).
import crypto from "node:crypto";
import { Redis } from "@upstash/redis";

let client;
export function redis() {
  if (client) return client;
  if (globalThis.__MOCK_REDIS) return (client = globalThis.__MOCK_REDIS); // local tests only
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) { const e = new Error("NO_DB"); e.code = "NO_DB"; throw e; }
  return (client = new Redis({ url, token }));
}

export const TTL = 60 * 60 * 24 * 60; // groups expire after 60 days
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}
export function body(req) {
  if (!req.body) return {};
  return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
}
export function wrap(handler) {
  return async (req, res) => {
    try { await handler(req, res); }
    catch (e) {
      if (e.code === "NO_DB") return send(res, 503, { error: "NO_DB" });
      console.error(e); send(res, 500, { error: "SERVER" });
    }
  };
}
export function newCode() { let s = ""; for (let i = 0; i < 6; i++) s += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]; return s; }

// The whole draw is made once, at creation. Rules: nobody gets themselves, everybody is picked exactly once,
// and nobody gets someone from their own household (house[i] === house[j], null = lives alone).
// Spinning only reveals it, so two people spinning at the same moment can never collide.
export function feasible(n, house) {
  const size = {}; house.forEach(h => { if (h != null) size[h] = (size[h] || 0) + 1; });
  return Math.max(1, ...Object.values(size)) * 2 <= n;          // a valid draw exists iff no house is more than half the group
}
export function derange(n, house = Array(n).fill(null)) {
  const ok = (i, j) => i !== j && !(house[i] != null && house[i] === house[j]);
  for (let tries = 0; tries < 200000; tries++) {                // uniform: shuffle until every pair is allowed
    const p = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [p[i], p[j]] = [p[j], p[i]]; }
    if (p.every((v, i) => ok(i, v))) return p;
  }
  for (;;) {                                                    // very tight groups: random greedy with restarts
    const free = new Set([...Array(n).keys()]), p = Array(n); let dead = false;
    const order = [...Array(n).keys()].sort(() => crypto.randomInt(3) - 1);
    for (const i of order) { const c = [...free].filter(j => ok(i, j)); if (!c.length) { dead = true; break; } const j = c[crypto.randomInt(c.length)]; p[i] = j; free.delete(j); }
    if (!dead) return p;
  }
}

export const validCode = c => typeof c === "string" && /^[A-Z0-9]{6}$/.test(c);
export async function loadGroup(code) { return validCode(code) ? await redis().get(`g:${code}`) : null; }
// Who is who: the first phone to join as a name owns it (a random device token kept on that phone).
// "new" = just claimed now, "ok" = this phone already owns it, "taken" = another phone does, "bad" = no token.
export const validToken = t => typeof t === "string" && /^[a-f0-9]{24,64}$/.test(t);
export async function claim(code, i, token) {
  if (!validToken(token)) return "bad";
  const R = redis();
  if ((await R.hsetnx(`g:${code}:claims`, String(i), token)) === 1) { await R.expire(`g:${code}:claims`, TTL); return "new"; }
  return (await R.hget(`g:${code}:claims`, String(i))) === token ? "ok" : "taken";
}
export async function owns(code, i, token) { return validToken(token) && (await redis().hget(`g:${code}:claims`, String(i))) === token; }
export async function doneSet(code) { return ((await redis().smembers(`g:${code}:done`)) || []).map(Number); }
