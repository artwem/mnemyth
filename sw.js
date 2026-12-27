const CACHE = 'mnem-v38';
const scope = self.registration.scope;
const index = new URL('index.html', scope).href;
const assets = [
  'index.html', 'mnem.js', 'ui.js', 'icons/temple.svg', 'quiz.js', 'learning.js', 'pilot.js', 'origins.js', 'continuation.js', 'study.js', 'quiz-stories.js', 'scope.js', 'mnem.css',
  'manifest.webmanifest', 'icons/m-48.png', 'icons/m-180.png', 'icons/m-192.png', 'icons/m-512.png', 'icons/m-maskable.png'
].map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Fetch a single release, bypassing cached responses from the previous deployment.
    await Promise.all(assets.map(async url => {
      const fresh = new URL(url);
      fresh.searchParams.set('release', CACHE);
      const response = await fetch(fresh, {cache: 'reload'});
      if (!response.ok) throw new Error('Не удалось обновить ' + url);
      await cache.put(url, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith('mnem-') && key !== CACHE);
    // Old releases have no controllerchange handler. Refresh only existing app windows.
    const windows = old.length ? await self.clients.matchAll({type:'window', includeUncontrolled:true}) : [];
    await self.clients.claim();
    await Promise.all(old.map(key => caches.delete(key)));
    for (const client of windows) {
      const url = new URL(client.url);
      url.hash = '';
      url.search = '';
      if (url.href === scope || url.href === index) {
        // Navigation fetches must wait for activation, so do not await them here.
        client.navigate(client.url).catch(() => {});
      }
    }
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = request.mode === 'navigate' ? index : request.url;
  if (!assets.includes(url)) return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(url)).then(hit => hit || fetch(request)));
});
