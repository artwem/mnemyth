const CACHE='mnem-v1-20261219';
const scope=self.registration.scope;
const assets=['./','index.html','mnem.js','mnem.css','manifest.webmanifest','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'].map(x=>new URL(x,scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mnem-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(scope))return;if(e.request.mode==='navigate'){e.respondWith(caches.open(CACHE).then(c=>c.match(new URL('index.html',scope).href)).then(r=>r||fetch(e.request)));return}if(assets.includes(e.request.url))e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))});
