// Lógica compartida por las funciones de /api.
// Los archivos que empiezan con "_" no se publican como rutas en Vercel.
//
// Almacenamiento:
//   - Si existen SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY, se usa Supabase (tablas
//     "contenido" y "suscripciones", ver supabase/schema.sql).
//   - Si no, se usa memoria (solo sirve para probar en local: se pierde al reiniciar).

import webpush from 'web-push';

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const usarSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

// ---------- Claves VAPID ----------

let vapidListo = false;
export function vapid() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    throw new Error('Faltan VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY (genéralas con "npm run vapid").');
  }
  if (!vapidListo) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', publicKey, privateKey);
    vapidListo = true;
  }
  return { publicKey };
}

// ---------- Almacenamiento ----------

const memoria = (globalThis.__notifMemoria ??= {
  contenido: {
    titulo: 'Bienvenido',
    cuerpo: 'Este es el contenido inicial. Activa las notificaciones y vuelve cuando quieras.',
    actualizado_en: new Date().toISOString(),
  },
  suscripciones: new Map(),
});

async function supabase(ruta, { method = 'GET', body, prefer } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Supabase ${method} ${ruta}: ${res.status} ${await res.text()}`);
  const texto = await res.text();
  return texto ? JSON.parse(texto) : null;
}

export async function leerContenido() {
  if (!usarSupabase) return memoria.contenido;
  const filas = await supabase('contenido?id=eq.1&select=titulo,cuerpo,actualizado_en');
  return filas[0] ?? { titulo: '', cuerpo: '', actualizado_en: null };
}

export async function guardarContenido({ titulo, cuerpo }) {
  const fila = { titulo, cuerpo, actualizado_en: new Date().toISOString() };
  if (!usarSupabase) return (memoria.contenido = fila);
  const filas = await supabase('contenido?on_conflict=id', {
    method: 'POST',
    body: { id: 1, ...fila },
    prefer: 'resolution=merge-duplicates,return=representation',
  });
  return filas[0];
}

export async function guardarSuscripcion(sub) {
  const fila = { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth };
  if (!usarSupabase) return void memoria.suscripciones.set(fila.endpoint, fila);
  await supabase('suscripciones?on_conflict=endpoint', {
    method: 'POST',
    body: fila,
    prefer: 'resolution=merge-duplicates',
  });
}

export async function borrarSuscripcion(endpoint) {
  if (!usarSupabase) return void memoria.suscripciones.delete(endpoint);
  await supabase(`suscripciones?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE' });
}

export async function listarSuscripciones() {
  if (!usarSupabase) return [...memoria.suscripciones.values()];
  return supabase('suscripciones?select=endpoint,p256dh,auth');
}

// ---------- Envío de notificaciones ----------

export async function notificarATodos(payload) {
  vapid();
  const subs = await listarSuscripciones();
  const datos = JSON.stringify(payload);
  let enviadas = 0;
  let fallidas = 0;

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          datos,
          { TTL: 60 * 60 * 24 } // si el dispositivo está apagado, se guarda hasta 24 h
        );
        enviadas++;
      } catch (err) {
        fallidas++;
        // 404/410: el navegador anuló la suscripción; ya no sirve.
        if (err.statusCode === 404 || err.statusCode === 410) await borrarSuscripcion(s.endpoint);
        else console.error('Error enviando push:', err.statusCode, err.body || err.message);
      }
    })
  );

  return { total: subs.length, enviadas, fallidas };
}

// ---------- Utilidades HTTP ----------

export function leerBody(req) {
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return req.body ?? {};
}

export function error(res, status, mensaje) {
  res.status(status).json({ error: mensaje });
}

export const modo = usarSupabase ? 'supabase' : 'memoria';
