// 改任何檔案後把版本號加一，手機才會抓到新版。快取名稱都有前綴，不會碰到同帳號的其他網頁
const VERSION = 'v14';
const P = 'travel-tickets-', CACHE = P + 'app-' + VERSION, OCR = P + 'ocr-v1', INBOX = P + 'inbox';
const SHELL = ['./', 'style.css', 'app.js', 'i18n.js', 'data.js', 'files.js', 'backup.js', 'places.js', 'trips.js', 'read.js', 'sources.js', 'intake.js', 'remind.js', 'sos.js', 'lock.js', 'ocr.js', 'icons.js', 'art.js', 'guide.js', 'manifest.webmanifest',
  'lib/jsqr.js', 'lib/fflate.js', 'lib/scan.js', 'lib/scan.wasm', 'lib/pdf.js', 'lib/pdf.worker.js', 'lib/pdf-data.zip',
  'fonts/serif-400-1.woff2', 'fonts/serif-600-1.woff2', 'fonts/serif-400-2.woff2', 'fonts/serif-600-2.woff2', 'fonts/latin-400.woff2', 'fonts/latin-600.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

// 很少變動的大檔（約 11 MB）。手機裡已經有同一份就直接沿用，更新只需要下載程式本身。內容改了要跟著改這裡的指紋（sha256 前 20 碼）
const SAME = {
  "lib/jsqr.js": "bc40c8a15196236b2314",
  "lib/fflate.js": "5b481cfde32ce03ade6f",
  "lib/scan.js": "2ad635e0e59713dc7601",
  "lib/scan.wasm": "98354cd653ca45dd8756",
  "lib/pdf.js": "44ec6f011027ee777913",
  "lib/pdf.worker.js": "bd88805178a26c729db8",
  "lib/pdf-data.zip": "6908c42cb94ab89e26a6",
  "fonts/serif-400-1.woff2": "f87616e1a033c7c96e33",
  "fonts/serif-600-1.woff2": "1b827292fbd73525747b",
  "fonts/serif-400-2.woff2": "e75c6be4559c5723588d",
  "fonts/serif-600-2.woff2": "8e009e762f6a83b8920a",
  "fonts/latin-400.woff2": "f1d9074109486b471ca3",
  "fonts/latin-600.woff2": "377c1cbfd34c72f5dcab",
  "icons/icon-180.png": "d3b0512d9081df7c7b84",
  "icons/icon-192.png": "c485cefef691252d6cc2",
  "icons/icon-512.png": "127b2b0a53f6071ad47c"
};
async function reuse(u) {
  if (!SAME[u]) return null;
  for (const k of (await caches.keys()).filter(k => k.startsWith(P + 'app-'))) {
    const r = await (await caches.open(k)).match(u, { ignoreSearch: true }); if (!r) continue;
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()));
    if ([...d].map(b => b.toString(16).padStart(2, '0')).join('').startsWith(SAME[u])) return r;
  }
  return null;
}

// 全部抓齊才算裝好，少一個檔就整批放棄，繼續用舊版。?v= 讓伺服器給最新的檔
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(SHELL.map(async u => {
    const had = await reuse(u); if (had) return c.put(u, had);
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
