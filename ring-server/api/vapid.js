// GET /api/vapid -> the public key phones need to sign up for call alerts.
import { cors, send, ensureVapid } from '../lib/common.js';
export default async function handler(req, res) {
  if (cors(req, res)) return;
  let key = ''; try { key = await ensureVapid(); } catch {}
  send(res, key ? 200 : 503, { key, ready: !!key });
}
