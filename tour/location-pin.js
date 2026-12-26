import {PROPERTY as P} from './property.js';

// 📍 Location button: opens the space's Google Maps link (set per space in the manager's dashboard).
const CSS = `
#tour-location{position:fixed;top:124px;left:14px;z-index:4;display:flex;align-items:center;gap:7px;border:0;border-radius:20px;padding:8px 14px;
 background:#f6faf6;color:#244c40;font:700 14px system-ui,'Segoe UI',sans-serif;box-shadow:0 4px 18px #173c3522;text-decoration:none;cursor:pointer}
#tour-location:hover{background:#fff}#tour-location:focus-visible{outline:3px solid #18c6c9;outline-offset:2px}
#tour-location svg{width:16px;height:16px;flex:none;color:#d93a2f}
body:not(.started) #tour-location,#tour-location[hidden]{display:none!important}
@media(max-width:620px){#tour-location{top:116px;font-size:12px;padding:7px 12px}}`;
const PIN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.6A2.6 2.6 0 1 1 12 6.4a2.6 2.6 0 0 1 0 5.2Z"/></svg>';
const goodMaps = u => {
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:' || x.username || x.password || x.port) return false;
    if (x.hostname === 'maps.app.goo.gl') return x.pathname.length > 1;
    if (x.hostname === 'goo.gl') return x.pathname.startsWith('/maps/');
    if (!/^(?:(?:www|maps)\.)?google\.(?:com|[a-z]{2}|(?:com|co)\.[a-z]{2})$/.test(x.hostname)) return false;
    return /^\/maps(?:\/|$)/.test(x.pathname) || (x.hostname.startsWith('maps.') && x.pathname === '/' && x.search.length > 1);
  } catch { return false; }
};

export async function addLocationButton() {
  const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
  const a = document.createElement('a'); a.id = 'tour-location'; a.hidden = true; a.target = '_blank'; a.rel = 'noopener noreferrer';
  a.innerHTML = PIN + '<span>Location</span>'; a.setAttribute('aria-label', 'Open the location in Google Maps');
  document.body.append(a);
  const src = (/(^|\.)spacetwinz\.com$/.test(location.hostname) ? '/spaces.json' : 'https://markichat.github.io/spacetwinz/call/spaces.json') + '?t=' + Math.floor(Date.now() / 60000);
  try {
    const r = await fetch(src, {cache:'no-store'});
    if (!r.ok) return;
    const space = (await r.json()).spaces.find(s => s.tourId === P.tourId);
    if (!space) return;
    if (goodMaps(space.maps)) {
      a.href = space.maps;
      a.title = 'Open ' + space.name + ' in Google Maps';
    } else {
      const q = [space.name, space.where].filter(Boolean).join(', ');
      if (!q) return;
      a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
      a.querySelector('span').textContent = 'Search Maps';
      a.title = 'Search Google Maps for ' + q;
    }
    a.setAttribute('aria-label', a.title);
    a.hidden = false;
  } catch { /* Leave hidden if this space cannot be identified. */ }
}
