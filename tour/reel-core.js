// Shared reel recorder (used by Meraki in the tour and by the manager's dashboard).
// Records a captured browser tab into a branded 10-second video, cropped to the chosen shape.
export const LENGTH = 10.5; // seconds
export const SHAPES = {
  vertical: { label: 'Vertical 9:16', note: 'Reels, TikTok, Status, Shorts', w: 720, h: 1280 },
  square: { label: 'Square 1:1', note: 'Instagram & Facebook feed', w: 1080, h: 1080 },
  landscape: { label: 'Landscape 16:9', note: 'YouTube, Facebook, X', w: 1280, h: 720 },
};
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const canRecord = () => !!(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
export const askForTab = () => navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, displaySurface: 'browser' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude' });
export async function tabVideo(stream) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream;
  await v.play().catch(() => {}); for (let i = 0; i < 40 && !v.videoWidth; i++) await wait(50); return v;
}
// video: the captured tab. maker: a ReelMaker in the page being shown (same window or a same-site iframe
// that fills the window). Returns the finished video Blob.
export async function recordReel({ video, maker, shape = 'vertical', name }) {
  const S = SHAPES[shape] || SHAPES.vertical;
  const W = innerWidth, H = innerHeight, ratio = S.w / S.h;
  let cw = W, ch = H; if (W / H > ratio) cw = H * ratio; else ch = W / ratio;
  const frame = { x: (W - cw) / 2, y: (H - ch) / 2, w: cw, h: ch };
  maker.enter(frame);
  const canvas = document.createElement('canvas'); canvas.width = S.w; canvas.height = S.h;
  const g = canvas.getContext('2d');
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 6e6 });
  const parts = []; rec.ondataavailable = e => e.data.size && parts.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  try {
    await Promise.race([maker.prepare(), wait(8000)]); // jump to the best starting point (not recorded)
    const title = name || maker.name(), t0 = performance.now(), end = t0 + LENGTH * 1000;
    const draw = () => {
      const t = (performance.now() - t0) / 1000, sx = video.videoWidth / W, sy = video.videoHeight / H;
      if (video.videoWidth) g.drawImage(video, frame.x * sx, frame.y * sy, frame.w * sx, frame.h * sy, 0, 0, S.w, S.h);
      overlay(g, S, title, t);
      if (rec.state === 'recording') requestAnimationFrame(draw);
    };
    maker.robot?.gesture?.('excited', 3);
    rec.start(250); draw();
    await Promise.race([maker.walk(end - 1900).catch(() => {}), wait(end - performance.now())]); // never longer than the reel
    const left = end - performance.now(); if (left > 0) await wait(left);
    rec.stop(); await done;
  } finally { if (rec.state === 'recording') rec.stop(); maker.exit(); }
  return new Blob(parts, { type: (mime || 'video/webm').split(';')[0] });
}
export const fileName = (name, blob, shape = 'vertical') => 'SpaceTwinz-' + String(name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '-' + shape + '-reel.' + (blob.type.includes('mp4') ? 'mp4' : 'webm');

// Branding drawn onto the video: name at the start, SpaceTwinz tag, end card.
export function overlay(g, S, name, t) {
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
