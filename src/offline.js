/* The build prepends the generated asset list and its revision. */
const prefix = 'floorplan-' + self.registration.scope + '-'
const cacheKey = prefix + revision
const urls = assets.map(asset => new URL(asset, self.registration.scope).href)
const shell = new URL('index.html', self.registration.scope).href
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheKey).then(cache => cache.addAll(urls)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    key.startsWith(prefix) && key !== cacheKey).map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !urls.includes(url.href)) return
  event.respondWith(caches.open(cacheKey).then(async cache => {
    if (event.request.mode === 'navigate') {
      return (await cache.match(shell, { ignoreVary: true })) || fetch(event.request)
    }
    // The precache and module requests can send different Origin headers.
    return (await cache.match(url.href, { ignoreVary: true })) || fetch(event.request)
  }))
})
