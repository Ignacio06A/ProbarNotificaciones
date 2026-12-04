import { leerContenido, error } from './_lib.js';

// GET /api/contenido → el contenido que ve el visitante.
export default async function handler(req, res) {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(await leerContenido());
  } catch (e) {
    console.error(e);
    error(res, 500, 'No se pudo leer el contenido.');
  }
}
