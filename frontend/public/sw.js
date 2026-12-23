// Lets a worker open the app without a connection. API answers are never cached here.
const CACHE = 'circulens-2'
self.addEventListener('install', (event) => {
  self.skipWaiting()
  // The first visit loads before this worker is in charge, so fetch the shell and all its files now.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll(['/', '/theme.js', '/mark.svg', '/manifest.webmanifest'])
    const files = await fetch('/offline-files.json').then((r) => r.json()).catch(() => [])
    await cache.addAll(files)
  })())
})
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request)
        if (fresh.ok) (await caches.open(CACHE)).put('/', fresh.clone())
        return fresh
      } catch { return (await caches.match('/')) ?? Response.error() }
    })())
  } else if (url.pathname.startsWith('/assets/')) {
    // File names carry a hash of their content, so a stored copy is never out of date.
    event.respondWith((async () => {
      const kept = await caches.match(request)
      if (kept) return kept
      const fresh = await fetch(request)
      if (fresh.ok) (await caches.open(CACHE)).put(request, fresh.clone())
      return fresh
    })())
  } else event.respondWith(fetch(request).catch(async () => (await caches.match(request)) ?? Response.error()))
})
