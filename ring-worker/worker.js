// SpaceTwinz ringing server (Cloudflare Worker, free plan).
// Wakes an owner's phone with a web push when a tour visitor calls and the SpaceTwinz Calls app is closed.
// Storage: one Workers KV namespace bound as RING. No secrets to configure: push keys are created on first use.
const ALLOWED = new Set(['https://markichat.github.io', 'https://spacetwinz.com', 'https://www.spacetwinz.com', 'http://localhost:8081', 'http://127.0.0.1:8081']);
const SUBJECT = 'mailto:matwalehub@gmail.com';
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const cleanNumber = n => String(n || '').replace(/\D/g, '').slice(0, 12);
const validNumber = n => n.length >= 7 && n.length <= 12;

function headers(origin) {
  const h = { 'content-type': 'application/json', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'Origin' };
  if (ALLOWED.has(origin)) h['access-control-allow-origin'] = origin;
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
async function push(env, sub, payload) {
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { TTL: '60', Urgency: 'high', Topic: 'call', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await vapidHeader(env, sub.endpoint) },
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
async function pushAndroid(env, token, data) {
  if (!env.FCM_SERVICE_ACCOUNT) return 0;
  const a = await fcmToken(env);
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project}/messages:send`, {
    method: 'POST', headers: { authorization: 'Bearer ' + a.token, 'content-type': 'application/json' },
    body: JSON.stringify({ message: { token, data, android: { priority: 'HIGH', ttl: '60s' } } }),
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

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '', url = new URL(req.url), ip = req.headers.get('cf-connecting-ip') || 'x';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin) });
    try {
      if (url.pathname === '/api/vapid') return json(origin, 200, { key: (await vapid(env)).publicRaw, ready: true });
      if (url.pathname === '/' || url.pathname === '/api/health') return json(origin, 200, { ok: true, service: 'SpaceTwinz ringing server' });
      if (req.method !== 'POST') return json(origin, 405, { error: 'POST only' });
      const b = await req.json().catch(() => ({}));
      const number = cleanNumber(b.number);
      if (!validNumber(number)) return json(origin, 400, { error: 'Bad number' });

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
      return json(origin, 404, { error: 'Not found' });
    } catch (e) {
      return json(origin, 500, { error: 'Server error' });
    }
  },
};
