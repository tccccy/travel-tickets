/* 旅票夾：所有資料只存在這支手機的 IndexedDB，不會上傳 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const view = $('#view');

const TYPES = { flight: '機票', hotel: '住宿', car: '包車', train: '交通', ticket: '門票', other: '其他' };
const PATHS = {
  flight: '<path d="M10.5 13.5 3 11l1.5-1.5 7 .5 4.800-4.800c1-1 2.700-1.200 3.200-.700s.300 2.200-.700 3.200L14 12.500l.5 7L13 21z"/>',
  hotel: '<path d="M3 19V6m0 10h18v3m0-3v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11.500" r="1.800"/>',
  car: '<path d="M4 16v-3.500l2-5.500h12l2 5.500V16zM4 12.500h16M6 16v2.500M18 16v2.500"/><path d="M7.500 14.300h.01M16.500 14.300h.01"/>',
  train: '<rect x="6" y="3.500" width="12" height="13" rx="2.500"/><path d="M6 10.500h12M9 13.600h.01M15 13.600h.01M9 16.500 7 20.500M15 16.500l2 4"/>',
  ticket: '<path d="M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v10" />',
  other: '<path d="M6 3.500h8l4 4v13H6zM9 12h6M9 15.500h6"/>',
  today: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.500h16M8 3v4M16 3v4M9 14.500l2 2 4-4"/>',
  all: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  back: '<path d="m14.500 5-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

/* ---------- 資料庫 ---------- */
let dbp;
function db() {
  return dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('travel-tickets', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('bookings', { keyPath: 'id' });
      r.result.createObjectStore('files', { keyPath: 'id' }).createIndex('bid', 'bid');
    };
    r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; ok(r.result); };
    r.onerror = () => { dbp = null; no(r.error); };
  });
}
const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const getAll = async s => wrap((await db()).transaction(s).objectStore(s).getAll());
const getOne = async id => wrap((await db()).transaction('bookings').objectStore('bookings').get(id));
const filesOf = async bid => (await wrap((await db()).transaction('files').objectStore('files').index('bid').getAll(bid))).sort((a, b) => a.order - b.order);
async function write(fn) {
  const t = (await db()).transaction(['bookings', 'files'], 'readwrite');
  const done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = () => no(t.error); t.onerror = () => no(t.error); });
  fn(t.objectStore('bookings'), t.objectStore('files'));
  await done;
}
async function saveBooking(b, files) {
  const old = (await filesOf(b.id)).map(f => f.id);
  const keep = new Set(files.map(f => f.id));
  await write((bs, fs) => {
    bs.put(b);
    files.forEach((f, i) => fs.put({ ...f, bid: b.id, order: i }));
    old.filter(id => !keep.has(id)).forEach(id => fs.delete(id));
  });
}
async function removeBooking(id) {
  const old = await filesOf(id);
  await write((bs, fs) => { bs.delete(id); old.forEach(f => fs.delete(f.id)); });
}
const dbError = e => e?.name === 'QuotaExceededError' ? '手機空間不足，沒有存進去。清出空間後再存一次。' : `沒有存進去：${e?.message || e}`;

/* ---------- 日期（一律用當地時間的文字，不做時區換算） ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dayDiff = (a, b) => { const u = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((u(b) - u(a)) / 864e5); };
const WEEK = '日一二三四五六';
function fmtDate(s) {
  const [y, m, d] = s.split('-').map(Number), t = new Date(y, m - 1, d);
  return `${y === new Date().getFullYear() ? '' : y + '年'}${m}月${d}日 週${WEEK[t.getDay()]}`;
}
const relative = s => { const n = dayDiff(today(), s); return n === 0 ? '今天' : n === 1 ? '明天' : n === -1 ? '昨天' : n > 0 ? `${n} 天後` : `${-n} 天前`; };
const validDate = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const [y, m, d] = s.split('-').map(Number), t = new Date(y, m - 1, d); return iso(t) === s; };
const validTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const byTime = (a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')) || a.title.localeCompare(b.title);
const lastDay = b => b.endDate || b.date;

/* ---------- 附件處理 ---------- */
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
const MAX_PAGES = 20;
async function processFile(file) {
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
function slides(files) {
  const qr = [], full = [];
  for (const f of files) {
    f.qr.forEach((d, i) => qr.push({ qr: true, src: url(`${f.id}q${i}`, d), name: f.name }));
    if (f.type === 'application/pdf') f.pages.forEach((d, i) => full.push({ src: url(`${f.id}p${i}`, d), name: `${f.name} 第 ${i + 1} 頁` }));
    else full.push({ src: url(f.id, f.data, f.type), name: f.name });
  }
  return [...qr, ...full];
}

/* ---------- 小工具 ---------- */
let toastT;
function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function ask(text, yes) {
  const d = $('#confirm'); $('#confirm-text').textContent = text; $('#confirm-yes').textContent = yes;
  return new Promise(ok => {
    let r = false;
    $('#confirm-yes').onclick = () => { r = true; d.close(); };
    $('#confirm-no').onclick = () => d.close();
    d.onclose = () => ok(r);
    d.showModal();
  });
}
async function copy(s, msg = '已複製') {
  try { await navigator.clipboard.writeText(s); toast(msg); } catch { toast('無法複製，請長按文字選取'); }
}
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const go = h => { location.hash = h; };
const back = fallback => { if (history.length > 1 && inApp > 1) history.back(); else location.replace(fallback); };
let inApp = 0;

const installNote = () => isApp ? '' : `<div class="note"><strong>先加到主畫面，再新增訂單</strong><br>${isIOS
  ? '在 Safari 點「分享」，選「加入主畫面」，之後都從主畫面的圖示打開。這裡和主畫面 App 的資料不相通，在這裡新增的訂單，App 裡看不到。'
  : '從瀏覽器選單選「安裝應用程式」或「加到主畫面」，資料比較不會被瀏覽器清掉。'}</div>`;

function flags(b) {
  let h = '';
  if (b.cancelBy) { const n = dayDiff(today(), b.cancelBy); if (n >= 0 && n <= 14) h += `<span class="flag">免費取消到 ${esc(fmtDate(b.cancelBy))}</span>`; }
  if (b.online) h += '<span class="flag">需連網出示</span>';
  return h;
}
function item(b, day) {
  const staying = day && b.endDate && b.date < day;
  const t = staying ? (b.endDate === day ? (b.endTime || '結束') : '進行中') : b.time || '未定';
  const sub = [TYPES[b.type], b.endDate && b.endDate !== b.date ? `到 ${fmtDate(b.endDate)}` : ''].filter(Boolean).join('，');
  return `<li><a class="item" href="#/b/${b.id}"><span class="t num">${esc(t)}</span><span><span class="n">${esc(b.title)}</span><br><span class="soft small">${esc(sub)}</span>${flags(b) ? '<br>' + flags(b) : ''}</span>${icon(b.type)}</a></li>`;
}

/* ---------- 畫面 ---------- */
async function pageToday() {
  const list = (await getAll('bookings')).sort(byTime), d = today(), now = nowTime();
  const live = list.filter(b => b.date <= d && lastDay(b) >= d);
  const hour = `${pad(Math.max(0, new Date().getHours() - 1))}:${now.slice(3)}`;
  // 主票：今天接下來的行程，其次是進行中的住宿，再來是未來最近一筆
  const hero = live.find(b => b.date === d && b.time && b.time >= hour)
    || live.find(b => b.date === d && !b.time)
    || live.find(b => b.endDate && b.endDate >= d)
    || list.find(b => b.date > d) || live.at(-1);
  let h = `<h1>${esc(fmtDate(d))}</h1>${installNote()}`;
  if (!list.length) {
    h += `<div class="empty"><h2>還沒有訂單</h2><p>把飯店確認信、包車 QR code 的截圖或 PDF 放進來，沒有網路也打得開。</p><div class="row"><a class="btn main" href="#/new">新增訂單</a><a class="btn" href="#/import">批次匯入</a></div></div>`;
  } else {
    if (hero) {
      const ss = slides(await filesOf(hero.id)), first = ss[0];
      const stay = hero.date < d;
      h += `<a class="stub" href="#/${first ? 'show' : 'b'}/${hero.id}"><div class="stub-top"><div class="stub-day">${stay ? `${esc(fmtDate(hero.endDate))} ${hero.type === 'hotel' ? '退房' : '結束'}` : `${relative(hero.date)}${hero.date === d ? '' : '，' + esc(fmtDate(hero.date))}`}</div><div class="stub-when num">${esc(stay ? '進行中' : hero.time || '時間未定')}</div><div class="stub-title">${esc(hero.title)}</div>${hero.code ? `<div class="stub-code num">訂單號 ${esc(hero.code)}</div>` : ''}</div>
      <div class="stub-bottom">${first ? `<img src="${first.src}" alt="">` : ''}<div><strong>${first ? '出示憑證' : '查看訂單'}</strong>${hero.online ? '需要連網才能出示' : first ? '點一下放大' : '這筆還沒有附件'}</div></div></a>`;
    } else h += `<div class="empty"><h2>沒有接下來的行程</h2><p>過去的訂單都在「全部」裡。</p></div>`;
    const rest = live.filter(b => b !== hero);
    if (rest.length) h += `<section class="group"><h2>今天的其他訂單</h2><ul>${rest.map(b => item(b, d)).join('')}</ul></section>`;
    const next = list.filter(b => b.date > d && b !== hero).slice(0, 4);
    let cur = '';
    for (const b of next) {
      if (b.date !== cur) { h += `${cur ? '</ul></section>' : ''}<section class="group"><h2>${esc(fmtDate(b.date))}</h2><ul>`; cur = b.date; }
      h += item(b);
    }
    if (cur) h += '</ul></section>';
  }
  view.innerHTML = h;
}

let filter = '';
async function pageAll() {
  const all = (await getAll('bookings')).sort(byTime), d = today();
  if (filter && !all.some(b => b.type === filter)) filter = '';
  const list = all.filter(b => !filter || b.type === filter);
  const groups = xs => { const m = new Map(); xs.forEach(b => m.set(b.date, [...(m.get(b.date) || []), b])); return [...m].map(([k, v]) => `<section class="group"><h2>${esc(fmtDate(k))}</h2><ul>${v.map(b => item(b)).join('')}</ul></section>`).join(''); };
  const now = list.filter(b => lastDay(b) >= d), past = list.filter(b => lastDay(b) < d).reverse();
  view.innerHTML = `<h1>全部訂單</h1>` + (all.length
    ? `<div class="chips"><button data-f="" aria-pressed="${!filter}">全部</button>${Object.entries(TYPES).filter(([k]) => all.some(b => b.type === k)).map(([k, v]) => `<button data-f="${k}" aria-pressed="${filter === k}">${v}</button>`).join('')}</div>${groups(now)}${past.length ? `<details ${now.length ? '' : 'open'} class="group"><summary>已結束的 ${past.length} 筆</summary>${groups(past)}</details>` : ''}`
    : `<div class="empty"><h2>還沒有訂單</h2><p>一筆一筆新增，或把整理好的資料一次匯入。</p><div class="row"><a class="btn main" href="#/new">新增訂單</a><a class="btn" href="#/import">批次匯入</a></div></div>`);
  $$('.chips button').forEach(b => b.onclick = () => { filter = b.dataset.f; pageAll(); });
}

async function pageBooking(id) {
  const b = await getOne(id);
  if (!b) return missing();
  const fs = await filesOf(id), ss = slides(fs);
  const span = (d, t) => `${fmtDate(d)}${t ? ' ' + t : ''}`;
  const f = (k, v, act = '') => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd>${act}</div>` : '';
  const cp = v => `<button data-copy="${esc(v)}">複製</button>`;
  const mapQ = b.addressLocal || b.address;
  view.innerHTML = `<div class="bar"><button id="back">${icon('back')}返回</button><a href="#/edit/${id}">編輯</a></div>
  <h1>${esc(b.title)}</h1><p class="soft">${TYPES[b.type]}</p>${flags(b)}
  ${ss.length ? `<a class="btn main wide" style="margin-top:18px" href="#/show/${id}">出示憑證</a><div class="thumbs">${ss.map((s, i) => `<div><button class="pic" data-i="${i}" aria-label="出示 ${esc(s.name)}"><img src="${s.src}" alt=""></button><small>${s.qr ? 'QR code' : esc(s.name)}</small></div>`).join('')}</div>`
    : `<div class="note">這筆還沒有附件。出發前把憑證截圖或 PDF 加進來。</div>`}
  <dl class="facts" style="margin-top:14px">
  ${f(b.type === 'hotel' ? '入住' : '時間', span(b.date, b.time))}
  ${f(b.type === 'hotel' ? '退房' : '結束', b.endDate ? span(b.endDate, b.endTime) : b.endTime)}
  ${f('訂單號', b.code, b.code ? cp(b.code) : '')}
  ${f('地址', b.address, b.address ? cp(b.address) : '')}
  ${f('當地地址', b.addressLocal, b.addressLocal ? cp(b.addressLocal) : '')}
  ${f('電話', b.phone, b.phone ? `<a class="act" href="tel:${esc(b.phone.replace(/[^\d+*#,]/g, ''))}">撥打</a>` : '')}
  ${f('免費取消', b.cancelBy ? `到 ${fmtDate(b.cancelBy)}` : '')}
  ${f('備註', b.note)}</dl>
  ${mapQ ? `<div class="row" style="margin-top:18px"><a class="btn" href="#/driver/${id}">給司機看</a><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(mapQ)}">開啟地圖</a></div>` : ''}
  <button class="btn danger wide" id="del" style="margin-top:32px">刪除這筆訂單</button>`;
  $('#back').onclick = () => back('#/today');
  $$('[data-copy]').forEach(x => x.onclick = () => copy(x.dataset.copy));
  $$('.pic').forEach(x => x.onclick = () => go(`/show/${id}/${x.dataset.i}`));
  $('#del').onclick = async () => {
    if (!await ask(`刪除「${b.title}」和它的附件？刪除後無法復原。`, '刪除')) return;
    try { await removeBooking(id); toast('已刪除'); location.replace('#/all'); } catch (e) { toast('刪除失敗：' + e.message); }
  };
}
function missing() { view.innerHTML = `<div class="empty"><h2>找不到這筆訂單</h2><p>可能已經刪除。</p><a class="btn" href="#/all">看全部訂單</a></div>`; }

let lock;
async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* 省電模式會拒絕，不影響出示 */ } }
async function pageShow(id, at = 0) {
  const b = await getOne(id);
  if (!b) return missing();
  const ss = slides(await filesOf(id));
  if (!ss.length) return location.replace('#/b/' + id);
  view.innerHTML = `<div class="show"><div class="bar"><button id="back">${icon('x')}關閉</button><span class="num" id="count" style="padding-right:12px"></span></div>
  <div class="rail">${ss.map(s => `<div class="slide ${s.qr ? 'qr' : ''}"><button aria-label="放大或縮小"><img src="${s.src}" alt="${esc(s.name)}"></button></div>`).join('')}</div>
  <footer><strong>${esc(b.title)}</strong>${b.code ? `<div class="code num">${esc(b.code)}</div>` : ''}<div class="small">${b.online ? '這張憑證需要連網更新，請改開原本的 App' : '掃不到時，把螢幕亮度調到最高'}</div></footer></div>`;
  const rail = $('.rail'), n = () => { $('#count').textContent = ss.length > 1 ? `${Math.min(ss.length, Math.round(rail.scrollLeft / rail.clientWidth) + 1)}／${ss.length}` : ''; };
  rail.scrollLeft = rail.clientWidth * Math.min(+at || 0, ss.length - 1);
  rail.onscroll = n; n();
  $$('.slide:not(.qr)').forEach(s => $('button', s).onclick = () => s.classList.toggle('zoom'));
  $('#back').onclick = () => back('#/b/' + id);
  keepAwake();
}
async function pageDriver(id) {
  const b = await getOne(id);
  if (!b) return missing();
  view.innerHTML = `<div class="show"><div class="bar"><button id="back">${icon('x')}關閉</button></div><div class="driver"><div>${esc(b.title)}</div><div class="big">${esc(b.addressLocal || b.address)}</div>${b.addressLocal && b.address ? `<div>${esc(b.address)}</div>` : ''}${b.phone ? `<div class="code num">${esc(b.phone)}</div>` : ''}</div></div>`;
  $('#back').onclick = () => back('#/b/' + id);
  keepAwake();
}

let dirty = false;
async function takeInbox() {
  if (!('caches' in window) || !await caches.has('tickets-inbox')) return [];
  const c = await caches.open('tickets-inbox'), out = [];
  for (const k of await c.keys()) {
    const r = await c.match(k), bl = await r.blob();
    out.push({ key: k, file: new File([bl], decodeURIComponent(r.headers.get('x-name')), { type: r.headers.get('content-type') }) });
  }
  return out;
}
async function pageForm(id) {
  const old = id ? await getOne(id) : null;
  if (id && !old) return missing();
  let files = id ? await filesOf(id) : [];
  const b = old || { type: 'hotel', date: '', title: '' }, v = k => esc(b[k] || '');
  dirty = false;
  view.innerHTML = `<div class="bar"><button id="back">${icon('back')}取消</button></div><h1>${id ? '編輯訂單' : '新增訂單'}</h1>${id ? '' : installNote()}
  <form novalidate>
  <div class="field">憑證截圖或 PDF</div><div class="thumbs" id="th"></div>
  <label class="btn wide pick" style="margin-top:0;font-size:16px;color:var(--ink)"><input type="file" id="file" multiple accept="image/*,application/pdf,.pdf"><span id="pick">選擇照片或檔案</span></label><p class="err" id="ferr" role="alert"></p>
  <label>名稱<input name="title" value="${v('title')}" placeholder="例：機場接送" autocomplete="off"></label><p class="err" id="e-title" role="alert"></p>
  <label>類型<select name="type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${b.type === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <div class="two"><label><span id="l1">日期</span><input type="date" name="date" value="${v('date')}"></label><label>時間<input type="time" name="time" value="${v('time')}"></label></div><p class="err" id="e-date" role="alert"></p>
  <div class="two"><label><span id="l2">結束日期</span><input type="date" name="endDate" value="${v('endDate')}"></label><label>時間<input type="time" name="endTime" value="${v('endTime')}"></label></div><p class="err" id="e-end" role="alert"></p>
  <label>訂單號<input name="code" value="${v('code')}" autocomplete="off" autocapitalize="characters"></label>
  <label>地址<textarea name="address">${v('address')}</textarea></label>
  <label>當地語言地址（給司機看）<textarea name="addressLocal">${v('addressLocal')}</textarea></label>
  <label>電話<input type="tel" name="phone" value="${v('phone')}"></label>
  <label>免費取消期限<input type="date" name="cancelBy" value="${v('cancelBy')}"></label>
  <label>備註<textarea name="note">${v('note')}</textarea></label>
  <label class="check"><input type="checkbox" name="online" ${b.online ? 'checked' : ''}><span>QR code 會定時更新，需要連網才能出示</span></label>
  <button class="btn main wide submit">儲存訂單</button></form>`;
  const form = $('form'), btn = $('.submit');
  const labels = () => { const h = form.type.value === 'hotel'; $('#l1').textContent = h ? '入住日期' : '日期'; $('#l2').textContent = h ? '退房日期' : '結束日期（可不填）'; };
  labels(); form.type.onchange = labels;
  form.addEventListener('input', () => { dirty = true; $$('.err[id^=e-]', form).forEach(x => { x.textContent = ''; }); });
  const draw = () => {
    if (!form.isConnected) return;
    $('#th').innerHTML = files.map((f, i) => { const s = slides([f])[0]; return `<div><button type="button" class="pic" disabled><img src="${s.src}" alt=""></button><button type="button" class="x" data-i="${i}" aria-label="移除 ${esc(f.name)}">${icon('x')}</button><small>${f.qr.length ? `找到 ${f.qr.length} 個 QR` : esc(f.name)}</small></div>`; }).join('');
    $$('#th .x').forEach(x => x.onclick = () => { files.splice(+x.dataset.i, 1); dirty = true; draw(); });
  };
  draw();
  const add = async fl => {
    btn.disabled = true; const errs = [];
    for (const [i, f] of fl.entries()) {
      $('#pick').textContent = `處理中 ${i + 1}／${fl.length}`;
      try {
        const r = await processFile(f); files.push(r); dirty = true; draw();
        if (r.total > MAX_PAGES) errs.push(`${f.name}：只收前 ${MAX_PAGES} 頁，全部共 ${r.total} 頁`);
      } catch (e) { errs.push(`${f.name}：${e.message}`); }
      if (!form.isConnected) return;
    }
    $('#pick').textContent = '選擇照片或檔案'; $('#ferr').textContent = errs.join('\n'); btn.disabled = false;
  };
  $('#file').onchange = e => { const fl = [...e.target.files]; e.target.value = ''; add(fl); };
  $('#back').onclick = async () => { if (dirty && !await ask('放棄還沒儲存的修改？', '放棄')) return; dirty = false; await clearInbox(); back(id ? '#/b/' + id : '#/today'); };
  let inbox = [];
  const clearInbox = async () => { if (inbox.length) { const c = await caches.open('tickets-inbox'); for (const x of inbox) await c.delete(x.key); } };
  form.onsubmit = async e => {
    e.preventDefault();
    const g = k => form[k].value.trim();
    const n = { ...b, id: b.id || uid(), type: g('type'), online: form.online.checked, updated: Date.now() };
    ['title', 'date', 'time', 'endDate', 'endTime', 'code', 'address', 'addressLocal', 'phone', 'cancelBy', 'note'].forEach(k => n[k] = g(k));
    $('#e-title').textContent = n.title ? '' : '填一個認得出來的名稱';
    $('#e-date').textContent = validDate(n.date) ? '' : '選擇日期，才會排進行程';
    $('#e-end').textContent = n.endDate && n.endDate < n.date ? '結束日期不能早於開始日期' : '';
    const bad = $$('.err', form).find(x => x.id.startsWith('e-') && x.textContent);
    if (bad) return bad.scrollIntoView({ block: 'center' });
    btn.disabled = true;
    try {
      await saveBooking(n, files);
      await clearInbox();
      dirty = false; navigator.storage?.persist?.().catch(() => {});
      toast('訂單已儲存');
      if (id) back('#/b/' + id); else location.replace('#/b/' + n.id);
    } catch (x) { btn.disabled = false; toast(dbError(x)); }
  };
  if (!id) { inbox = await takeInbox(); if (inbox.length) add(inbox.map(x => x.file)); }
}

const PROMPT = `請讀我接下來提供的訂單確認信或截圖，整理成 JSON 陣列，只輸出 JSON。
每筆欄位：
type：flight、hotel、car、train、ticket、other 其中之一
title：簡短名稱
date、endDate、cancelBy：YYYY-MM-DD
time、endTime：HH:mm，24 小時制，用當地時間
code：訂單號
address：英文或中文地址
addressLocal：當地語言地址
phone：含國碼
note：集合地點、行李限制等重要事項
online：QR code 會定時更新才填 true
信裡沒有的欄位留空字串，不要猜。不要包含護照號碼和信用卡號。`;
function parseImport(text) {
  const m = text.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
  if (!m) throw new Error('找不到 JSON 內容，確認有貼到開頭的 [ 和結尾的 ]');
  let a; try { a = JSON.parse(m[0]); } catch { throw new Error('JSON 格式不完整，請重新複製整段'); }
  if (!Array.isArray(a)) a = [a];
  return a.map((x, i) => {
    const s = k => x && x[k] != null ? String(x[k]).trim() : '', at = `第 ${i + 1} 筆${s('title') ? `「${s('title')}」` : ''}`;
    if (!s('title')) throw new Error(`${at}沒有名稱 title`);
    if (!validDate(s('date'))) throw new Error(`${at}的日期要寫成 2027-02-04 這種格式`);
    for (const k of ['endDate', 'cancelBy']) if (s(k) && !validDate(s(k))) throw new Error(`${at}的 ${k} 日期格式不對`);
    for (const k of ['time', 'endTime']) if (s(k) && !validTime(s(k))) throw new Error(`${at}的 ${k} 要寫成 14:30 這種格式`);
    if (s('endDate') && s('endDate') < s('date')) throw new Error(`${at}的結束日期早於開始日期`);
    const b = { id: uid(), type: Object.hasOwn(TYPES, s('type')) ? s('type') : 'other', online: x.online === true, updated: Date.now() };
    ['title', 'date', 'time', 'endDate', 'endTime', 'code', 'address', 'addressLocal', 'phone', 'cancelBy', 'note'].forEach(k => b[k] = s(k));
    return b;
  });
}
async function pageImport() {
  view.innerHTML = `<div class="bar"><button id="back">${icon('back')}返回</button></div><h1>批次匯入</h1>${installNote()}
  <section class="gap"><h2>請 Claude 整理訂單</h2><p class="soft">複製指令貼給 Claude，附上確認信或截圖，再把它回覆的 JSON 貼到下面。</p><button class="btn" id="cp">複製指令</button></section>
  <section class="gap"><h2 id="pl">貼上 JSON</h2><textarea class="paste" aria-labelledby="pl" rows="8" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><p class="err" role="alert"></p><button class="btn main wide" id="im" style="margin-top:12px">匯入訂單</button><p class="soft small" style="margin-top:10px">匯入的是文字資料，QR code 和 PDF 要再到每筆訂單裡加入。</p></section>`;
  $('#back').onclick = () => back('#/today');
  $('#cp').onclick = () => copy(PROMPT, '已複製指令');
  $('#im').onclick = async () => {
    try {
      const xs = parseImport($('.paste').value), key = b => [b.title, b.date, b.time, b.code].join('\n');
      const have = new Set((await getAll('bookings')).map(key)), add = xs.filter(b => !have.has(key(b)) && have.add(key(b)));
      await write(bs => add.forEach(b => bs.put(b)));
      navigator.storage?.persist?.().catch(() => {});
      toast(`已匯入 ${add.length} 筆${xs.length > add.length ? `，略過重複的 ${xs.length - add.length} 筆` : ''}`); go('/all');
    } catch (e) { $('.err').textContent = e.name === 'QuotaExceededError' ? dbError(e) : e.message; }
  };
}

/* ---------- 備份 ---------- */
async function makeBackup() {
  const { zip, strToU8 } = await import('./lib/fflate.js');
  const bookings = await getAll('bookings'), files = await getAll('files'), out = {};
  const meta = files.map(f => {
    const put = (n, d) => { out[`files/${f.id}/${n}`] = new Uint8Array(d); };
    put('original', f.data); f.pages.forEach((d, i) => put('page-' + i, d)); f.qr.forEach((d, i) => put('qr-' + i, d));
    const { data, pages, qr, ...rest } = f; return { ...rest, pages: pages.length, qr: qr.length };
  });
  out['data.json'] = strToU8(JSON.stringify({ app: 'travel-tickets', version: 1, bookings, files: meta }));
  const z = await new Promise((ok, no) => zip(out, { level: 0 }, (e, d) => e ? no(e) : ok(d)));
  return new File([z], `travel-tickets-${today()}.zip`, { type: 'application/zip' });
}
async function restore(file) {
  const { unzip, strFromU8 } = await import('./lib/fflate.js');
  const bad = () => new Error('這不是旅票夾的備份檔');
  const buf = new Uint8Array(await file.arrayBuffer());
  const z = await new Promise((ok, no) => unzip(buf, (e, d) => e ? no(bad()) : ok(d)));
  if (!z['data.json']) throw bad();
  let j; try { j = JSON.parse(strFromU8(z['data.json'])); } catch { throw bad(); }
  if (j.app !== 'travel-tickets' || !Array.isArray(j.bookings) || !Array.isArray(j.files)) throw bad();
  const okId = s => /^[a-f0-9]{24}$/.test(s);
  if (!j.bookings.every(b => okId(b.id) && b.title && validDate(b.date) && Object.hasOwn(TYPES, b.type)) || !j.files.every(f => okId(f.id) && okId(f.bid))) throw bad();
  const files = j.files.map(f => {
    const get = n => { const d = z[`files/${f.id}/${n}`]; if (!d) throw new Error('備份檔不完整，沒有還原任何資料'); return d.slice().buffer; };
    return { ...f, data: get('original'), pages: Array.from({ length: f.pages }, (_, i) => get('page-' + i)), qr: Array.from({ length: f.qr }, (_, i) => get('qr-' + i)) };
  });
  const ids = new Set(j.bookings.map(b => b.id)), stale = (await getAll('files')).filter(f => ids.has(f.bid)).map(f => f.id);
  await write((bs, fs) => { stale.forEach(i => fs.delete(i)); j.bookings.forEach(b => bs.put(b)); files.forEach(f => fs.put(f)); });
  urls.forEach(u => URL.revokeObjectURL(u)); urls.clear();
  return j.bookings.length;
}
async function offlineReady() {
  if (!navigator.serviceWorker?.controller) return false;
  for (const k of await caches.keys()) if (/^tickets-v/.test(k) && await (await caches.open(k)).match('./')) return true;
  return false;
}
async function pageSettings() {
  const n = (await getAll('bookings')).length, est = await navigator.storage?.estimate?.().catch(() => null);
  const keep = await navigator.storage?.persisted?.().catch(() => false), ready = await offlineReady();
  view.innerHTML = `<h1>設定</h1>${installNote()}
  <dl class="facts" style="margin-top:14px"><div><dt>離線使用</dt><dd id="off">${ready ? '已準備好，沒有網路也能開' : '還沒準備好，連網後重新打開一次'}</dd></div>
  <div><dt>資料保留</dt><dd>${keep ? '系統不會自動清除' : '系統空間不足時可能清除，請保留備份'}</dd></div>
  <div><dt>已存</dt><dd>${n} 筆訂單${est?.usage ? `，${(est.usage / 1048576).toFixed(1)} MB` : ''}</dd></div></dl>
  <section class="gap"><h2>備份</h2><p class="soft">備份包含所有訂單和附件，沒有加密，只傳給信任的人。旅伴用「還原」就能打開同一份。</p><div class="row"><button class="btn" id="bk" ${n ? '' : 'disabled'}>製作備份</button><label class="btn pick"><input type="file" id="rs" accept=".zip,application/zip"><span>還原備份</span></label></div><p class="err" role="alert"></p></section>
  <section class="gap"><h2>批次匯入</h2><p class="soft">把 Claude 整理好的訂單一次放進來。</p><a class="btn" href="#/import">前往匯入</a></section>
  <section class="gap"><h2>隱私</h2><p class="soft">訂單只存在這支手機，不會上傳。護照號碼和信用卡號請存在手機的密碼管理工具。</p></section>`;
  let made;
  $('#bk').onclick = async e => {
    const bt = e.currentTarget;
    if (made) { // 第二次點擊才分享，iPhone 規定分享必須緊接在點擊之後
      if (isIOS && navigator.canShare?.({ files: [made] })) { try { await navigator.share({ files: [made] }); } catch (x) { if (x.name !== 'AbortError') $('.err').textContent = '分享失敗：' + x.message; } }
      else { const a = document.createElement('a'), u = URL.createObjectURL(made); a.href = u; a.download = made.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
      return;
    }
    bt.disabled = true; bt.textContent = '製作中';
    try { made = await makeBackup(); bt.textContent = '儲存備份檔'; bt.classList.add('main'); } catch (x) { bt.textContent = '製作備份'; $('.err').textContent = '備份失敗：' + x.message; }
    bt.disabled = false;
  };
  $('#rs').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!await ask('還原這份備份？相同的訂單會被備份裡的版本取代，其他訂單保留。', '還原')) return;
    try { const c = await restore(f); toast(`已還原 ${c} 筆訂單`); go('/all'); } catch (x) { $('.err').textContent = x.name === 'QuotaExceededError' ? dbError(x) : x.message; }
  };
}

/* ---------- 路由 ---------- */
const TABS = [['today', '今天'], ['all', '全部'], ['new', '新增', 'add'], ['settings', '設定']];
let current = '';
async function route() {
  const h = location.hash || '#/today';
  if (dirty && h !== current) { // 手勢返回時保護未儲存的內容
    history.pushState(null, '', current);
    if (!await ask('放棄還沒儲存的修改？', '放棄')) return;
    dirty = false; return location.replace(h);
  }
  current = h; inApp++;
  const [, p, id, x] = h.split('/');
  lock?.release?.().catch(() => {}); lock = null;
  const pages = { today: pageToday, all: pageAll, new: () => pageForm(), edit: () => pageForm(id), b: () => pageBooking(id), show: () => pageShow(id, x), driver: () => pageDriver(id), import: pageImport, settings: pageSettings };
  document.body.classList.toggle('plain', !['today', 'all', 'settings'].includes(p));
  $('#tabs').innerHTML = TABS.map(([k, t, ic]) => `<a href="#/${k}" ${p === k ? 'aria-current="page"' : ''}>${icon(ic || k)}${t}</a>`).join('');
  try { await (pages[p] || pageToday)(); }
  catch (e) { view.innerHTML = `<div class="empty"><h2>資料讀不出來</h2><p>${esc(e.message)}</p><p>完全關閉 App 再打開一次。</p></div>`; }
  scrollTo(0, 0); view.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (/^#\/(show|driver)/.test(current)) keepAwake();
  else if (/^#\/today|^$/.test(current)) pageToday();
});
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
  setTimeout(async () => { const el = $('#off'); if (el && await offlineReady()) el.textContent = '已準備好，沒有網路也能開'; }, 800);
}).catch(() => {});
