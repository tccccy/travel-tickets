/* 備份：所有訂單與附件匯出成一個 zip，也能還原 */
import { getAll, write, normalize, validDate, TYPES, todayIn, SCHEMA } from './data.js';
import { forgetUrls } from './files.js';

export async function makeBackup() {
  const { zip, strToU8 } = await import('./lib/fflate.js');
  const bookings = await getAll('bookings'), files = await getAll('files'), out = {};
  const meta = files.map(f => {
    const put = (n, d) => { out[`files/${f.id}/${n}`] = new Uint8Array(d); };
    put('original', f.data); f.pages.forEach((d, i) => put('page-' + i, d)); f.qr.forEach((d, i) => put('qr-' + i, d));
    const { data, pages, qr, ...rest } = f; return { ...rest, pages: pages.length, qr: qr.length };
  });
  out['data.json'] = strToU8(JSON.stringify({ app: 'travel-tickets', version: SCHEMA, bookings, files: meta }));
  const z = await new Promise((ok, no) => zip(out, { level: 0 }, (e, d) => e ? no(e) : ok(d)));
  return new File([z], `travel-tickets-${todayIn("")}.zip`, { type: 'application/zip' });
}
export async function restore(file) {
  const { unzip, strFromU8 } = await import('./lib/fflate.js');
  const bad = () => new Error('這不是旅票夾的備份檔');
  const buf = new Uint8Array(await file.arrayBuffer());
  const z = await new Promise((ok, no) => unzip(buf, (e, d) => e ? no(bad()) : ok(d)));
  if (!z['data.json']) throw bad();
  let j; try { j = JSON.parse(strFromU8(z['data.json'])); } catch { throw bad(); }
  if (j.app !== 'travel-tickets' || !Array.isArray(j.bookings) || !Array.isArray(j.files)) throw bad();
  if (j.version > SCHEMA) throw new Error('這份備份來自較新的版本。先更新旅票夾，再還原。');
  const okId = s => /^[a-f0-9]{24}$/.test(s);
  if (!j.bookings.every(b => okId(b.id) && b.title && validDate(b.date) && Object.hasOwn(TYPES, b.type)) || !j.files.every(f => okId(f.id) && okId(f.bid))) throw bad();
  const files = j.files.map(f => {
    const get = n => { const d = z[`files/${f.id}/${n}`]; if (!d) throw new Error('備份檔不完整，沒有還原任何資料'); return d.slice().buffer; };
    return { ...f, data: get('original'), pages: Array.from({ length: f.pages }, (_, i) => get('page-' + i)), qr: Array.from({ length: f.qr }, (_, i) => get('qr-' + i)) };
  });
  const ids = new Set(j.bookings.map(b => b.id)), stale = (await getAll('files')).filter(f => ids.has(f.bid)).map(f => f.id);
  await write((bs, fs) => { stale.forEach(i => fs.delete(i)); j.bookings.forEach(b => bs.put(normalize(b))); files.forEach(f => fs.put(f)); });
  forgetUrls();
  return j.bookings.length;
}
