const CACHE = 'mnem-7e635f7e48d8f50731a9cadfea7afe32cafcb747bc0d37f66dfb9c0847146396';
const scope = self.registration.scope;
const index = new URL('index.html', scope).href;
// Keep this list in JSON format for tools/cache.cjs.
const paths = [
  "index.html", "data/reference.js", "src/reference.js", "src/search.js", "src/episodes.js", "src/stories.js", "src/directory.js", "src/kinship.js", "src/tree.js", "src/chapters.js", "src/storage.js", "src/reader.js", "src/saved.js", "src/settings.js", "mnem.js", "ui.js", "icons/temple.svg", "quiz.js", "learning.js", "pilot.js", "origins.js", "continuation.js", "src/training.js", "study.js", "cycles.js", "data/training.js", "scope.js", "mnem.css",
  "icons/olympians.webp", "icons/primordial.webp", "icons/titans.webp", "icons/heroes.webp",
  "manifest.webmanifest", "icons/m-48.png", "icons/m-180.png", "icons/m-192.png", "icons/m-512.png", "icons/m-maskable.png"
];
const assets = paths.map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const exists = await caches.has(CACHE);
    const cache = await caches.open(CACHE);
    try {
      // addAll commits the batch only if every resource loads.
      await cache.addAll(assets.map(url => new Request(url, {cache: 'reload'})));
    } catch (error) {
      if (!exists) await caches.delete(CACHE);
      throw error;
    }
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
