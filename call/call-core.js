// SpaceTwinz Calls: shared pieces for the owner app and the visitor caller.
// Each owner gets a 7-digit call number. Calls are browser-to-browser (WebRTC), encrypted end to end;
// the free PeerJS service only introduces the two phones, it never sees the video.
export const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
export const APP_URL = new URL('./', import.meta.url).href;
export const peerIdFor = n => 'spacetwinz-call-' + cleanNumber(n);
// A call number is 7 digits (made automatically) or the owner's own phone number (up to 12 digits).
export const cleanNumber = n => String(n || '').replace(/\D/g, '').slice(0, 12);
export const validNumber = n => { const d = cleanNumber(n); return d.length >= 7 && d.length <= 12; };
export const formatNumber = n => { const d = cleanNumber(n); if (d.length === 7) return d.slice(0, 3) + ' ' + d.slice(3); if (d.length === 10) return d.slice(0, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7); return d; };
export const newNumber = () => String(2000000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 8000000));
// Our ringing server (wakes an owner's phone when the app is closed).
export const RING_URL = 'https://spacetwinz-ring.matwalehub.workers.dev';
export const visitLink = n => APP_URL + 'visit.html?n=' + cleanNumber(n);

let loading;
export function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return loading ||= new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = PEERJS_URL; s.onload = () => ok(window.Peer); s.onerror = () => { loading = null; fail(Error('Could not load the call service. Check your internet.')); };
    document.head.append(s);
  });
}

// Camera + microphone, falling back to microphone only, then to a silent blank stream so a call can still connect.
export async function getMedia() {
  try { return { stream: await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: true }), cam: true }; } catch {}
  try { return { stream: await navigator.mediaDevices.getUserMedia({ audio: true }), cam: false }; } catch {}
  const c = Object.assign(document.createElement('canvas'), { width: 2, height: 2 });
  return { stream: c.captureStream(1), cam: false, none: true };
}

export function toast(text) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: text });
  t.setAttribute('role', 'status'); document.body.append(t); setTimeout(() => t.remove(), 2600);
}

// Full-screen call view shared by both apps (markup lives in each page: #call, #remote, #local, #callstatus, #mute, #cam, #end).
export class CallScreen {
  constructor(onEnd) {
    this.el = document.getElementById('call'); this.onEnd = onEnd;
    this.$ = id => document.getElementById(id);
    this.$('end').onclick = () => this.onEnd?.();
    this.$('mute').onclick = () => this.flip('audio', 'mute', 'Mute', 'Unmute');
    this.$('cam').onclick = () => this.flip('video', 'cam', 'Camera off', 'Camera on');
  }
  open(stream, cam) {
    this.stream = stream; this.el.classList.add('show');
    if (cam) this.el.dataset.cam = '1'; else delete this.el.dataset.cam;
    this.$('local').srcObject = cam ? stream : null; this.status('Connecting…');
  }
  remote(stream) {
    this.$('remote').srcObject = stream; const t0 = performance.now(); clearInterval(this.tick);
    this.tick = setInterval(() => { const s = Math.floor((performance.now() - t0) / 1000); this.status('Live · ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' · end-to-end encrypted'); }, 1000);
  }
  status(t) { this.$('callstatus').textContent = t; }
  flip(kind, id, on, off) {
    const t = kind === 'audio' ? this.stream?.getAudioTracks()[0] : this.stream?.getVideoTracks()[0]; if (!t) return;
    t.enabled = !t.enabled; this.$(id).textContent = t.enabled ? on : off; this.$(id).setAttribute('aria-pressed', String(!t.enabled));
  }
  close() {
    clearInterval(this.tick); this.el.classList.remove('show');
    this.stream?.getTracks().forEach(t => t.stop()); this.stream = null;
    this.$('remote').srcObject = null; this.$('local').srcObject = null;
    this.$('mute').textContent = 'Mute'; this.$('cam').textContent = 'Camera off';
  }
}
