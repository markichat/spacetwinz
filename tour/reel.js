import {PROPERTY as P, tourLink} from './property.js';
import { SHAPES, LENGTH, canRecord, recordReel, fileName, wait, overlay } from './reel-core.js?v=5';

// "Record my walk": the visitor walks wherever they like and everything in the tour is recorded.
const WALK_MAX = 90; // seconds, then it stops by itself
const canWalk = () => canRecord() && !!navigator.mediaDevices?.getDisplayMedia;

// Meraki makes a 10-second walkthrough reel of the space for social media.
// It records this browser tab (the visitor picks "This tab"), hides the buttons, walks forward through
// connected scan points, crops to the chosen shape and adds the space name and an end card.
// Works on computers in Chrome or Edge (phones' browsers can't record a tab).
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
body.reel-mode>#walk-stop{visibility:visible!important}
#walk-stop{position:fixed;left:18px;bottom:18px;z-index:95;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:11px 18px;background:#d92d20;color:#fff;font:700 15px system-ui,'Segoe UI',sans-serif;box-shadow:0 6px 22px #0006;cursor:pointer}
#walk-stop i{width:10px;height:10px;border-radius:2px;background:#fff;display:inline-block}
#reel-box .modes{display:grid;gap:8px;margin:12px 0}
#reel-box .modes label{display:flex;gap:10px;align-items:center;border:2px solid #d6e6e1;border-radius:14px;padding:10px 12px;cursor:pointer}
#reel-box .modes label:has(input:checked){border-color:#0b6b66;background:#eef7f4}
#reel-box .modes b{display:block}#reel-box .modes small{color:#5f7d76}
#reel-box .warn{background:#fff6e6;color:#6b4508;border-radius:12px;padding:9px 11px;font-size:13px}`;


export class ReelMaker {
  constructor(sdk, nav, robot) {
    this.sdk = sdk; this.nav = nav; this.robot = robot; this.busy = false;
    const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
    this.box = document.createElement('div'); this.box.id = 'reel-box'; this.box.hidden = true;
    this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-label', 'Make a reel');
    document.body.append(this.box);
    this.box.addEventListener('keydown', e => { if (e.key === 'Escape' && !this.busy) this.close(); });
    // Only the manager's dashboard opens the reel maker (tour opened with ?record=1).
    if (new URLSearchParams(location.search).has('record')) window.addEventListener('meraki:reel', () => this.open());
  }
  name() { return document.getElementById('space-sticker')?.textContent?.trim() || P.propertyName || 'This space'; }
  link() { return tourLink(); }
  supported() { return canRecord(); }
  // Reel mode: hide the buttons and keep Meraki inside the recorded frame.
  enter(frame) { window.reelFrame = frame; window.reelMode = true; document.body.classList.add('reel-mode'); this.oldTitle = this.oldTitle || document.title; document.title = '● Recording reel…'; }
  exit() { document.body.classList.remove('reel-mode'); window.reelMode = false; window.reelFrame = null; if (this.oldTitle) document.title = this.oldTitle; }
  close() { this.box.hidden = true; if (this.url) { URL.revokeObjectURL(this.url); this.url = null; } }
  card(html) { this.box.innerHTML = `<div class="card">${html}</div>`; this.box.hidden = false; this.box.querySelector('.x')?.addEventListener('click', () => this.close()); }

  open() {
    if (this.busy) return;
    if (!this.supported()) {
      return this.card(`<button class="x" aria-label="Close">×</button><h2>🎬 Make a reel</h2>
<p class="warn">This browser can't make videos. Open this tour in <b>Chrome</b> or <b>Edge</b> and tap <b>Make a reel</b> again.</p>`);
    }
    const walk = canWalk();
    this.card(`<button class="x" aria-label="Close">×</button><h2>🎬 Make a reel</h2>
<p>A video of <b>${this.name().replace(/[<>&]/g, '')}</b> to post on social media.</p>
<div class="modes">
<label><input type="radio" name="mode" value="walk" ${walk ? 'checked' : 'disabled'}><span><b>⏺ Record my walk</b><small>${walk ? 'You walk and look around, everything is recorded. Press Stop when done.' : 'Needs Chrome or Edge on a computer.'}</small></span></label>
<label><input type="radio" name="mode" value="auto" ${walk ? '' : 'checked'}><span><b>✨ Meraki walks for me</b><small>A ${LENGTH}-second 4K reel made automatically.</small></span></label>
</div>
<div class="shapes">${Object.entries(SHAPES).map(([k, v], i) => `<label><input type="radio" name="shape" value="${k}" ${i ? '' : 'checked'}><span><b>${v.label.replace(/ · 4K$/, '')}</b><small>${v.note}</small></span></label>`).join('')}</div>
<button class="go" type="button">Start</button>
<p class="fine walknote">${walk ? 'When Chrome asks what to share, choose <b>This tab</b> and press <b>Share</b>. Then walk. Up to ' + WALK_MAX + ' seconds.' : ''}</p>`);
    const b = this.box, mode = () => b.querySelector('input[name=mode]:checked').value;
    const note = () => { b.querySelector('.walknote').hidden = mode() !== 'walk'; b.querySelector('.go').textContent = mode() === 'walk' ? '⏺ Start recording' : 'Make my reel'; };
    b.querySelectorAll('input[name=mode]').forEach(r => r.onchange = note); note();
    b.querySelector('.go').onclick = () => { const sh = b.querySelector('input[name=shape]:checked').value; mode() === 'walk' ? this.walk(sh) : this.record(sh); };
    b.querySelector('.go').focus();
  }

  // Record the visitor's own walk: capture this tab (only the tour itself where the browser allows),
  // crop it to the chosen shape, add the SpaceTwinz branding, and finish with the end card.
  async walk(shape) {
    if (this.busy) return; this.busy = true;
    const T = { vertical: [1080, 1920], square: [1080, 1080], landscape: [1920, 1080] }[shape] || [1080, 1920];
    const tour = document.getElementById('showcase');
    let stream;
    this.box.hidden = true;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser', frameRate: { ideal: 30 }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    } catch {
      this.busy = false;
      return this.card(`<button class="x" aria-label="Close">×</button><h2>Recording not started</h2><p class="warn">When the browser asks what to share, choose <b>This tab</b> and press <b>Share</b>.</p><div class="row"><button class="soft again" type="button">Try again</button></div>`), this.box.querySelector('.again').onclick = () => this.walk(shape);
    }
    const track = stream.getVideoTracks()[0];
    // Record only the tour, without the buttons over it, where the browser supports it (Chrome 132+).
    let clean = false;
    try { if (window.RestrictionTarget && track.restrictTo && tour) { tour.style.isolation = 'isolate'; await track.restrictTo(await RestrictionTarget.fromElement(tour)); clean = true; } } catch {}
    if (!clean) try { if (window.CropTarget && track.cropTo && tour) await track.cropTo(await CropTarget.fromElement(tour)); } catch {}
    if (!clean) this.enter(null);
    this.oldTitle = this.oldTitle || document.title; document.title = '● Recording your walk…';
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream;
    await v.play().catch(() => {});
    for (let k = 0; k < 40 && !v.videoWidth; k++) await wait(50);

    // Output size: HD, or sharper when the screen gives more.
    const crop = () => { const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080, ar = T[0] / T[1]; let sw = vw, sh = vw / ar; if (sh > vh) { sh = vh; sw = vh * ar; } return [(vw - sw) / 2, (vh - sh) / 2, sw, sh]; };
    const [, , cw, ch] = crop(), k = Math.max(1, Math.min(2, Math.min(cw, ch) / Math.min(...T)));
    const S = { w: Math.round(T[0] * k / 2) * 2, h: Math.round(T[1] * k / 2) * 2 };
    const layers = {};
    for (const part of ['tag', 'intro', 'outro']) { const c = document.createElement('canvas'); c.width = S.w; c.height = S.h; overlay(c.getContext('2d'), S, this.name(), 0, part); layers[part] = c; }
    const canvas = document.createElement('canvas'); canvas.width = S.w; canvas.height = S.h;
    const g = canvas.getContext('2d'); g.imageSmoothingQuality = 'high';
    const types = ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: S.h * S.w > 3e6 ? 20e6 : 12e6 });
    const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
    const recorded = new Promise(r => rec.onstop = r);

    const stop = document.createElement('button'); stop.id = 'walk-stop'; stop.type = 'button';
    stop.innerHTML = '<i></i><span>Stop · 0:00</span>'; document.body.append(stop);
    let ending = 0, live = true;
    const end = () => { if (!ending) ending = performance.now(); };
    stop.onclick = end; track.onended = end;
    const esc = e => { if (e.key === 'Escape') end(); }; addEventListener('keydown', esc);
    const t0 = performance.now();
    const draw = () => {
      const now = performance.now(), t = (now - t0) / 1000;
      if (!ending && t >= WALK_MAX) end();
      if (!ending) { const [sx, sy, sw, sh] = crop(); g.drawImage(v, sx, sy, sw, sh, 0, 0, S.w, S.h); }
      else g.drawImage(canvas, 0, 0); // hold the last view under the end card
      g.globalAlpha = 0.95; g.drawImage(layers.tag, 0, 0);
      const intro = Math.max(0, Math.min(1, (3.5 - t) / 0.6)) * Math.min(1, t / 0.4);
      if (intro > 0 && !ending) { g.globalAlpha = intro; g.drawImage(layers.intro, 0, 0); }
      if (ending) { g.globalAlpha = Math.min(1, (now - ending) / 500); g.drawImage(layers.outro, 0, 0); }
      g.globalAlpha = 1;
      const s = Math.floor(t); stop.lastChild.textContent = `Stop · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (ending && now - ending > 2800) { live = false; return rec.stop(); }
      requestAnimationFrame(draw);
    };
    rec.start(500); requestAnimationFrame(draw);
    // Keep the end card going even if the tab is hidden.
    const keep = setInterval(() => { if (ending && live && performance.now() - ending > 4000) { live = false; rec.stop(); } }, 1000);
    await recorded; clearInterval(keep);
    removeEventListener('keydown', esc); stop.remove(); track.stop(); stream.getTracks().forEach(t => t.stop());
    if (!clean) this.exit(); else document.title = this.oldTitle || document.title;
    this.busy = false;
    this.result(new Blob(parts, { type: (mime || 'video/webm').split(';')[0] }), shape);
  }

  // Plan an orderly reel route through the space: forward steps of a comfortable length, gentle turns,
  // no going back, as long as possible (up to maxMoves). Returns the 4K shots to take: one per stop,
  // facing the way Meraki walks, plus a slow look around at the end.
  plan(maxMoves = 8) {
    const nav = this.nav, cur = nav.current;
    const floor = cur?.floorInfo?.id;
    const nodes = [...new Set(nav.sweeps.values())].filter(s => s.position && s.enabled !== false && (floor === undefined || s.floorInfo?.id === floor));
    const byId = new Map(nodes.map(s => [s.sid, s]));
    const d = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
    const yaw = (a, b) => Math.atan2(-(b.position.x - a.position.x), -(b.position.z - a.position.z)) * 180 / Math.PI;
    const turn = (y1, y2) => Math.abs(((y2 - y1 + 540) % 360) - 180);
    const links = new Map(nodes.map(s => [s.sid, (s.neighbors || []).map(id => byId.get(nav.sweeps.get(id)?.sid)).filter(t => t && t.sid !== s.sid && d(s, t) > 0.9 && d(s, t) < 5.5)]));
    let best = null, budget = 150000;
    const visit = (path, score) => {
      if (--budget < 0) return;
      const moves = path.length - 1;
      const total = score + moves * 2 + (path[0] === cur ? 0.5 : 0);
      if (moves && (!best || total > best.score)) best = { path: [...path], score: total };
      if (moves === maxMoves) return;
      const here = path[path.length - 1];
      const options = links.get(here.sid).filter(t => !path.includes(t)).map(t => {
        const t1 = moves ? turn(yaw(path[moves - 1], here), yaw(here, t)) : 0;
        return { t, t1, gain: Math.min(d(here, t), 3) - (t1 / 90) ** 2 * 1.6 };
      }).filter(o => o.t1 <= 100).sort((a, b) => b.gain - a.gain).slice(0, 3);
      for (const o of options) { path.push(o.t); visit(path, score + o.gain); path.pop(); }
    };
    for (const start of nodes) visit([start], 0);
    const p = best ? best.path : [cur].filter(Boolean);
    const shots = p.map((s, k) => ({ sid: s.sid, yaw: k + 1 < p.length ? yaw(s, p[k + 1]) : (k ? yaw(p[k - 1], s) : 0) }));
    const last = shots[shots.length - 1];
    if (last) shots.push({ sid: last.sid, yaw: last.yaw + 55, look: true }, { sid: last.sid, yaw: last.yaw + 110, look: true });
    return { shots };
  }

  // Stand at a stop, face the way we walk, let the sharp panorama load, and render a 4K view.
  async shoot(stop, w, h) {
    const sdk = this.sdk, limit = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), wait(ms)]);
    if (stop.sid !== this.nav.current?.sid) await limit(sdk.Sweep.moveTo(stop.sid, { transition: sdk.Sweep.Transition.INSTANT, rotation: { x: -4, y: stop.yaw } }), 6000);
    else await limit(sdk.Camera.setRotation({ x: -4, y: stop.yaw }, { speed: 400 }), 3000);
    await limit(sdk.Camera.zoomTo(0.7), 1500);
    await wait(1300);
    return await sdk.Renderer.takeScreenShot({ width: w, height: h }, { mattertags: false, sweeps: false });
  }

  async record(shape) {
    if (this.busy) return; this.busy = true;
    this.card('<h2>🎬 Making your reel</h2><p class="prog">Planning the walk…</p><p class="fine">Keep this tab open and in front.</p>');
    const prog = this.box.querySelector('.prog');
    let blob;
    try { blob = await recordReel({ maker: this, shape, onProgress: t => { prog.textContent = t; } }); }
    catch (e) { this.busy = false; return this.card('<button class="x" aria-label="Close">×</button><h2>Reel not made</h2><p class="warn">' + String(e.message || e).replace(/[<>&]/g, '') + '</p>'); }
    this.busy = false;
    this.result(blob, shape);
  }

  result(blob, shape) {
    const mp4 = blob.type.includes('mp4'), file = fileName(this.name(), blob, shape);
    if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(blob);
    const caption = `Walk through ${this.name()} in 3D 👇 Look around every room, then call or book from inside the tour.\n${this.link()}\n#SpaceTwinz #VirtualTour #Uganda`;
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

