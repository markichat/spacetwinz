// GET /api/vapid -> the public key phones need to sign up for call alerts.
import { cors, send, VAPID_PUBLIC, redis } from '../lib/common.js';
export default function handler(req, res) {
  if (cors(req, res)) return;
  send(res, VAPID_PUBLIC ? 200 : 503, { key: VAPID_PUBLIC, ready: !!(VAPID_PUBLIC && redis) });
}
