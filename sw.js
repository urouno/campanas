// Abre siempre con la copia guardada y baja cada versión completa. Sube el número de CACHE en cada cambio.
const CACHE = 'campanas-v5';
const ASSETS = ['./', 'index.html', 'estilos.css', 'manifest.webmanifest', 'js/calculos.js', 'js/analisis.js', 'js/lector.js', 'js/datos.js', 'js/piezas.js', 'js/pantallas.js', 'js/planeacion.js', 'js/ejemplo.js', 'js/app.js', 'letras/inter.woff2', 'letras/jakarta.woff2', 'iconos/icono.svg', 'iconos/icono-192.png', 'iconos/apple-touch-icon.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Solo borra versiones viejas de esta app: las demás de urouno.github.io guardan su copia en el mismo lugar.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('campanas-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const pide = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), copia = await c.match(pide, { ignoreSearch: true });
    if (copia) return copia;
    const r = await fetch(pide);
    if (r.ok) await c.put(pide, r.clone()).catch(() => {});
    return r;
  })());
});
