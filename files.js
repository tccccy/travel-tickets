/* 附件：讀圖片與 PDF、找出 QR code、展開成可出示的畫面 */
import { uid } from './data.js';

const toBlob = (c, type = 'image/png') => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('圖片太大，無法處理')), type));
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// 找出圖裡的 QR，從原圖裁切放大；裁切後要能再次掃出同樣內容才採用
async function findQR(src, w, h) {
  const out = [];
  const max = 1600, k = Math.min(1, max / Math.max(w, h));
  const c = canvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
  // 一張圖有多個 QR 時，整張掃會互相干擾，所以再分區掃：整張、左右與上下各半、九宮格
  const areas = [[0, 0, 1, 1], [0, 0, .5, 1], [.5, 0, .5, 1], [0, 0, 1, .5], [0, .5, 1, .5]];
  for (const y of [0, .3, .6]) for (const x of [0, .3, .6]) areas.push([x, y, .4, .4]);
  let tries = 0;
  while (areas.length && tries++ < 40 && out.length < 8) {
    const [ax, ay, aw, ah] = areas[0], ox = Math.floor(ax * c.width), oy = Math.floor(ay * c.height), W = Math.floor(aw * c.width), H = Math.floor(ah * c.height);
    const hit = W > 20 && H > 20 && window.jsQR(g.getImageData(ox, oy, W, H).data, W, H);
    if (!hit) { areas.shift(); if (tries % 4 === 0) await new Promise(r => setTimeout(r)); continue; }
    const L = hit.location, ps = [L.topLeftCorner, L.topRightCorner, L.bottomLeftCorner, L.bottomRightCorner];
    const xs = ps.map(p => p.x + ox), ys = ps.map(p => p.y + oy);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0, bh = Math.max(...ys) - y0;
    if (!(bw > 8 && bh > 8)) { areas.shift(); continue; }
    const m = Math.max(bw, bh) * .05;
    if (hit.data) {
      const side = Math.max(bw, bh) + m * 2, scale = Math.max(1, Math.min(8, Math.ceil(720 * k / side)));
      const sw = side / k, q = canvas(Math.round(sw * scale), Math.round(sw * scale)), qg = q.getContext('2d', { willReadFrequently: true });
      qg.fillStyle = '#fff'; qg.fillRect(0, 0, q.width, q.height); qg.imageSmoothingEnabled = false;
      const quiet = q.width * .06;
      qg.drawImage(src, (x0 + bw / 2 - side / 2) / k, (y0 + bh / 2 - side / 2) / k, sw, sw, quiet, quiet, q.width - quiet * 2, q.height - quiet * 2);
      const again = window.jsQR(qg.getImageData(0, 0, q.width, q.height).data, q.width, q.height);
      if (again?.data === hit.data && !out.some(o => o.text === hit.data))
        out.push({ text: hit.data, data: await (await toBlob(q)).arrayBuffer() });
      q.width = q.height = 0;
    }
    g.fillStyle = '#fff'; g.fillRect(x0 - m, y0 - m, bw + m * 2, bh + m * 2);
  }
  c.width = c.height = 0;
  return out.map(o => o.data);
}
function loadImage(blob) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(blob), im = new Image();
    im.onload = () => ok({ im, done: () => URL.revokeObjectURL(u) });
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('這張圖片的格式打不開，改存成 JPG 或 PNG 再試')); };
    im.src = u;
  });
}
let pdfLib;
async function pdf() {
  return pdfLib ||= (async () => {
    const [lib, { unzipSync }, zip] = await Promise.all([import('./lib/pdf.js'), import('./lib/fflate.js'), fetch('lib/pdf-data.zip').then(r => { if (!r.ok) throw new Error('PDF 元件沒有載入'); return r.arrayBuffer(); })]);
    lib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.js';
    const data = unzipSync(new Uint8Array(zip));
    const need = n => { if (!data[n]) throw new Error('missing ' + n); return data[n].slice(); };
    class CMaps { async fetch({ name }) { return { cMapData: need(`cmaps/${name}.bcmap`), isCompressed: true }; } }
    class Fonts { async fetch({ filename }) { return need('standard_fonts/' + filename); } }
    return buf => lib.getDocument({ data: buf, CMapReaderFactory: CMaps, StandardFontDataFactory: Fonts, useWorkerFetch: false, isEvalSupported: false });
  })().catch(e => { pdfLib = null; throw e; });
}
export const MAX_PAGES = 20;
export async function processFile(file) {
  const type = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : '');
  const f = { id: uid(), name: file.name || '附件', type, data: await file.arrayBuffer(), pages: [], qr: [] };
  if (type === 'application/pdf') {
    const open = await pdf(), task = open(f.data.slice(0));
    try {
      let doc;
      try { doc = await task.promise; } catch (e) { throw new Error(e?.name === 'PasswordException' ? '這個 PDF 有密碼，先解除密碼或改用截圖' : '這個 PDF 打不開，改用截圖試試'); }
      f.total = doc.numPages;
      for (let i = 1; i <= Math.min(doc.numPages, MAX_PAGES); i++) {
        const p = await doc.getPage(i), v = p.getViewport({ scale: 1 });
        const vp = p.getViewport({ scale: Math.min(3, 2200 / Math.max(v.width, v.height)) });
        const c = canvas(Math.ceil(vp.width), Math.ceil(vp.height));
        await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        f.pages.push(await (await toBlob(c)).arrayBuffer());
        f.qr.push(...await findQR(c, c.width, c.height));
        c.width = c.height = 0;
      }
    } finally { task.destroy(); }
  } else {
    const { im, done } = await loadImage(new Blob([f.data], { type }));
    try { f.qr = await findQR(im, im.naturalWidth, im.naturalHeight); } finally { done(); }
  }
  return f;
}
const urls = new Map();
function url(key, data, type = 'image/png') {
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([data], { type })));
  return urls.get(key);
}
// 每個附件展開成可出示的畫面：QR 在前，原圖在後
export function slides(files) {
  const qr = [], full = [];
  for (const f of files) {
    f.qr.forEach((d, i) => qr.push({ qr: true, src: url(`${f.id}q${i}`, d), name: f.name }));
    if (f.type === 'application/pdf') f.pages.forEach((d, i) => full.push({ src: url(`${f.id}p${i}`, d), name: `${f.name} 第 ${i + 1} 頁` }));
    else full.push({ src: url(f.id, f.data, f.type), name: f.name });
  }
  return [...qr, ...full];
}
export function forgetUrls() { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); }
