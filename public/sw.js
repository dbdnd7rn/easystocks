// Keeps the app's own files on the phone, so it opens fast on weak data and even offline.
// File names change with every build, so a saved file is never out of date. Account data is never saved here.
const BOX = 'easystocks-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== BOX) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      const box = await caches.open(BOX);
      try {
        const r = await fetch(e.request);
        if (r.ok) {
          const html = await r.clone().text(), keep = [...html.matchAll(/src="(\/_expo\/[^"]+)"/g)].map((m) => m[1]);
          await box.put('/', r.clone());
          for (const k of await box.keys()) { const p = new URL(k.url).pathname; if (p.startsWith('/_expo/') && !keep.includes(p)) await box.delete(k); }
        }
        return r;
      } catch { return (await box.match('/')) ?? Response.error(); }
    })());
    return;
  }
  if (!/^\/(_expo|assets)\/|^\/(icon-|manifest|favicon)/.test(u.pathname)) return;
  e.respondWith((async () => {
    const box = await caches.open(BOX), hit = await box.match(e.request);
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok) await box.put(e.request, r.clone());
    return r;
  })());
});
