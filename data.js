/* 資料：訂單欄位、日期與時區、IndexedDB。所有內容只存在這支手機，不會上傳 */
export const SCHEMA = 2;
export const TYPES = { flight: '機票', hotel: '住宿', car: '包車', train: '交通', ticket: '門票', other: '其他' };
export const TEXT = ['title', 'date', 'time', 'endDate', 'endTime', 'code', 'address', 'addressLocal', 'phone', 'cancelBy', 'note'];
export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');

/* ---------- 時區 ---------- */
export const ZONES = {
  '東亞': { 'Asia/Taipei': '台北', 'Asia/Tokyo': '東京', 'Asia/Seoul': '首爾', 'Asia/Hong_Kong': '香港', 'Asia/Macau': '澳門', 'Asia/Shanghai': '上海' },
  '東南亞': { 'Asia/Bangkok': '曼谷', 'Asia/Singapore': '新加坡', 'Asia/Kuala_Lumpur': '吉隆坡', 'Asia/Ho_Chi_Minh': '胡志明市', 'Asia/Manila': '馬尼拉', 'Asia/Jakarta': '雅加達', 'Asia/Makassar': '峇里島', 'Asia/Phnom_Penh': '金邊', 'Asia/Vientiane': '永珍', 'Asia/Yangon': '仰光' },
  '南亞與中東': { 'Asia/Kolkata': '印度', 'Asia/Kathmandu': '加德滿都', 'Asia/Dubai': '杜拜', 'Europe/Istanbul': '伊斯坦堡' },
  '歐洲': { 'Europe/London': '倫敦', 'Europe/Lisbon': '里斯本', 'Europe/Madrid': '西班牙', 'Europe/Paris': '巴黎', 'Europe/Amsterdam': '阿姆斯特丹', 'Europe/Berlin': '德國', 'Europe/Zurich': '瑞士', 'Europe/Rome': '義大利', 'Europe/Prague': '布拉格', 'Europe/Vienna': '維也納', 'Europe/Bratislava': '布拉提斯拉瓦', 'Europe/Budapest': '布達佩斯', 'Europe/Athens': '雅典', 'Europe/Helsinki': '赫爾辛基', 'Atlantic/Reykjavik': '冰島' },
  '美洲': { 'America/New_York': '紐約', 'America/Chicago': '芝加哥', 'America/Denver': '丹佛', 'America/Los_Angeles': '洛杉磯', 'America/Vancouver': '溫哥華', 'America/Toronto': '多倫多', 'Pacific/Honolulu': '夏威夷' },
  '大洋洲': { 'Australia/Sydney': '雪梨', 'Australia/Melbourne': '墨爾本', 'Australia/Brisbane': '布里斯本', 'Australia/Perth': '伯斯', 'Pacific/Auckland': '奧克蘭' }
};
const NAMES = Object.assign({}, ...Object.values(ZONES));
export const phoneZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const zoneName = z => NAMES[z] || (z ? z.split('/').pop().replace(/_/g, ' ') : '');
export function validZone(z) { try { return !!z && !!new Intl.DateTimeFormat('en', { timeZone: z }); } catch { return false; } }

const formats = new Map();
function parts(ms, zone) {
  const z = zone || phoneZone();
  if (!formats.has(z)) formats.set(z, new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const o = {}; for (const p of formats.get(z).formatToParts(ms)) o[p.type] = p.value;
  return o;
}
// 這個時刻在某地是幾月幾日幾點
export function wall(ms, zone) { const p = parts(ms, zone); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; }
const offset = (ms, zone) => { const p = parts(ms, zone); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000; };
// 某地的日期時間換成絕對時刻；zone 空白代表跟著手機所在地
export function instant(date, time, zone) {
  const [y, m, d] = date.split('-').map(Number), [h, i] = (time || '00:00').split(':').map(Number);
  const local = Date.UTC(y, m - 1, d, h, i);
  let t = local - offset(local, zone);
  return local - offset(t, zone);
}
export const zoneOffset = z => { const m = Math.round(offset(Date.now(), z) / 6e4), a = Math.abs(m); return `UTC${m < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`; };
export const todayIn = z => wall(Date.now(), z).date;

/* ---------- 日期文字 ---------- */
const pad = n => String(n).padStart(2, '0');
export const validDate = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}` === s; };
export const validTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const dayDiff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
const D = '〇一二三四五六七八九';
export function han(n) { // 1–99 用國字
  if (n > 99) return String(n);
  const t = Math.floor(n / 10), o = n % 10;
  return n < 10 ? D[n] : `${t > 1 ? D[t] : ''}十${o ? D[o] : ''}`;
}
export function fmtDate(s) {
  const [y, m, d] = s.split('-').map(Number), far = Math.abs(dayDiff(todayIn(''), s)) > 180;
  return `${far ? String(y).replace(/\d/g, c => D[c]) + '年' : ''}${han(m)}月${han(d)}日　週${'日一二三四五六'[new Date(utc(s)).getUTCDay()]}`;
}

/* ---------- 一筆訂單的時間 ---------- */
const H = 36e5;
export const startOf = b => instant(b.date, b.time, b.tz);
const spans = b => !!b.endDate && dayDiff(b.date, b.endDate) > 0 && b.type !== 'flight' && b.type !== 'train' && b.type !== 'car';
export function finishOf(b) {
  const z = b.endTz || b.tz, s = startOf(b);
  if (b.endDate) return b.endTime ? instant(b.endDate, b.endTime, z) : instant(b.endDate, '23:59', z) + 6e4;
  if (b.endTime && b.time) { const e = instant(b.date, b.endTime, z); return e > s ? e : e + 24 * H; }
  if (b.time) return s + (b.type === 'hotel' ? 24 : 2) * H;
  return instant(b.date, '23:59', b.tz) + 6e4;
}
export const byStart = (a, b) => startOf(a) - startOf(b) || (a.time ? 0 : 1) - (b.time ? 0 : 1) || a.title.localeCompare(b.title);
export const isDone = (b, now = Date.now()) => finishOf(b) <= now || (!!b.used && !spans(b));
/* 下一張要用的票。順序：
   即將開始（一小時內，機票三小時內）→ 剛開始還沒用的 → 十二小時內要開始的 → 進行中的住宿或多日票 → 未來最近的 */
export function pickNext(list, now = Date.now()) {
  const open = list.filter(b => !isDone(b, now)).sort(byStart);
  const upcoming = open.filter(b => startOf(b) > now), running = open.filter(b => startOf(b) <= now).reverse();
  const n = upcoming.find(b => !b.used), wait = n ? startOf(n) - now : Infinity;
  if (n && wait <= (n.type === 'flight' ? 3 : 1) * H) return n;
  const fresh = running.find(b => !b.used && (!spans(b) || (b.time ? now - startOf(b) < 8 * H : wall(now, b.tz).date === b.date)));
  if (fresh) return fresh;
  if (wait <= 12 * H) return n;
  return running[0] || n || null;
}
export function pickAfter(list, hero, now = Date.now()) {
  return list.filter(b => b.id !== hero?.id && !b.used && !isDone(b, now) && startOf(b) > now).sort(byStart)[0] || null;
}

/* ---------- 資料庫 ---------- */
// 補齊新欄位。舊資料不猜時區，留空代表跟著手機所在地。remind（分鐘）與 used 供 App 版提醒與已使用標記
export function normalize(x) {
  const b = { ...x };
  for (const k of TEXT) b[k] = b[k] == null ? '' : String(b[k]);
  for (const k of ['tz', 'endTz']) b[k] = validZone(b[k]) ? b[k] : '';
  for (const k of ['time', 'endTime']) if (!validTime(b[k])) b[k] = '';
  for (const k of ['endDate', 'cancelBy']) if (!validDate(b[k])) b[k] = '';
  b.remind = Number.isFinite(b.remind) ? b.remind : 60;
  b.used = Number.isFinite(b.used) ? b.used : 0;
  b.online = b.online === true;
  return b;
}
let dbp;
function db() {
  return dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('travel-tickets', SCHEMA);
    r.onupgradeneeded = e => {
      if (e.oldVersion < 1) {
        r.result.createObjectStore('bookings', { keyPath: 'id' });
        r.result.createObjectStore('files', { keyPath: 'id' }).createIndex('bid', 'bid');
      } else if (e.oldVersion < 2) {
        const c = r.transaction.objectStore('bookings').openCursor();
        c.onsuccess = () => { const k = c.result; if (k) { k.update(normalize(k.value)); k.continue(); } };
      }
    };
    r.onblocked = () => { dbp = null; no(new Error('旅票夾在另一個視窗開著。關掉那個視窗，再打開一次。')); };
    r.onsuccess = () => {
      const d = r.result, drop = () => { dbp = null; };
      d.onclose = drop; d.onversionchange = () => { d.close(); drop(); };
      ok(d);
    };
    r.onerror = () => { dbp = null; no(r.error?.name === 'VersionError' ? new Error('App 已更新，完全關閉後再打開一次。') : r.error); };
  });
}
const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export const getAll = async s => wrap((await db()).transaction(s).objectStore(s).getAll());
export const getOne = async id => wrap((await db()).transaction('bookings').objectStore('bookings').get(id));
export const filesOf = async bid => (await wrap((await db()).transaction('files').objectStore('files').index('bid').getAll(bid))).sort((a, b) => a.order - b.order);
export async function write(fn) {
  const t = (await db()).transaction(['bookings', 'files'], 'readwrite');
  const done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = () => no(t.error); t.onerror = () => no(t.error); });
  fn(t.objectStore('bookings'), t.objectStore('files'));
  await done;
}
export async function saveBooking(b, files) {
  const old = (await filesOf(b.id)).map(f => f.id), keep = new Set(files.map(f => f.id));
  await write((bs, fs) => {
    bs.put(b);
    files.forEach((f, i) => fs.put({ ...f, bid: b.id, order: i }));
    old.filter(id => !keep.has(id)).forEach(id => fs.delete(id));
  });
}
export async function removeBooking(id) {
  const old = await filesOf(id);
  await write((bs, fs) => { bs.delete(id); old.forEach(f => fs.delete(f.id)); });
}
export async function markUsed(id, used) {
  const b = await getOne(id);
  if (b) await write(bs => bs.put({ ...b, used: used ? Date.now() : 0 }));
}
export const dbError = e => e?.name === 'QuotaExceededError' ? '手機空間不足，沒有存進去。清出空間後再存一次。' : `沒有存進去：${e?.message || e}`;

/* ---------- 批次匯入 ---------- */
export const PROMPT = `請讀我接下來提供的訂單確認信或截圖，整理成 JSON 陣列，只輸出 JSON。
每筆欄位：
type：flight、hotel、car、train、ticket、other 其中之一
title：簡短名稱
date、endDate、cancelBy：YYYY-MM-DD
time、endTime：HH:mm，24 小時制，用當地時間
tz：開始地點的時區，IANA 名稱，例如 Asia/Bangkok
endTz：機票抵達地的時區，其他類型留空
code：訂單號
address：英文或中文地址
addressLocal：當地語言地址
phone：含國碼
note：集合地點、行李限制等重要事項
online：QR code 會定時更新才填 true
信裡沒有的欄位留空字串，不要猜。不要包含護照號碼和信用卡號。`;
export function parseImport(text) {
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
    for (const k of ['tz', 'endTz']) if (s(k) && !validZone(s(k))) throw new Error(`${at}的 ${k} 要寫成 Asia/Bangkok 這種時區名稱`);
    if (s('endDate') && s('endDate') < s('date')) throw new Error(`${at}的結束日期早於開始日期`);
    const b = { id: uid(), type: Object.hasOwn(TYPES, s('type')) ? s('type') : 'other', online: x.online === true, updated: Date.now(), tz: s('tz'), endTz: s('endTz') };
    TEXT.forEach(k => { b[k] = s(k); });
    return normalize(b);
  });
}
