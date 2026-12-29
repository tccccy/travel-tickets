/* 附件：讀圖片與 PDF、找出 QR code、展開成可出示的畫面 */
import { L } from './i18n.js';
import { uid, write, getFile } from './data.js';
import { guess, heading, readPass } from './read.js';

const toBlob = (c, type = 'image/png') => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error(L('圖片太大，無法處理'))), type));
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// 條碼掃描：QR、Aztec（歐洲火車票常見）、PDF417（登機證）、Data Matrix、一維碼
let scanner;
function scan() {
  return scanner ||= import('./lib/scan.js').then(async m => {
    m.prepareZXingModule({ overrides: { locateFile: () => 'lib/scan.wasm' }, fireImmediately: false });
    return m.readBarcodes;
  }).catch(e => { scanner = null; throw e; });
}
const OPT = { tryHarder: true, tryRotate: true, tryInvert: false, tryDownscale: true, maxNumberOfSymbols: 12, formats: ['QRCode', 'MicroQRCode', 'Aztec', 'PDF417', 'DataMatrix', 'Code128', 'Code39', 'ITF', 'EAN13'] };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
// 從原圖裁出條碼；裁完要能再掃出一模一樣的內容才採用
async function findCodes(src, w, h) {
  let read; try { read = await scan(); } catch { return (await findWithJsQR(src, w, h)).map(data => ({ data, wide: false })); }
  const k = Math.min(1, 2400 / Math.max(w, h)), c = canvas(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
  let hits; try { hits = await read(g.getImageData(0, 0, c.width, c.height), OPT); } catch { c.width = c.height = 0; return (await findWithJsQR(src, w, h)).map(data => ({ data, wide: false })); }
  const out = [];
  for (const x of hits.filter(x => x.isValid !== false && x.bytes?.length)) {
    if (out.some(o => same(o.bytes, x.bytes))) continue;
    const P = Object.values(x.position), xs = P.map(p => p.x), ys = P.map(p => p.y), line = /Code|ITF|EAN/.test(x.format) && !/QR/.test(x.format);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0, bh = Math.max(Math.max(...ys) - y0, line ? bw * .2 : 1), m = Math.max(bw, bh) * .06;
    const scale = Math.max(1, Math.min(8, Math.ceil(720 * k / Math.max(bw, bh)))), W = (bw + m * 2) / k, H = (bh + m * 2) / k;
    const q = canvas(Math.round(W * scale), Math.round(H * scale)), qg = q.getContext('2d', { willReadFrequently: true });
    qg.fillStyle = '#fff'; qg.fillRect(0, 0, q.width, q.height); qg.imageSmoothingEnabled = false;
    qg.drawImage(src, (x0 - m) / k, (y0 - m) / k, W, H, 0, 0, q.width, q.height);
    const again = await read(qg.getImageData(0, 0, q.width, q.height), OPT).catch(() => []);
    if (again.some(a => a.bytes && same(a.bytes, x.bytes))) out.push({ bytes: x.bytes, wide: bw > bh * 1.6 || bh > bw * 1.6, data: await (await toBlob(q)).arrayBuffer() });
    q.width = q.height = 0;
  }
  c.width = c.height = 0;
  return out.slice(0, 8);
}
// 找出圖裡的 QR，從原圖裁切放大；裁切後要能再次掃出同樣內容才採用
async function findWithJsQR(src, w, h) {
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
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error(L('這張圖片的格式打不開，改存成 JPG 或 PNG 再試'))); };
    im.src = u;
  });
}
let pdfLib;
async function pdf() {
  return pdfLib ||= (async () => {
    const [lib, { unzipSync }, zip] = await Promise.all([import('./lib/pdf.js'), import('./lib/fflate.js'), fetch('lib/pdf-data.zip').then(r => { if (!r.ok) throw new Error(L('PDF 元件沒有載入')); return r.arrayBuffer(); })]);
    lib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.js';
    const data = unzipSync(new Uint8Array(zip));
    const need = n => { if (!data[n]) throw new Error('missing ' + n); return data[n].slice(); };
    class CMaps { async fetch({ name }) { return { cMapData: need(`cmaps/${name}.bcmap`), isCompressed: true }; } }
    class Fonts { async fetch({ filename }) { return need('standard_fonts/' + filename); } }
    return buf => lib.getDocument({ data: buf, CMapReaderFactory: CMaps, StandardFontDataFactory: Fonts, useWorkerFetch: false, isEvalSupported: false });
  })().catch(e => { pdfLib = null; throw e; });
}
/* 儲存原則：原檔一個位元都不改；另外只存一張小縮圖，和有條碼那一頁的清楚畫面。
   其他頁要看的時候再從原檔畫出來。 */
export const MAX_FILE = 50e6, MAX_PDF = 500, MAX_PIXELS = 120e6; // 再大就會把手機的記憶體吃光
export const MAX_PAGES = 20; // 掃條碼和讀文字的頁數上限，原檔不受限
const THUMB = 420;
async function thumbOf(src, w, h) {
  const k = Math.min(1, THUMB / Math.max(w, h)), c = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
  const d = await (await toBlob(c, 'image/jpeg')).arrayBuffer(); c.width = c.height = 0; return d;
}
async function draw(doc, i) {
  const p = await doc.getPage(i), v = p.getViewport({ scale: 1 }), vp = p.getViewport({ scale: Math.min(3, 2200 / Math.max(v.width, v.height)) }), c = canvas(Math.ceil(vp.width), Math.ceil(vp.height));
  await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  return { p, c };
}
export async function renderPage(f, i) {
  const task = (await pdf())(f.data.slice(0));
  try { const { c } = await draw(await task.promise, i + 1), d = await (await toBlob(c)).arrayBuffer(); c.width = c.height = 0; return d; } finally { task.destroy(); }
}
// ocr：沒有文字可讀的截圖才會呼叫，傳入圖片，回傳文字
export async function processFile(file, ocr) {
  if (file.size > MAX_FILE) throw new Error(L('檔案超過 50 MB，改用截圖或拆成小一點的檔案'));
  const type = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : '');
  const f = { id: uid(), name: file.name || L('附件'), type, data: await file.arrayBuffer(), pages: [], qr: [], codes: [], thumb: null, words: '' };
  const zip = new Uint8Array(f.data.slice(0, 2)), isZip = zip[0] === 80 && zip[1] === 75;
  if (/\.pkpass$/i.test(f.name) || type === 'application/vnd.apple.pkpass' || isZip) {
    const p = await readPass(f.data);
    f.type = PASS; f.words = p.text || ''; f.hint = p.hint;
    return f;
  }
  if (type === 'application/pdf') {
    const open = await pdf(), task = open(f.data.slice(0));
    try {
      let doc;
      try { doc = await task.promise; } catch (e) { throw new Error(e?.name === 'PasswordException' ? L('這個 PDF 有密碼，先解除密碼或改用截圖') : L('這個 PDF 打不開，改用截圖試試')); }
      if (doc.numPages > MAX_PDF) throw new Error(L('PDF 超過 500 頁，先把票券那幾頁另存成一份'));
      f.total = doc.numPages; f.pages = Array(doc.numPages).fill(null); let first = null;
      for (let i = 1; i <= Math.min(doc.numPages, MAX_PAGES); i++) {
        const { p, c } = await draw(doc, i);
        f.words += (await p.getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n';
        const codes = await findCodes(c, c.width, c.height);
        for (const x of codes) { f.qr.push(x.data); f.codes.push({ wide: x.wide, page: i - 1 }); }
        if (codes.length) f.pages[i - 1] = await (await toBlob(c)).arrayBuffer();
        if (codes.length && f.codes[0].page === i - 1) f.thumb = await thumbOf(c, c.width, c.height);
        if (i === 1) { first = f.thumb || await thumbOf(c, c.width, c.height); if (!codes.length) f.pages[0] = await (await toBlob(c)).arrayBuffer(); }
        c.width = c.height = 0;
      }
      if (f.qr.length && f.codes[0].page > 0) f.pages[0] = null; // 條碼在後面幾頁，第一頁要看再畫
      f.thumb ||= first;
      f.words = f.words.slice(0, 200000);
      if (f.words.trim().length > 20) f.hint = guess(f.words, f.name);
    } finally { task.destroy(); }
  } else {
    const { im, done } = await loadImage(new Blob([f.data], { type }));
    try {
      if (im.naturalWidth * im.naturalHeight > MAX_PIXELS) throw new Error(L('圖片太大，無法處理'));
      for (const x of await findCodes(im, im.naturalWidth, im.naturalHeight)) { f.qr.push(x.data); f.codes.push({ wide: x.wide, page: 0 }); }
      f.thumb = await thumbOf(im, im.naturalWidth, im.naturalHeight);
      if (ocr) { f.words = await ocr(im, im.naturalWidth, im.naturalHeight).catch(() => ''); if (f.words.trim().length > 12) { f.hint = guess(f.words, heading(f.words)); f.ocr = true; } }
    } finally { done(); }
  }
  return f;
}
// 舊版把 PDF 每頁都存成大圖。補上縮圖，刪掉能從原檔重畫的頁；不確定條碼在哪頁的就不動
export async function slim(id) {
  const f = await getFile(id); if (!f || f.thumb || f.type === PASS) return false;
  const pdfy = f.type === 'application/pdf', main = f.codes?.[0]?.page ?? 0, src = pdfy ? f.pages[main] || f.pages[0] : f.data;
  if (!src) return false;
  const { im, done } = await loadImage(new Blob([src], { type: pdfy ? 'image/png' : f.type })); let thumb;
  try { thumb = await thumbOf(im, im.naturalWidth, im.naturalHeight); } finally { done(); }
  let pages = f.pages;
  if (pdfy && (!f.qr.length || f.codes?.length)) { const keep = new Set(f.codes?.length ? f.codes.map(c => c.page) : [0]); pages = Array.from({ length: Math.max(f.total || 0, pages.length) }, (_, i) => keep.has(i) ? pages[i] || null : null); }
  await write((bs, fs) => { const g = fs.get(id); g.onsuccess = () => { if (g.result) fs.put({ ...g.result, thumb, pages }); }; });
  return true;
}
export const sizeOf = f => ({ original: f.data?.byteLength || 0, extra: [...(f.pages || []), ...(f.qr || []), f.thumb].reduce((n, d) => n + (d?.byteLength || 0), 0) });
const urls = new Map();
function url(key, data, type = 'image/png') {
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([data], { type })));
  return urls.get(key);
}
// 每個附件展開成可出示的畫面：官方原檔在前；從原檔裁出來放大的條碼在後
// Wallet 票券裡只有條碼內容、沒有圖，這裡不重畫，一律用錢包打開官方那張。舊版存過的重畫條碼也不再顯示
export const PASS = 'application/vnd.apple.pkpass';
export function slides(files) {
  const full = [], code = [];
  for (const f of files) {
    const page = f.codes?.[0]?.page ?? 0;
    if (f.type === 'application/pdf') f.pages.forEach((d, i) => full.push({ key: `${f.id}p${i}`, src: d ? url(`${f.id}p${i}`, d) : '', load: d ? null : async () => url(`${f.id}p${i}`, await renderPage(f, i)), thumb: (f.qr.length ? i === page : i === 0) ? thumb(f) : '', name: `${L`${f.name} 第 ${i + 1} 頁`}`, main: f.qr.length ? i === page : i === 0 }));
    else if (f.type !== PASS) full.push({ src: url(f.id, f.data, f.type), thumb: thumb(f), name: f.name, main: true });
    if (f.type !== PASS) f.qr.forEach((d, i) => code.push({ code: true, wide: f.codes?.[i]?.wide ?? f.wide, src: url(`${f.id}q${i}`, d), thumb: url(`${f.id}q${i}`, d), name: f.name }));
  }
  return [...full, ...code];
}
export const thumb = f => f.thumb ? url(f.id + 't', f.thumb, 'image/jpeg') : f.type === PASS ? '' : f.type === 'application/pdf' ? (f.pages.find(Boolean) ? url(`${f.id}p${f.pages.findIndex(Boolean)}`, f.pages.find(Boolean)) : '') : url(f.id, f.data, f.type);
export function forgetUrls() { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); }
