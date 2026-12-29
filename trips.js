/* 行程：把票分到各趟旅程與每一天，找出重複和衝突，產生行事曆檔 */
import { L, zh, locale, clock, GAP } from './i18n.js';
import { startOf, finishOf, byStart, fmtDate, dayDiff, wall, TYPES, zoneName, cancelAt, checkinAt, plusMonths } from './data.js';
import { place, citiesIn, CITY } from './places.js';

// 名稱寫成「台北 → 曼谷」時，拆成出發地與目的地
export function route(b) {
  const m = ['flight', 'train'].includes(b.type) && b.title.match(/^\s*(\S{1,8}?)\s*(?:→|➝|➔|—|–|-|－|～|~|至|到|往|飛)\s*(\S{1,8})\s*$/);
  return m ? [m[1], m[2]] : null;
}
export const cityOf = b => b.city || (route(b) ? route(b)[1] : '') && (place(route(b)[1])?.name || route(b)[1]) || citiesIn(`${b.addressLocal} ${b.address} ${b.title}`)[0] || '';
const shift = (d, n) => { const [y, m, x] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, x + n)).toISOString().slice(0, 10); };
const lastDate = b => { const d = b.endDate || wall(finishOf(b) - 1, b.endTz || b.tz).date; return d < b.date ? b.date : d; };

const homeOf = xs => { for (const b of xs) { const r = route(b); if (r) return r[0]; } return ''; };

/* 分行程：使用者指定的優先，其次落在某趟日期內，其餘自動分：
   從家出發就是新的一趟，回到家就結束。沒有交通票可以判斷時，看隔幾天、是不是同一國 */
const land = c => place(c || '')?.country || '';
// 家：第一段的出發地或最後一段的目的地，哪個出現比較多次就是哪個。轉機的城市不會被當成家
function homeCity(xs) {
  const rs = xs.map(route).filter(Boolean).map(r => r.map(c => place(c)?.name || c)); if (!rs.length) return '';
  const n = c => rs.flat().filter(x => x === c).length, a = rs[0][0], z = rs.at(-1)[1]; return n(z) > n(a) ? z : a;
}
export function groupTrips(list, defs, now = Date.now()) {
  const sorted = [...list].sort(byStart), made = new Map(defs.map(d => [d.id, { ...d, def: true, items: [] }])), loose = [];
  for (const b of sorted) {
    const own = made.get(b.trip) || defs.filter(d => d.start && d.end && b.date >= d.start && b.date <= d.end).map(d => made.get(d.id))[0];
    if (own) own.items.push(b); else loose.push(b);
  }
  const home = homeCity(sorted), base = land(home), at = c => place(c)?.name || c;
  const abroad = c => !!base && !!land(c) && land(c) !== base;
  const goes = b => { const r = route(b); if (!r || !home) return ''; const [a, z] = r; return at(a) === home && at(z) !== home || !abroad(a) && !!land(a) && abroad(z) ? 'out' : at(z) === home || abroad(a) && !abroad(z) && !!land(z) ? 'back' : ''; };
  const autos = [];
  loose.forEach((b, i) => {
    const t = autos.at(-1), way = goes(b), gap = t ? dayDiff(t.end, b.date) : 0, here = cityOf(b);
    let join = !!t && gap <= 4;
    if (join || t) {
      if (t.closed) join = gap <= 0 && way !== 'out' && !abroad(here); // 到家當天的接送
      else if (way === 'out') join = !t.out && gap <= 1 && t.items.every(x => !cityOf(x) || at(cityOf(x)) === home || x.date === b.date); // 去機場的接送、當天入住但沒寫時間的飯店
      else if (t.out) { // 出發了還沒回家：後面找得到回程，中間空幾天都算同一趟
        const rest = loose.slice(i), stop = rest.findIndex(x => goes(x) === 'out'), ret = rest.findIndex(x => goes(x) === 'back');
        join = gap <= 4 || abroad(here) && gap <= 14 && t.items.some(x => land(cityOf(x)) === land(here)) || ret >= 0 && (stop < 0 || ret < stop) && dayDiff(t.end, rest[ret].date) <= 60;
      } else join = gap <= 4 && (gap <= 1 || !here || t.items.some(x => land(cityOf(x)) === land(here)));
    }
    let to = t; if (!join) autos.push(to = { id: 'auto-' + b.id, name: '', items: [], end: b.date });
    to.items.push(b); if (lastDate(b) > to.end) to.end = lastDate(b);
    if (way === 'out') to.out = true; if (way === 'back') to.closed = true;
  });
  // 後來才加的票緊接在使用者編輯過的行程前後、又是同一國，就併進去，不另開一趟
  const near = (t, d) => {
    const mine = made.get(d.id).items, ends = [d.end, ...mine.map(lastDate)].sort().at(-1), from = [d.start, ...mine.map(b => b.date)].sort()[0], lands = xs => new Set(xs.map(cityOf).map(land).filter(c => c && c !== base)), there = lands(mine);
    citiesIn(d.cities || '').concat(citiesIn(d.name || '')).forEach(c => land(c) && land(c) !== base && there.add(land(c)));
    if (dayDiff(ends, t.items[0].date) > 1 || dayDiff(t.end, from) > 1 || t.out && mine.some(b => goes(b) === 'out')) return false;
    const here = lands(t.items); return here.size ? [...here].some(c => there.has(c)) : t.items.every(b => goes(b) === 'back') && !mine.some(b => goes(b) === 'back');
  };
  const rest = autos.filter(t => { const d = defs.find(d => d.start && d.end && near(t, d)); if (d) made.get(d.id).items.push(...t.items); return !d; });
  return [...made.values(), ...rest].map(t => describe({ ...t, items: [...t.items].sort(byStart) }, now)).sort((a, b) => a.start.localeCompare(b.start));
}
function describe(t, now) {
  const xs = t.items, dates = [t.def && t.start, ...xs.map(b => b.date)].filter(Boolean), ends = [t.def && t.end, ...xs.map(lastDate)].filter(Boolean);
  const start = dates.sort()[0] || '9999-12-31', end = ends.sort().at(-1) || start;
  const home = homeOf(xs), cities = [];
  const add = c => { if (c && c !== home && place(c)?.name !== place(home || '')?.name && !cities.includes(c)) cities.push(c); };
  citiesIn(t.cities || '').forEach(add); xs.forEach(b => add(cityOf(b)));
  const countries = [...new Set(cities.map(c => CITY.get(c)?.country).filter(Boolean))];
  const name = t.name || (countries.length > 2 ? countries.map(c => L(c)).join(L('、')) : cities.slice(0, 3).map(c => L(c)).join(L('、'))) || (start < '9999' ? (zh ? `${fmtDate(start).split('月')[0]}月的旅程` : new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(start + 'T00:00Z')) + ' trip') : L('新的旅程'));
  const over = xs.length ? xs.every(b => finishOf(b) <= now) && (!t.def || !t.end || t.end < wall(now, '').date) : !!t.end && t.end < wall(now, '').date;
  return { ...t, start, end, cities, countries, name, over, days: daysOf(xs, start, cities) };
}
// 每一天在哪個城市：當天有住宿看住宿，否則看當天最後到的地方，再不然沿用前一天
function daysOf(xs, start) {
  const out = []; let city = '';
  for (const d of [...new Set(xs.map(b => b.date))].sort()) {
    const items = xs.filter(b => b.date === d).sort((a, b) => (a.time ? 0 : 1) - (b.time ? 0 : 1) || byStart(a, b)), stay = xs.find(b => b.type === 'hotel' && b.date <= d && lastDate(b) > d && cityOf(b));
    city = (stay && cityOf(stay)) || items.map(cityOf).filter(Boolean).at(-1) || city;
    out.push({ date: d, n: dayDiff(start, d) + 1, city, country: CITY.get(city)?.country || '', items });
  }
  return out;
}

/* ---------- 重複與衝突 ---------- */
export function conflicts(xs) {
  const out = [], put = (a, b, text) => out.push({ key: [a.id, b.id].sort().join('+') + '|' + text.slice(0, 4), ids: [a.id, b.id], text });
  const s = [...xs].sort(byStart), min = 6e4;
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    const a = s[i], b = s[j];
    if (a.type === b.type && a.date === b.date && a.time === b.time && (a.title === b.title || (a.code && a.code === b.code))) { put(a, b, `${L`重複了：「${a.title}」有兩張，日期和時間相同`}`); continue; }
    if (a.type === 'hotel' && b.type === 'hotel') {
      const from = a.date > b.date ? a.date : b.date, to = [a, b].map(x => x.endDate || shift(x.date, 1)).sort()[0];
      if (from < to) put(a, b, `${L`同一晚訂了兩間：${fmtDate(from).split('　')[0]}有「${a.title}」和「${b.title}」`}`);
      continue;
    }
    if (!a.time || !b.time || a.type === 'hotel' || b.type === 'hotel') continue;
    for (const [f, o] of [[a, b], [b, a]]) {
      if (f.type !== 'flight' || (o.type === 'flight' && f !== a)) continue;
      const dep = startOf(f), arr = f.endTime || f.endDate ? finishOf(f) : 0, t = startOf(o);
      if (t >= dep && arr && t < arr) { put(f, o, `${L`時間撞到：${clock(o.time)}「${o.title}」時還在「${f.title}」飛機上`}`); break; }
      if (arr && t >= arr && t - arr < 45 * min) { put(f, o, `${L`有點趕：「${f.title}」抵達後 ${Math.round((t - arr) / min)} 分鐘就是「${o.title}」`}`); break; }
      if (t < dep && dep - t < 90 * min) { put(f, o, `${L`有點趕：「${o.title}」開始後 ${Math.round((dep - t) / min)} 分鐘「${f.title}」就起飛`}`); break; }
    }
  }
  return out;
}
/* ---------- 出發前檢查 ---------- */
export function gaps(xs, files, now = Date.now()) {
  const has = new Set(files.map(f => f.bid)), out = [];
  for (const b of xs.filter(b => finishOf(b) > now && !b.used)) {
    if (!has.has(b.id)) out.push([b, L('還沒附上原始票券')]);
    if (b.online) out.push([b, L('QR code 會更新，到場請開官方 App')]);
    if (['hotel', 'car', 'rental'].includes(b.type) && !b.address && !b.addressLocal) out.push([b, L('還沒有地址')]);
    if (!b.tz) out.push([b, L('還沒選時區')]);
    if (!b.time && ['flight', 'car', 'rental', 'train', 'event'].includes(b.type)) out.push([b, L('還沒有時間')]);
  }
  return out;
}

/* ---------- 行事曆檔：提醒由手機行事曆發出，不需要網路 ---------- */
// 行事曆多半會同步到雲端，所以不放訂單號、電話和旅伴名字
export function calendar(items, { link = '', passports = [], start = '', end = '' } = {}, now = Date.now()) {
  const z = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const t = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const fold = l => { const o = []; let s = '', n = 0; for (const c of l) { const w = new TextEncoder().encode(c).length; if (n + w > 73) { o.push(s); s = ' '; n = 1; } s += c; n += w; } return [...o, s].join('\r\n'); };
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TripDeck//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'], stamp = z(now);
  let n = 0;
  const ev = (id, s, e, name, where, note, mins, b) => {
    n++;
    const text = [note, b && L('從主畫面打開 TripDeck，出示這張票。'), b && link + '#/b/' + b.id].filter(Boolean).join('\n');
    lines.push('BEGIN:VEVENT', `UID:${id}@travel-tickets`, `DTSTAMP:${stamp}`, `DTSTART:${z(s)}`, `DTEND:${z(e)}`, `SUMMARY:${t(name)}`, ...(where ? [`LOCATION:${t(where)}`] : []), `DESCRIPTION:${t(text)}`,
      ...mins.flatMap(m => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(name)}`, `TRIGGER:-PT${m}M`, 'END:VALARM']), 'END:VEVENT');
  };
  const H = 36e5;
  for (const b of items) {
    if (b.used) continue;
    const where = (b.address || b.addressLocal).replace(/\n/g, ' '), s = startOf(b), zone = b.tz ? `${L`${zoneName(b.tz)}時間`}` : '';
    const span = b.endTime ? finishOf(b) : finishOf(b) - 13 * H; // 沒有結束時間時當作十一點
    if (b.type === 'rental' && b.endDate) {
      const at = b.time ? s : s + 9 * H;
      ev(b.id, at, at + H / 2, `${L`取車　${b.title}`}`, where, zone, [60], b); ev(b.id + '-end', span - H / 2, span, `${L`還車　${b.title}`}`, (b.addressEnd || where).replace(/\n/g, ' '), zone, [180], b);
    } else if (b.type === 'hotel') {
      const at = b.time ? s : s + 15 * H; ev(b.id + '-in', at, at + H / 2, `${L`入住　${b.title}`}`, where, zone, [60], b);
      if (b.endDate) ev(b.id + '-out', span - H / 2, span, `${L`退房　${b.title}`}`, where, b.endTime ? zone : L('訂單沒有退房時間，先以十一點提醒'), [60], b);
    } else {
      const at = b.time ? s : s + 9 * H; ev(b.id, at, Math.max(at + H / 2, Math.min(finishOf(b), at + 24 * H)), `${TYPES[b.type]}　${b.title}`, where, zone, b.type === 'flight' ? [1440, 180] : [60], b);
    }
    const open = checkinAt(b); if (open > now) ev(b.id + '-checkin', open, open + H / 2, `${L`可以線上報到　${b.title}`}`, '', '', [0], b);
    const off = cancelAt(b); if (off - 24 * H > now) ev(b.id + '-cancel', off - 24 * H, off - 23.5 * H, `${L`一天後就不能免費取消　${b.title}`}`, '', '', [0], b);
  }
  const due = end && passports.some(p => p.expiry && p.expiry < plusMonths(end, 6));
  if (due) { const at = Math.max(now + 24 * H, Date.parse(start + 'T09:00:00') - 45 * 24 * H); ev('passport-' + start, at, at + H / 2, L('護照效期不到六個月，先確認能不能入境'), '', '', [0]); }
  lines.push('END:VCALENDAR');
  return { text: lines.map(fold).join('\r\n') + '\r\n', n };
}
// 結束或抵達的時間、時區、差幾天。過夜的車、跨換日線的飛機都用同一套
const SPAN = ['hotel', 'rental'];
export const arrival = b => !SPAN.includes(b.type) && b.endTime && b.time ? { time: b.endTime, zone: zoneName(b.endTz || b.tz), plus: dayDiff(b.date, b.endDate || wall(finishOf(b), b.endTz || b.tz).date) } : null;
