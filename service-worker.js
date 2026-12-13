// La app se mudó: este service worker reemplaza al antiguo, borra las copias
// guardadas en el teléfono y se da de baja. No guarda ni muestra datos.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres.map((n) => caches.delete(n)));
    await self.registration.unregister();
    const ventanas = await self.clients.matchAll({ type: 'window' });
    ventanas.forEach((c) => c.navigate(c.url));
  })());
});
