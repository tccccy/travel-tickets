// node tests/again.mjs：匯入過一次，之後再用 AI 匯入，不會重複。全部是假資料
globalThis.localStorage = { getItem: k => /lang$/.test(k) ? 'zh' : null, setItem() {} };
const { toBooking, matchOld } = await import('../intake.js'), { groupTrips } = await import('../trips.js');
let bad = 0; const ok = (c, m, x = '') => { console.log(c ? '✓' : '✗', m, c ? '' : JSON.stringify(x)); if (!c) bad++; };
const T = o => toBooking(o), F = { type: 'flight', title: '台北 → 曼谷', start: '2027-02-04T09:30+08:00', booking_code: 'PNR001', platform: 'Trip.com', service: 'XX 100' }, H = { type: 'hotel', title: '河畔範例飯店', city: '曼谷', start: '2027-02-04T15:00+07:00', end: '2027-02-08T12:00+07:00', booking_code: 'AG0001', platform: 'Agoda' }, P = { type: 'ticket', title: '大皇宮門票', city: '曼谷', start: '2027-02-05T09:30+07:00', booking_code: 'KL0001', platform: 'Klook' };
// 第一次的樣子、第二次的樣子、應該的結果：same 自動擋掉，ask 問使用者，new 是新的票
const CASES = {
  '一模一樣': [P, P, 'same'], '名稱寫法不同': [P, { ...P, title: '曼谷大皇宮入場券' }, 'same'],
  '平台寫成航空公司': [F, { ...F, platform: '範例航空' }, 'same'], '這次才抓到訂單號': [{ ...P, booking_code: null }, P, 'same'], '這次沒抓到訂單號': [P, { ...P, booking_code: null }, 'same'],
  '沒有訂單號、名稱多幾個字': [{ ...P, booking_code: null }, { ...P, booking_code: null, title: '大皇宮門票（成人）' }, 'same'], '機票寫成英文地名': [{ ...F, booking_code: null }, { ...F, booking_code: null, title: 'Taipei → Bangkok' }, 'same'],
  '訂單號一次抓平台、一次抓航空公司': [F, { ...F, booking_code: 'ABC123', platform: '範例航空' }, 'ask'], '飯店中英文名稱不同、訂單號相同': [H, { ...H, title: 'Riverside Sample Hotel' }, 'same'], '改了時間': [P, { ...P, start: '2027-02-05T13:00+07:00' }, 'ask'],
  '同一天另一張門票': [P, { ...P, title: '範例水族館', start: '2027-02-05T15:00+07:00', booking_code: 'KL0002' }, 'new'], '同平台、同活動買兩筆': [P, { ...P, booking_code: 'KL0002' }, 'new'], '回程': [F, { ...F, title: '曼谷 → 台北', start: '2027-02-08T18:00+07:00', service: 'XX 101' }, 'new'], '換一家飯店': [H, { ...H, title: '海邊範例飯店', start: '2027-02-08T15:00+07:00', end: '2027-02-09', booking_code: 'AG0002' }, 'new']
};
for (const [n, [a, b, want]] of Object.entries(CASES)) { const old = T(a).b, x = matchOld([T(b)], [old])[0], got = x.kind || (x.old ? 'same' : 'new'); ok(got === want, `${n} → ${want}`, got); }
// 來回票同一個訂單號，只先匯入去程：回程不能蓋掉去程
const { readAI, plan, merge } = await import('../intake.js'), ret = { ...F, title: '曼谷 → 台北', start: '2027-02-08T18:00+07:00' };
{ const go = T(F).b, m = matchOld([T(ret), T(F)], [go]); ok(m[0].kind === 'new' && m[1].kind === 'same', '回程是新的，去程認得'); }
// 自己改過的名稱留著，空白的補上，刪過的不會自己跑回來
{ const old = { ...T({ ...P, title: '皇宮（我改的名字）' }).b, note: '自己寫的' }, m = matchOld([T({ ...P, phone: '+66 2 000 0001', notes: 'AI 的備註' })], [old])[0], b = merge(m.b, old, plan(m.b, old)); ok(m.kind === 'same' && b.title === '皇宮（我改的名字）' && b.note === '自己寫的' && b.phone === '+66 2 000 0001', '保留自己改的，只補空白', b); }
ok(matchOld([T(P)], [{ ...T(P).b, gone: 1 }])[0].kind === 'gone', '刪過的票認得出來');
{ const j = x => JSON.stringify({ bookings: x }), r = readAI(j([P, { ...P, booking_code: null, phone: '+66 1' }])), two = readAI(j([{ ...F, seat: '12A' }, { ...F, seat: '12B' }])); ok(r.items.length === 1 && r.twice === 1 && r.items[0].b.phone === '+66 1' && two.items.length === 2, '同一份回覆列兩次會合併，兩個座位不合併', [r, two]); }
{ const all = Array.from({ length: 200 }, (_, i) => ({ ...P, booking_code: 'KL' + (1000 + i), title: '範例門票' + i })), t = performance.now(), m = matchOld(all.map(T), all.map(x => T(x).b)); ok(m.every(x => x.kind === 'same') && performance.now() - t < 3000, '兩百張全部認得', performance.now() - t); }
// 第二次多了新的票，行程不會多一趟
const back = { ...F, title: '曼谷 → 台北', start: '2027-02-08T18:00+07:00' }, trips = (xs, defs = []) => groupTrips(xs.map(x => ({ ...T(x).b, ...(x.trip ? { trip: x.trip } : {}) })), defs, Date.parse('2027-01-01')).map(t => `${t.name} ${t.items.length}`).join();
const D = [{ id: 'd1', name: '曼谷', start: '2027-02-04', end: '2027-02-08', cities: '' }], on = x => ({ ...x, trip: 'd1' });
ok(trips([F, H, back, P]) === '曼谷 4', '旅途中的新票', trips([F, H, back, P]));
ok(trips([on(F), on(H), on(back), P], D) === '曼谷 4', '編輯過的行程、日期內', '');
ok(trips([on(F), on(H), on(back), { ...P, start: '2027-02-09T09:00+07:00' }], D) === '曼谷 4', '編輯過的行程、多留一天', trips([on(F), on(H), on(back), { ...P, start: '2027-02-09T09:00+07:00' }], D));
ok(trips([on(H), F, back, P], [{ ...D[0], start: '2027-02-05', end: '2027-02-07' }]) === '曼谷 4', '編輯過的行程、後來才加機票', trips([on(H), F, back, P], [{ ...D[0], start: '2027-02-05', end: '2027-02-07' }]));
ok(trips([F, { ...H, end: '2027-02-06' }, { ...P, start: '2027-02-14T09:00+07:00' }]) === '曼谷 3', '還沒匯入回程、隔一週的票', trips([F, { ...H, end: '2027-02-06' }, { ...P, start: '2027-02-14T09:00+07:00' }]));
ok(trips([on(F), on(H), on(back), { ...F, title: '台北 → 東京', start: '2027-02-09T09:00+08:00' }], D) === '曼谷 3,東京 1', '隔天另一趟仍然分開', trips([on(F), on(H), on(back), { ...F, title: '台北 → 東京', start: '2027-02-09T09:00+08:00' }], D));
console.log(bad ? `${bad} 項沒過` : '全部通過'); process.exit(bad ? 1 : 0);
