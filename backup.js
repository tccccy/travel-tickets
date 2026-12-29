/* 備份：所有訂單與附件匯出成一個 zip，也能還原 */
import { L } from './i18n.js';
import { getRaw, fileKeys, write, validDate, TYPES, todayIn, SCHEMA, okId, str, cleanBooking } from './data.js';
import { forgetUrls, PASS } from './files.js';

const list = (x, n) => (Array.isArray(x) ? x : []).filter(v => v && typeof v === 'object').slice(0, n), day = v => typeof v === 'string' && validDate(v) ? v : '', whole = (v, top) => Number.isInteger(v) && v >= 0 && v <= top ? v : -1;
export const cleanPerson = p => ({ id: p.id, name: str(p.name, 200), me: p.me === true, country: str(p.country, 60), expiry: day(p.expiry), visas: list(p.visas, 12).map(v => ({ country: str(v.country, 60), until: day(v.until) })), updated: Number(p.updated) || Date.now() });
export const cleanNote = n => ({ id: 'insurance', name: str(n?.name, 200), phone: str(n?.phone, 60), no: str(n?.no, 100) });
export async function makeBackup() {
  const { zip, strToU8 } = await import('./lib/fflate.js');
  const bookings = await getRaw('bookings'), files = await getRaw('files'), trips = await getRaw('trips'), people = await getRaw('people'), notes = await getRaw('notes'), out = {};
  const meta = files.map(f => {
    const put = (n, d) => { out[`files/${f.id}/${n}`] = new Uint8Array(d); };
    put('original', f.data); f.pages.forEach((d, i) => d && put('page-' + i, d)); f.qr.forEach((d, i) => put('qr-' + i, d)); if (f.thumb) put('thumb', f.thumb);
    const { data, pages, qr, thumb, ...rest } = f; return { ...rest, pages: pages.length, kept: pages.flatMap((d, i) => d ? [i] : []), qr: qr.length, thumb: !!thumb };
  });
  out['data.json'] = strToU8(JSON.stringify({ app: 'travel-tickets', version: SCHEMA, bookings, trips, people, notes, files: meta }));
  const z = await new Promise((ok, no) => zip(out, { level: 0 }, (e, d) => e ? no(e) : ok(d)));
  return new File([z], `TripDeck-${todayIn("")}.zip`, { type: 'application/zip' });
}
/* 還原：備份檔可能壞掉或被改過，所以先看目錄再解壓，每個欄位都重新檢查，全部沒問題才寫進資料庫 */
const MB = 1e6, TOP = { zip: 1500 * MB, all: 1500 * MB, one: 300 * MB, json: 60 * MB, entries: 60000, rows: 5000, pages: 5000, codes: 400 };
const bad = () => new Error(L('這不是 TripDeck 的備份檔')), huge = () => new Error(L('備份檔太大或內容不正常，沒有還原任何資料'));
const NAME = /^(?:data\.json|files\/[a-f0-9]{24}\/(?:original|thumb|(?:page|qr)-\d{1,4}))$/;
export async function open(file) {
  if (file.size > TOP.zip) throw huge();
  const { unzip } = await import('./lib/fflate.js'), buf = new Uint8Array(await file.arrayBuffer()); let sum = 0, n = 0, over = false;
  // 正常的備份沒有壓縮，解開後不會比檔案大很多；差太多就是壓縮炸彈
  const most = Math.min(TOP.all, buf.length * 20 + 20 * MB);
  const filter = f => {
    if (over || ++n > TOP.entries) { over = true; return false; }
    if (!NAME.test(f.name)) return false;
    const size = Math.max(f.size, f.originalSize); sum += size;
    if (size > (f.name === 'data.json' ? TOP.json : TOP.one) || sum > most) { over = true; return false; }
    return true;
  };
  const z = await new Promise((ok, no) => unzip(buf, { filter }, (e, d) => e ? no(over ? huge() : bad()) : ok(d)));
  if (over) throw huge();
  return z;
}
const kind = t => typeof t === 'string' && (t === 'application/pdf' || t === PASS || /^image\/[a-z0-9.+-]{1,40}$/.test(t)) ? t : '';
export function read(z, strFromU8) {
  if (!z['data.json']) throw bad();
  let j; try { j = JSON.parse(strFromU8(z['data.json'])); } catch { throw bad(); }
  if (j?.app !== 'travel-tickets' || !Array.isArray(j.bookings) || !Array.isArray(j.files)) throw bad();
  if (j.version > SCHEMA) throw new Error(L('這份備份來自較新的版本。先更新 TripDeck，再還原。'));
  if (j.bookings.length > TOP.rows || j.files.length > TOP.rows) throw huge();
  if (!j.bookings.every(b => okId(b?.id) && str(b.title, 1) && day(b.date) && typeof b.type === 'string' && Object.hasOwn(TYPES, b.type)) || !j.files.every(f => okId(f?.id) && okId(f.bid))) throw bad();
  const files = j.files.map(f => {
    const get = n => { const d = z[`files/${f.id}/${n}`]; if (!d) throw new Error(L('備份檔不完整，沒有還原任何資料')); return d.slice().buffer; };
    const pages = whole(f.pages ?? 0, TOP.pages), qr = whole(f.qr ?? 0, TOP.codes); if (pages < 0 || qr < 0) throw huge();
    const kept = f.kept === undefined ? null : new Set(Array.isArray(f.kept) ? f.kept : []), total = whole(f.total, 1e5);
    return {
      id: f.id, bid: f.bid, name: str(f.name, 300) || L('附件'), type: kind(f.type), order: whole(f.order, 1e5) < 0 ? 0 : f.order, words: str(f.words, 200000),
      codes: list(f.codes, TOP.codes).map(c => ({ wide: c.wide === true, page: Math.max(0, whole(c.page, TOP.pages)) })), ...(f.wide === true ? { wide: true } : {}), ...(total >= 0 ? { total } : {}),
      data: get('original'), thumb: f.thumb ? get('thumb') : null, pages: Array.from({ length: pages }, (_, i) => !kept || kept.has(i) ? get('page-' + i) : null), qr: Array.from({ length: qr }, (_, i) => get('qr-' + i))
    };
  });
  return {
    files, bookings: j.bookings.map(cleanBooking), people: list(j.people, 500).filter(p => okId(p.id) && str(p.name, 1)).map(cleanPerson), notes: list(j.notes, 50).filter(n => n.id === 'insurance').slice(0, 1).map(cleanNote),
    trips: list(j.trips, 1000).filter(t => okId(t.id)).map(t => ({ id: t.id, name: str(t.name, 200), cities: str(t.cities, 500), start: day(t.start), end: day(t.end) }))
  };
}
export async function restore(file) {
  const { strFromU8 } = await import('./lib/fflate.js'), { bookings, files, trips, people, notes } = read(await open(file), strFromU8);
  const mine = new Set(files.map(f => f.id)), stale = [];
  for (const b of bookings) stale.push(...(await fileKeys(b.id)).filter(i => !mine.has(i)));
  await write((bs, fs, ts, ps, ns) => { trips.forEach(t => ts.put(t)); people.forEach(p => ps.put(p)); notes.forEach(n => ns.put(n)); stale.forEach(i => fs.delete(i)); bookings.forEach(b => bs.put(b)); files.forEach(f => fs.put(f)); });
  forgetUrls();
  return bookings.filter(b => !b.gone).length;
}
