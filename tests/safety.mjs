// node tests/safety.mjs：壞掉或被改過的備份、特製的長文字。全部是編的資料
globalThis.localStorage = { getItem: k => /lang$/.test(k) ? 'zh' : null, setItem() {} };
const { zipSync, strToU8, strFromU8 } = await import('../lib/fflate.js'), { open, read } = await import('../backup.js'), { guess } = await import('../read.js'), { rows } = await import('../intake.js');
let bad = 0; const ok = (c, m, x = '') => { console.log(c ? '✓' : '✗', m, c ? '' : x); if (!c) bad++; };
const id = n => String(n).padStart(24, 'a'), X = '"><img src=x onerror=alert(1)>', one = new Uint8Array([1]);
const pack = (j, files = {}, o = { level: 0 }) => new Blob([zipSync({ 'data.json': strToU8(JSON.stringify({ app: 'travel-tickets', version: 4, bookings: [], files: [], ...j })), ...files }, o)]);
const load = async b => { try { return read(await open(b), strFromU8); } catch (e) { return e.message; } };
const B = { id: id(1), type: 'ticket', title: '測試票', date: '2027-02-05' }, F = { id: id(2), bid: id(1), name: 'a.png', type: 'image/png', pages: 0, qr: 0, codes: [], order: 0 }, P = `files/${id(2)}/`;

let r = await load(pack({ bookings: [{ ...B, time: '09:30', code: 'SAMPLE01', people: [id(3)], used: 1800000000000 }], files: [{ ...F, type: 'application/pdf', pages: 3, kept: [1], qr: 1, codes: [{ wide: true, page: 1 }], total: 3, thumb: true, words: '測試' }] }, { [P + 'original']: one, [P + 'page-1']: one, [P + 'qr-0']: one, [P + 'thumb']: one }));
ok(r.bookings?.[0].time === '09:30' && r.bookings[0].people[0] === id(3) && r.bookings[0].used === 1800000000000 && r.files[0].codes[0].page === 1 && r.files[0].codes[0].wide && r.files[0].pages.length === 3 && !r.files[0].pages[0] && r.files[0].pages[1] && r.files[0].total === 3 && r.files[0].words === '測試', '正常的備份原樣還原', JSON.stringify(r));
r = await load(pack({ bookings: [{ ...B, note: { a: 1 }, trip: X, people: [X, 5], extra: X, used: X, gone: 1e300 }], files: [{ ...F, type: 'text/html', name: 5, codes: X, order: X, words: 7, extra: X }], notes: [{ id: 'insurance', phone: { a: 1 }, name: 5, extra: X }], people: [{ id: id(4), name: '測試', visas: 'x' }, null], trips: [{ id: id(5), name: {}, start: [] }, 3] }, { [P + 'original']: one }));
ok(typeof r === 'object' && !JSON.stringify([r.bookings, r.files.map(({ data, ...f }) => f), r.notes, r.trips, r.people]).includes('onerror') && r.files[0].type === '' && r.files[0].codes.length === 0 && r.files[0].order === 0 && r.files[0].name === '5' && r.notes[0].phone === '' && r.notes[0].name === '5' && r.bookings[0].note === '' && r.bookings[0].gone === 0 && r.trips[0].start === '', '型別不對、多出來的欄位都丟掉', JSON.stringify(r));
for (const [n, f] of [['三千萬頁', { pages: 3e7, kept: [] }], ['負數頁', { pages: -1 }], ['條碼太多', { qr: 1e6 }]]) ok(/太大/.test(await load(pack({ bookings: [B], files: [{ ...F, ...f }] }, { [P + 'original']: one }))), n + '拒收');
for (const [n, b] of [['票的編號不對', { id: X }], ['編號是陣列', { id: [id(1)] }], ['日期是陣列', { date: ['2027-02-05'] }], ['類型不認得', { type: '__proto__' }], ['名稱不是文字', { title: {} }]]) ok(/不是 TripDeck/.test(await load(pack({ bookings: [{ ...B, ...b }] }))), n + '拒收');
ok(/不完整/.test(await load(pack({ bookings: [B], files: [F] }))), '少了原檔就不還原');
ok(/太大/.test(await load(pack({}, { [P + 'original']: new Uint8Array(60e6) }, { level: 9 }))), '壓縮炸彈拒收');
ok(typeof await load(pack({}, { 'x/../../a': one, '__MACOSX/a': one })) === 'object' && Object.keys(await open(pack({}, { 'x/a': one }))).join() === 'data.json', '不認得的檔名不解開');
{ const u = new Uint8Array(await pack({}, { [P + 'original']: new Uint8Array(60e6) }, { level: 9 }).arrayBuffer()), v = new DataView(u.buffer); // 目錄謊報大小
  for (let i = 0; i < u.length - 4; i++) if (v.getUint32(i, true) === 0x02014b50 && v.getUint32(i + 24, true) === 60e6) v.setUint32(i + 24, 1000, true);
  const t = performance.now(), z = await open(new Blob([u])).catch(e => e.message); ok((typeof z === 'string' || z[P + 'original']?.length <= 1000) && performance.now() - t < 1500, '謊報大小也解不出更多', typeof z); }
ok(/不是 TripDeck/.test(await load(new Blob(['hello']))), '不是 zip');

for (const c of ['\n', ' ', '\r', '\u3000', '\t \n', '1', '1 ', '1,', '，', ',(', '(，', '→', 'a →', 'A', 'AB12 ', '地址：', '地址：(((', '2027-', '2027-02-05 ', '12:', '€1 000 ', 'a@', '+1 ', '位', '車次 ', '取消 ', 'x\n', 'via 1\n', 'Address: 1 a, ']) {
  const t = performance.now(); guess(c.repeat(Math.ceil(2e5 / c.length)) + '\u0001', ''); const d = performance.now() - t; ok(d < 1500, `長文字 ${JSON.stringify(c)}`, Math.round(d) + ' ms');
}
{ const t = performance.now(); rows('[' + '{"title":"a"}x'.repeat(30000)); const d = performance.now() - t; ok(d < 3000, '壞掉的長 JSON', Math.round(d) + ' ms'); }
console.log(bad ? `${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
