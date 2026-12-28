const STATIC_CACHE = 'sadra-static-v3'
const PRECACHE = ['/offline', '/manifest.webmanifest', '/pwa/icon.svg', '/fonts/Vazirmatn-Regular.woff2', '/fonts/Vazirmatn-Medium.woff2', '/fonts/Vazirmatn-SemiBold.woff2', '/fonts/Vazirmatn-Bold.woff2']

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/apk/')) return

  const staticAsset = url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/pwa/') || url.pathname.startsWith('/fonts/')
  if (staticAsset) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone()
      caches.open(STATIC_CACHE).then((c) => c.put(e.request, copy))
      return res
    })))
    return
  }

  e.respondWith(fetch(e.request).catch(() => caches.match('/offline').then((hit) => hit || Response.error())))
})
