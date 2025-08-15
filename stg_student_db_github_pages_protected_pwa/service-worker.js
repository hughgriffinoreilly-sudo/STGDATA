
const CACHE_NAME = 'sgcs-students-v2';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './data.json',
  './manifest.json',
  './favicon.ico',
  './assets/header.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-256.png',
  './assets/icons/icon-384.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => {
      if (k !== CACHE_NAME) return caches.delete(k);
    })))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  event.respondWith(
    caches.match(req).then((res) => {
      return res || fetch(req).then((live) => {
        // Cache new GET responses
        if (req.method === 'GET' && live && live.status === 200) {
          const copy = live.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return live;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
