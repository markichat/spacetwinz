// Shared helpers for the SpaceTwinz ringing server.
import { Redis } from '@upstash/redis';
import webpush from 'web-push';

const ALLOWED = new Set([
  'https://markichat.github.io', 'https://spacetwinz.com', 'https://www.spacetwinz.com',
  'http://localhost:8081', 'http://127.0.0.1:8081',
]);

// Vercel's Upstash integration sets one of these pairs.
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export let redis = url && token ? new Redis({ url, token }) : null;

// Push keys: created automatically on first use and kept in the database, so no one handles a secret.
let vapidPublic = '';
export async function ensureVapid() {
  if (vapidPublic) return vapidPublic;
  if (!redis) return '';
  let v = await redis.get('vapid');
  if (!v) {
    const fresh = webpush.generateVAPIDKeys();
    await redis.set('vapid', JSON.stringify(fresh), { nx: true }); // first writer wins
    v = await redis.get('vapid');
  }
  const k = typeof v === 'string' ? JSON.parse(v) : v;
  webpush.setVapidDetails('mailto:matwalehub@gmail.com', k.publicKey, k.privateKey);
  return (vapidPublic = k.publicKey);
}
export { webpush };

export const cleanNumber = n => String(n || '').replace(/\D/g, '').slice(0, 12);
export const validNumber = n => n.length >= 7 && n.length <= 12;

// CORS + JSON helpers. Returns true if the request was fully handled (preflight / bad origin).
export function cors(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED.has(origin)) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}
export const send = (res, code, obj) => res.status(code).json(obj);

export async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw Error('too big'); }
  return raw ? JSON.parse(raw) : {};
}

// Simple spam guard: at most `max` hits per `secs` for a key.
export async function limited(key, max, secs) {
  if (!redis) return false;
  const n = await redis.incr('rl:' + key);
  if (n === 1) await redis.expire('rl:' + key, secs);
  return n > max;
}
export const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
export function _setRedisForTest(r) { redis = r; }
