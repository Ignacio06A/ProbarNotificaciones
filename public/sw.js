// Service worker: recibe los push aunque la página esté cerrada.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let datos = {};
  try {
    datos = event.data ? event.data.json() : {};
  } catch {
    datos = { body: event.data?.text() };
  }

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(datos.title || '¡Hay cambios nuevos!', {
        body: datos.body || 'Entra para ver las novedades.',
        icon: '/icon.png',
        badge: '/icon.png',
        tag: datos.tag || 'cambios',
        renotify: true,
        data: { url: datos.url || '/' },
      });
      // Si hay pestañas abiertas, que recarguen el contenido.
      const pestanas = await self.clients.matchAll({ type: 'window' });
      pestanas.forEach((c) => c.postMessage('contenido-actualizado'));
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil(
    (async () => {
      const pestanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const abierta = pestanas.find((c) => c.url.startsWith(self.location.origin));
      if (abierta) {
        await abierta.focus();
        return abierta.navigate(url);
      }
      return self.clients.openWindow(url);
    })()
  );
});
