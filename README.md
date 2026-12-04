# Probar notificaciones

Aplicación mínima para probar **notificaciones push web**:

1. Una persona entra a la página, ve el contenido y pulsa **🔔 Activar notificaciones**.
2. Cierra la página (o el navegador).
3. Tú entras a **`/admin.html`**, cambias el contenido y pulsas **Publicar cambios**.
4. A esa persona le llega una notificación: **"¡Hay cambios nuevos!"**. Al tocarla se abre la página con el contenido nuevo.

Usa Web Push estándar (service worker + claves VAPID), sin Firebase ni servicios de pago.

## Estructura

```
public/
  index.html     página pública (contenido + botón de notificaciones)
  admin.html     página para editar el contenido y avisar a los suscriptores
  sw.js          service worker: recibe el push y muestra la notificación
  manifest.json  necesario para que funcione en iPhone (app en pantalla de inicio)
api/             funciones serverless (Vercel)
  config.js      GET  → clave pública VAPID
  contenido.js   GET  → contenido actual
  suscribir.js   POST/DELETE → guardar/borrar la suscripción de un dispositivo
  publicar.js    POST → guardar contenido y enviar push a todos (pide contraseña)
  _lib.js        almacenamiento (Supabase o memoria) y envío con web-push
supabase/schema.sql   tablas "contenido" y "suscripciones"
scripts/dev-server.mjs  servidor local
```

## Probar en tu computador (2 minutos)

```bash
npm install
npm run dev
```

- Abre http://localhost:3000 en Chrome, Edge o Firefox y activa las notificaciones.
- Cierra esa pestaña.
- Abre http://localhost:3000/admin.html (contraseña: `admin`), cambia el texto y publica.
- Te llega la notificación.

En local, si no configuras nada, los datos se guardan en memoria y las claves VAPID son temporales:
al reiniciar el servidor tienes que volver a activar las notificaciones.

## Publicarlo en internet (Vercel + Supabase)

1. **Supabase**: crea un proyecto (o usa uno existente). En *SQL Editor* ejecuta `supabase/schema.sql`.
2. **Claves VAPID**: en tu computador ejecuta `npm run vapid` y guarda las dos claves.
   Genéralas **una sola vez**: si las cambias, todas las suscripciones dejan de servir.
3. **Vercel**: *Add New → Project*, importa este repositorio de GitHub (Framework: *Other*) y en
   *Environment Variables* agrega:

   | Variable | Valor |
   |---|---|
   | `VAPID_PUBLIC_KEY` | la clave pública del paso 2 |
   | `VAPID_PRIVATE_KEY` | la clave privada del paso 2 |
   | `VAPID_SUBJECT` | `mailto:tu-correo@ejemplo.com` |
   | `ADMIN_PASSWORD` | la contraseña que quieras para `/admin.html` |
   | `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → `service_role` (¡secreta!) |

4. Deploy. Comparte la URL con quien quieras probar y usa `https://tu-app.vercel.app/admin.html` para publicar.

## Compatibilidad

| Dispositivo | ¿Funciona? |
|---|---|
| Android (Chrome, Edge, Firefox, Samsung) | Sí, incluso con el navegador cerrado |
| Windows / Mac / Linux (Chrome, Edge, Firefox) | Sí, mientras el navegador esté ejecutándose (aunque no haya pestañas abiertas) |
| Mac (Safari 16+) | Sí |
| iPhone / iPad (iOS 16.4+) | Solo si la persona primero hace **Compartir → Añadir a pantalla de inicio** y activa las notificaciones desde ese icono. La página lo explica |

Además, si alguien vuelve a la página sin haber activado las notificaciones, ve el aviso
*"Hay cambios desde tu última visita"* (se guarda en el navegador).

## Notas

- La página debe servirse por **HTTPS** (Vercel ya lo hace). `localhost` es la única excepción.
- Si un dispositivo anula su suscripción, el servidor la borra la próxima vez que publiques.
- `publicar.js` responde cuántas notificaciones se enviaron y cuántas fallaron.
