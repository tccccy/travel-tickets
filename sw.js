// 改任何檔案後，把版本號加一，手機才會抓到新版
const VERSION = 'v2';
const CACHE = 'tickets-' + VERSION;
const INBOX = 'tickets-inbox';
const SHELL = ['./', 'style.css', 'app.js', 'data.js', 'files.js', 'backup.js', 'manifest.webmanifest',
  'lib/jsqr.js', 'lib/fflate.js', 'lib/pdf.js', 'lib/pdf.worker.js', 'lib/pdf-data.zip',
  'fonts/serif-400-1.woff2', 'fonts/serif-600-1.woff2', 'fonts/serif-400-2.woff2', 'fonts/serif-600-2.woff2', 'fonts/mono-400.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys())
    if (k.startsWith('tickets-') && k !== CACHE && k !== INBOX) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Android：從其他 App「分享」進來的檔案
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const c = await caches.open(INBOX);
      let i = 0;
      for (const f of form.getAll('files')) {
        if (!f || !f.size) continue;
        await c.put('inbox/' + Date.now() + '-' + i++, new Response(f, {
          headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || '分享的檔案') }
        }));
      }
      return Response.redirect('./#/new', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
