import {PROPERTY as P} from './property.js';

// Meraki makes a 10-second walkthrough reel of the space for social media.
// It records this browser tab (the visitor picks "This tab"), hides the buttons, walks forward through
// connected scan points, crops to the chosen shape and adds the space name and an end card.
// Works on computers in Chrome or Edge (phones' browsers can't record a tab).
const LENGTH = 10.5; // seconds
const SHAPES = {
  vertical: { label: 'Vertical 9:16', note: 'Reels, TikTok, Status, Shorts', w: 720, h: 1280 },
  square: { label: 'Square 1:1', note: 'Instagram & Facebook feed', w: 1080, h: 1080 },
  landscape: { label: 'Landscape 16:9', note: 'YouTube, Facebook, X', w: 1280, h: 720 },
};
const CSS = `
body.reel-mode>*:not(#showcase):not(#guide3d):not(#walk-blur):not(#kio-corner-shadow){visibility:hidden!important}
#reel-box{position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:#06222ecc;font:14px/1.45 system-ui,'Segoe UI',sans-serif;color:#173a35;padding:16px}
#reel-box[hidden]{display:none}
#reel-box .card{position:relative;width:min(440px,100%);max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;background:#fbfdfc;border-radius:22px;padding:20px;box-shadow:0 20px 60px #0007}
#reel-box h2{margin:0 0 4px;font-size:20px;letter-spacing:-.4px}#reel-box p{margin:0 0 12px;color:#4f6f68}
#reel-box .shapes{display:grid;gap:8px;margin:12px 0}
#reel-box .shapes label{display:flex;gap:10px;align-items:center;border:2px solid #d6e6e1;border-radius:14px;padding:10px 12px;cursor:pointer}
#reel-box .shapes label:has(input:checked){border-color:#0b6b66;background:#eef7f4}
#reel-box .shapes b{display:block}#reel-box .shapes small{color:#5f7d76}
#reel-box .go{width:100%;border:0;border-radius:14px;padding:13px;background:linear-gradient(135deg,#d17a17,#a9560b);color:#fff;font:700 16px system-ui,sans-serif;cursor:pointer}
#reel-box .soft{border:0;border-radius:12px;padding:10px 14px;background:#e6f1ee;color:#14504a;font:700 14px system-ui,sans-serif;cursor:pointer;text-decoration:none;text-align:center}
#reel-box .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#reel-box .row>*{flex:1}
#reel-box .x{position:absolute;top:12px;right:12px;width:32px;height:32px;border:0;border-radius:50%;background:#e9f2ef;color:#41605a;font-size:20px;cursor:pointer}
#reel-box video{display:block;width:100%;max-height:52vh;object-fit:contain;background:#000;border-radius:14px;margin:6px 0 4px}
#reel-box textarea{width:100%;box-sizing:border-box;border:1px solid #cfe0db;border-radius:12px;padding:9px;font:13px/1.4 system-ui,sans-serif;resize:none;color:#173a35}
#reel-box .fine{font-size:12px;color:#6b8a83;margin:8px 0 0}
#reel-box .warn{background:#fff6e6;color:#6b4508;border-radius:12px;padding:9px 11px;font-size:13px}`;

const wait = ms => new Promise(r => setTimeout(r, ms));

export class ReelMaker {
  constructor(sdk, nav, robot) {
    this.sdk = sdk; this.nav = nav; this.robot = robot; this.busy = false;
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
    this.box = document.createElement('div'); this.box.id = 'reel-box'; this.box.hidden = true;
    this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-label', 'Make a reel');
    document.body.append(this.box);
    this.box.addEventListener('keydown', e => { if (e.key === 'Escape' && !this.busy) this.close(); });
    window.addEventListener('meraki:reel', () => this.open());
  }
  name() { return document.getElementById('space-sticker')?.textContent?.trim() || P.propertyName || 'This space'; }
  link() { return location.origin + location.pathname + '?m=' + encodeURIComponent(P.tourId || ''); }
  supported() { return !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder && HTMLCanvasElement.prototype.captureStream); }
  close() { this.box.hidden = true; if (this.url) { URL.revokeObjectURL(this.url); this.url = null; } }
  card(html) { this.box.innerHTML = `<div class="card">${html}</div>`; this.box.hidden = false; this.box.querySelector('.x')?.addEventListener('click', () => this.close()); }

  open() {
    if (this.busy) return;
    if (!this.supported()) {
      return this.card(`<button class="x" aria-label="Close">×</button><h2>🎬 Make a reel</h2>
<p class="warn">Reels are recorded on a computer. Open this tour on your laptop in <b>Chrome</b> or <b>Edge</b>, then tap <b>Make a reel</b> again.</p>
<p class="fine">Phone browsers can't record a tour yet.</p>`);
    }
    this.card(`<button class="x" aria-label="Close">×</button><h2>🎬 Make a reel</h2>
<p>Meraki walks through <b>${this.name().replace(/[<>&]/g, '')}</b> for 10 seconds and gives you a video to post.</p>
<div class="shapes">${Object.entries(SHAPES).map(([k, v], i) => `<label><input type="radio" name="shape" value="${k}" ${i ? '' : 'checked'}><span><b>${v.label}</b><small>${v.note}</small></span></label>`).join('')}</div>
<button class="go" type="button">Start recording</button>
<p class="fine">Your browser will ask what to share: choose <b>This tab</b>, then <b>Share</b>. Keep this tab in front for 10 seconds.</p>`);
    this.box.querySelector('.go').onclick = () => this.record(this.box.querySelector('input[name=shape]:checked').value);
    this.box.querySelector('.go').focus();
  }

  // Plan the best reel route through the whole space: up to 3 moves, smooth turns, as far as possible.
  // The camera jumps to the route's start before recording, so it works wherever the visitor is standing.
  plan() {
    const nav = this.nav, cur = nav.current;
    const floor = cur?.floorInfo?.id;
    const nodes = [...new Set(nav.sweeps.values())].filter(s => s.position && s.enabled !== false && (floor === undefined || s.floorInfo?.id === floor));
    const byId = new Map(nodes.map(s => [s.sid, s]));
    const d = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
    const links = s => (s.neighbors || []).map(id => byId.get(nav.sweeps.get(id)?.sid)).filter(t => t && t.sid !== s.sid && d(s, t) > 0.5 && d(s, t) < 6.5);
    const yaw = (a, b) => Math.atan2(-(b.position.x - a.position.x), -(b.position.z - a.position.z)) * 180 / Math.PI;
    const turn = (y1, y2) => Math.abs(((y2 - y1 + 540) % 360) - 180);
    let best = null;
    const visit = (path, score) => {
      const moves = path.length - 1;
      const total = score + moves * 1.4 + (path[0] === cur ? 0.3 : 0);
      if (moves && (!best || total > best.score)) best = { path: [...path], score: total };
      if (moves === 3) return;
      const here = path[path.length - 1];
      for (const next of links(here)) {
        if (path.includes(next)) continue;
        let add = Math.min(d(here, next), 3.5);
        if (moves) { const t = turn(yaw(path[moves - 1], here), yaw(here, next)); if (t > 125) continue; add -= (t / 90) ** 2 * 1.3; }
        path.push(next); visit(path, score + add); path.pop();
      }
    };
    for (const start of nodes) visit([start], 0);
    if (!best) return { start: cur, steps: [] };
    const p = best.path;
    return { start: p[0], steps: p.slice(1).map((s, k) => ({ sweep: s, yaw: yaw(p[k], s) })) };
  }

  async walk(stopAt) {
    const sdk = this.sdk, steps = this.route?.steps || [];
    for (const step of steps) {
      if (performance.now() > stopAt - 1800) break;
      try { await this.nav.walkTo(step.sweep.sid, { x: -6, y: step.yaw }); } catch { break; }
    }
    // Gentle look-around until the end card.
    while (performance.now() < stopAt) { try { await sdk.Camera.rotate(14, 0, { speed: 9 }); } catch { await wait(300); } }
  }

  // Jump (no animation) to the start of the planned route, facing the first move.
  async prepare() {
    const sdk = this.sdk; this.route = this.plan();
    const r = this.route, face = r.steps[0]?.yaw ?? 0;
    try {
      if (r.start && r.start.sid !== this.nav.current?.sid) await sdk.Sweep.moveTo(r.start.sid, { transition: sdk.Sweep.Transition.INSTANT, rotation: { x: -6, y: face } });
      else await sdk.Camera.setRotation({ x: -6, y: face }, { speed: 200 });
    } catch {}
    try { await sdk.Camera.zoomTo(0.7); } catch {}
    await wait(700);
  }

  async record(shape) {
    if (this.busy) return; this.busy = true;
    const S = SHAPES[shape] || SHAPES.vertical;
    let tab;
    try {
      tab = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, displaySurface: 'browser' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude' });
    } catch { this.busy = false; return this.open(); }
    this.box.hidden = true;
    const video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = tab;
    await video.play().catch(() => {});
    for (let i = 0; i < 40 && !video.videoWidth; i++) await wait(50);

    // Crop box in page pixels; Meraki moves inside it.
    const W = innerWidth, H = innerHeight, ratio = S.w / S.h;
    let cw = W, ch = H; if (W / H > ratio) cw = H * ratio; else ch = W / ratio;
    const frame = { x: (W - cw) / 2, y: (H - ch) / 2, w: cw, h: ch };
    window.reelFrame = frame; window.reelMode = true; document.body.classList.add('reel-mode');
    const oldTitle = document.title; document.title = '● Recording reel…';

    const canvas = document.createElement('canvas'); canvas.width = S.w; canvas.height = S.h;
    const g = canvas.getContext('2d');
    const types = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 8e6 });
    const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
    const done = new Promise(r => rec.onstop = r);

    const name = this.name(), t0 = performance.now(), end = t0 + LENGTH * 1000;
    const draw = () => {
      const t = (performance.now() - t0) / 1000, sx = video.videoWidth / W, sy = video.videoHeight / H;
      if (video.videoWidth) g.drawImage(video, frame.x * sx, frame.y * sy, frame.w * sx, frame.h * sy, 0, 0, S.w, S.h);
      overlay(g, S, name, t);
      if (rec.state === 'recording') requestAnimationFrame(draw);
    };
    await this.prepare(); // jump to the best starting point (not recorded)
    this.robot?.gesture?.('excited', 3);
    rec.start(250); draw();
    await this.walk(end - 1900);
    const left = end - performance.now(); if (left > 0) await wait(left);
    rec.stop(); await done;
    tab.getTracks().forEach(t => t.stop());
    document.body.classList.remove('reel-mode'); window.reelMode = false; window.reelFrame = null; document.title = oldTitle;
    this.busy = false;
    this.result(new Blob(parts, { type: (mime || 'video/webm').split(';')[0] }), shape);
  }

  result(blob, shape) {
    const mp4 = blob.type.includes('mp4'), ext = mp4 ? 'mp4' : 'webm';
    const file = 'SpaceTwinz-' + this.name().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') + '-reel.' + ext;
    if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(blob);
    const caption = `Walk through ${this.name()} in 3D 👇 Look around every room, then call, text or book from inside the tour.\n${this.link()}\n#SpaceTwinz #VirtualTour #Uganda`;
    this.card(`<button class="x" aria-label="Close">×</button><h2>Your reel is ready 🎬</h2>
<video src="${this.url}" controls autoplay muted loop playsinline></video>
<div class="row"><a class="soft" href="${this.url}" download="${file}">⬇ Download</a>${navigator.canShare ? '<button class="soft share" type="button">Share…</button>' : ''}<button class="soft again" type="button">Record again</button></div>
${mp4 ? '' : '<p class="warn" style="margin-top:10px">This browser saved a WebM video. For Instagram and TikTok, record in the latest Chrome or Edge to get MP4.</p>'}
<p class="fine" style="margin-top:12px">Caption with your tour link:</p><textarea rows="4" readonly>${caption.replace(/</g, '&lt;')}</textarea>
<div class="row"><button class="soft copy" type="button">Copy caption</button></div>`);
    const b = this.box;
    b.querySelector('.again').onclick = () => { this.close(); this.open(); };
    b.querySelector('.copy').onclick = async e => { try { await navigator.clipboard.writeText(caption); e.target.textContent = 'Copied ✓'; } catch { b.querySelector('textarea').select(); } };
    b.querySelector('.share')?.addEventListener('click', async () => {
      const f = new File([blob], file, { type: blob.type });
      try { if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: caption, title: this.name() }); else await navigator.share({ text: caption, url: this.link() }); } catch {}
    });
  }
}

// Branding drawn onto the video: name at the start, SpaceTwinz tag, end card.
function overlay(g, S, name, t) {
  const W = S.w, H = S.h, u = Math.min(W, H) / 720;
  g.save(); g.textBaseline = 'alphabetic';
  // small tag, top left
  g.globalAlpha = 0.92; g.fillStyle = '#0b2e33cc'; round(g, 24 * u, 24 * u, 210 * u, 44 * u, 22 * u); g.fill();
  g.fillStyle = '#f2b33d'; g.font = `800 ${19 * u}px system-ui,'Segoe UI',sans-serif`; g.fillText('SPACETWINZ', 44 * u, 53 * u);
  g.fillStyle = '#e9fbfb'; g.font = `600 ${15 * u}px system-ui,sans-serif`; g.fillText('3D', 178 * u, 53 * u);
  // opening title
  const intro = Math.max(0, Math.min(1, (3 - t) / 0.6)) * Math.min(1, t / 0.4);
  if (intro > 0) {
    g.globalAlpha = intro; const grd = g.createLinearGradient(0, H * 0.62, 0, H); grd.addColorStop(0, '#0000'); grd.addColorStop(1, '#000a');
    g.fillStyle = grd; g.fillRect(0, H * 0.62, W, H * 0.38);
    g.fillStyle = '#fff'; g.font = `800 ${46 * u}px system-ui,'Segoe UI',sans-serif`; wrap(g, name, 40 * u, H - 120 * u, W - 80 * u, 52 * u);
    g.fillStyle = '#bff3ef'; g.font = `600 ${22 * u}px system-ui,sans-serif`; g.fillText('Virtual walkthrough', 40 * u, H - 54 * u);
  }
  // end card
  const outro = Math.max(0, Math.min(1, (t - (LENGTH - 1.9)) / 0.5));
  if (outro > 0) {
    g.globalAlpha = outro * 0.78; g.fillStyle = '#06222e'; g.fillRect(0, 0, W, H);
    g.globalAlpha = outro; g.textAlign = 'center'; g.fillStyle = '#fff';
    g.font = `800 ${50 * u}px system-ui,'Segoe UI',sans-serif`; wrap(g, name, W / 2, H / 2 - 40 * u, W - 80 * u, 56 * u, true);
    g.fillStyle = '#f2b33d'; g.font = `700 ${28 * u}px system-ui,sans-serif`; g.fillText('Walk through it in 3D', W / 2, H / 2 + 50 * u);
    g.fillStyle = '#e9fbfb'; g.font = `600 ${24 * u}px system-ui,sans-serif`; g.fillText('spacetwinz.com', W / 2, H / 2 + 96 * u);
  }
  g.restore();
}
function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function wrap(g, text, x, y, max, lh, center) {
  const words = String(text).split(/\s+/), lines = []; let line = '';
  for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > max && line) { lines.push(line); line = w; } else line = test; }
  lines.push(line); const top = y - (lines.length - 1) * lh * (center ? 0.5 : 1);
  lines.slice(0, 3).forEach((l, i) => g.fillText(l, x, top + i * lh));
}
