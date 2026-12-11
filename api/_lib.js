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
export const newSecret = () => crypto.randomBytes(12).toString("hex");

// The whole draw is made once, at creation: a uniformly random derangement (nobody gets themselves,
// everybody is picked exactly once). Spinning only reveals it, so two people spinning at the same
// moment from different phones can never collide.
export function derange(n) {
  for (;;) {
    const p = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [p[i], p[j]] = [p[j], p[i]]; }
    if (p.every((v, i) => v !== i)) return p;
  }
}

export const validCode = c => typeof c === "string" && /^[A-Z0-9]{6}$/.test(c);
export async function loadGroup(code) { return validCode(code) ? await redis().get(`g:${code}`) : null; }
const hashPin = (code, i, pin) => crypto.createHash("sha256").update(`${process.env.PIN_SALT || "santa-spin"}|${code}|${i}|${pin}`).digest("hex");

// "set" = first time, PIN saved now; "ok" = matches; "wrong"; "locked" after 5 misses (10 min); "bad" = not 4 digits.
export async function checkPin(code, i, pin) {
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) return "bad";
  const R = redis(), fk = `g:${code}:fail:${i}`;
  if (Number((await R.get(fk)) || 0) >= 5) return "locked";
  const h = hashPin(code, i, pin);
  if ((await R.hsetnx(`g:${code}:pins`, String(i), h)) === 1) { await R.expire(`g:${code}:pins`, TTL); return "set"; }
  if ((await R.hget(`g:${code}:pins`, String(i))) === h) { await R.del(fk); return "ok"; }
  await R.incr(fk); await R.expire(fk, 600);
  return "wrong";
}
export async function doneSet(code) { return ((await redis().smembers(`g:${code}:done`)) || []).map(Number); }
