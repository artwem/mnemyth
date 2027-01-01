const CACHE = 'mnem-ad8a0e0d8568b76feba9977f13d59ec9e43d42183decf35c459b0802494bde5e';
const scope = self.registration.scope;
const index = new URL('index.html', scope).href;
// Keep this list in JSON format for tools/cache.cjs.
const paths = [
  "index.html", "data/reference.js", "src/reference.js", "src/search.js", "src/search-rank.js", "src/kin-search.js", "src/episodes.js", "src/stories.js", "src/highlights.js", "src/directory.js", "src/kinship.js", "src/pair.js", "src/tree.js", "src/olive.js", "src/chapters.js", "src/storage.js", "src/reader.js", "src/history.js", "src/saved.js", "src/settings.js", "mnem.js", "ui.js", "quiz.js", "src/materials.js", "learning.js", "pilot.js", "origins.js", "continuation.js", "src/training.js", "study.js", "cycles.js", "data/hints-reference.js", "data/hints-mask.js", "data/hints-m.js", "data/hints-h.js", "data/hints-k.js", "data/hints-t.js", "data/training.js", "scope.js", "mnem.css",
  "assets/atlas/samples.js",
  "assets/atlas/map-earth.svg",
  "assets/atlas/thumb/map-earth.webp",
  "assets/atlas/earth-aegean.svg",
  "assets/atlas/thumb/earth-aegean.webp",
  "assets/atlas/map-cosmos.svg",
  "assets/atlas/thumb/map-cosmos.webp",
  "assets/atlas/local-delphi.svg",
  "assets/atlas/thumb/local-delphi.webp",
  "assets/atlas/local-knossos.svg",
  "assets/atlas/thumb/local-knossos.webp",
  "assets/atlas/local-troy.svg",
  "assets/atlas/thumb/local-troy.webp",
  "assets/atlas/p01.webp",
  "assets/atlas/thumb/p01.webp",
  "assets/atlas/p02.webp",
  "assets/atlas/thumb/p02.webp",
  "assets/atlas/p03.webp",
  "assets/atlas/thumb/p03.webp",
  "assets/atlas/p04.webp",
  "assets/atlas/thumb/p04.webp",
  "assets/atlas/p05.webp",
  "assets/atlas/thumb/p05.webp",
  "assets/atlas/p06.webp",
  "assets/atlas/thumb/p06.webp",
  "assets/atlas/p07.webp",
  "assets/atlas/thumb/p07.webp",
  "assets/atlas/p08.webp",
  "assets/atlas/thumb/p08.webp",
  "assets/atlas/p09.webp",
  "assets/atlas/thumb/p09.webp",
  "assets/atlas/p10.webp",
  "assets/atlas/thumb/p10.webp",
  "assets/atlas/p11.webp",
  "assets/atlas/thumb/p11.webp",
  "assets/atlas/p12.webp",
  "assets/atlas/thumb/p12.webp",
  "assets/atlas/p13.webp",
  "assets/atlas/thumb/p13.webp",
  "assets/atlas/p14.webp",
  "assets/atlas/thumb/p14.webp",
  "assets/atlas/p15.webp",
  "assets/atlas/thumb/p15.webp",
  "assets/atlas/p16.webp",
  "assets/atlas/thumb/p16.webp",
  "assets/atlas/p17.webp",
  "assets/atlas/thumb/p17.webp",
  "assets/atlas/p18.webp",
  "assets/atlas/thumb/p18.webp",
  "assets/atlas/p19.webp",
  "assets/atlas/thumb/p19.webp",
  "data/atlas.js", "src/atlas/model.js", "src/atlas/reader.js", "src/atlas/earth.js", "src/atlas/cosmos.js", "src/atlas/plans.js", "src/atlas/cards.js", "src/atlas/view.js", "src/atlas/app.js", "src/atlas/atlas.css", "src/atlas/earth.css", "src/atlas/cosmos.css", "src/atlas/plans.css", "src/atlas/details.css",
  "data/portraits.js",
  "icons/batch-01.webp", "icons/batch-02.webp", "icons/batch-03.webp", "icons/batch-04.webp", "icons/batch-05.webp",
  "icons/batch-06.webp", "icons/batch-07.webp", "icons/batch-08.webp", "icons/batch-09.webp", "icons/batch-10.webp",
  "icons/batch-11.webp", "icons/batch-12.webp", "icons/batch-13.webp", "icons/batch-14.webp", "icons/batch-15.webp",
  "icons/batch-16.webp", "icons/batch-17.webp", "icons/batch-18.webp", "icons/batch-19.webp", "icons/batch-20.webp",
  "icons/batch-21.webp", "icons/batch-22.webp", "icons/batch-23.webp", "icons/batch-24.webp", "icons/batch-25.webp",
  "icons/batch-26.webp", "icons/batch-27.webp", "icons/batch-28.webp", "icons/batch-29.webp", "icons/batch-30.webp",
  "icons/batch-31.webp", "icons/batch-32.webp", "icons/batch-33.webp", "icons/batch-34.webp", "icons/batch-35.webp",
  "icons/batch-36.webp", "icons/batch-37.webp", "icons/batch-38.webp", "icons/batch-39.webp", "icons/batch-40.webp",
  "icons/batch-41.webp", "icons/batch-42.webp", "icons/batch-43.webp", "icons/batch-44.webp", "icons/batch-45.webp",
  "icons/batch-46.webp", "icons/batch-47.webp", "icons/batch-48.webp", "icons/batch-49.webp", "icons/batch-50.webp",
  "icons/batch-51.webp", "icons/batch-52.webp", "icons/batch-53.webp", "icons/batch-54.webp", "icons/batch-55.webp",
  "icons/events-01.webp", "icons/events-02.webp", "icons/events-03.webp", "icons/events-04.webp", "icons/events-05.webp",
  "icons/events-06.webp", "icons/events-07.webp", "icons/events-08.webp", "icons/events-09.webp",
  "icons/events-10.webp", "icons/events-11.webp", "icons/events-12.webp", "icons/events-13.webp", "icons/events-14.webp",
  "icons/events-15.webp", "icons/events-16.webp", "icons/events-17.webp", "icons/events-18.webp",
  "icons/events-19.webp", "icons/events-20.webp", "icons/events-21.webp", "icons/events-22.webp", "icons/events-23.webp",
  "icons/events-24.webp", "icons/events-25.webp", "icons/events-26.webp", "icons/events-27.webp",
  "icons/events-28.webp", "icons/events-29.webp", "icons/events-30.webp", "icons/events-31.webp", "icons/events-32.webp",
  "icons/events-33.webp", "icons/events-34.webp", "icons/events-35.webp", "icons/events-36.webp", "icons/events-37.webp",
  "icons/events-38.webp", "icons/events-39.webp", "icons/events-40.webp", "icons/events-41.webp", "icons/events-42.webp",
  "icons/events-43.webp", "icons/events-44.webp", "icons/events-45.webp", "icons/events-46.webp", "icons/events-47.webp",
  "icons/events-48.webp", "icons/events-49.webp", "icons/events-50.webp", "icons/events-51.webp", "icons/events-52.webp",
  "icons/events-53.webp", "icons/events-54.webp", "icons/events-55.webp", "icons/events-56.webp", "icons/events-57.webp",
  "icons/events-58.webp", "icons/events-59.webp", "icons/events-60.webp", "icons/events-61.webp", "icons/events-62.webp",
  "icons/events-63.webp", "icons/events-64.webp", "icons/events-65.webp", "icons/events-66.webp", "icons/events-67.webp",
  "icons/events-68.webp", "icons/events-69.webp", "icons/events-70.webp", "icons/events-71.webp", "icons/events-72.webp",
  "icons/events-73.webp", "icons/events-74.webp", "icons/events-75.webp", "icons/events-76.webp",
  "icons/groups-1.webp", "icons/groups-2.webp", "icons/groups-3.webp",
  "icons/family-1.webp", "icons/family-2.webp", "icons/family-3.webp", "icons/family-4.webp",
  "icons/family-5.webp", "icons/family-6.webp", "icons/family-7.webp", "icons/family-8.webp", "icons/family-9.webp",
  "icons/family-10.webp", "icons/family-11.webp", "icons/family-12.webp", "icons/family-13.webp",
  "icons/olympians.webp", "icons/primordial.webp", "icons/titans.webp", "icons/heroes.webp",
  "manifest.webmanifest", "icons/m-48.png", "icons/m-180.png", "icons/m-192.png", "icons/m-512.png", "icons/m-maskable.png"
];
const assets = paths.map(path => new URL(path, scope).href);

function isAppPage(href) {
  const url = new URL(href);
  url.hash = '';
  url.search = '';
  return url.href === scope || url.href === index;
}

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
      if (isAppPage(client.url)) {
        // Navigation fetches must wait for activation, so do not await them here.
        client.navigate(client.url).catch(() => {});
      }
    }
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  if (request.mode === 'navigate' && !isAppPage(request.url)) return;
  // SVG fragments select a viewport or layer within the cached file.
  const url = request.mode === 'navigate' ? index : request.url.split('#', 1)[0];
  if (!assets.includes(url)) return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(url)).then(hit => hit || fetch(request)));
});
