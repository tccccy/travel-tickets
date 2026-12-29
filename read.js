/* 從 PDF、Wallet 票券或貼上的文字讀出日期、時間、訂單號。讀到的只是預填，由使用者確認 */
import { L } from './i18n.js';
import { validDate, validTime, todayIn, TYPES } from './data.js';
import { place, citiesIn } from './places.js';
import { detect, ownLink } from './sources.js';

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
  for (const m of t.matchAll(/(上午|下午|晚上|早上|中午)?\s*(?<![\d.]|\d:)(\d{1,2})(?:[:：]|h(?=\d\d))(\d{2})(?!\d)\s*(am|pm|a\.m\.|p\.m\.)?/gi)) {
    let h = +m[2]; const pm = /p/i.test(m[4] || '') || /下午|晚上/.test(m[1] || ''), am = /a/i.test(m[4] || '') || /上午|早上/.test(m[1] || '');
    if (pm && h < 12) h += 12; if (am && h === 12) h = 0;
    const v = `${p2(h)}:${m[3]}`; if (validTime(v)) o.push({ i: m.index, end: m.index + m[0].length, v });
  }
  return o;
}
const IN = /入住|乗車日|ご利用日|宿泊日|チェックイン|演出日期|活動時間|check[\s-]?in|出發|起飛|depart|搭車|上車|接送時間|取車|pick[\s-]?up|使用日期|參加日期|活動日期|行程日期|乘車日期|visit date|travel date|event date|service date|valid (?:on|from)|abfahrt|hinfahrt|anreise|abholung|gültig (?:ab|am)|partenza|ritiro|départ|aller|arrivée à l'hôtel|salida|ida\b|recogida|entrada/i;
const OUT = /退房|チェックアウト|return\b|check[\s-]?out|抵達|到達|arriv|結束|還車|drop[\s-]?off|return (?:date|time|location)|valid (?:until|to)|有效期|ankunft|abreise|rückgabe|gültig bis|riconsegna|restitution|llegada|devolución|scadenza/i;
const SKIP = /訂購日期|下單|訂單日期|付款|列印|開立|booking date|booked on|order date|issued?|payment|purchase|print|rechnungsdatum|buchungsdatum|gebucht|emesso|acquist|émis|achat|emitido|compra|geburt|date of birth|né le|nato/i;
const CANCEL = /免費取消|キャンセル(?:期限|無料)|取消期限|free cancel|cancel (?:before|by)|kostenlos stornier|annulation gratuite|cancellazione gratuita|cancelación gratuita/i;
// 日期前面最近的關鍵字決定它的意思
function role(t, i, end) {
  if (/^[^\n]{0,24}前(?:可)?(?:免費)?取消/.test(t.slice(end, end + 40))) return 'cancel';
  const before = t.slice(Math.max(0, i - 48), i); let best = ['', -1];
  for (const [k, re] of [['in', IN], ['out', OUT], ['skip', SKIP], ['cancel', CANCEL]]) for (const m of before.matchAll(new RegExp(re.source, 'gi'))) if (m.index > best[1]) best = [k, m.index];
  return best[0];
}
const KIND = [
  ['esim', /\be-?sim\b|SM-DP\+/i],
  ['rental', /租車|自駕|取車|rental car|car (?:rental|hire)|rent a car|mietwagen|autonoleggio|location de voiture|alquiler de coches|\b(?:hertz|europcar|sixt|avis|enterprise rent|budget rent|alamo)\b/i],
  ['flight', /boarding pass|登機證|航班|\bflight\b|電子機票|e-?ticket receipt|bordkarte|carta d'imbarco|carte d'embarquement|tarjeta de embarque/i],
  ['train', /高鐵|火車|鐵路|車票|新幹線|のぞみ|ひかり|こだま|みずほ|さくら\s?\d|特急|railway|\btrain\b|巴士|bus ticket|trainline|deutsche bahn|\bbahn\b|online-?ticket|trenitalia|\bitalo\b|frecciarossa|eurostar|\bsncf\b|\btgv\b|\brenfe\b|\bave\b|\böbb\b|railjet|flixbus|flixtrain|\bsbb\b|regiojet|wagen\b|carrozza|voiture \d/i],
  ['car', /接送|包車|private car|transfer|charter/i],
  ['hotel', /check[\s-]?in|入住|訂房|住宿|飯店|酒店|\bhotel|hostel|\bnights?\b|unterkunft|albergo|hôtel/i],
  ['event', /演唱會|球賽|音樂會|音樂劇|ticketmaster|concert|konzert|stadium|stadion|stadio|\bmatch\b|theatre|théâtre|festival|\bopera\b|arena/i],
  ['ticket', /門票|入場|體驗|一日遊|憑證|voucher|admission|museum|musée|museo|getyourguide|tiqets|klook|kkday|\btour\b|eintritt|biglietto|entrada/i]
];
// 「標籤：內容」。標籤後面可以有括號說明，內容可能在下一行
const after = (t, label, val) => t.matchAll(new RegExp(`(?:${label})(?: (?:${label}))?(?:\\s*\\([^)\\n]{0,24}\\))?\\s*[.:#]*\\s*#?\\s*(${val})`, 'giu'));
const CODE = 'お預かり番号|予約番号|訂單(?:編號|號碼|號)|預訂(?:編號|號碼)|確認(?:編號|號碼|碼)|憑證(?:編號|號碼)|訂位代號|booking (?:id|reference(?: number)?|ref|number|no|code)|confirmation (?:number|code|no)|order(?: (?:id|no|number)|(?= ?#))|itinerary(?: (?:no|number))?|reservation (?:number|code|id)|voucher (?:no|number|code)|ticket (?:no|number|reference)|auftragsnummer|auftrags-?nr|buchungs(?:nummer|code)|reservierungsnummer|pnr|codice (?:biglietto|prenotazione)|r[ée]f[ée]rence(?: (?:du )?dossier)?|dossier|localizador|n[úu]mero de reserva';
const PLACE = '集合地點|集合地|集合場所|上車地點|接送地點|取車地點|活動地點|演出地點|場館地址|(?<!e-?mail )(?<!電子郵件)address|(?<!電子郵件)地址|所在地|住所|meeting point|pick-?up (?:point|location|address)|pick-?up(?= ?:)|venue|地點|場地|adresse|indirizzo|dirección';
const TEL = '(?:緊急)?(?:聯絡|連絡)?電話|手機|電話番号|contact number|phone(?: number)?|\\btel(?:ephone)?|telefono?|téléphone|teléfono';
const WHO = '旅客代表|旅客姓名|乘客姓名|入住旅客|入住人|訂購人|取票人|お名前|lead travell?er|passenger(?: name)?|guest name|name of guest|main guest|traveller name|(?:main )?driver(?: name)?|旅客|姓名';
const HALL = /arena|stadium|\bhall\b|theatre|theater|展演|小巨蛋|巨蛋|體育館|音樂廳|劇院|會館|ドーム|アリーナ/i;
const ROAD = /\b(?:road|rd\.?|street|st\.|avenue|ave\.?|lane|via|viale|piazza|rue|calle|carrer|platz)\b|straße|strasse|[路街巷]\S{0,6}\d|\d+\s?號/iu;
// 不可能是票名的行
const NOISE = /確認|預訂|訂單|訂房|訂位|憑證|電子機票|登機證|予約|感謝|您好|親愛|入住|退房|旅客|人數|票價|票種|金額|付款|取消|攜帶|搭乘|座位|車廂|車次|confirm|thank|hello|^hi\b|dear|reservation|reference|itinerary|voucher|check[\s-]?(?:in|out)|\bguests?\b|\badults?\b|\bpassengers?\b|\btickets?\b$|\bPIN\b|address|phone|\btel\b|total|payment|free cancel|departure|arrival|boarding|section|\bseat\b|\brow\b|iccid|sm-dp|activation|https?:|@/i;
const BAD_NAME = /^(?:img|image|photo|scan|document|doc|voucher|e-?ticket|ticket|screenshot|screen shot|download|file|booking|confirmation|untitled|截圖|螢幕|貼上|未命名|附件)|\d{4}/i;
export function guess(text, name = '') {
  // 太長的截掉，連續的空白、數字和逗號縮短：下面的規則遇到特製的長字串會跑很久
  const t = String(text || '').slice(0, 100000).normalize('NFKC').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/\d{41,}/g, x => x.slice(0, 40)).replace(/([,、(])\1{3,}/g, '$1'), g = {}, src = detect(t);
  const us = citiesIn(t).some(c => place(c).country === '美國') || /\bUSD\b|US\$|\b[A-Z]{2} \d{5}\b/.test(t);
  const ds = dates(t, us).map(d => ({ ...d, r: role(t, d.i, d.end) })), ts = times(t), now = todayIn('');
  const pick = re => t.match(re)?.[1]?.trim() || '';
  const near = d => d && ts.find(x => x.i >= d.end && x.i - d.end < 40 && !ds.some(e => e.i >= d.end && e.i < x.i))?.v;
  if (src) g.source = src.name;
  const can = ds.find(d => d.r === 'cancel'); if (can) { g.cancelBy = can.v; const c = near(can); if (c) g.cancelTime = c; }
  const canEnd = can && ts.find(x => x.i >= can.end && x.i - can.end < 40);
  const use = ds.filter(d => !['skip', 'cancel'].includes(d.r)), ahead = use.filter(d => d.v >= now), pool = ahead.length ? ahead : use;
  const a = pool.find(d => d.r === 'in') || pool.find(d => d.r !== 'out'), z = pool.find(d => d.r === 'out' && (!a || d.v >= a.v));
  if (a) { g.date = a.v; g.time = near(a) || ''; }
  if ((a && a.unsure) || (z && z.unsure)) g.unsure = true;
  // 票種：平台固定賣一種的直接用，其他看內容
  const seen = KIND.filter(([, re]) => re.test(t)).map(([k]) => k);
  g.type = seen[0] === 'esim' ? 'esim' : src?.type === 'ticket' && seen.includes('car') ? 'car' : src?.type || (src?.live || src?.name === 'Expedia' ? seen.find(k => k !== 'flight' && !(k === 'hotel' && !/check[\s-]?in|入住/i.test(t))) : seen[0]) || KIND.find(([, re]) => re.test(name))?.[0] || 'other';
  if (g.type === 'esim' && !a) delete g.time;
  if (z && ['hotel', 'flight', 'rental', 'train'].includes(g.type)) { if (z.v !== g.date) g.endDate = z.v; g.endTime = near(z) || ''; }
  if (['train', 'flight'].includes(g.type)) {
    // 登機時間不是起飛時間
    const dep = ts.find(x => /(?:\bdep(?:arture|\.)?|起飛|出發|\bstd)\s*[:.]?\s*$/i.test(t.slice(Math.max(0, x.i - 16), x.i + 1).trimEnd()));
    if (g.type === 'flight' && dep) g.time = dep.v;
    // 車票常只印一次日期，後面接著出發和抵達兩個時間
    if (a) { const rest = ts.filter(x => x !== canEnd && x.i >= a.end && x.i - a.end < 320); if (!g.time && rest[0]) g.time = rest[0].v; if (!g.endTime) { const e = rest.find(x => x.v > g.time); if (e) g.endTime = e.v; } }
  } else if (a && !g.time && ['ticket', 'event', 'car'].includes(g.type)) {
    const m = [...after(t, '時間|開演|集合時間|start time|time|開演時間', '\\d{1,2}:\\d{2}')][0]; if (m) g.time = ts.find(x => x.i >= m.index && x.i < m.index + m[0].length)?.v || '';
  }
  // 只印月日、沒有年份的（登機證常見）不猜年份，告訴使用者讀到什麼
  if (!g.date) { const m = t.match(new RegExp(`(?<![\\p{L}\\d])(\\d{1,2}\\s?${NAME}|\\d{1,2}月\\d{1,2}日)(?!\\s*\\d{4})`, 'iu')); if (m) g.noYear = m[1]; }

  for (const m of after(t, CODE, '[A-Z0-9][A-Z0-9./-]{3,23}')) { const c = m[1].replace(/[./-]+$/, ''); if (c.length >= 4 && ((/\d/.test(c) && !/^\d{4}-\d\d-\d\d$/.test(c)) || /^[A-Z]{6}$/.test(c))) { g.code = c; break; } }
  if (g.type === 'train') g.service = pick(/((?:のぞみ|ひかり|こだま|みずほ|さくら|つばめ)\s*\d{1,3})\s*号/) || pick(/車次\s*:?\s*(\d{2,4})\b/) || pick(/\b((?:ICE|IC|EC|ECE|TGV(?: INOUI)?|OUIGO|FR|FA|FB|Frecciarossa|Frecciargento|Frecciabianca|Italo|Intercity|RJX?|Railjet|NJ|Nightjet|AVE|ALVIA|AVLO|Eurostar|ES|RE|RB)\s?\d{2,5})\b/i) || pick(/\btrain\s*(?:no\.?|number)?\s*#?\s*(\d{1,5})\b/i);
  if (g.type === 'flight') g.service = pick(/\b((?:[A-Z]{2}|[A-Z]\d|\d[A-Z])\s?\d{2,4})\b(?!\s*[:.]\d)/);
  if (['train', 'flight', 'event'].includes(g.type)) {
    g.coach = pick(/(\d{1,2})号車/) || pick(/(?:車廂|車厢|\bcoach|\bcarriage|\bwagen|\bwg\.|\bcarrozza|\bvoiture|\bcoche)\s*(?:nr\.?|no\.?|n°)?\s*[:.]?\s*(\d{1,2})\b/i);
    g.seat = pick(/(\d{1,2}番\s?[A-E])席/).replace(/番\s?/, '') || pick(/(?:座位|座號|\bseats?|\bsitzpl[aä]tze?|\bplatz|\bpl\.|\bpost[oi]|\bplaces?|\bplaza|\basiento)\s*(?:nr\.?|no\.?|n°)?\s*[:.]?\s*([A-Z]?\d{1,3}[A-Z]?)\b/i);
    g.gate = pick(/(?:登機門|入口|\bgate)\s*[:.]?\s*([A-Z]?\d{1,3}[A-Z]?)\b/i);
    g.terminal = pick(/(?:航廈|\bterminal)\s*[:.]?\s*([A-Z]?\d[A-Z]?)\b/i);
  }
  const m = t.match(/(€|£|US\$|NT\$|\$|฿|¥|\bEUR|\bGBP|\bUSD|\bTHB|\bJPY|\bTWD|\bCHF|\bCZK)\s?(\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)|(\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)\s?(€|EUR\b|CHF\b|CZK\b|Kč)/);
  if (m) {
    const n = (m[2] || m[3]).replace(/\s/g, ''), dec = n.match(/[.,](\d{2})$/), whole = (dec ? n.slice(0, -3) : n).replace(/[.,]/g, '');
    g.price = whole + (dec && dec[1] !== '00' ? '.' + dec[1] : ''); g.cur = { '€': 'EUR', '£': 'GBP', 'US$': 'USD', '$': 'USD', '฿': 'THB', '¥': 'JPY', 'NT$': 'TWD', 'Kč': 'CZK' }[m[1] || m[4]] || m[1] || m[4];
  }

  // 票名：有標籤用標籤，沒有就找最像的一行。找不到留空
  const lines = t.split('\n').map(s => s.trim()).filter(Boolean), solid = s => (s.match(/\p{L}/gu) || []).length >= 3;
  const label = s => { const i = s.indexOf(':'); return i > 0 && i < 24 && !citiesIn(s.slice(0, i)).length; };
  const cand = lines.filter(s => s.length >= 4 && s.length <= 80 && solid(s) && !NOISE.test(s) && !label(s) && !dates(s, us).length && !times(s).length && !(src && s.replace(src.re, '').replace(/[^\p{L}\d]/gu, '').length < 3) && !/^\d+\s/.test(s) && !/^[A-Z]+\/[A-Z ]+$/.test(s));
  if (!['flight', 'train', 'rental'].includes(g.type)) {
    g.title = pick(/(?:商品名稱|活動名稱|節目名稱|演出名稱|住宿名稱|飯店名稱|行程名稱|方案名稱|product|activity(?: name)?|event name|property(?: name)?|hotel name|tour name|package)\s*:\s*([^\n]{3,80})/i);
    const want = { hotel: /hotel|resort|hostel|\binn\b|suites|loft|apartment|house|villa|hôtel|albergo|飯店|酒店|旅館|民宿|ホテル|旅館/i, car: /包車|接送|transfer|private|charter/i, esim: /e-?sim/i }[g.type] || /門票|體驗|一日遊|半日遊|導覽|票券|ticket|tour|museum|cruise|演唱會|音樂會|band|concert/i;
    const pool = cand.filter(s => !ROAD.test(s) && !HALL.test(s));
    g.title ||= pool.find(s => want.test(s)) || (['event', 'ticket', 'hotel'].includes(g.type) && src ? pool[0] : '') || '';
  }
  if (g.type === 'rental') g.title = (pick(/\b(hertz|europcar|sixt|avis|enterprise|budget|alamo|rentalcars)\b/i) || '').toLowerCase().replace(/^./, x => x.toUpperCase());

  // 地址：標籤後面那段，切掉混在同一行的日期
  const cut = s => { const d = dates(s, us)[0]; let v = d ? s.slice(0, d.i) : s, n = v.length; while (n && /[\s,，、(]/.test(v[n - 1])) n--; return v.slice(0, n).trim(); };
  if (g.type !== 'esim') for (const m of after(t, PLACE, '[^\\n]{3,140}')) { const v = cut(m[1]); if (v.length >= 3 && !/^[\d\s:./-]+$/.test(v) && !v.includes('@')) { g.address = v; break; } }
  if (!g.address && !['flight', 'train', 'esim'].includes(g.type)) g.address = lines.find(s => s !== g.title && s.length < 120 && !label(s) && !NOISE.test(s) && (g.type === 'event' ? HALL.test(s) : /\d/.test(s) && ROAD.test(s))) || '';

  const num = '\\+?\\(?\\d[\\d ().-]{5,20}\\d'; const tel = [...after(t, TEL, num)].map(m => m[1]).find(v => v.replace(/\D/g, '').length >= 7) || pick(/(?<![\w+])(\+\d{1,3}[ ()-]?\d[\d ().-]{5,16}\d)(?![\w])/);
  if (tel) g.phone = tel.trim();
  const heads = [...t.matchAll(/(?:成人|大人|兒童|小孩|嬰兒|長者|旅客人數|人數)\s*:?\s*(?:成人|大人)?\s*[x×*]?\s*\d{1,2}(?:\s*[位名人])?|(?<![\dA-Z-])\d{1,2} ?(?:位(?:成人|旅客|兒童|大人)?|名(?=[\s,、]|$)|adults?|child(?:ren)?|infants?|guests?|passengers?|travell?ers?|people|tickets?|erwachsene|kinder|adulti|bambini|adultes?|enfants?|adultos?)(?!\p{L})|number of adults\s*:?\s*\d{1,2}/giu)].map(m => m[0].replace(/\s+/g, ' ').replace(/^(?:旅客人數|人數)\s*:?\s*/, '').trim());
  if (heads.length) g.party = [...new Set(heads)].slice(0, 4).join('、');
  for (const m of after(t, WHO, "\\p{L}[\\p{L} /.'-]{2,40}")) { const v = m[1].trim(); if (!NOISE.test(v) && !/^(?:s|phone|info)\b/i.test(v)) { g.guest = v; break; } }
  g.guest ||= pick(/^([A-Z]{2,}\/[A-Z]{2,}(?: [A-Z]+)*)$/m);
  if (/實名|(?:攜帶|出示|備妥|核對)[^\n]{0,16}(?:護照|身分證|證件)|(?:護照|身分證|證件)[^\n]{0,12}(?:正本|核對|查驗|入場)|(?:bring|present|show|carry|valid|original)[^\n]{0,24}(?:passport|photo id|\bid\b)|passport[^\n]{0,24}(?:required|must)|lichtbildausweis|documento d'identità/i.test(t)) g.idcheck = true;
  if (/動態(?:\s?QR|條碼|二維碼)|每\s?\d+\s?秒(?:更新|刷新)|截圖(?:無效|不得|恕不|不可)|不接受截圖|screenshots?[^\n]{0,24}(?:not|invalid|won't)|safetix|barcode (?:refreshes|changes)/i.test(t)) g.online = true;
  g.link = ownLink(String(text || ''), src);

  const cs = citiesIn(`${g.address || ''} ${g.title || ''} ${t.slice(0, 4000)}`);
  if (['flight', 'train'].includes(g.type)) {
    // 「A 09:00 → B 11:00」直接取兩端；不然用文字裡依序出現的兩個城市
    const r = t.match(/(?:^|\n)\s*([^\n→\d:]{2,24}?)\s*(?:\d{1,2}:\d{2})?\s*(?:→|->|⇒|➝|▶)\s*(?:\d{1,2}:\d{2}\s*)?([^\n→\d:]{2,24}?)\s*(?=\d|\n|$)/), ends = r ? [r[1], r[2]].map(s => ({ n: place(s)?.name, s: s.trim() })) : cs.length > 1 ? cs.slice(0, 2).map(n => ({ n, s: n })) : null;
    if (ends && (ends[0].n || ends[1].n)) { g.title = ends.map(e => e.n ? L(e.n) : e.s).join(' → '); g.city = ends[1].n || ''; g.tz = place(ends[0].n || '')?.tz || ''; g.endTz = place(ends[1].n || '')?.tz || g.tz; }
    else if (cs[0]) g.tz = place(cs[0]).tz;
  } else if (cs[0]) { g.city = cs[0]; g.tz = place(cs[0]).tz; }
  const file = name.replace(/\.[a-z0-9]{2,6}$/i, '').replace(/[_]+/g, ' ').trim();
  if (!g.title && file.length >= 4 && !BAD_NAME.test(file)) g.title = file; // 使用者自己取的檔名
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
  if (kind === 'boardingPass') g.guest ||= String(fs.find(f => /passenger|name|旅客|乘客/i.test(`${f.key} ${f.label || ''}`))?.value || '');
  g.source ||= String(j.organizationName || '').slice(0, 60);
  return { hint: g, text };
}
