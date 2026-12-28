const prefix = 'class-journal-shell-'
const version = prefix + 'f31832f0b23919'
const urls = ["apple-touch-icon.png","assets/index-CYB4VDWF.css","assets/index-CtgwIAAt.js","icon-192.png","icon-512.png","index.html","manifest.json","mark.svg","maskable.png"]
const base = self.registration.scope
self.addEventListener('install', (ev) => {
  ev.waitUntil(
    (async () => {
      const store = await caches.open(version)
      await store.addAll(
        urls.map((url) => new Request(new URL(url, base), { cache: 'reload' })),
      )
      // Only the first installation replaces the old v6 worker immediately.
      if (
        !(await caches.keys()).some(
          (k) => k !== version && k.startsWith(prefix),
        )
      )
        await self.skipWaiting()
    })(),
  )
})
self.addEventListener('message', (ev) => {
  if (ev.data === 'activate') self.skipWaiting()
})
self.addEventListener('activate', (ev) =>
  ev.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key !== version && key.startsWith(prefix)) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (ev) => {
  const req = ev.request
  if (req.method !== 'GET' || !req.url.startsWith(base)) return
  const target =
    req.mode === 'navigate' ? new URL('index.html', base).href : req.url
  ev.respondWith(
    caches
      .open(version)
      .then((store) => store.match(target, { ignoreSearch: true }))
      .then((cached) => cached || fetch(req)),
  )
})
