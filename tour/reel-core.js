// Shared reel recorder (used by Meraki in the tour and by the manager's dashboard).
// Records a captured browser tab into a branded 10-second video, cropped to the chosen shape.
export const LENGTH = 30; // seconds
// 4K output. Each stop is rendered by Matterport at full 4K (not a screen recording).
export const SHAPES = {
  vertical: { label: 'Vertical 9:16 · 4K', note: 'Reels, TikTok, Status, Shorts', w: 2160, h: 3840 },
  square: { label: 'Square 1:1 · 4K', note: 'Instagram & Facebook feed', w: 2160, h: 2160 },
  landscape: { label: 'Landscape 16:9 · 4K', note: 'YouTube, Facebook, X', w: 3840, h: 2160 },
};
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const canRecord = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// maker: a ReelMaker in a tour page (same window or a same-site iframe). It plans an orderly route,
// then takes a 4K shot at every stop facing the way it walks. The shots become one smooth 30-second
// video: a slow push forward into each view, blending into the next, a look around at the end.
// onProgress(text) reports what is happening. Returns the finished video Blob.
export async function recordReel({ maker, shape = 'vertical', name, onProgress = () => {} }) {
  const S = SHAPES[shape] || SHAPES.vertical;
  const title = name || maker.name();
  const plan = maker.plan(8);
  const shots = [];
  const stops = plan.shots;
  for (let k = 0; k < stops.length; k++) {
    onProgress(`Taking 4K shot ${k + 1} of ${stops.length}…`);
    try { shots.push({ img: await loadImg(await maker.shoot(stops[k], S.w, S.h)), look: stops[k].look }); } catch {}
  }
  if (!shots.length) throw Error('Could not take any shots of this space');

  const canvas = document.createElement('canvas'); canvas.width = S.w; canvas.height = S.h;
  const g = canvas.getContext('2d');
  const types = ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 16e6 });
  const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const n = shots.length, seg = LENGTH / n, fade = Math.min(0.9, seg * 0.3);
  // One shot with its gentle camera move (push forward, or a slow pan for look-around shots).
  const paint = (shot, p, alpha) => {
    const z = 1 + 0.13 * ease(Math.min(1, Math.max(0, p)));
    const w = S.w * z, h = S.h * z, dx = shot.look ? (z - 1) * S.w * (p - 0.5) * 0.9 : 0;
    g.globalAlpha = alpha; g.drawImage(shot.img, (S.w - w) / 2 - dx, (S.h - h) / 2, w, h); g.globalAlpha = 1;
  };
  const frame = t => {
    const k = Math.min(n - 1, Math.floor(t / seg)), p = (t - k * seg) / seg;
    g.fillStyle = '#000'; g.fillRect(0, 0, S.w, S.h);
    paint(shots[k], (t - k * seg) / (seg + fade), 1);
    const into = t - (k + 1) * seg + fade; // blend into the next stop
    if (k + 1 < n && into > 0) paint(shots[k + 1], into / (seg + fade), ease(Math.min(1, into / fade)));
    overlay(g, S, title, t);
  };
  onProgress('Making the 30-second video…');
  rec.start(500);
  const t0 = performance.now();
  await new Promise(res => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= LENGTH) { frame(LENGTH - 0.001); return res(); }
      frame(t); onProgress(`Making the video… ${Math.floor(t)} of ${LENGTH} s`);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await wait(150); rec.stop(); await done;
  return new Blob(parts, { type: (mime || 'video/webm').split(';')[0] });
}
export const fileName = (name, blob, shape = 'vertical') => 'SpaceTwinz-' + String(name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '-' + shape + '-reel.' + (blob.type.includes('mp4') ? 'mp4' : 'webm');

// Branding drawn onto the video: name at the start, SpaceTwinz tag, end card.
export function overlay(g, S, name, t, only = '') {
  const W = S.w, H = S.h, u = Math.min(W, H) / 720;
  g.save(); g.textBaseline = 'alphabetic';
  // small tag, top left
  if (!only || only === 'tag') {
  g.globalAlpha = 0.92; g.fillStyle = '#0b2e33cc'; round(g, 24 * u, 24 * u, 210 * u, 44 * u, 22 * u); g.fill();
  g.fillStyle = '#f2b33d'; g.font = `800 ${19 * u}px system-ui,'Segoe UI',sans-serif`; g.fillText('SPACETWINZ', 44 * u, 53 * u);
  g.fillStyle = '#e9fbfb'; g.font = `600 ${15 * u}px system-ui,sans-serif`; g.fillText('3D', 178 * u, 53 * u);
  }
  // opening title
  const intro = only === 'intro' ? 1 : only ? 0 : Math.max(0, Math.min(1, (3 - t) / 0.6)) * Math.min(1, t / 0.4);
  if (intro > 0) {
    g.globalAlpha = intro; const grd = g.createLinearGradient(0, H * 0.62, 0, H); grd.addColorStop(0, '#0000'); grd.addColorStop(1, '#000a');
    g.fillStyle = grd; g.fillRect(0, H * 0.62, W, H * 0.38);
    g.fillStyle = '#fff'; g.font = `800 ${46 * u}px system-ui,'Segoe UI',sans-serif`; wrap(g, name, 40 * u, H - 120 * u, W - 80 * u, 52 * u);
    g.fillStyle = '#bff3ef'; g.font = `600 ${22 * u}px system-ui,sans-serif`; g.fillText('Virtual walkthrough', 40 * u, H - 54 * u);
  }
  // end card
  const outro = only === 'outro' ? 1 : only ? 0 : Math.max(0, Math.min(1, (t - (LENGTH - 1.9)) / 0.5));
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

// The branding as separate see-through PNG layers (tag, opening title, end card), for the server reel maker.
export function overlayLayers(shape, name) {
  const S = SHAPES[shape] || SHAPES.vertical, out = {};
  for (const part of ['tag', 'intro', 'outro']) {
    const c = document.createElement('canvas'); c.width = S.w; c.height = S.h;
    overlay(c.getContext('2d'), S, name, 0, part); out[part] = c.toDataURL('image/png');
  }
  return out;
}
