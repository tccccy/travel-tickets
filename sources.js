/* 訂票平台：先認出是哪一家，再用那一家的寫法讀欄位。
   type：這家固定賣什麼，沒寫就看內容。live：有些票會定時更新或只能在官方 App 出示，只提醒，不下定論。
   加新平台就在這裡加一行，並在 tests/samples.js 補一份假資料 */
const S = [
  ['Klook', /klook|客路/i, 'https://www.klook.com/', { live: 1 }],
  ['KKday', /kkday/i, 'https://www.kkday.com/', { live: 1 }],
  ['Trip.com', /\btrip\.com\b|携程|攜程/i, 'https://www.trip.com/'],
  ['GetYourGuide', /getyourguide/i, 'https://www.getyourguide.com/', { type: 'ticket' }],
  ['Viator', /\bviator\b/i, 'https://www.viator.com/', { type: 'ticket' }],
  ['Booking.com', /\bbooking\.com\b/i, 'https://www.booking.com/', { type: 'hotel' }],
  ['Agoda', /\bagoda\b/i, 'https://www.agoda.com/', { type: 'hotel' }],
  ['Airbnb', /\bairbnb\b/i, 'https://www.airbnb.com/', { type: 'hotel' }],
  ['Hotels.com', /\bhotels\.com\b/i, 'https://www.hotels.com/', { type: 'hotel' }],
  ['Expedia', /\bexpedia\b/i, 'https://www.expedia.com/'],
  ['台灣高鐵', /台灣高鐵|臺灣高鐵|T[\s-]?Express|\bT-?EX\b|thsrc/i, 'https://www.thsrc.com.tw/', { type: 'train', live: 1 }],
  ['SmartEX', /smart\s?ex\b|スマートEX|EX予約|エクスプレス予約/i, 'https://smart-ex.jp/', { type: 'train', live: 1 }],
  ['JR 西日本', /JR西日本|JR-?West|e5489|westjr/i, 'https://www.westjr.co.jp/', { type: 'train' }],
  ['Trainline', /trainline/i, 'https://www.thetrainline.com/', { type: 'train' }],
  ['德鐵 DB', /deutsche bahn|bahn\.de|db navigator/i, 'https://www.bahn.de/', { type: 'train' }],
  ['Trenitalia', /trenitalia/i, 'https://www.trenitalia.com/', { type: 'train' }],
  ['Eurostar', /\beurostar\b/i, 'https://www.eurostar.com/', { type: 'train' }],
  ['12Go', /\b12go\b/i, 'https://12go.asia/', { type: 'train' }],
  ['Ticketmaster', /ticketmaster/i, 'https://www.ticketmaster.com/', { type: 'event', live: 1 }],
  ['KKTIX', /kktix/i, 'https://kktix.com/', { type: 'event', live: 1 }],
  ['拓元', /拓元|tixcraft/i, 'https://tixcraft.com/', { type: 'event', live: 1 }],
  ['Airalo', /\bairalo\b/i, 'https://www.airalo.com/', { type: 'esim' }],
  ['Rentalcars', /rentalcars/i, 'https://www.rentalcars.com/', { type: 'rental' }],
  ['Hertz', /\bhertz\b/i, 'https://www.hertz.com/', { type: 'rental' }],
  ['Europcar', /\beuropcar\b/i, 'https://www.europcar.com/', { type: 'rental' }]
].map(([name, re, site, o = {}]) => ({ name, re, site, host: new URL(site).hostname.replace(/^www\./, ''), ...o }));
export const NAMES = S.map(s => s.name);
// 信裡可能提到好幾家，最先出現的那家才是寄件的平台
export const detect = t => S.map(s => ({ s, i: t.search(s.re) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i)[0]?.s || null;
export const sourceOf = name => S.find(s => s.name === name) || (name && S.find(s => s.re.test(name))) || null;
// 信裡的連結只收這個平台自己網域的，避免把釣魚連結放上票卡
export function ownLink(t, s) {
  if (!s) return '';
  for (const [u] of t.matchAll(/https:\/\/[^\s<>"'）)]+/g)) { try { const h = new URL(u).hostname; if (h === s.host || h.endsWith('.' + s.host)) return u.slice(0, 500); } catch { /* 不是完整網址 */ } }
  return '';
}
// 連結不在平台自己的網域時，按鈕寫網域名稱，不冒用平台的名字
export function openAt(b) {
  const s = sourceOf(b.source); let h = ''; try { h = b.link ? new URL(b.link).hostname : ''; } catch { /* 不是網址 */ }
  if (h) return { url: b.link, name: s && (h === s.host || h.endsWith('.' + s.host)) ? s.name : h };
  return s ? { url: s.site, name: s.name } : null;
}
export const mayRefresh = b => b.online || !!sourceOf(b.source)?.live;
