import { guardarSuscripcion, borrarSuscripcion, leerBody, error } from './_lib.js';

// POST   /api/suscribir  { endpoint, keys: { p256dh, auth } } → guarda la suscripción
// DELETE /api/suscribir  { endpoint }                         → la elimina
export default async function handler(req, res) {
  const body = leerBody(req);
  try {
    if (req.method === 'POST') {
      if (!body?.endpoint?.startsWith('https://') || !body?.keys?.p256dh || !body?.keys?.auth) {
        return error(res, 400, 'Suscripción no válida.');
      }
      await guardarSuscripcion(body);
      return res.status(201).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      if (!body?.endpoint) return error(res, 400, 'Falta endpoint.');
      await borrarSuscripcion(body.endpoint);
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'POST, DELETE');
    error(res, 405, 'Método no permitido.');
  } catch (e) {
    console.error(e);
    error(res, 500, 'No se pudo guardar la suscripción.');
  }
}
