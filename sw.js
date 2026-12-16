const prefix = 'tj-study:' + self.registration.scope + ':'
const cacheName = prefix + '1.0.1'
const assets = ['./','./index.html','./manifest.webmanifest','./icons/icon-192.png',
  './icons/icon-512.png','./src/styles.css','./src/app.js','./src/db.js',
  './src/schema.js','./src/seed-pack.js','./src/ai-export.js']

self.addEventListener('install', e => e.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(assets))
))
self.addEventListener('message', e => {
  if (e.data==='activate') e.waitUntil(self.skipWaiting())
})
self.addEventListener('activate', e => e.waitUntil((async()=>{
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key!==cacheName) await caches.delete(key)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  if (e.request.method!=='GET' || !e.request.url.startsWith(self.registration.scope)) return
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    const hit=await cache.match(e.request,{ignoreSearch:true})
    if (hit) return hit
    try { return await fetch(e.request) }
    catch(err) {
      if (e.request.mode==='navigate') {
        const fallback=await cache.match('./index.html')
        if (fallback) return fallback
      }
      throw err
    }
  })())
})
