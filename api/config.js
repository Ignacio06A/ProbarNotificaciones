import { vapid, error } from './_lib.js';

// GET /api/config → clave pública VAPID que el navegador necesita para suscribirse.
export default function handler(req, res) {
  try {
    res.status(200).json({ vapidPublicKey: vapid().publicKey });
  } catch (e) {
    error(res, 500, e.message);
  }
}
