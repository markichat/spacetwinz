// SpaceTwinz ringing server (Cloudflare Worker, free plan).
// Wakes an owner's phone with a web push when a tour visitor calls and the SpaceTwinz Calls app is closed.
// Also keeps visitor texts and booking requests, readable only by the owner's phones (owner key).
// Storage: one Workers KV namespace bound as RING. No secrets to configure: push keys are created on first use.
import { momoOn, isTest, goodAmount, MIN, MAX, payPhone, quote, getPay, showPay, startPay, checkPay, waiting } from './momo.js';
const ALLOWED = new Set(['https://markichat.github.io', 'https://spacetwinz.com', 'https://www.spacetwinz.com', 'https://tours.spacetwinz.com', 'http://localhost:8081', 'http://127.0.0.1:8081']);
// Any https address on spacetwinz.com (e.g. tours.spacetwinz.com, app.spacetwinz.com) is ours too.
const ours = o => ALLOWED.has(o) || /^https:\/\/([a-z0-9-]+\.)*spacetwinz\.com$/.test(o);
const SUBJECT = 'mailto:matwalehub@gmail.com';
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const cleanNumber = n => String(n || '').replace(/\D/g, '').slice(0, 12);
const validNumber = n => n.length >= 7 && n.length <= 12;

function headers(origin) {
  const h = { 'content-type': 'application/json', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'Origin' };
  if (ours(origin)) h['access-control-allow-origin'] = origin;
  return h;
}
const json = (origin, code, obj) => new Response(JSON.stringify(obj), { status: code, headers: headers(origin) });

// ---- push keys (VAPID), created once and kept in KV ----
let vapidCache = null;
async function vapid(env) {
  if (vapidCache) return vapidCache;
  let stored = await env.RING.get('vapid', 'json');
  if (!stored) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    stored = { privateJwk: await crypto.subtle.exportKey('jwk', kp.privateKey), publicRaw: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)) };
    const again = await env.RING.get('vapid', 'json'); // another request may have won the race
    if (again) stored = again; else await env.RING.put('vapid', JSON.stringify(stored));
  }
  const key = await crypto.subtle.importKey('jwk', stored.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return (vapidCache = { key, publicRaw: stored.publicRaw });
}
async function vapidHeader(env, endpoint) {
  const v = await vapid(env);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${v.publicRaw}`;
}

// ---- web push payload encryption (RFC 8291, aes128gcm) ----
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}
async function encrypt(sub, text) {
  const uaPublic = unb64u(sub.keys.p256dh), authSecret = unb64u(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(enc.encode(text), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher);
}
async function push(env, sub, payload, ttl = 60, topic = 'call') {
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { TTL: String(ttl), Urgency: 'high', Topic: topic, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await vapidHeader(env, sub.endpoint) },
    body: await encrypt(sub, payload),
  });
  return r.status;
}

// ---- Android app pushes (Firebase Cloud Messaging, HTTP v1) ----
// Needs one Worker secret: FCM_SERVICE_ACCOUNT = the Firebase service-account JSON (set in the Cloudflare dashboard).
let fcmAuth = null;
async function fcmToken(env) {
  if (fcmAuth && fcmAuth.exp > Date.now() + 60000) return fcmAuth;
  const sa = JSON.parse(env.FCM_SERVICE_ACCOUNT);
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', unb64u(pem.replace(/\+/g, '-').replace(/\//g, '_')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const body = b64u(enc.encode(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const sig = b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head + '.' + body)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + head + '.' + body + '.' + sig });
  const d = await r.json();
  if (!d.access_token) throw Error('fcm auth');
  return (fcmAuth = { token: d.access_token, project: sa.project_id, exp: Date.now() + (d.expires_in || 3600) * 1000 });
}
async function pushAndroid(env, token, data, ttl = 60) {
  if (!env.FCM_SERVICE_ACCOUNT) return 0;
  const a = await fcmToken(env);
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project}/messages:send`, {
    method: 'POST', headers: { authorization: 'Bearer ' + a.token, 'content-type': 'application/json' },
    body: JSON.stringify({ message: { token, data, android: { priority: 'HIGH', ttl: ttl + 's' } } }),
  });
  if (r.status === 404 || r.status === 400) { const t = await r.text(); if (/UNREGISTERED|INVALID_ARGUMENT|not a valid FCM/i.test(t)) return 410; }
  return r.status;
}

// ---- spam guard (KV counters, 10-minute windows) ----
async function limited(env, key, max) {
  const k = 'rl:' + key + ':' + Math.floor(Date.now() / 600000);
  const n = (parseInt(await env.RING.get(k)) || 0) + 1;
  await env.RING.put(k, String(n), { expirationTtl: 1200 });
  return n > max;
}

// ---- owners: each call number belongs to the phones that hold its owner key ----
const sha = async s => b64u(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const goodKey = k => typeof k === 'string' && /^[a-f0-9]{32,64}$/.test(k);
async function isOwner(env, number, key) {
  if (!goodKey(key)) return false;
  const h = await env.RING.get('owner:' + number);
  return !!h && h === await sha(key);
}
// ---- texts and booking requests ----
const clip = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n);
const goodConvo = c => typeof c === 'string' && /^[a-z0-9]{16,40}$/.test(c);
const goodTour = t => typeof t === 'string' && /^[A-Za-z0-9]{6,20}$/.test(t);
const goodDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '';
async function alertOwner(env, number, data) {
  const list = (await env.RING.get('subs:' + number, 'json')) || [];
  if (!list.length) return 0;
  const payload = JSON.stringify(data);
  const res = await Promise.all(list.map(s => (s.fcm ? pushAndroid(env, s.fcm, data, 86400) : push(env, s, payload, 86400, 'msg')).catch(() => 0)));
  return res.filter(c => c >= 200 && c < 300).length;
}
async function saveThread(env, number, t) {
  t.msgs = t.msgs.slice(-150); t.updated = Date.now();
  await env.RING.put('chat:' + number + ':' + t.convo, JSON.stringify(t), { expirationTtl: 90 * 86400 });
  const inbox = ((await env.RING.get('inbox:' + number, 'json')) || []).filter(x => x.convo !== t.convo);
  const last = t.msgs[t.msgs.length - 1];
  inbox.unshift({ convo: t.convo, name: t.name, contact: t.contact, space: t.space, last: last ? clip(last.text, 90) : '', from: last?.from || '', at: t.updated, unread: t.unread || 0, booking: t.booking ? (t.booking.paid ? 'paid' : t.booking.state) : '', dates: t.booking ? [t.booking.from, t.booking.to] : null, total: t.booking?.price || t.booking?.quote?.total || 0 });
  await env.RING.put('inbox:' + number, JSON.stringify(inbox.slice(0, 60)));
}
const forVisitor = (t, pay = null) => ({ convo: t.convo, space: t.space || '', msgs: t.msgs, booking: t.booking || null, seen: t.seen || 0, pay });
// ---- MTN MoMo: refresh a waiting payment, and tell both phones once when it settles ----
const cash = (n, cur) => cur + ' ' + Number(n).toLocaleString('en-US');
async function settle(env, number, t) {
  if (t?.booking?.state !== 'accepted' || !t.booking.price) return null;
  const { pay } = await checkPay(env, number, t.convo, t.booking.at);
  if (pay?.state === 'paid' && !t.booking.paid) {
    t.booking.paid = true;
    const note = (t.booking.test ? 'TEST: ' : '') + 'Paid ' + cash(pay.amount, pay.currency) + ' with MTN MoMo.' + (pay.receipt ? ' MTN reference ' + pay.receipt + '.' : '');
    t.msgs.push({ id: 'paid-' + t.booking.at, from: 'visitor', system: true, text: note, at: Date.now() });
    t.unread = (t.unread || 0) + 1;
    await saveThread(env, number, t);
    await alertOwner(env, number, { type: 'msg', title: (t.booking.test ? 'TEST ' : '') + '✅ Booking paid · ' + (t.name || 'Visitor'), body: note, convo: t.convo, at: String(Date.now()) });
  }
  return showPay(env, t, pay);
}
const forOwner = async (env, number, t) => ({ thread: t, pay: showPay(env, t, await getPay(env, number, t)), momo: momoOn(env, number, t.space, t.name), momoTest: isTest(env) });

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', url = new URL(req.url), ip = req.headers.get('cf-connecting-ip') || 'x';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin) });
    try {
      if (url.pathname === '/api/vapid') return json(origin, 200, { key: (await vapid(env)).publicRaw, ready: true });
      if (url.pathname === '/' || url.pathname === '/api/health') return json(origin, 200, { ok: true, service: 'SpaceTwinz ringing server' });
      if (req.method === 'GET') {
        const n = cleanNumber(url.searchParams.get('number'));
        if (!validNumber(n)) return json(origin, 400, { error: 'Bad number' });
        // Tour badge: the owner's last Booked / Available choice, even while their app is closed.
        if (url.pathname === '/api/status') return json(origin, 200, (await env.RING.get('status:' + n, 'json')) || { status: '' });
        // Prices per night, set by the owner in their app.
        if (url.pathname === '/api/prices') {
          const tour = url.searchParams.get('tour');
          if (!goodTour(tour)) return json(origin, 400, { error: 'Bad tour' });
          return json(origin, 200, { rooms: (await env.RING.get('prices:' + n, 'json'))?.[tour]?.rooms || [] });
        }
        // A visitor reads their own conversation (the long random conversation id is their pass).
        if (url.pathname === '/api/thread') {
          const c = url.searchParams.get('convo');
          if (!goodConvo(c)) return json(origin, 400, { error: 'Bad conversation' });
          const t = await env.RING.get('chat:' + n + ':' + c, 'json');
          return t ? json(origin, 200, forVisitor(t, await settle(env, n, t))) : json(origin, 404, { error: 'Not found' });
        }
        return json(origin, 404, { error: 'Not found' });
      }
      if (req.method !== 'POST') return json(origin, 405, { error: 'POST only' });
      const b = await req.json().catch(() => ({}));
      const number = cleanNumber(b.number);
      if (!validNumber(number)) return json(origin, 400, { error: 'Bad number' });

      // ---- visitor sends a text or a booking request from the tour ----
      if (url.pathname === '/api/send') {
        const convo = b.convo, text = clip(b.text, 1000);
        if (!goodConvo(convo)) return json(origin, 400, { error: 'Bad conversation' });
        const bk = b.booking && typeof b.booking === 'object' ? b.booking : null;
        const from = bk ? goodDate(bk.from) : '';
        if (bk && !from) return json(origin, 400, { error: 'Pick a date' });
        if (!text && !bk) return json(origin, 400, { error: 'Empty message' });
        if (await limited(env, 'send:' + ip, 20)) return json(origin, 429, { error: 'Too many messages, try again in a few minutes' });
        const key = 'chat:' + number + ':' + convo;
        const t = (await env.RING.get(key, 'json')) || { convo, msgs: [], unread: 0, created: Date.now() };
        if (bk && (await getPay(env, number, t))?.state === 'pending') return json(origin, 409, { error: 'Finish the MoMo payment on your phone first' });
        t.space = clip(b.space, 60) || t.space || '';
        if (goodTour(b.tour)) {
          t.tour = b.tour;
          const known = (await env.RING.get('prices:' + number, 'json'))?.[b.tour]?.space; // the owner's own name for this space
          if (known) t.space = known;
        }
        t.name = clip(b.name, 40) || t.name || '';
        t.contact = clip(b.contact, 30) || t.contact || '';
        const msg = { id: crypto.randomUUID().slice(0, 8), from: 'visitor', text, at: Date.now() };
        if (bk) {
          const to = goodDate(bk.to) > from ? goodDate(bk.to) : '';
          const guests = Math.max(0, Math.min(999, parseInt(bk.guests) || 0));
          const room = clip(bk.room, 60);
          t.booking = { from, to, guests, room, state: 'pending', at: Date.now() };
          const q = await quote(env, number, t.space, room, from, to, t.tour);
          if (q) t.booking.quote = q;
          msg.booking = { from, to, guests, room };
        }
        t.msgs.push(msg); t.unread = (t.unread || 0) + 1;
        await saveThread(env, number, t);
        const who = t.name || 'A visitor';
        const title = bk ? '📅 Booking request from ' + who : '💬 ' + who + (t.space ? ' · ' + t.space : '');
        const body = bk ? ((t.booking.room ? t.booking.room + ' · ' : '') + from + (t.booking.to ? ' → ' + t.booking.to : '') + (t.booking.guests ? ' · ' + t.booking.guests + ' guests' : '') + (t.booking.quote ? ' · UGX ' + t.booking.quote.total.toLocaleString('en-US') : '') + (text ? ' · ' + text : '')).slice(0, 180) : text.slice(0, 180);
        const sent = await alertOwner(env, number, { type: 'msg', title, body, convo, at: String(Date.now()) });
        return json(origin, 200, { ok: true, alerted: sent, thread: forVisitor(t, await settle(env, number, t)) });
      }

      // ---- visitor pays for a booking the owner has accepted ----
      if (url.pathname === '/api/pay') {
        if (!goodConvo(b.convo)) return json(origin, 400, { error: 'Bad conversation' });
        const phone = payPhone(b.phone);
        if (!phone) return json(origin, 400, { error: 'Enter a Ugandan MTN number, e.g. 0772 000 000' });
        const t = await env.RING.get('chat:' + number + ':' + b.convo, 'json');
        if (!t) return json(origin, 404, { error: 'Booking not found' });
        if (t.booking?.state !== 'accepted' || !t.booking.price) return json(origin, 409, { error: 'The owner has not asked for payment on this booking' });
        if (!momoOn(env, number, t.space, t.name)) return json(origin, 503, { error: 'MoMo payment is not available right now' });
        if (!!t.booking.test !== isTest(env)) return json(origin, 409, { error: 'This booking was a test. Please send a new request.' });
        // Each try makes a phone buzz, so keep them few: per visitor, and per phone being asked.
        if (await limited(env, 'pay:' + ip, 6) || await limited(env, 'payto:' + phone, 4)) return json(origin, 429, { error: 'Too many tries. Wait 10 minutes.' });
        let p; try { p = await startPay(env, number, t, phone); } catch (e) { console.error(String(e)); return json(origin, 502, { error: 'MTN MoMo is not answering. Nothing was charged. Try again shortly.' }); }
        return json(origin, 200, { ok: true, thread: forVisitor(t, showPay(env, t, p)) });
      }

      if (url.pathname === '/api/subscribe') {
        const s = b.subscription, fcm = typeof b.fcm === 'string' && /^[\w:\-]{20,4096}$/.test(b.fcm) ? b.fcm : '';
        if (!fcm && (!s?.endpoint || !/^https:\/\//.test(s.endpoint) || !s.keys?.p256dh || !s.keys?.auth)) return json(origin, 400, { error: 'Bad subscription' });
        if (await limited(env, 'sub:' + ip, 30)) return json(origin, 429, { error: 'Too many requests' });
        const list = (await env.RING.get('subs:' + number, 'json')) || [];
        const others = list.filter(x => fcm ? x.fcm !== fcm : x.endpoint !== s.endpoint);
        const item = fcm ? { fcm } : { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
        const next = b.remove ? others : [item, ...others].slice(0, 5);
        if (next.length) await env.RING.put('subs:' + number, JSON.stringify(next)); else await env.RING.delete('subs:' + number);
        return json(origin, 200, { ok: true, phones: next.length });
      }

      if (url.pathname === '/api/ring') {
        if (await limited(env, 'ring:' + ip, 6) || await limited(env, 'ringnum:' + number, 30)) return json(origin, 429, { error: 'Too many calls, try again later' });
        const list = (await env.RING.get('subs:' + number, 'json')) || [];
        if (!list.length) return json(origin, 404, { error: 'No phone registered for this number', phones: 0 });
        const data = { type: 'call', kind: b.kind === 'voice' ? 'voice' : 'video', space: String(b.space || '').slice(0, 60), at: String(Date.now()) };
        const payload = JSON.stringify(data);
        const results = await Promise.all(list.map(s => (s.fcm ? pushAndroid(env, s.fcm, data) : push(env, s, payload)).catch(() => 0)));
        const keep = list.filter((s, i) => results[i] !== 404 && results[i] !== 410); // phone uninstalled / turned off alerts
        if (keep.length !== list.length) { if (keep.length) await env.RING.put('subs:' + number, JSON.stringify(keep)); else await env.RING.delete('subs:' + number); }
        const sent = results.filter(c => c >= 200 && c < 300).length;
        return json(origin, sent ? 200 : 502, { ok: sent > 0, sent, phones: list.length });
      }

      // ---- owner key: the first phone claims the number; more phones join with a 6-digit link code ----
      if (url.pathname === '/api/owner') {
        if (!goodKey(b.key)) return json(origin, 400, { error: 'Bad key' });
        if (await limited(env, 'own:' + ip, 30)) return json(origin, 429, { error: 'Too many requests' });
        const h = await env.RING.get('owner:' + number), mine = await sha(b.key);
        if (!h) { await env.RING.put('owner:' + number, mine); return json(origin, 200, { ok: true, claimed: true }); }
        return h === mine ? json(origin, 200, { ok: true }) : json(origin, 403, { error: 'linked-elsewhere' });
      }
      if (url.pathname === '/api/pair-join') {
        if (await limited(env, 'pj:' + ip, 8) || await limited(env, 'pjn:' + number, 15)) return json(origin, 429, { error: 'Too many tries, wait 10 minutes' });
        const code = String(b.code || '').replace(/\D/g, '');
        const k = code.length === 6 && await env.RING.get('pair:' + number + ':' + code);
        if (!k) return json(origin, 404, { error: 'Wrong or expired code' });
        await env.RING.delete('pair:' + number + ':' + code);
        return json(origin, 200, { ok: true, key: k });
      }
      // Everything below needs the owner key.
      if (!(await isOwner(env, number, b.key))) return json(origin, 403, { error: 'Not the owner of this number' });

      if (url.pathname === '/api/pair') {
        const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
        await env.RING.put('pair:' + number + ':' + code, b.key, { expirationTtl: 600 });
        return json(origin, 200, { ok: true, code });
      }
      if (url.pathname === '/api/status') {
        const st = { status: b.status === 'booked' ? 'booked' : 'available', until: b.status === 'booked' ? goodDate(b.until) : '', at: Date.now() };
        await env.RING.put('status:' + number, JSON.stringify(st));
        return json(origin, 200, { ok: true, ...st });
      }
      // The owner sets the price per night of each room or space.
      if (url.pathname === '/api/prices') {
        const all = (await env.RING.get('prices:' + number, 'json')) || {};
        if (b.tour != null) {
          if (!goodTour(b.tour) || !Array.isArray(b.rooms) || b.rooms.length > 30) return json(origin, 400, { error: 'Check the prices' });
          const rooms = [], names = new Set();
          for (const r of b.rooms) {
            const name = clip(r?.name, 60), price = r?.price;
            if (!name || names.has(name.toLowerCase())) return json(origin, 400, { error: 'Give every room its own name' });
            if (!goodAmount(price)) return json(origin, 400, { error: `${name}: enter a price from ${MIN.toLocaleString('en-US')} to ${MAX.toLocaleString('en-US')}` });
            names.add(name.toLowerCase()); rooms.push({ name, price });
          }
          if (rooms.length) all[b.tour] = { space: clip(b.space, 60), rooms }; else delete all[b.tour];
          if (Object.keys(all).length > 60) return json(origin, 400, { error: 'Too many spaces' });
          await env.RING.put('prices:' + number, JSON.stringify(all));
        }
        return json(origin, 200, { ok: true, prices: all });
      }
      if (url.pathname === '/api/inbox') return json(origin, 200, { ok: true, inbox: (await env.RING.get('inbox:' + number, 'json')) || [] });
      if (['/api/open', '/api/reply', '/api/decide', '/api/delete'].includes(url.pathname)) {
        if (!goodConvo(b.convo)) return json(origin, 400, { error: 'Bad conversation' });
        const key = 'chat:' + number + ':' + b.convo;
        if (url.pathname === '/api/delete') {
          const gone = await env.RING.get(key, 'json');
          if ((await getPay(env, number, gone))?.state === 'pending') return json(origin, 409, { error: 'A payment is in progress. Try again in a few minutes.' });
          await env.RING.delete(key);
          const inbox = ((await env.RING.get('inbox:' + number, 'json')) || []).filter(x => x.convo !== b.convo);
          await env.RING.put('inbox:' + number, JSON.stringify(inbox));
          return json(origin, 200, { ok: true });
        }
        const t = await env.RING.get(key, 'json');
        if (!t) return json(origin, 404, { error: 'Conversation not found' });
        if (url.pathname === '/api/open') {
          await settle(env, number, t);
          if (t.unread) { t.unread = 0; t.seen = Date.now(); await saveThread(env, number, t); }
          return json(origin, 200, { ok: true, ...(await forOwner(env, number, t)) });
        }
        if (url.pathname === '/api/reply') {
          const text = clip(b.text, 1000);
          if (!text) return json(origin, 400, { error: 'Empty message' });
          t.msgs.push({ id: crypto.randomUUID().slice(0, 8), from: 'owner', text, at: Date.now() });
        } else {
          if (!t.booking) return json(origin, 400, { error: 'No booking request here' });
          const ok = b.decision === 'accepted';
          if (t.booking.state !== 'pending') return json(origin, 409, { error: 'You already answered this booking' });
          // The listed price is used unless the owner types another one, or chooses to accept without payment.
          if (ok && b.amount == null && !b.noPay && t.booking.quote && momoOn(env, number, t.space, t.name)) b.amount = t.booking.quote.total;
          if (b.amount != null && ok) {
            if (!momoOn(env, number, t.space, t.name)) return json(origin, 400, { error: 'MoMo payment is not set up for this space' });
            if (!goodAmount(b.amount)) return json(origin, 400, { error: `Enter a whole amount from ${MIN.toLocaleString('en-US')} to ${MAX.toLocaleString('en-US')}` });
            Object.assign(t.booking, { price: b.amount, currency: env.MOMO_CURRENCY, test: isTest(env) });
          }
          t.booking.state = ok ? 'accepted' : 'declined';
          t.msgs.push({ id: crypto.randomUUID().slice(0, 8), from: 'owner', system: true, text: clip(b.text, 400) || (ok ? (t.booking.price ? 'Your booking is accepted. Pay ' + cash(t.booking.price, t.booking.currency) + ' with MTN MoMo below to secure it.' : 'Your booking is confirmed. The owner will contact you with the details.') : 'Sorry, the space isn\'t available for those dates.'), at: Date.now() });
        }
        t.unread = 0; t.seen = Date.now();
        await saveThread(env, number, t);
        return json(origin, 200, { ok: true, ...(await forOwner(env, number, t)) });
      }
      return json(origin, 404, { error: 'Not found' });
    } catch (e) {
      return json(origin, 500, { error: 'Server error' });
    }
  },
  // Every 5 minutes: settle payments whose visitor closed the tour before MTN answered.
  async scheduled(_event, env) {
    if (!env.MOMO_KEY) return;
    for (const w of await waiting(env)) {
      try {
        const t = await env.RING.get('chat:' + w.number + ':' + w.convo, 'json');
        if (t?.booking?.at === w.booking) await settle(env, w.number, t); else await checkPay(env, w.number, w.convo, w.booking);
      } catch (e) { console.error(String(e)); }
    }
  },
};
