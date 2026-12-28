/* 截圖文字辨識：Tesseract 在手機上跑，圖片不會離開手機。檔案約 8 MB，另外放一個快取 */
export const OCR_CACHE = 'travel-tickets-ocr-v1';
const FILES = ['tesseract.js', 'worker.js', 'tesseract-core-simd-lstm.js', 'tesseract-core-simd-lstm.wasm', 'eng.traineddata.gz', 'chi_tra.traineddata.gz'].map(f => 'ocr/' + f);
export async function ocrReady() {
  if (!('caches' in window) || !await caches.has(OCR_CACHE)) return false;
  const c = await caches.open(OCR_CACHE);
  for (const f of FILES) if (!await c.match(f)) return false;
  return true;
}
let getting;
export function getOcr() {
  return getting ||= (async () => {
    const c = await caches.open(OCR_CACHE);
    for (const f of FILES) if (!await c.match(f)) await c.add(new Request(f, { cache: 'reload' }));
  })().finally(() => { getting = null; });
}
const at = f => new URL('ocr/' + f, document.baseURI).href;
// 中文字之間多出來的空格拿掉，日期和訂單號才認得出來
export const tidy = s => s.replace(/(?<=[\u3400-\u9fff：，。、（）「」]) +(?=[\u3400-\u9fff：，。、（）「」])/g, '').replace(/[|｜]/g, ' ');
export async function readImage(im, w, h) {
  const T = (await import('./ocr/tesseract.js')).default;
  const k = Math.min(3, Math.max(.2, 1800 / w)), c = document.createElement('canvas'); let H = Math.min(h, Math.round(9000 / k));
  c.width = Math.round(w * k); c.height = Math.round(H * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.filter = 'grayscale(1)'; g.drawImage(im, 0, 0, w, H, 0, 0, c.width, c.height);
  const worker = await T.createWorker(['eng', 'chi_tra'], 1, { workerPath: at('worker.js'), corePath: at('tesseract-core-simd-lstm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none', gzip: true });
  try {
    await worker.setParameters({ preserve_interword_spaces: '1' });
    const slow = new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 9e4));
    return tidy((await Promise.race([worker.recognize(c), slow])).data.text);
  } finally { worker.terminate(); c.width = c.height = 0; }
}
