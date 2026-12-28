// 改任何檔案後把版本號加一，手機才會抓到新版。快取名稱都有前綴，不會碰到同帳號的其他網頁
const VERSION = 'v9';
const P = 'travel-tickets-', CACHE = P + 'app-' + VERSION, OCR = P + 'ocr-v1', INBOX = P + 'inbox';
const SHELL = ['./', 'style.css', 'app.js', 'i18n.js', 'data.js', 'files.js', 'backup.js', 'places.js', 'trips.js', 'read.js', 'remind.js', 'sos.js', 'lock.js', 'ocr.js', 'icons.js', 'art.js', 'guide.js', 'manifest.webmanifest',
  'lib/jsqr.js', 'lib/fflate.js', 'lib/barcode.js', 'lib/scan.js', 'lib/scan.wasm', 'lib/pdf.js', 'lib/pdf.worker.js', 'lib/pdf-data.zip',
  'fonts/serif-400-1.woff2', 'fonts/serif-600-1.woff2', 'fonts/serif-400-2.woff2', 'fonts/serif-600-2.woff2', 'fonts/mono-400.woff2',
  'icons/paper.svg', 'icons/paper-dark.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

// 全部抓齊才算裝好，少一個檔就整批放棄，繼續用舊版。?v= 讓伺服器給最新的檔
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(SHELL.map(async u => {
    const r = await fetch(new Request(u + '?v=' + VERSION, { cache: 'reload' }));
    if (!r.ok) throw new Error(u + ' ' + r.status);
    await c.put(u, r);
  }));
  // 第 3 版以前的頁面不會通知換版，由這裡直接接手
  if ((await caches.keys()).some(k => /^tickets-v\d+$/.test(k))) await self.skipWaiting();
})()));

// 新版先等著，頁面說可以才換，畫面不會一半新一半舊
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) {
    if (k === 'tickets-inbox') { const from = await caches.open(k), to = await caches.open(INBOX); for (const r of await from.keys()) await to.put(r, await from.match(r)); await caches.delete(k); }
    else if (/^tickets-v\d+$/.test(k) || (k.startsWith(P) && ![CACHE, OCR, INBOX].includes(k))) await caches.delete(k);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Android：從其他 App「分享」進來的檔案
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const c = await caches.open(INBOX), said = ['title', 'text', 'url'].map(k => form.get(k)).filter(x => typeof x === 'string' && x).join('\n');
      if (said) await c.put('inbox/text', new Response(said, { headers: { 'content-type': 'text/plain; charset=utf-8', 'x-name': 'text' } }));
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
    const key = e.request.mode === 'navigate' ? './' : e.request;
    for (const n of [CACHE, OCR]) if (await caches.has(n)) { const hit = await (await caches.open(n)).match(key, { ignoreSearch: true }); if (hit) return hit; }
    return fetch(e.request);
  })());
});
