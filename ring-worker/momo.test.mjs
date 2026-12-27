// Run: node ring-worker/momo.test.mjs   (uses a pretend MTN; no internet, no money)
import assert from 'node:assert/strict';
import w from './worker.js';
export const mtn = { reqs: new Map(), prompts: 0, mode: '' };
const real = globalThis.fetch;
export const fakeFetch = async (u, o = {}) => {
  u = String(u); if (u.startsWith('https://cat.test')) { if (mtn.cat === 'down') throw Error('x'); return Response.json({ spaces: [{ name: 'Matwale Airbnb', number: '0771405271', rooms: [{ name: 'Whole home', price: 150000, currency: 'UGX' }, { name: 'Dollar room', price: 50, currency: 'USD' }] }] }); }
  if (!u.startsWith('https://mtn.test')) return real(u, o);
  const h = o.headers || {};
  if (u.endsWith('/collection/token/')) { assert.ok(h['X-Target-Environment']); return mtn.mode === 'login-down' ? new Response('{}', { status: 401 }) : Response.json({ access_token: 'T', expires_in: mtn.mode === 'short' ? 1 : 1 }); }
  if (o.method === 'POST') {
    const ref = h['X-Reference-Id'], b = JSON.parse(o.body);
    if (mtn.reqs.has(ref)) return new Response('{}', { status: 409 });
    if (mtn.mode === 'reject') return new Response('{}', { status: 400 });
    if (mtn.mode === 'lost') throw Error('network');
    mtn.reqs.set(ref, { ...b, status: 'PENDING' }); mtn.prompts++;
    if (mtn.mode === 'dropped') throw Error('network after MTN got it');
    return new Response(null, { status: 202 });
  }
  const r = mtn.reqs.get(u.split('/').pop()); return r ? Response.json(r) : new Response('{}', { status: 404 });
};
export const mkEnv = () => { const m = new Map(); return { m, RING: { get: async (k, t) => { const v = m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => void m.set(k, v), delete: async k => void m.delete(k), list: async ({ prefix }) => ({ keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }) },
  CATALOG_URL: 'https://cat.test', MOMO_BASE: 'https://mtn.test', MOMO_TARGET: 'mtnuganda', MOMO_CURRENCY: 'UGX', MOMO_NUMBERS: '0771405271', MOMO_SPACES: 'Matwale Airbnb', MOMO_SUBSCRIPTION_KEY: 's', MOMO_USER: 'u', MOMO_KEY: 'k' }; };
if (process.argv[1]?.endsWith('momo.test.mjs')) {
  globalThis.fetch = fakeFetch;
  const N = '0771405271', key = 'a'.repeat(32); let env, ip = 0, n = 0;
  const post = async (p, b) => { const r = await w.fetch(new Request('https://x' + p, { method: 'POST', headers: { 'cf-connecting-ip': 'ip' + ip }, body: JSON.stringify({ number: N, ...b }) }), env); return { s: r.status, ...(await r.json()) }; };
  const see = async c => (await w.fetch(new Request(`https://x/api/thread?number=${N}&convo=${c}`), env)).json();
  const booked = async (amount, space = 'Matwale Airbnb') => { ip++; const c = 'convo' + String(++n).padStart(15, '0'); await post('/api/owner', { key }); await post('/api/send', { convo: c, space, name: 'Ann', contact: '0772000000', booking: { from: '2027-01-10', to: '2027-01-12', guests: 2 } }); const d = await post('/api/decide', { key, convo: c, decision: 'accepted', ...(amount != null ? { amount } : {}) }); return { c, d }; };
  const only = () => [...mtn.reqs.values()].at(-1);
  const t = async (name, f) => { env = mkEnv(); mtn.reqs.clear(); mtn.prompts = 0; mtn.mode = ''; await f(); console.log('ok  ' + name); };
  const phone = '0772 000 000';
  await t('pays the owner\'s price, and both sides see it once', async () => { const { c, d } = await booked(150000); assert.equal(d.pay.state, 'due'); const p = await post('/api/pay', { convo: c, phone, amount: 1 }); assert.equal(p.thread.pay.state, 'pending'); assert.equal(only().amount, '150000'); assert.equal(only().payer.partyId, '256772000000'); assert.equal((await see(c)).pay.state, 'pending'); Object.assign(only(), { status: 'SUCCESSFUL', financialTransactionId: '777' }); const v = await see(c); assert.equal(v.pay.state, 'paid'); assert.equal(v.pay.receipt, '777'); await see(c); const o = await post('/api/open', { key, convo: c }); assert.equal(o.pay.state, 'paid'); assert.equal(o.thread.msgs.filter(m => /Paid UGX 150,000/.test(m.text)).length, 1); });
  await t('double tap sends one prompt only', async () => { const { c } = await booked(5000); await Promise.all([1, 2, 3].map(() => post('/api/pay', { convo: c, phone }))); assert.equal(mtn.prompts, 1); });
  await t('cannot pay twice', async () => { const { c } = await booked(5000); await post('/api/pay', { convo: c, phone }); only().status = 'SUCCESSFUL'; await see(c); await post('/api/pay', { convo: c, phone }); assert.equal(mtn.prompts, 1); });
  await t('wrong PIN / no funds: clear reason, then retry works', async () => { const { c } = await booked(5000); await post('/api/pay', { convo: c, phone }); Object.assign(only(), { status: 'FAILED', reason: 'NOT_ENOUGH_FUNDS' }); assert.match((await see(c)).pay.reason, /Not enough/); await post('/api/pay', { convo: c, phone }); assert.equal(mtn.prompts, 2); only().status = 'SUCCESSFUL'; assert.equal((await see(c)).pay.state, 'paid'); });
  await t('connection drops after MTN got it: not lost, not repeated', async () => { const { c } = await booked(5000); mtn.mode = 'dropped'; assert.equal((await post('/api/pay', { convo: c, phone })).thread.pay.state, 'pending'); mtn.mode = ''; await post('/api/pay', { convo: c, phone }); assert.equal(mtn.prompts, 1); only().status = 'SUCCESSFUL'; assert.equal((await see(c)).pay.state, 'paid'); });
  await t('never marks paid if MTN reports a different amount or currency', async () => { const { c } = await booked(5000); await post('/api/pay', { convo: c, phone }); Object.assign(only(), { status: 'SUCCESSFUL', amount: '50' }); const e = console.error; console.error = () => {}; assert.equal((await see(c)).pay.state, 'pending'); console.error = e; });
  await t('visitor closes the tour: timer still settles it', async () => { const { c } = await booked(5000); await post('/api/pay', { convo: c, phone }); only().status = 'SUCCESSFUL'; await w.scheduled({}, env); const th = JSON.parse(env.m.get('chat:' + N + ':' + c)); assert.ok(th.booking.paid); assert.equal([...env.m.keys()].filter(k => k.startsWith('paywait')).length, 0); });
  await t('no price, not accepted, bad phone, other space, bad amount: all refused', async () => { let { c } = await booked(null); assert.equal((await post('/api/pay', { convo: c, phone })).s, 409); ({ c } = await booked(5000)); assert.equal((await post('/api/pay', { convo: c, phone: '12' })).s, 400); assert.equal((await booked(5000, 'Sierra Café · Reception & Hall')).d.s, 400); for (const a of [0, -5, 1.5, '5000', 9e9]) assert.equal((await booked(a)).d.s, 400); });
  await t('visitor cannot set a price, or re-book / owner delete mid-payment', async () => { ip++; const c0 = 'visitorsetsprice0001'; await post('/api/send', { convo: c0, space: 'Matwale Airbnb', booking: { from: '2027-01-10', price: 1, state: 'accepted' } }); assert.equal((await post('/api/pay', { convo: c0, phone })).s, 409); const { c } = await booked(5000); await post('/api/pay', { convo: c, phone }); assert.equal((await post('/api/send', { convo: c, booking: { from: '2027-02-01' } })).s, 409); assert.equal((await post('/api/delete', { key, convo: c })).s, 409); assert.equal((await post('/api/decide', { key, convo: c, decision: 'accepted', amount: 600 })).s, 409); });
  await t('MTN down: nothing saved, can retry', async () => { const { c } = await booked(5000); mtn.mode = 'login-down'; const e = console.error; console.error = () => {}; assert.equal((await post('/api/pay', { convo: c, phone })).s, 502); console.error = e; mtn.mode = ''; assert.equal((await post('/api/pay', { convo: c, phone })).s, 200); assert.equal(mtn.prompts, 1); });
  await t('without MTN keys, bookings work exactly as before', async () => { env.MOMO_KEY = ''; const { d } = await booked(null); assert.equal(d.s, 200); assert.equal(d.pay, null); assert.match(d.thread.msgs.at(-1).text, /confirmed/); });
  const ask = async (room, name = 'Ann', extra = {}, from = '2027-01-10', to = '2027-01-13') => { ip++; const c = 'quote' + String(++n).padStart(15, '0'); await post('/api/owner', { key }); const sent = await post('/api/send', { convo: c, space: 'Matwale Airbnb', name, booking: { from, to, room, quote: { total: 1 } } }); return { c, sent, d: await post('/api/decide', { key, convo: c, decision: 'accepted', ...extra }) }; };
  await t('price comes from the dashboard: 3 nights x 150,000', async () => { const { c, sent, d } = await ask('Whole home'); assert.deepEqual(sent.thread.booking.quote, { nights: 3, price: 150000, total: 450000 }); assert.equal(d.pay.amount, 450000); await post('/api/pay', { convo: c, phone }); assert.equal(only().amount, '450000'); });
  await t('owner can change the price, or accept without payment', async () => { assert.equal((await ask('Whole home', 'Ann', { amount: 400000 })).d.pay.amount, 400000); assert.equal((await ask('Whole home', 'Ann', { noPay: true })).d.pay, null); });
  await t('no end date is one night; dollar or unknown rooms give no price', async () => { assert.equal((await ask('Whole home', 'Ann', {}, '2027-01-10', '')).d.pay.amount, 150000); assert.equal((await ask('Dollar room')).d.pay, null); assert.equal((await ask('Nope')).d.pay, null); });
  await t('price list offline: booking still works, without a price', async () => { mtn.cat = 'down'; const { d } = await ask('Whole home'); mtn.cat = ''; assert.equal(d.s, 200); assert.equal(d.pay, null); });
  await t('test mode: real guests never see a test payment, TEST bookings do', async () => { env.MOMO_TARGET = 'sandbox'; const a = (await ask('Whole home', 'Ann')).d; assert.equal(a.pay, null); assert.equal(a.momo, false); const b = (await ask('Whole home', 'TEST BOOKING 2')).d; assert.equal(b.pay.amount, 450000); assert.equal(b.pay.test, true); });
  await t('owner sets prices in the app; bookings use them, by tour', async () => {
    await post('/api/owner', { key }); const T = 'Qvn1JgRygFw';
    assert.equal((await post('/api/prices', { tour: T, rooms: [] })).s, 403);
    for (const bad of [[{ name: '', price: 5000 }], [{ name: 'A', price: 0 }], [{ name: 'A', price: 1.5 }], [{ name: 'A', price: 5000 }, { name: 'a', price: 6000 }]]) assert.equal((await post('/api/prices', { key, tour: T, space: 'Matwale Airbnb', rooms: bad })).s, 400);
    const d = await post('/api/prices', { key, tour: T, space: 'Matwale Airbnb', rooms: [{ name: 'Whole place', price: 90000 }] }); assert.equal(d.prices[T].rooms[0].price, 90000);
    const pub = await (await w.fetch(new Request(`https://x/api/prices?number=${N}&tour=${T}`), env)).json(); assert.deepEqual(pub.rooms, [{ name: 'Whole place', price: 90000 }]);
    ip++; const c = 'ownerprice0000000001'; const s1 = await post('/api/send', { convo: c, tour: T, space: 'Fake name', name: 'Ann', booking: { from: '2027-01-10', to: '2027-01-12', room: 'whole place' } });
    assert.equal(s1.thread.booking.quote.total, 180000); assert.equal(s1.thread.space, 'Matwale Airbnb');
    const a = await post('/api/decide', { key, convo: c, decision: 'accepted' }); assert.equal(a.pay.amount, 180000);
    const box = (await post('/api/inbox', { key })).inbox[0]; assert.equal(box.booking, 'accepted'); assert.equal(box.total, 180000);
    assert.deepEqual((await post('/api/prices', { key, tour: T, rooms: [] })).prices, {});
  });
  console.log('All passed');
}
