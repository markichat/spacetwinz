import {PROPERTY as P} from './property.js';

// Our own Share button, placed exactly over Matterport's share button (bottom right),
// so visitors share the SpaceTwinz tour (Meraki, calls, texts, booking) instead of the plain Matterport link.
const CSS = `
#st-share{position:fixed;right:51px;bottom:24px;z-index:13;width:38px;height:38px;border-radius:50%;border:0;padding:0;display:grid;place-items:center;cursor:pointer;
 background:#2b2f30e6;color:#fff;box-shadow:0 0 0 2px #18c6c9aa,0 3px 10px #0005;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:transform .15s}
#st-share:hover{transform:scale(1.07)}#st-share:focus-visible{outline:3px solid #fff;outline-offset:2px}
#st-share svg{width:19px;height:19px}
body:not(.started) #st-share,body:not(.started) #st-share-menu{display:none!important}
#st-share-menu{position:fixed;right:16px;bottom:72px;z-index:62;width:min(290px,calc(100vw - 32px));box-sizing:border-box;padding:16px;border-radius:20px;background:#fbfdfcf7;color:#173a35;
 box-shadow:0 18px 44px #0b2e3355;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);font:14px/1.4 system-ui,'Segoe UI',sans-serif;animation:stsh-in .22s ease-out}
#st-share-menu[hidden]{display:none}
#st-share-menu h3{margin:0 0 2px;font-size:16px;letter-spacing:-.3px}#st-share-menu p{margin:0 0 12px;color:#5f7d76;font-size:12.5px}
#st-share-menu .sh-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#st-share-menu a,#st-share-menu button.sh{display:flex;flex-direction:column;align-items:center;gap:5px;border:0;background:none;padding:4px 0;color:#173a35;font:600 11.5px system-ui,sans-serif;text-decoration:none;cursor:pointer}
#st-share-menu .ic{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:19px;font-weight:700}
#st-share-menu .link{display:flex;gap:8px;margin-top:12px}
#st-share-menu .link input{flex:1;min-width:0;border:1px solid #cfe0db;border-radius:12px;padding:9px 10px;font:13px system-ui,sans-serif;color:#173a35;background:#fff}
#st-share-menu .link button{border:0;border-radius:12px;padding:0 14px;background:#0b6b66;color:#fff;font:700 13px system-ui,sans-serif;cursor:pointer}
#st-share-menu .x{position:absolute;top:10px;right:10px;width:30px;height:30px;border:0;border-radius:50%;background:#eaf2ef;color:#41605a;font-size:18px;cursor:pointer}
@keyframes stsh-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){#st-share-menu{animation:none}}`;

const ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" stroke="currentColor" stroke-width="2"/></svg>';

export function addShareButton() {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'st-share'; btn.innerHTML = ICON;
  btn.setAttribute('aria-label', 'Share this tour'); btn.setAttribute('aria-expanded', 'false'); btn.title = 'Share this tour';
  const menu = document.createElement('section');
  menu.id = 'st-share-menu'; menu.hidden = true; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Share this tour');
  document.body.append(btn, menu);

  const name = () => document.getElementById('space-sticker')?.textContent?.trim() || P.propertyName || 'this space';
  // The shared link opens this same tour with Meraki, calls, texts and booking.
  const link = () => location.origin + location.pathname + '?m=' + encodeURIComponent(P.tourId || new URLSearchParams(location.search).get('m') || '');

  function draw() {
    const url = link(), title = name() + ' · 3D virtual tour', text = 'Walk through ' + name() + ' in 3D. You can call, text or book from inside the tour:';
    const e = encodeURIComponent;
    menu.innerHTML = `<button type="button" class="x" aria-label="Close">×</button><h3>Share this tour</h3><p>${name().replace(/[<>&]/g, '')}</p>
<div class="sh-grid">
 <a href="https://wa.me/?text=${e(text + ' ' + url)}" target="_blank" rel="noopener"><span class="ic" style="background:#25d366">✆</span>WhatsApp</a>
 <a href="https://www.facebook.com/sharer/sharer.php?u=${e(url)}" target="_blank" rel="noopener"><span class="ic" style="background:#1877f2">f</span>Facebook</a>
 <a href="https://twitter.com/intent/tweet?text=${e(text)}&url=${e(url)}" target="_blank" rel="noopener"><span class="ic" style="background:#111">X</span>X</a>
 <a href="mailto:?subject=${e(title)}&body=${e(text + '\n' + url)}"><span class="ic" style="background:#c2410c">✉</span>Email</a>
</div>
<div class="link"><input readonly value="${url}" aria-label="Tour link"><button type="button" class="copy">Copy</button></div>
${navigator.share ? '<button type="button" class="sh more" style="margin:10px auto 0;width:100%;flex-direction:row;justify-content:center;color:#0b6b66">More ways to share…</button>' : ''}`;
    menu.querySelector('.x').onclick = close;
    menu.querySelector('.copy').onclick = async ev => {
      const b = ev.currentTarget;
      try { await navigator.clipboard.writeText(url); } catch { const i = menu.querySelector('input'); i.select(); document.execCommand?.('copy'); }
      b.textContent = 'Copied ✓'; setTimeout(() => { b.textContent = 'Copy'; }, 1800);
    };
    menu.querySelector('.more')?.addEventListener('click', () => navigator.share({ title, text, url }).catch(() => {}));
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setTimeout(close, 0)));
  }
  function open() { draw(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); menu.querySelector('.copy').focus({ preventScroll: true }); }
  function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  btn.onclick = () => (menu.hidden ? open() : close());
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); } });
}
