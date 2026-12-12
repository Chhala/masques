// Service worker : réseau d'abord, cache en secours.
// - En ligne : chaque fichier est redemandé au serveur (la page est toujours à jour) et la copie en cache est rafraîchie.
// - Hors-ligne : la copie en cache est servie.
// Changer VERSION quand la liste FILES change (ou pour forcer un nouveau cache).
// Sur GitHub Pages, toutes les apps de chhala.github.io partagent la même origine, donc les mêmes caches :
// ce service worker ne lit et ne supprime que les caches qui portent son préfixe.
const PREFIXE = 'masques-etats-';
const VERSION = '1.14';  // numérotation 1.NN : +0,01 à chaque publication
const CACHE = PREFIXE + VERSION;
const FILES = ['./', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'fonts/Bangers-Regular.ttf',
  'portraits/nyx.webp', 'portraits/cardan.webp', 'portraits/jude.webp', 'portraits/liam.webp'];

self.addEventListener('install', e => {
  // cache: 'reload' contourne le cache HTTP (GitHub Pages le garde jusqu'à 10 minutes)
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).then(r => {
      if (!r.ok) throw new Error(f + ' : ' + r.status);
      return c.put(f, r);
    }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(k => k !== CACHE && (k.startsWith(PREFIXE) || k === 'etats-v1'))  // etats-v1 : ancien nom
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // no-cache : le navigateur revalide auprès du serveur au lieu de resservir sa copie HTTP
      const r = await fetch(req, { cache: 'no-cache' });
      if (r.ok) await cache.put(req, r.clone());
      return r;
    } catch (err) {
      const enCache = await cache.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await cache.match('index.html') : undefined);
      if (enCache) return enCache;
      throw err;
    }
  })());
});
