/* 從 PDF、Wallet 票券或貼上的文字讀出日期、時間、訂單號。讀到的只是預填，由使用者確認 */
import { L } from './i18n.js';
import { validDate, validTime, todayIn, TYPES } from './data.js';
import { place, citiesIn } from './places.js';

// 月份字首：英、德、法、義、西
const MON = [['jan', 'gen', 'ene', 'jän'], ['feb', 'fév', 'fev'], ['mar', 'mär', 'mrz'], ['apr', 'avr', 'abr'], ['may', 'mai', 'mag'], ['jun', 'juin', 'giu'], ['jul', 'juil', 'lug'], ['aug', 'aoû', 'aou', 'ago'], ['sep', 'set'], ['oct', 'okt', 'ott'], ['nov'], ['dec', 'dez', 'déc', 'dic']];
const month = s => MON.findIndex(m => m.some(x => s.toLowerCase().startsWith(x))) + 1;
const NAME = `(${[...new Set(MON.flat())].sort((a, b) => b.length - a.length).join('|')})\\p{L}*`;
const p2 = n => String(n).padStart(2, '0');
// us：同樣寫成 04/02/2027，美國是四月二日，歐洲是二月四日
function dates(t, us) {
  const o = [], put = (m, y, mo, d, unsure) => { const s = `${y}-${p2(mo)}-${p2(d)}`; if (validDate(s) && !o.some(x => m.index < x.end && m.index + m[0].length > x.i)) o.push({ i: m.index, end: m.index + m[0].length, v: s, unsure }); };
  for (const m of t.matchAll(/(20\d\d)\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/g)) put(m, m[1], m[2], m[3]);
  for (const m of t.matchAll(new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th|er|º)?\\.?[\\s-]+(?:de\\s+)?${NAME}\\.?,?[\\s-]+(?:de\\s+)?(20\\d\\d)`, 'giu'))) put(m, m[3], month(m[2]), m[1]);
  for (const m of t.matchAll(new RegExp(`(?<!\\p{L})${NAME}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)`, 'giu'))) put(m, m[3], month(m[1]), m[2]);
  for (const m of t.matchAll(/(?<![\d./-])(\d{1,2})([./-])(\d{1,2})\2(20\d\d|\d\d)(?![\d./-])/g)) {
    const y = m[4].length === 2 ? '20' + m[4] : m[4], a = +m[1], b = +m[3];
    if (m[2] === '.' || a > 12) put(m, y, b, a); else if (b > 12) put(m, y, a, b); else put(m, y, us ? a : b, us ? b : a, a !== b);
  }
  return o.sort((a, b) => a.i - b.i);
}
function times(t) {
  const o = [];
  for (const m of t.matchAll(/(上午|下午|晚上|早上|中午)?\s*(?<![\d.:])(\d{1,2})(?:[:：]|h(?=\d\d))(\d{2})(?!\d)\s*(am|pm|a\.m\.|p\.m\.)?/gi)) {
    let h = +m[2]; const pm = /p/i.test(m[4] || '') || /下午|晚上/.test(m[1] || ''), am = /a/i.test(m[4] || '') || /上午|早上/.test(m[1] || '');
    if (pm && h < 12) h += 12; if (am && h === 12) h = 0;
    const v = `${p2(h)}:${m[3]}`; if (validTime(v)) o.push({ i: m.index, end: m.index + m[0].length, v });
  }
  return o;
}
const IN = /入住|check[\s-]?in|出發|起飛|depart|搭車|上車|接送時間|取車|pick[\s-]?up|使用日期|參加日期|活動日期|行程日期|乘車日期|visit date|travel date|event date|service date|valid (?:on|from)|abfahrt|hinfahrt|anreise|abholung|gültig (?:ab|am)|partenza|ritiro|départ|aller|arrivée à l'hôtel|salida|ida\b|recogida|entrada/i;
const OUT = /退房|check[\s-]?out|抵達|到達|arriv|結束|還車|drop[\s-]?off|return (?:date|time|location)|valid (?:until|to)|有效期|ankunft|abreise|rückgabe|gültig bis|riconsegna|restitution|llegada|devolución|scadenza/i;
const SKIP = /訂購日期|下單|訂單日期|付款|列印|開立|booking date|booked on|order date|issued?|payment|purchase|print|rechnungsdatum|buchungsdatum|gebucht|emesso|acquist|émis|achat|emitido|compra|geburt|date of birth|né le|nato/i;
const CANCEL = /免費取消|取消期限|free cancel|cancel (?:before|by)|kostenlos stornier|annulation gratuite|cancellazione gratuita|cancelación gratuita/i;
// 日期前面最近的關鍵字決定它的意思
function role(t, i) {
  const before = t.slice(Math.max(0, i - 48), i); let best = ['', -1];
  for (const [k, re] of [['in', IN], ['out', OUT], ['skip', SKIP], ['cancel', CANCEL]]) for (const m of before.matchAll(new RegExp(re.source, 'gi'))) if (m.index > best[1]) best = [k, m.index];
  return best[0];
}
const KIND = [
  ['rental', /租車|自駕|取車|rental car|car (?:rental|hire)|rent a car|mietwagen|autonoleggio|location de voiture|alquiler de coches|\b(?:hertz|europcar|sixt|avis|enterprise rent|budget rent|alamo)\b/i],
  ['flight', /boarding pass|登機證|航班|\bflight\b|電子機票|e-?ticket receipt|bordkarte|carta d'imbarco|carte d'embarquement|tarjeta de embarque/i],
  ['train', /高鐵|火車|鐵路|車票|新幹線|railway|\btrain\b|巴士|bus ticket|trainline|deutsche bahn|\bbahn\b|online-?ticket|trenitalia|\bitalo\b|frecciarossa|eurostar|\bsncf\b|\btgv\b|\brenfe\b|\bave\b|\böbb\b|railjet|flixbus|flixtrain|\bsbb\b|regiojet|wagen\b|carrozza|voiture \d/i],
  ['car', /接送|包車|private car|transfer|charter/i],
  ['hotel', /check[\s-]?in|入住|訂房|住宿|飯店|酒店|\bhotel|hostel|\bnights?\b|unterkunft|albergo|hôtel/i],
  ['event', /演唱會|球賽|音樂會|音樂劇|ticketmaster|concert|konzert|stadium|stadion|stadio|\bmatch\b|theatre|théâtre|festival|\bopera\b|arena/i],
  ['ticket', /門票|入場|體驗|一日遊|憑證|voucher|admission|museum|musée|museo|getyourguide|tiqets|klook|kkday|\btour\b|eintritt|biglietto|entrada/i]
];
export function guess(text, name = '') {
  const t = String(text || '').normalize('NFKC').replace(/[ \t\u00a0]+/g, ' '), g = {}, low = `${t} ${name}`;
  const us = citiesIn(t).some(c => place(c).country === '美國') || /\bUSD\b|US\$|\b[A-Z]{2} \d{5}\b/.test(t);
  const ds = dates(t, us).map(d => ({ ...d, r: role(t, d.i) })), ts = times(t), now = todayIn('');
  const can = ds.find(d => d.r === 'cancel'); if (can) g.cancelBy = can.v;
  const use = ds.filter(d => !['skip', 'cancel'].includes(d.r)), ahead = use.filter(d => d.v >= now), pool = ahead.length ? ahead : use;
  const a = pool.find(d => d.r === 'in') || pool.find(d => d.r !== 'out'), z = pool.find(d => d.r === 'out' && (!a || d.v >= a.v));
  const near = d => d && ts.find(x => x.i >= d.end && x.i - d.end < 40 && !ds.some(e => e.i >= d.end && e.i < x.i))?.v;
  if (a) { g.date = a.v; g.time = near(a) || ''; }
  if ((a && a.unsure) || (z && z.unsure)) g.unsure = true;
  g.type = (KIND.find(([, re]) => re.test(low)) || ['other'])[0];
  if (z && ['hotel', 'flight', 'rental', 'train'].includes(g.type)) { if (z.v !== g.date) g.endDate = z.v; g.endTime = near(z) || ''; }
  // 車票常只印一次日期，後面接著出發和抵達兩個時間
  if (['train', 'flight'].includes(g.type) && a) {
    const after = ts.filter(x => x.i >= a.end && x.i - a.end < 320);
    if (!g.time && after[0]) g.time = after[0].v;
    if (!g.endTime) { const e = after.find(x => x.v > g.time); if (e) g.endTime = e.v; }
  }
  const c = t.match(/(?:訂單(?:編號|號碼|號)|預訂(?:編號|號碼)|確認(?:號碼|碼)|憑證(?:編號|號碼)|訂位代號|booking (?:id|reference|ref|number|no|code)|confirmation (?:number|code|no)|order (?:id|no|number)|reservation (?:number|code|id)|voucher (?:no|number|code)|ticket (?:no|number|reference)|auftragsnummer|auftrags-?nr|buchungs(?:nummer|code)|reservierungsnummer|pnr|codice (?:biglietto|prenotazione)|r[ée]f[ée]rence(?: (?:du )?dossier)?|dossier|localizador|n[úu]mero de reserva)\.?\s*[:：#]?\s*#?([A-Z0-9][A-Z0-9-]{4,23})\b/i);
  if (c && (/\d/.test(c[1]) || /^[A-Z]{6}$/.test(c[1]))) g.code = c[1];
  const pick = re => t.match(re)?.[1]?.trim();
  if (g.type === 'train') g.service = pick(/\b((?:ICE|IC|EC|ECE|TGV(?: INOUI)?|OUIGO|FR|FA|FB|Frecciarossa|Frecciargento|Frecciabianca|Italo|Intercity|RJX?|Railjet|NJ|Nightjet|AVE|ALVIA|AVLO|Eurostar|ES|RE|RB)\s?\d{2,5})\b/i) || '';
  if (g.type === 'flight') g.service = pick(/\b((?:[A-Z]{2}|[A-Z]\d|\d[A-Z])\s?\d{2,4})\b(?!\s*[:.]\d)/) || '';
  if (['train', 'flight', 'event'].includes(g.type)) {
    g.coach = pick(/(?:車廂|車厢|\bcoach|\bcarriage|\bwagen|\bwg\.|\bcarrozza|\bvoiture|\bcoche)\s*(?:nr\.?|no\.?|n°)?\s*[:.]?\s*(\d{1,2})\b/i) || '';
    g.seat = pick(/(?:座位|座號|\bseats?|\bsitzpl[aä]tze?|\bplatz|\bpl\.|\bpost[oi]|\bplaces?|\bplaza|\basiento)\s*(?:nr\.?|no\.?|n°)?\s*[:.]?\s*([A-Z]?\d{1,3}[A-Z]?)\b/i) || '';
    g.gate = pick(/(?:登機門|入口|\bgate)\s*[:.]?\s*([A-Z]?\d{1,3}[A-Z]?)\b/i) || '';
    g.terminal = pick(/(?:航廈|\bterminal)\s*[:.]?\s*([A-Z]?\d?[A-Z]?)\b/i) || '';
  }
  const m = t.match(/(€|£|US\$|\$|฿|¥|NT\$|\bEUR|\bGBP|\bUSD|\bTHB|\bJPY|\bTWD|\bCHF|\bCZK)\s?(\d{1,3}(?:[.,\s]\d{3})*(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)|(\d{1,3}(?:[.,\s]\d{3})*(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)\s?(€|EUR\b|CHF\b|CZK\b|Kč)/);
  if (m) {
    const n = (m[2] || m[3]).replace(/\s/g, ''), dec = n.match(/[.,](\d{2})$/), whole = (dec ? n.slice(0, -3) : n).replace(/[.,]/g, '');
    g.price = whole + (dec && dec[1] !== '00' ? '.' + dec[1] : ''); g.cur = { '€': 'EUR', '£': 'GBP', 'US$': 'USD', '$': 'USD', '฿': 'THB', '¥': 'JPY', 'NT$': 'TWD', 'Kč': 'CZK' }[m[1] || m[4]] || m[1] || m[4];
  }
  const line = t.split(/\n/).map(s => s.trim()).filter(s => s.length > 2 && s.length < 48);
  if (g.type === 'hotel') g.title = line.find(s => /hotel|resort|hostel|\binn\b|suites|hôtel|albergo|飯店|酒店|旅館|民宿/i.test(s) && !/booking|confirm|訂房|確認|check|voucher|[:：]/i.test(s)) || '';
  if (g.type === 'rental') g.title = (low.match(/\b(hertz|europcar|sixt|avis|enterprise|budget|alamo)\b/i)?.[1] || '').replace(/^./, x => x.toUpperCase());
  const ad = t.match(/(?:地址|address|adresse|indirizzo|dirección)\s*[:：]?\s*([^\n]{8,120})/i); if (ad) g.address = ad[1].trim();
  const cs = citiesIn(`${g.address || ''} ${g.title || ''} ${t.slice(0, 4000)}`);
  if (['flight', 'train'].includes(g.type) && cs.length > 1) { g.title ||= `${L(cs[0])} → ${L(cs[1])}`; g.city = cs[1]; g.tz = place(cs[0]).tz; g.endTz = place(cs[1]).tz; }
  else if (cs[0]) { g.city = cs[0]; g.tz = place(cs[0]).tz; }
  g.title ||= name.replace(/\.[a-z0-9]{2,6}$/i, '').replace(/[_]+/g, ' ').trim() || (g.city ? `${L(g.city)} ${TYPES[g.type]}` : '');
  return g;
}

// 截圖沒有固定格式：挑一行最像票名的
export function heading(text) {
  const xs = String(text).split(/\n/).map(s => s.trim()).filter(s => s.length >= 4 && s.length <= 40 && !/[:：]|\d{4}|訂單|憑證|編號|日期|確認|booking|confirm|voucher|order|date/i.test(s) && (s.match(/[\p{L}]/gu) || []).length >= 4);
  return xs.find(s => /門票|體驗|一日遊|接送|包車|飯店|酒店|hotel|ticket|tour|transfer|museum/i.test(s)) || xs[0] || '';
}

/* ---------- Apple Wallet 票券 ---------- */
const iso = s => { const m = String(s || '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/); return m ? [m[1], m[2]] : null; };
export async function readPass(buf) {
  const { unzipSync, strFromU8 } = await import('./lib/fflate.js');
  let j; try { const z = unzipSync(new Uint8Array(buf), { filter: f => f.name === 'pass.json' && f.size < 2e6 }); j = JSON.parse(strFromU8(z['pass.json']).replace(/^\uFEFF/, '')); } catch { throw new Error(L('這個 Wallet 票券打不開，改用截圖試試')); }
  const kind = ['boardingPass', 'eventTicket', 'storeCard', 'coupon', 'generic'].find(k => j[k]), body = j[kind] || {};
  const fs = ['headerFields', 'primaryFields', 'secondaryFields', 'auxiliaryFields', 'backFields'].flatMap(k => Array.isArray(body[k]) ? body[k] : []);
  const text = fs.map(f => `${f.label || f.key || ''}：${iso(f.value)?.join(' ') || f.value || ''}`).join('\n');
  const g = guess(`${j.description || ''}\n${text}`, j.description || j.organizationName || '');
  const at = iso(j.relevantDate || j.relevantDates?.[0]?.startDate || j.relevantDates?.[0]?.date);
  if (at) [g.date, g.time] = at;
  if (kind === 'boardingPass') {
    g.type = /Air/.test(body.transitType) ? 'flight' : 'train';
    const p = (body.primaryFields || []).slice(0, 2).map(f => { const c = place(`${f.value} ${f.label || ''}`); return { n: L(c?.name) || String(f.label || f.value || ''), tz: c?.tz || '', c: c?.name }; });
    const val = re => { const f = fs.find(f => re.test(`${f.key} ${f.label || ''}`)); return f ? String(f.value) : ''; };
    g.service ||= val(/flight|train|航班|車次/i); g.seat ||= val(/seat|座位/i); g.gate ||= val(/gate|登機門/i); g.terminal ||= val(/terminal|航廈/i); g.coach ||= val(/coach|carriage|car\b|車廂/i);
    if (p.length === 2) { g.title = `${p[0].n} → ${p[1].n}`; g.city = p[1].c || ''; g.tz = p[0].tz; g.endTz = p[1].tz; }
  } else if (kind === 'eventTicket') { g.type = 'ticket'; g.title = String(body.primaryFields?.[0]?.value || j.description || g.title); }
  if (j.locations?.length && !g.address) { const v = fs.find(f => /地點|場地|venue|location/i.test(`${f.label} ${f.key}`)); if (v) g.address = String(v.value); }
  const bars = (Array.isArray(j.barcodes) && j.barcodes.length ? j.barcodes : j.barcode ? [j.barcode] : []).filter(b => b?.message);
  const out = [];
  for (const b of bars.slice(0, 1)) {
    const lib = await import('./lib/barcode.js'), fn = { PKBarcodeFormatQR: 'qrcode', PKBarcodeFormatPDF417: 'pdf417', PKBarcodeFormatAztec: 'azteccode', PKBarcodeFormatCode128: 'code128' }[b.format];
    if (!fn) continue;
    const c = document.createElement('canvas'), wide = ['pdf417', 'code128'].includes(fn);
    lib[fn](c, { bcid: fn, text: String(b.message), scale: wide ? 4 : 10, ...(wide ? { height: 22 } : {}), padding: 6, backgroundcolor: 'FFFFFF', ...(fn === 'pdf417' ? { columns: 6 } : {}) });
    out.push({ wide, data: await (await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error(L('條碼畫不出來'))), 'image/png'))).arrayBuffer() });
  }
  return { hint: g, codes: out, text };
}
