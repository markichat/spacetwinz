// POST /api/subscribe {number, subscription} -> remember this phone for that call number.
// POST /api/subscribe {number, subscription, remove:true} -> forget it.
import { cors, send, body, redis, cleanNumber, validNumber, limited, ipOf } from '../lib/common.js';
export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!redis) return send(res, 503, { error: 'Storage not set up' });
  let b; try { b = await body(req); } catch { return send(res, 400, { error: 'Bad request' }); }
  const number = cleanNumber(b.number), sub = b.subscription;
  if (!validNumber(number) || !sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth)
    return send(res, 400, { error: 'Bad subscription' });
  if (await limited('sub:' + ipOf(req), 30, 3600)) return send(res, 429, { error: 'Too many requests' });
  const key = 'subs:' + number, item = JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
  const list = (await redis.lrange(key, 0, -1)).map(x => typeof x === 'string' ? x : JSON.stringify(x));
  const others = list.filter(x => { try { return JSON.parse(x).endpoint !== sub.endpoint; } catch { return false; } });
  const next = b.remove ? others : [item, ...others].slice(0, 5); // one owner can have up to 5 phones
  await redis.del(key);
  if (next.length) await redis.rpush(key, ...next);
  send(res, 200, { ok: true, phones: next.length });
}
