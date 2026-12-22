// POST /api/ring {number, space, kind} -> wake every phone registered for that call number.
import { cors, send, body, redis, webpush, cleanNumber, validNumber, limited, ipOf, ensureVapid } from '../lib/common.js';
export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!redis || !(await ensureVapid().catch(() => ''))) return send(res, 503, { error: 'Ringing server not set up' });
  let b; try { b = await body(req); } catch { return send(res, 400, { error: 'Bad request' }); }
  const number = cleanNumber(b.number);
  if (!validNumber(number)) return send(res, 400, { error: 'Bad number' });
  // Spam guard: a visitor can ring at most 6 times / 10 min; a number rings at most 30 times / 10 min.
  if (await limited('ring:' + ipOf(req), 6, 600) || await limited('ringnum:' + number, 30, 600)) return send(res, 429, { error: 'Too many calls, try again later' });
  const list = await redis.lrange('subs:' + number, 0, -1);
  if (!list.length) return send(res, 404, { error: 'No phone registered for this number', phones: 0 });
  const payload = JSON.stringify({
    type: 'call', kind: b.kind === 'voice' ? 'voice' : 'video',
    space: String(b.space || '').slice(0, 60), at: Date.now(),
  });
  let sent = 0; const dead = [];
  await Promise.all(list.map(async raw => {
    const sub = typeof raw === 'string' ? JSON.parse(raw) : raw;
    try { await webpush.sendNotification(sub, payload, { TTL: 60, urgency: 'high', topic: 'call' }); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) dead.push(sub.endpoint); }
  }));
  if (dead.length) { // remove phones that uninstalled or revoked notifications
    const keep = list.filter(raw => !dead.includes((typeof raw === 'string' ? JSON.parse(raw) : raw).endpoint)).map(x => typeof x === 'string' ? x : JSON.stringify(x));
    await redis.del('subs:' + number); if (keep.length) await redis.rpush('subs:' + number, ...keep);
  }
  send(res, sent ? 200 : 502, { ok: sent > 0, sent, phones: list.length });
}
