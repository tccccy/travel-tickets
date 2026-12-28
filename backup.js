/* 備份：所有訂單與附件匯出成一個 zip，也能還原 */
import { L } from './i18n.js';
import { getRaw, fileKeys, write, normalize, validDate, TYPES, todayIn, SCHEMA } from './data.js';
import { forgetUrls } from './files.js';

export const cleanPerson = p => ({ id: p.id, name: String(p.name || ''), me: p.me === true, country: String(p.country || ''), expiry: validDate(String(p.expiry || '')) ? p.expiry : '', visas: (Array.isArray(p.visas) ? p.visas : []).slice(0, 12).map(v => ({ country: String(v?.country || ''), until: validDate(String(v?.until || '')) ? v.until : '' })), updated: Number(p.updated) || Date.now() });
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
export async function restore(file) {
  const { unzip, strFromU8 } = await import('./lib/fflate.js');
  const bad = () => new Error(L('這不是 TripDeck 的備份檔'));
  const buf = new Uint8Array(await file.arrayBuffer());
  const z = await new Promise((ok, no) => unzip(buf, (e, d) => e ? no(bad()) : ok(d)));
  if (!z['data.json']) throw bad();
  let j; try { j = JSON.parse(strFromU8(z['data.json'])); } catch { throw bad(); }
  if (j.app !== 'travel-tickets' || !Array.isArray(j.bookings) || !Array.isArray(j.files)) throw bad();
  if (j.version > SCHEMA) throw new Error(L('這份備份來自較新的版本。先更新 TripDeck，再還原。'));
  const okId = s => /^[a-f0-9]{24}$/.test(s);
  if (!j.bookings.every(b => okId(b.id) && b.title && validDate(b.date) && Object.hasOwn(TYPES, b.type)) || !j.files.every(f => okId(f.id) && okId(f.bid))) throw bad();
  const files = j.files.map(f => {
    const get = n => { const d = z[`files/${f.id}/${n}`]; if (!d) throw new Error(L('備份檔不完整，沒有還原任何資料')); return d.slice().buffer; };
    const { kept, ...rest } = f;
    return { ...rest, data: get('original'), thumb: f.thumb ? get('thumb') : null, pages: Array.from({ length: f.pages }, (_, i) => !kept || kept.includes(i) ? get('page-' + i) : null), qr: Array.from({ length: f.qr }, (_, i) => get('qr-' + i)) };
  });
  const mine = new Set(files.map(f => f.id)), stale = [];
  for (const b of j.bookings) stale.push(...(await fileKeys(b.id)).filter(i => !mine.has(i)));
  const people = (Array.isArray(j.people) ? j.people : []).filter(p => okId(p?.id) && p.name).map(cleanPerson), notes = (Array.isArray(j.notes) ? j.notes : []).filter(n => n?.id === 'insurance');
  const trips = (Array.isArray(j.trips) ? j.trips : []).filter(t => okId(t?.id)).map(t => ({ id: t.id, name: String(t.name || ''), cities: String(t.cities || ''), start: validDate(String(t.start)) ? t.start : '', end: validDate(String(t.end)) ? t.end : '' }));
  await write((bs, fs, ts, ps, ns) => { trips.forEach(t => ts.put(t)); people.forEach(p => ps.put(p)); notes.forEach(n => ns.put(n)); stale.forEach(i => fs.delete(i)); j.bookings.forEach(b => bs.put(normalize(b))); files.forEach(f => fs.put(f)); });
  forgetUrls();
  return j.bookings.filter(b => !b.gone).length;
}
