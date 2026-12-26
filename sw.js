// Keeps the whole game on the phone. After one visit it opens with no signal.
// Change the version whenever files change.
const V = 'demos-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.png', 'src/style.css', 'src/core.js', 'src/battle.js', 'src/beasts.js', 'src/stage.js', 'src/ui.js', 'src/main.js',
  'src/games/wild.js', 'src/games/harvest.js', 'src/games/ranch.js', 'src/games/splice.js', 'src/games/route.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('demos-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
