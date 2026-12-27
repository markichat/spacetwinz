import {PROPERTY as P} from './property.js';

// 🛏 Rooms & prices (hotels, Airbnbs): set per space in the manager's dashboard.
// A "Rooms" button lists every room with its price per night, guests and amenities; "See it" walks there,
// "Book" opens the booking form with that room picked. Walking into a room shows a small card for it.
const CSS = `
#tour-rooms{position:fixed;top:174px;left:14px;z-index:4;display:flex;align-items:center;gap:7px;border:1px solid rgba(255,255,255,.55)!important;border-radius:999px;padding:9px 16px;cursor:pointer;
 background:linear-gradient(180deg,rgba(255,255,255,.34),rgba(255,255,255,.12)),rgba(16,26,28,.2);color:#fff;font:700 14px 'Segoe UI',system-ui,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.35);
 backdrop-filter:blur(14px) saturate(1.4);-webkit-backdrop-filter:blur(14px) saturate(1.4);box-shadow:0 6px 22px rgba(0,0,0,.22),inset 0 1px 0 rgba(255,255,255,.55)}
#tour-rooms:hover{background:linear-gradient(180deg,rgba(255,255,255,.42),rgba(255,255,255,.18)),rgba(16,26,28,.26)}
#tour-rooms:focus-visible{outline:3px solid #18c6c9;outline-offset:2px}
body:not(.started) #tour-rooms,#tour-rooms[hidden],body.reel-mode #tour-rooms{display:none!important}
#rooms-panel{position:fixed;z-index:60;top:174px;left:14px;width:min(360px,calc(100vw - 28px));max-height:calc(100vh - 200px);overflow:auto;box-sizing:border-box;
 background:#fbfdfcf2;color:#173a35;border-radius:20px;padding:14px;box-shadow:0 18px 50px #0006;font:14px/1.4 'Segoe UI',system-ui,sans-serif}
#rooms-panel[hidden]{display:none}
#rooms-panel header{display:flex;align-items:center;justify-content:space-between;margin:0 0 8px}#rooms-panel h2{margin:0;font-size:17px}
#rooms-panel .x{width:30px;height:30px;border:0;border-radius:50%;background:#e9f2ef;color:#41605a;font-size:18px;cursor:pointer}
.rm{border:1px solid #d9e8e3;border-radius:14px;padding:11px 12px;margin:0 0 8px;background:#fff}
.rm b{display:block;font-size:15px}.rm .pr{color:#0b6b66;font-weight:800;margin:2px 0}.rm .pr small{color:#5f7d76;font-weight:600}
.rm .meta{color:#5f7d76;font-size:12.5px}.rm .am{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 0}.rm .am span{background:#eef6f3;border-radius:999px;padding:2px 8px;font-size:12px;color:#2c5a52}
.rm .acts{display:flex;gap:6px;margin-top:9px}.rm .acts button{flex:1;border:0;border-radius:11px;padding:9px;font:700 13.5px 'Segoe UI',system-ui,sans-serif;cursor:pointer}
.rm .see{background:#e6f1ee;color:#14504a}.rm .bk{background:linear-gradient(135deg,#d17a17,#a9560b);color:#fff}
#room-card{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:30;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 150px);box-sizing:border-box;
 padding:9px 9px 9px 16px;border-radius:999px;color:#fff;font:600 14px 'Segoe UI',system-ui,sans-serif;background:rgba(10,24,26,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
 border:1px solid rgba(255,255,255,.35);box-shadow:0 8px 26px rgba(0,0,0,.3);animation:rc-in .35s ease}
#room-card[hidden],body.reel-mode #room-card{display:none!important}
#room-card span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#room-card b{font-weight:800}
#room-card button{border:0;border-radius:999px;padding:8px 14px;background:linear-gradient(135deg,#e08a22,#a9560b);color:#fff;font:700 13.5px 'Segoe UI',system-ui,sans-serif;cursor:pointer;flex:none}
#room-card .rc-x{background:transparent;padding:6px 8px;font-size:16px;opacity:.8}
@keyframes rc-in{from{opacity:0;transform:translate(-50%,10px)}}
@media(max-width:620px){#tour-rooms{top:162px;font-size:13px;padding:8px 14px}#rooms-panel{top:162px}#room-card{max-width:calc(100vw - 24px);bottom:84px}}`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n, cur = 'UGX') => n ? (cur === 'USD' ? '$' + Number(n).toLocaleString('en-US') : cur + ' ' + Number(n).toLocaleString('en-US')) : '';

export async function loadSpace() {
  const src = (/(^|\.)spacetwinz\.com$/.test(location.hostname) ? '/spaces.json' : 'https://markichat.github.io/spacetwinz/call/spaces.json') + '?t=' + Math.floor(Date.now() / 60000);
  try { return ((await (await fetch(src, { cache: 'no-store' })).json()).spaces || []).find(x => x.tourId === P.tourId) || null; } catch { return null; }
}

// sdk: Matterport SDK; contact: the ContactThought (its chat makes booking requests).
export async function addRooms({ sdk, contact }) {
  const space = await loadSpace();
  const rooms = (space?.rooms || []).filter(r => r && r.name);
  const wa = String(space?.whatsapp || '').replace(/\D/g, '');
  const chat = contact?.chat;
  if (chat) { chat.rooms = rooms; chat.whatsapp = wa; }
  if (!rooms.length) return;
  const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);

  const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'tour-rooms';
  btn.innerHTML = '<span aria-hidden="true">🛏</span><span>Rooms &amp; prices</span>'; btn.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('section'); panel.id = 'rooms-panel'; panel.hidden = true; panel.setAttribute('aria-label', 'Rooms and prices');
  panel.innerHTML = `<header><h2>Rooms &amp; prices</h2><button type="button" class="x" aria-label="Close">×</button></header>` + rooms.map((r, i) => `
<div class="rm"><b>${esc(r.name)}</b>${r.price ? `<div class="pr">${esc(money(r.price, r.currency))} <small>/ night</small></div>` : ''}
<div class="meta">${r.guests ? '👤 Up to ' + esc(r.guests) + ' guest' + (r.guests > 1 ? 's' : '') : ''}</div>
${(r.amenities || []).length ? `<div class="am">${r.amenities.map(a => `<span>${esc(a)}</span>`).join('')}</div>` : ''}
<div class="acts">${r.sweep && sdk ? `<button type="button" class="see" data-see="${i}">👁 See it</button>` : ''}<button type="button" class="bk" data-bk="${i}">📅 Book</button></div></div>`).join('');
  document.body.append(btn, panel);
  // Sit below the Location button when there is one.
  const place = () => { const loc = document.getElementById('tour-location'); const top = loc && !loc.hidden ? 174 : 124, m = matchMedia('(max-width:620px)').matches ? -12 : 0; btn.style.top = (top + m) + 'px'; panel.style.top = (top + m + 50) + 'px'; panel.style.maxHeight = `calc(100vh - ${top + m + 70}px)`; };
  place(); setTimeout(place, 1500); setTimeout(place, 5000);
  const open = v => { panel.hidden = !v; btn.setAttribute('aria-expanded', String(v)); if (v) panel.querySelector('button')?.focus(); };
  btn.onclick = () => open(panel.hidden);
  panel.querySelector('.x').onclick = () => open(false);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { open(false); btn.focus(); } });
  document.addEventListener('pointerdown', e => { if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) open(false); }, true);

  const book = r => {
    open(false);
    if (chat && chat.number) return chat.open('book', { room: r.name });
    const to = wa || String(P.contact || '').replace(/\D/g, '');
    if (to) window.open('https://wa.me/' + to + '?text=' + encodeURIComponent(`Hello, I saw ${space?.name || 'your place'} on SpaceTwinz and I'd like to book: ${r.name}${r.price ? ' (' + money(r.price, r.currency) + ' / night)' : ''}. Dates: `), '_blank', 'noopener');
  };
  const goTo = async r => {
    open(false);
    try { await sdk.Sweep.moveTo(r.sweep, { transition: sdk.Sweep.Transition.FLY, ...(r.yaw != null ? { rotation: { x: 0, y: r.yaw } } : {}) }); } catch {}
  };
  panel.querySelectorAll('[data-see]').forEach(b => b.onclick = () => goTo(rooms[+b.dataset.see]));
  panel.querySelectorAll('[data-bk]').forEach(b => b.onclick = () => book(rooms[+b.dataset.bk]));

  // Walking into a room: a small card with its price and a Book button.
  const card = document.createElement('div'); card.id = 'room-card'; card.hidden = true; card.setAttribute('role', 'status');
  document.body.append(card);
  const closed = new Set();
  try {
    sdk.Sweep.current.subscribe(sw => {
      const r = rooms.find(x => x.sweep && x.sweep === sw?.sid);
      if (!r || closed.has(r.name) || !document.body.classList.contains('started')) { card.hidden = true; return; }
      card.innerHTML = `<span>🛏 <b>${esc(r.name)}</b>${r.price ? ' · ' + esc(money(r.price, r.currency)) + ' / night' : ''}</span><button type="button" class="rc-bk">Book</button><button type="button" class="rc-x" aria-label="Hide">×</button>`;
      card.querySelector('.rc-bk').onclick = () => book(r);
      card.querySelector('.rc-x').onclick = () => { closed.add(r.name); card.hidden = true; };
      card.hidden = false;
    });
  } catch {}
}
