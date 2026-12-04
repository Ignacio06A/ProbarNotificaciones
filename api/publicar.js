import { timingSafeEqual } from 'node:crypto';
import { guardarContenido, notificarATodos, listarSuscripciones, leerBody, error } from './_lib.js';

function passwordValida(dada) {
  const esperada = process.env.ADMIN_PASSWORD;
  if (!esperada || typeof dada !== 'string') return false;
  const a = Buffer.from(dada);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

// GET  /api/publicar?password=...            → cuántos suscriptores hay
// POST /api/publicar { password, titulo, cuerpo, notificar } → guarda el contenido y avisa a todos
export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      if (!passwordValida(req.query?.password)) return error(res, 401, 'Contraseña incorrecta.');
      return res.status(200).json({ suscriptores: (await listarSuscripciones()).length });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return error(res, 405, 'Método no permitido.');
    }

    const { password, titulo, cuerpo, notificar = true } = leerBody(req);
    if (!passwordValida(password)) return error(res, 401, 'Contraseña incorrecta.');
    if (!titulo?.trim() || !cuerpo?.trim()) return error(res, 400, 'Título y contenido son obligatorios.');

    const contenido = await guardarContenido({ titulo: titulo.trim(), cuerpo: cuerpo.trim() });
    const envio = notificar
      ? await notificarATodos({
          title: '¡Hay cambios nuevos!',
          body: contenido.titulo,
          url: '/',
          tag: 'cambios', // una notificación nueva reemplaza a la anterior
        })
      : null;

    res.status(200).json({ contenido, envio });
  } catch (e) {
    console.error(e);
    error(res, 500, e.message);
  }
}
