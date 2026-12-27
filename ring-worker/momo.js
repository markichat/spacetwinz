// MTN MoMo payments for accepted bookings (Collections: "request to pay").
// The owner sets the price when accepting; the visitor only supplies the phone that pays.
// A booking is marked paid only after MTN itself confirms it. MoMo PINs never touch this system.
//
// Settings (wrangler.toml):  MOMO_BASE, MOMO_TARGET, MOMO_CURRENCY, MOMO_NUMBERS, MOMO_SPACES
// Secrets (Cloudflare only): MOMO_SUBSCRIPTION_KEY, MOMO_USER, MOMO_KEY
// Until all three secrets exist, payments stay off and bookings work exactly as before.
const list = s => String(s || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
export const isTest = env => env.MOMO_TARGET === 'sandbox';
// While MTN is in test mode, only bookings under a name starting with "TEST" can use it, so real guests never see a test payment.
export const momoOn = (env, number, space, name) => (!isTest(env) || /^test\b/i.test(String(name || '').trim())) && !!(env.MOMO_BASE && env.MOMO_TARGET && env.MOMO_CURRENCY && env.MOMO_SUBSCRIPTION_KEY && env.MOMO_USER && env.MOMO_KEY)
  && list(env.MOMO_NUMBERS).includes(number) && list(env.MOMO_SPACES).includes(String(space || '').trim().toLowerCase());

export const MIN = 500, MAX = 5000000;
export const goodAmount = a => Number.isInteger(a) && a >= MIN && a <= MAX;
export function payPhone(p) {
  const d = String(p || '').replace(/\D/g, '');
  const n = /^0\d{9}$/.test(d) ? '256' + d.slice(1) : d;
  return /^256[37]\d{8}$/.test(n) ? n : '';
}

// The price of a stay, from the rooms set in the dashboard (never from the visitor's browser).
const CATALOG = 'https://tours.spacetwinz.com/spaces.json';
export async function quote(env, number, space, room, from, to, tour = '') {
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const nights = to ? Math.round((Date.parse(to) - Date.parse(from)) / 864e5) : 1;
  const make = price => { const total = Math.round(price * nights); return nights >= 1 && nights <= 365 && goodAmount(total) ? { nights, price, total } : null; };
  // Prices the owner set in their app.
  // Today's tour sends only the space's name, and no room when it has none listed.
  const all = (await env.RING.get('prices:' + number, 'json')) || {};
  const mine = (tour ? all[tour] : Object.values(all).find(x => same(x.space, space)))?.rooms;
  if (mine?.length) { const r = mine.find(x => same(x.name, room)) || (!room && mine.length === 1 ? mine[0] : null); return r ? make(r.price) : null; }
  try {
    const r = await fetch((env.CATALOG_URL || CATALOG) + '?t=' + Math.floor(Date.now() / 60000), { signal: AbortSignal.timeout(4000) });
    const s = ((await r.json()).spaces || []).find(x => String(x.number || '').replace(/\D/g, '') === number && same(x.name, space));
    const rm = (s?.rooms || []).find(x => same(x.name, room));
    if (!rm || (rm.currency || 'UGX') !== 'UGX' || !(rm.price > 0)) return null;
    return make(rm.price);
  } catch { return null; } // no price is better than a wrong price
}

let cached = null;
async function token(env) {
  const id = env.MOMO_BASE + env.MOMO_USER;
  if (cached && cached.id === id && cached.exp > Date.now() + 60000) return cached.token;
  const r = await fetch(env.MOMO_BASE + '/collection/token/', { method: 'POST', headers: {
    authorization: 'Basic ' + btoa(env.MOMO_USER + ':' + env.MOMO_KEY), 'Ocp-Apim-Subscription-Key': env.MOMO_SUBSCRIPTION_KEY, 'X-Target-Environment': env.MOMO_TARGET } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw Error('momo token ' + r.status);
  cached = { id, token: d.access_token, exp: Date.now() + (Number(d.expires_in) || 3600) * 1000 };
  return cached.token;
}
const heads = async env => ({ authorization: 'Bearer ' + await token(env), 'X-Target-Environment': env.MOMO_TARGET, 'Ocp-Apim-Subscription-Key': env.MOMO_SUBSCRIPTION_KEY });

// The same booking and attempt always give the same reference, so a double tap can never charge twice:
// MTN refuses a reference it has already seen.
async function reference(number, convo, booking, attempt) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(['st-momo', number, convo, booking, attempt].join('|')))).slice(0, 16);
  h[6] = (h[6] & 15) | 64; h[8] = (h[8] & 63) | 128;
  const x = Array.from(h, b => b.toString(16).padStart(2, '0')).join('');
  return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join('-');
}
const payKey = (number, convo, booking) => 'pay:' + number + ':' + convo + ':' + booking;
const waitKey = (number, convo, booking) => 'paywait:' + number + ':' + convo + ':' + booking;

export const getPay = (env, number, t) => t?.booking?.price ? env.RING.get(payKey(number, t.convo, t.booking.at), 'json') : null;
// What the two phones may see. The payer's number is not repeated back.
export const showPay = (env, t, p) => t.booking?.state === 'accepted' && t.booking.price
  ? { amount: t.booking.price, currency: t.booking.currency, test: !!t.booking.test, state: p?.state || 'due', reason: p?.reason || '', receipt: p?.receipt || '' } : null;

// Ask MTN to show the PIN prompt on the visitor's phone.
export async function startPay(env, number, t, phone) {
  const old = await getPay(env, number, t);
  if (old && old.state !== 'failed') return old;
  const attempt = (old?.attempt || 0) + 1, booking = t.booking.at;
  const p = { state: 'pending', attempt, ref: await reference(number, t.convo, booking, attempt), amount: t.booking.price, currency: t.booking.currency, phone, at: Date.now() };
  const h = await heads(env); // if we can't sign in to MTN, nothing has been sent or saved
  // Saved before asking MTN, so a dropped connection can never lose track of a payment.
  await env.RING.put(payKey(number, t.convo, booking), JSON.stringify(p));
  await env.RING.put(waitKey(number, t.convo, booking), '1', { expirationTtl: 7 * 86400 });
  let r;
  try {
    r = await fetch(env.MOMO_BASE + '/collection/v1_0/requesttopay', { method: 'POST',
      headers: { ...h, 'X-Reference-Id': p.ref, 'content-type': 'application/json' },
      body: JSON.stringify({ amount: String(p.amount), currency: p.currency, externalId: p.ref, payer: { partyIdType: 'MSISDN', partyId: phone }, payerMessage: 'SpaceTwinz booking', payeeNote: 'Booking ' + t.booking.from }) });
  } catch { return p; } // unknown: stay "pending" and let the status check decide
  if (r.status >= 400 && r.status < 500 && r.status !== 409 && r.status !== 408) return finish(env, number, t.convo, booking, { ...p, state: 'failed', reason: 'MTN did not accept this number. Check that it is an MTN MoMo number.' });
  return p;
}
async function finish(env, number, convo, booking, p) {
  p.done = Date.now();
  await env.RING.put(payKey(number, convo, booking), JSON.stringify(p));
  await env.RING.delete(waitKey(number, convo, booking));
  return p;
}
const REASONS = { NOT_ENOUGH_FUNDS: 'Not enough money on that MoMo account.', APPROVAL_REJECTED: 'The payment was declined on the phone.', EXPIRED: 'The PIN prompt ran out of time.', PAYER_NOT_FOUND: 'That number has no MTN MoMo account.', PAYER_LIMIT_REACHED: 'That MoMo account has reached its limit.' };

// Ask MTN what happened. Returns { pay, changed }.
export async function checkPay(env, number, convo, booking) {
  const p = await env.RING.get(payKey(number, convo, booking), 'json');
  if (!p || p.state !== 'pending') return { pay: p, changed: false };
  let r, d;
  try { r = await fetch(env.MOMO_BASE + '/collection/v1_0/requesttopay/' + p.ref, { headers: await heads(env) }); d = await r.json().catch(() => ({})); }
  catch { return { pay: p, changed: false }; }
  if (r.status === 404 && Date.now() - p.at > 180000) return { pay: await finish(env, number, convo, booking, { ...p, state: 'failed', reason: 'The request did not reach MTN. Nothing was charged.' }), changed: true };
  if (!r.ok) return { pay: p, changed: false };
  if (d.status === 'SUCCESSFUL') {
    const right = Number(d.amount) === p.amount && d.currency === p.currency && d.externalId === p.ref;
    if (!right) { console.error('MoMo mismatch', p.ref); return { pay: p, changed: false }; } // never mark paid on a mismatch
    return { pay: await finish(env, number, convo, booking, { ...p, state: 'paid', receipt: String(d.financialTransactionId || '').slice(0, 40) }), changed: true };
  }
  if (['FAILED', 'REJECTED', 'TIMEOUT'].includes(d.status)) {
    const code = typeof d.reason === 'string' ? d.reason : d.reason?.code || (d.status === 'REJECTED' ? 'APPROVAL_REJECTED' : d.status === 'TIMEOUT' ? 'EXPIRED' : '');
    return { pay: await finish(env, number, convo, booking, { ...p, state: 'failed', reason: REASONS[code] || 'The payment did not go through.' }), changed: true };
  }
  return { pay: p, changed: false };
}
export async function waiting(env) {
  const { keys } = await env.RING.list({ prefix: 'paywait:', limit: 40 });
  return keys.map(k => { const [, number, convo, booking] = k.name.split(':'); return { number, convo, booking: Number(booking) }; });
}
