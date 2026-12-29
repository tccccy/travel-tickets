/* TripDeck：畫面與路由。資料在 data.js，附件在 files.js，備份在 backup.js */
import { TYPES, TEXT, ZONES, ownerOf, KEEP_DAYS, uid, zoneName, zoneOffset, phoneZone, validZone, wall, todayIn, validDate, dayDiff, han, fmtDate, startOf, finishOf, cancelAt, byStart, isDone, pickNext, normalize, getAll, getRaw, getOne, getNote, getTrash, getFile, filesOf, fileOwners, daysLeft, write, saveBooking, removeBooking, bringBack, purge, sweep, markUsed, dbError } from './data.js';
import { processFile, slides, slim, sizeOf, thumb, MAX_PAGES, PASS } from './files.js';
import { L, zh, locale, clock, h12, pref, setPref, GAP } from './i18n.js';
import { makeBackup, restore, cleanPerson, cleanNote } from './backup.js';
import { art, bones } from './art.js';
import { steps, scene, topics } from './guide.js';
import { prompt, readAI, matchOld, plan, merge, missing as lacks, label as nameOf } from './intake.js';
import { NAMES, openAt, mayRefresh, sourceOf } from './sources.js';
import { groupTrips, conflicts, gaps, calendar, arrival, route as cities, cityOf } from './trips.js';
import { place, citiesIn, CITY } from './places.js';
import { guess } from './read.js';
import { reminders } from './remind.js';
import { SOS, EU_ONLY, EU_LOCAL, MOFA, CHECKED } from './sos.js';
import { hasPin, validPin, setPin, clearPin, tryPin, waitFor } from './lock.js';
import { ocrReady, getOcr, readImage } from './ocr.js';
import { icon } from './icons.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view'), sheet = $('#sheet');
document.documentElement.lang = zh ? 'zh-Hant' : 'en'; document.body.dataset.clock = h12 ? '12' : '24';
$('#confirm-no').textContent = L('取消'); sheet.setAttribute('aria-label', L('看內容')); $('#tabs').setAttribute('aria-label', L('主選單'));

/* ---------- 小工具 ---------- */
let toastT;
function toast(s, undo) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(s)}</span>${undo ? L('<button>復原</button>') : ''}`;
  if (undo) $('button', t).onclick = () => { t.classList.remove('on'); undo(); };
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 2600);
}
function ask(text, yes, only = false) {
  const d = $('#confirm'); $('#confirm-no').hidden = only; $('#confirm-text').textContent = text; $('#confirm-yes').textContent = yes;
  return new Promise(ok => {
    let r = false;
    $('#confirm-yes').onclick = () => { r = true; d.close(); };
    $('#confirm-no').onclick = () => d.close();
    d.onclose = () => ok(r);
    d.showModal();
  });
}
async function copy(s, msg = L('已複製')) {
  try { await navigator.clipboard.writeText(s); toast(msg); } catch { toast(L('無法複製，請長按文字選取')); }
}
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// LINE、IG 這類 App 自己的瀏覽器沒有「加入主畫面」，要先換到 Safari。LINE 看到 openExternalBrowser=1 會改用外面的瀏覽器開；
// 帶著它卻還在 LINE 裡，代表沒跳出去，改教手動的方法
const inLine = /\bLine\//i.test(navigator.userAgent), inBox = inLine || /FBAN|FBAV|Instagram|Barcelona|MicroMessenger/.test(navigator.userAgent);
const OUT = '?openExternalBrowser=1', stuck = location.search.includes('openExternalBrowser');
if (stuck && !inBox) history.replaceState(history.state, '', location.pathname + location.hash);
const where = { isApp, isIOS, inBox, jump: inLine && !stuck };
const go = h => { location.hash = h; };
let inApp = 0, dirty = false;
const back = fallback => { if (history.length > 1 && inApp > 1) history.back(); else location.replace(fallback); };
const dock = h => `<div class="dock">${h}</div>`;
const persist = () => navigator.storage?.persist?.().catch(() => {});

const installNote = () => isApp ? '' : inBox ? `<p class="note"><strong>${isIOS ? L('先用 Safari 開啟，再放票進來。') : L('先用瀏覽器開啟，再放票進來。')}</strong>${L('現在是在別的 App 裡看 TripDeck，票放在這裡，之後從主畫面打開會看不到。')}${where.jump ? ` <a href="${OUT}">${isIOS ? L('用 Safari 開啟') : L('用瀏覽器開啟')}</a>` : ''}</p>` : `<p class="note"><strong>${L('先加到主畫面，再放票進來。')}</strong>${isIOS
  ? L('在 Safari 點「分享」，選「加入主畫面」，之後都從主畫面的圖示打開。這裡和主畫面 App 的資料不相通。')
  : L('從瀏覽器選單選「安裝應用程式」或「加到主畫面」，資料比較不會被清掉。')}</p>`;

function until(b, now = Date.now()) {
  const ms = startOf(b) - now, day = dayDiff(wall(now, b.tz).date, b.date);
  if (!b.time) return day > 1 ? `${L`${day === 2 ? L('兩') : han(day)}天後`}` : day === 1 ? L('明天') : day === 0 ? L('今天') : L('進行中');
  if (ms <= 0) return L('進行中');
  const m = Math.ceil(ms / 6e4), h = Math.floor(m / 60);
  if (m < 60) return `${L`${han(m)}分鐘後`}`;
  if (h < 24) return `${L`${h === 2 ? L('兩') : han(h)}小時${h < 10 && m % 60 ? han(m % 60) + L('分') : ''}後`}`;
  return day <= 1 ? L('明天') : `${L`${day === 2 ? L('兩') : han(day)}天後`}`;
}
const link = () => location.origin + location.pathname;
const CUR = ['TWD', 'EUR', 'USD', 'GBP', 'JPY', 'KRW', 'THB', 'HKD', 'SGD', 'MYR', 'VND', 'CNY', 'CHF', 'CZK', 'HUF', 'PLN', 'DKK', 'SEK', 'NOK', 'TRY', 'AUD', 'NZD', 'CAD'];
function money(b) {
  const n = Number(b.price);
  if (!Number.isFinite(n) || !/^[A-Z]{3}$/.test(b.cur)) return [b.price, b.cur].filter(Boolean).join(' ');
  return new Intl.NumberFormat(locale, { style: 'currency', currency: b.cur, minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
}
const usedWord = b => b.type === 'hotel' ? L('已入住') : L('用過了');
function flags(b, brief) { // brief：清單上只放得下一句短的
  const o = [], off = cancelAt(b);
  if (off && !b.used) { const w = wall(off - 1, b.tz), n = dayDiff(wall(Date.now(), b.tz).date, w.date); if (off > Date.now() && n <= 14) o.push(`${L`${fmtDate(b.cancelBy).split('　')[0]}${b.cancelTime ? ' ' + clock(b.cancelTime) : ''}前可免費取消`}`); }
  if (brief) return b.online ? [...o, L('QR code 會更新')] : o;
  if (b.online) o.push(L('這張票的 QR code 會更新，截圖可能無效。到場請開官方 App。'));
  else if (mayRefresh(b)) o.push(`${L`${b.source} 有些票只能在官方 App 出示。出發前先打開確認一次。`}`);
  if (b.idcheck) o.push(L('要核對身分，帶護照或身分證。'));
  if (b.type === 'esim') o.push(L('eSIM 要連網安裝，出發前先在有 Wi-Fi 的地方裝好。'));
  return o;
}
// 官方 App 或網站：有裝 App 的手機，點網址通常會直接開 App
const official = (b, cls = 'btn') => { const o = openAt(b); return o ? `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${esc(o.url)}">${o.name ? `${L`開啟 ${esc(L(o.name))}`}` : L('開啟官方網站')}</a>` : ''; };
const zoneNote = b => { const a = arrival(b), z = zoneName(b.tz); return !z ? L('還沒選時區，先照手機時間') : !a || a.zone === z ? `${L`${z}時間`}` : b.type === 'flight' ? `${L`起飛是${z}時間，抵達是${a.zone}時間`}` : `${L`出發是${z}時間，抵達是${a.zone}時間`}`; };

/* ---------- 動態：200–300ms、ease-out，不彈跳 ---------- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = [.22, .8, .3, 1];
const RISE = [.2, 1.06, .32, 1]; // 面板專用，尾端帶一點點回彈
// 只動 transform 和 opacity。減少動態效果時，位移、縮放、翻面全部拿掉，只留淡入淡出
function move(el, to, duration = .28, delay = 0, ease = EASE) {
  if (!el?.animate) return Promise.resolve();
  const pair = v => Array.isArray(v) ? v : [null, v], unit = v => typeof v === 'number' ? v + 'px' : v, part = { x: v => `translateX(${unit(v)})`, y: v => `translateY(${unit(v)})`, scale: v => `scale(${v})`, rotate: v => `rotate(${v}deg)`, flip: v => `perspective(1400px) rotateY(${v}deg)` };
  const keys = Object.keys(to).filter(k => part[k]), frames = [{}, {}], css = getComputedStyle(el);
  if (keys.length && !still.matches) [0, 1].forEach(i => { frames[i].transform = keys.every(k => pair(to[k])[i] == null) ? css.transform : keys.map(k => part[k](pair(to[k])[i])).join(' '); });
  if (to.opacity != null) [0, 1].forEach(i => { frames[i].opacity = pair(to.opacity)[i] ?? css.opacity; });
  if (!Object.keys(frames[1]).length) return Promise.resolve();
  const an = el.animate(frames, { duration: duration * 1000, delay: still.matches ? 0 : delay * 1000, easing: `cubic-bezier(${ease})`, fill: 'both' });
  return an.finished.then(() => { // 停在最後一格，再把動畫本身放掉
    const end = frames[1], home = keys.every(k => { const v = pair(to[k])[1]; return k === 'scale' ? v === 1 : v === 0 || v === '0%'; });
    if (end.transform) el.style.transform = home ? '' : end.transform; if (end.opacity != null) el.style.opacity = +end.opacity === 1 ? '' : end.opacity;
    an.cancel();
  }).catch(() => {});
}
// 重畫前後各量一次位置，讓留下來的卡片滑到新位置（只動 transform）
const places = () => new Map($$('.pile li[data-id], .trips section, .trip', view).map(e => [e.dataset.id || e.dataset.day || '', e.getBoundingClientRect().top + scrollY]).filter(([k]) => k));
function settle(old) {
  if (still.matches) return;
  for (const e of $$('.pile li[data-id], .trips section, .trip', view)) { const k = e.dataset.id || e.dataset.day, was = old.get(k); if (was == null || e.parentElement.closest('[data-moved]')) continue; const d = was - (e.getBoundingClientRect().top + scrollY); if (Math.abs(d) > 1 && Math.abs(d) < 900) { e.dataset.moved = ''; move(e, { y: [d, 0] }, .28); } }
  $$('[data-moved]', view).forEach(e => delete e.dataset.moved);
}
let from = null;
let tap = null, turnOver = null; // tap：點下去的那張卡；turnOver：等一下要翻面的票
addEventListener('click', e => {
  const a = e.target.closest?.('a,button'), im = a?.matches('[data-zoom]') ? $('img', a) : null; from = im ? im.getBoundingClientRect() : null;
  tap = a?.matches('.card,.stub-main') ? { el: a, href: a.getAttribute('href') } : null;
  turnOver = null; const side = a && (a.matches('.stub-code') || (sheet.contains(a) && /^#\/show/.test(a.getAttribute('href') || a.dataset.show || ''))) ? a.closest('.stub') || $('.stub', sheet) : null;
  if (side) { const r = side.getBoundingClientRect(); if (r.bottom > 60 && r.top < innerHeight - 60) turnOver = { node: side.cloneNode(true), r }; }
}, true);

/* ---------- 票根 ---------- */
const stayingNow = (b, now) => !!b.endDate && startOf(b) <= now && wall(now, b.tz).date !== b.date;
function ticketTop(b, now) {
  const c = cities(b), stay = stayingNow(b, now), day = fmtDate(stay ? b.endDate : b.date).split('　'), hotel = b.type === 'hotel';
  const big = c ? `<div class="route fit-${fitRoute(L(c[0]) + L(c[1]))}"><span>${esc(L(c[0]))}</span><i></i><span>${esc(L(c[1]))}</span></div>` : `<div class="date${day[0].length > 5 ? ' long' : ''}">${esc(day[0])}</div>`;
  const cell = (k, v, cls = '') => `<div><dt>${k}</dt><dd class="${cls}">${esc(v)}</dd></div>`;
  const time = stay ? b.endTime : b.time, arr = stay ? null : arrival(b);
  return `<div class="kind"><span class="k">${icon(b.type)}${stay ? (hotel ? L('退房') : b.type === 'rental' ? L('還車') : L('最後一天')) : TYPES[b.type]}</span><span>${esc(c ? day.join('　') : day[1] || '')}</span></div>${big}
  ${c ? '' : `<h2 class="name">${esc(b.title)}</h2>`}
  <dl class="cells${arr || (hotel && !stay && b.endDate) ? ' four' : ''}">${cell(stay ? L('時間') : hotel ? L('入住') : b.type === 'rental' ? L('取車') : c ? L('出發') : L('時間'), clock(time) || L('全天'), time ? 'mono' : '')}${arr ? `<div><dt>${c ? L('抵達') : L('結束')}</dt><dd class="mono">${esc(clock(arr.time))}${plus(arr.plus)}</dd></div>` : hotel && !stay && b.endDate ? `<div><dt>${L('退房')}</dt><dd class="mono">${esc(clock(b.endTime) || '—')}${plus(dayDiff(b.date, b.endDate))}</dd></div>` : ''}${cell(stay ? L('目前') : L('還有'), stay ? (hotel ? L('住宿中') : L('使用中')) : until(b, now).replace(/後$|^in /g, ''))}</dl><p class="zones">${esc(zoneNote(b))}</p>${seatLine(b)}`;
}
const plus = n => n ? `<sup>${n > 0 ? '+' : '−'}${Math.abs(n)}${L('天')}</sup>` : '';
const fitRoute = t => Math.max(6, Math.min(46, Math.floor(232 / [...t].reduce((n, x) => n + (/[\u3000-\u9fff]/.test(x) ? 1 : .58), 0))));
const FIELDS = { flight: [['service', L('航班')], ['terminal', L('航廈')], ['gate', L('登機門')], ['seat', L('座位')]], train: [['service', L('車次')], ['coach', L('車廂')], ['seat', L('座位')]], rental: [['addressEnd', L('還車地點')]], ticket: [['gate', L('入口')], ['seat', L('座位')]], event: [['gate', L('入口')], ['seat', L('座位')]] };
function seatLine(b) {
  const xs = (FIELDS[b.type] || []).filter(([k]) => k !== 'addressEnd' && b[k]);
  return xs.length ? `<dl class="cells sub">${xs.map(([k, n]) => `<div><dt>${n}</dt><dd class="mono">${esc(b[k])}</dd></div>`).join('')}</dl>` : '';
}
const tone = b => `t-${b.type}`;

/* ---------- 查詢：現在和行程兩頁最上面都有 ---------- */
let asked = '';
const seek = () => `<search class="seek"><input type="search" id="q" enterkeyhint="search" autocomplete="off" autocorrect="off" placeholder="${L('搜尋訂單號、飯店、城市')}" aria-label="${L('搜尋')}" value="${esc(asked)}"></search><div id="found" hidden></div>`;
const plain = s => String(s || '').normalize('NFKC').toLowerCase();
function haystack(b, names) {
  const c = cityOf(b), other = c ? [L(c), c, CITY.get(c)?.country, L(CITY.get(c)?.country || '')] : [];
  return plain([b.title, b.code, b.address, b.addressLocal, b.addressEnd, b.city, b.service, b.seat, b.note, b.phone, TYPES[b.type], b.date, fmtDate(b.date), ...other, ...b.people.map(p => names.get(p)), b.words].join('\n'));
}
function wireSeek() {
  const q = $('#q'), out = $('#found'); if (!q) return;
  let all = null, turn = 0;
  const run = async () => {
    asked = q.value; const words = plain(asked).split(/\s+/).filter(Boolean), my = ++turn;
    view.classList.toggle('seeking', !!words.length); out.hidden = !words.length;
    if (!words.length) { out.innerHTML = ''; return; }
    if (!all) { const names = new Map((await getAll('people')).map(p => [p.id, p.name])), own = new Set((await fileOwners()).map(f => f.bid)); all = (await getAll('bookings')).map(b => ({ b, h: haystack(b, names), tight: plain([b.code, b.service, b.phone].join('\n')).replace(/[ -]/g, ''), own: own.has(b.id) })); }
    if (my !== turn) return;
    const now = Date.now(), hit = all.filter(x => words.every(w => x.h.includes(w) || x.tight.includes(w.replace(/-/g, '')))).sort((x, y) => isDone(x.b, now) - isDone(y.b, now) || (isDone(x.b, now) ? byStart(y.b, x.b) : byStart(x.b, y.b)));
    out.innerHTML = hit.length ? `<ul class="hits">${hit.slice(0, 60).map(({ b, own }) => `<li class="${isDone(b, now) ? 'done' : ''}"><a href="#/b/${b.id}">${icon(b.type)}<span><b>${esc(b.title)}</b><small>${esc(fmtDate(b.date).replace('　', ' '))}${b.time ? ' ' + esc(clock(b.time)) : ''}</small>${b.code ? `<small class="mono">${esc(b.code)}</small>` : ''}</span></a>${own ? `<a class="open" href="#/show/${b.id}">${L('原票')}</a>` : ''}</li>`).join('')}</ul>` : `<div class="empty">${art('find')}<p>${L`找不到「${esc(asked.trim())}」。試試訂單號的一部分，或飯店英文名。`}</p></div>`;
  };
  q.oninput = run; q.onsearch = run; q.onkeydown = e => { if (e.key === 'Enter') q.blur(); };
  if (asked) run(); else view.classList.remove('seeking');
}

/* ---------- 現在 ---------- */
let shown = '', torn = '';
async function todo(list, trips) {
  return reminders({ list, trips, people: await getAll('people'), last: +pref('backup') || 0, snooze: +pref('backup-snooze') || 0, skip: ignored() });
}
function bar(xs) {
  if (!xs.length) return '';
  const act = x => `<div class="todo"><p><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></p><div>${x.id ? `<a href="#/b/${x.id}">${L('看票')}</a>` : `<a href="${x.href}">${L('去處理')}</a>`}<button data-done="${esc(x.key)}" data-act="${x.act || ''}" data-id="${x.id || ''}">${x.act === 'checkin' ? L('報到好了') : L('先不提醒')}</button></div></div>`;
  return `<details class="bar" ${barOpen ? 'open' : ''}><summary><b class="shut">${esc(xs[0].title)}</b><b class="wide">${L('要處理的事')}</b><small>${xs.length > 1 ? `${L`還有 ${xs.length - 1} 件`}` : L('打開')}</small></summary>${xs.map(act).join('')}</details>`;
}
let barOpen = false, passNow = null;
async function pageToday(soft) {
  if (soft && (asked || document.activeElement?.id === 'q')) return;
  const list = await getAll('bookings'), defs = await getAll('trips'), now = Date.now(), b = pickNext(list, now), trips = groupTrips(list, defs, now);
  let h = list.length ? seek() : '';
  if (pref('ai')) h += `<div class="back-ai"><b>${L('AI 整理好了嗎？')}</b><small>${L('先在 AI 的 App 裡複製它的整段回覆。')}</small><button class="btn main" data-ai="paste">${L('貼上 AI 的回覆')}</button><button class="plain" data-ai="drop">${L('先不用')}</button></div>`;
  h += bar(await todo(list, trips));
  if (!b) {
    h += `<div class="stack"><div class="stub blank"><div class="stub-main">${art('case')}<div class="date">${list.length ? L('都用完了') : L('第一張票')}</div><p>${list.length ? L('這趟的票都收在「行程」裡，想翻的時候再翻。') : L('放進截圖或 PDF，離線也打得開。')}</p></div><div class="stub-code"><a class="btn main" href="#/add">${list.length ? L('加入下一張票') : L('加入第一張票')}</a>${list.length ? '' : `<a class="plain" href="#/settings">${L('從備份還原')}</a>`}</div></div></div>${installNote()}`;
  } else {
    const fs = await filesOf(b.id), ss = slides(fs), first = ss.find(s => s.main) || ss[0], wallet = !first && fs.find(f => f.type === PASS); passNow = wallet || null;
    const day = wall(now, b.tz).date, later = list.filter(x => x.id !== b.id && !x.used && !isDone(x, now) && startOf(x) > now && wall(startOf(x), x.tz).date === (startOf(b) > now ? b.date : wall(now, x.tz).date)).sort(byStart);
    const where = (b.address || b.addressLocal).split('\n')[0], same = !(startOf(b) > now) || b.date === day;
    h += `<div class="stack"><article class="stub ${tone(b)}">
      <a class="stub-main" href="#/b/${b.id}" aria-label="${L`${esc(b.title)}，看內容`}">${ticketTop(b, now)}${where ? `<p class="where">${esc(where)}</p>` : ''}</a>
      <a class="stub-code" href="${first ? `#/show/${b.id}` : wallet ? `#/b/${b.id}` : `#/edit/${b.id}`}" ${wallet ? 'data-wallet' : 'data-zoom'}>${first ? `<img src="${first.thumb || first.src}" alt=""><span><b class="go">${L('出示原本的票')}</b>${b.online ? `<small>${L('QR code 會更新，到場請開官方 App')}</small>` : ''}</span>` : wallet ? `<span><b class="go">${L('用錢包打開')}</b><small>${L('官方票面在 Apple 錢包裡')}</small></span>` : `<span><b class="go add">${L('加入原始票券')}</b><small>${L('還沒附上 PDF 或截圖')}</small></span>`}</a>
    </article></div>
    ${later.length ? `<section class="next"><h2>${same ? L('今天接下來') : L('同一天接下來')}</h2><ul>${later.slice(0, 2).map(x => `<li><a href="#/b/${x.id}"><span class="mono">${esc(clock(x.time) || L('全天'))}</span><b>${esc(x.title)}</b></a></li>`).join('')}</ul>${later.length > 2 ? `<a class="plain" href="#/all">${L`還有 ${later.length - 2} 張，看全部`}</a>` : ''}</section>` : ''}${installNote()}`;
  }
  if (soft && h === shown) return;
  shown = h; view.innerHTML = h; wireSeek();
  $$('[data-ai]').forEach(x => x.onclick = () => { if (x.dataset.ai === 'paste') return pasteAI(); setPref('ai', ''); pageToday(); });
  if ($('[data-wallet]')) $('[data-wallet]').onclick = e => { e.preventDefault(); if (passNow) openPass(passNow); };
  const d = $('.bar'); if (d) d.ontoggle = () => { barOpen = d.open; };
  $$('[data-done]').forEach(x => x.onclick = async () => {
    try {
      if (x.dataset.act === 'checkin') { const t = await getOne(x.dataset.id); await write(bs => bs.put({ ...t, checked: Date.now() })); }
      else if (x.dataset.done === 'backup') setPref('backup-snooze', String(Date.now()));
      else ignore(x.dataset.done);
      pageToday();
    } catch (e) { toast(dbError(e)); }
  });
  if (!soft) enter();
}
function enter() {
  const stub = $('.stub', view), stack = $('.stack', view);
  if (!stub) { torn = ''; return; }
  if (still.matches) { torn = ''; move(stub, { opacity: [0, 1] }, .2); return; }
  if (torn) { // 用過的票沿著撕線分開，下一張接上來
    const old = document.createElement('div'); old.className = 'torn'; old.inert = true; old.innerHTML = torn; torn = '';
    stack.append(old);
    move($('.stub-code', old), { y: [0, 70], rotate: [0, 3], opacity: [1, 0] }, .3, .1);
    move($('.stub-main', old), { y: [0, -36], opacity: [1, 0] }, .3, .1);
    setTimeout(() => old.remove(), 460);
    move(stub, { y: [26, 0], opacity: [0, 1] }, .3, .22);
  } else move(stub, { y: [8, 0], opacity: [0, 1] }, .24);
}

/* ---------- 行程 ---------- */
const kindOf = new Map(), openTrips = new Map(), moreOpen = new Set();
const range = t => t.start > '9999' ? L('日期還沒定') : t.start === t.end ? fmtDate(t.start) : `${L`${fmtDate(t.start).split('　')[0]}至${fmtDate(t.end).split('　')[0]}`}`;
const tripMeta = t => [t.countries.map(c => L(c)).join(L('、')) !== t.name ? t.countries.map(c => L(c)).join(L('、')) : '', range(t), t.start < '9999' && t.end > t.start ? `${L`${dayDiff(t.start, t.end) === 1 ? L('兩') : han(dayDiff(t.start, t.end) + 1)}天`}` : ''].filter(Boolean).join(GAP);
function ignored() { try { return new Set(JSON.parse(pref('ignored') || '[]')); } catch { return new Set(); } }
function ignore(k) { setPref('ignored', JSON.stringify([...ignored(), k].slice(-200))); }
const clashes = xs => { const skip = ignored(); return conflicts(xs).filter(c => !skip.has(c.key)); };
function row(b, files) {
  const a = arrival(b), z = zoneName(b.tz), far = a ? (a.plus === 1 ? L('隔天 ') : a.plus === -1 ? L('前一天 ') : a.plus ? `${L`${a.plus} 天後`} ` : '') : '';
  const sub = a && ['flight', 'train'].includes(b.type) ? `${L`${far}${clock(a.time)} 抵達${a.zone && a.zone !== z ? `${L`，${a.zone}時間`}` : ''}`}`
    : b.endDate && b.endDate !== b.date ? `${L`到${fmtDate(b.endDate).split('　')[0]}`}` : a ? `${L`到${far}${clock(a.time)}`}` : (b.address || '').split('\n')[0];
  const bare = files && !b.used && !isDone(b) && !files.some(f => f.bid === b.id);
  const line = [b.used ? usedWord(b) : '', bare ? L('還沒附上原始票券') : '', sub || flags(b, true)[0]].filter(Boolean).join(GAP);
  return `<li data-id="${b.id}"><a class="card ${tone(b)}${isDone(b) ? ' done' : ''}" href="#/b/${b.id}">${icon(b.type)}<span class="mono">${esc(clock(b.time)) || L('全天')}</span><span><b>${esc(b.title)}</b>${line ? `<small>${esc(line)}</small>` : ''}</span></a></li>`;
}
function tripBody(t, files) {
  const kinds = Object.entries(TYPES).filter(([k]) => t.items.some(b => b.type === k)), k = kinds.some(([x]) => x === kindOf.get(t.id)) ? kindOf.get(t.id) : '';
  const warn = t.over ? [] : clashes(t.items), miss = t.over ? 0 : gaps(t.items, files).length;
  let land = '';
  const days = t.days.map(d => ({ ...d, items: d.items.filter(b => !k || b.type === k) })).filter(d => d.items.length).map(d => {
    const cross = t.countries.length > 1 && d.country && d.country !== land; if (d.country) land = d.country;
    const zs = [...new Set(d.items.map(b => zoneName(b.tz)).filter(Boolean))];
    return `<section data-day="${t.id}|${d.date}">${cross ? `<p class="land">${esc(L(d.country))}</p>` : ''}<h3 class="day"><span>${L`第${han(d.n)}天${d.city ? `　${esc(L(d.city))}` : ''}`}</span><small>${esc(fmtDate(d.date).replace('　', ' '))}</small></h3><ul class="pile">${d.items.map(b => row(b, files)).join('')}</ul>${zs.length ? `<p class="zone">${esc(L`${zs.length > 1 ? L('都是當地時間') : `${L`${zs[0]}時間`}`}`)}</p>` : ''}</section>`;
  }).join('');
  return `${warn.length ? `<details class="bar warns"><summary><span>${warn.length > 1 ? `${L`${warn.length} 件要注意`}` : esc(warn[0].text)}</span></summary>${warn.map(c => `<div class="warn">${warn.length > 1 ? `<p>${esc(c.text)}</p>` : ''}<button data-ok="${esc(c.key)}">${L('我知道，不用再提醒')}</button></div>`).join('')}</details>` : ''}
  <div class="tripbar"><a class="plain tripedit" href="#/trip/${t.id}">${L('編輯或刪除')}</a><details class="fold" data-more="${t.id}" ${moreOpen.has(t.id) ? 'open' : ''}><summary>${L('更多')}${miss ? `<small>${L`${miss} 項還沒備齊`}</small>` : ''}</summary>
  <ul class="links">${t.over ? '' : `<li><a href="#/check/${t.id}">${L('行前檢查')}${miss ? `<small>${L`${miss} 項`}</small>` : ''}</a></li>`}<li><a href="#/plan/${t.id}">${L('一頁行程，傳給家人')}</a></li>${t.over ? '' : `<li><button data-cal="${t.id}">${L('整趟加到行事曆')}</button></li>`}</ul>
  ${kinds.length > 1 ? `<div class="kinds"><button data-t="${t.id}" data-f="" aria-pressed="${!k}">${L('全部')}</button>${kinds.map(([x, v]) => `<button data-t="${t.id}" data-f="${x}" aria-pressed="${k === x}">${v}</button>`).join('')}</div>` : ''}</details></div>
  ${days || L('<p class="lead">這趟還沒有票。日期落在這段期間的票，會自動排進來。</p>')}`;
}
async function load() { return groupTrips(await getAll('bookings'), await getAll('trips')); }
let landed = []; // 剛存好的票，等一下從上方落進疊裡
async function pageAll() {
  const trips = await load(), files = await fileOwners(), now = trips.filter(t => !t.over), past = trips.filter(t => t.over).reverse();
  for (const t of trips) if (t.items.some(b => landed.includes(b.id))) { openTrips.set(t.id, true); if (t.over) openTrips.set('past', true); }
  const one = (t, open) => `<details class="trip" data-day="${t.id}" data-id="${t.id}" ${openTrips.get(t.id) ?? open ? 'open' : ''}><summary><h2>${esc(t.name)}</h2><small>${esc(tripMeta(t))}</small></summary>${tripBody(t, files)}</details>`;
  view.innerHTML = `<h1 class="big-h">${L('行程')}</h1>${trips.length ? seek() : ''}<div class="trips">${now.map((t, i) => one(t, i === 0)).join('')}
  ${trips.length ? '' : `<div class="empty">${art('case')}<p>${L('票夾還空著。訂好的第一晚，可以先放進來。')}</p></div>`}
  ${past.length ? `<details class="past" ${openTrips.get('past') ? 'open' : ''} data-id="past"><summary><h2>${L('收起來的旅程')}</h2><small>${L`${past.length} 趟`}</small></summary>${past.map(t => one(t, false)).join('')}</details>` : ''}
  <ul class="links"><li><a href="#/trip/new">${L('先排一趟新的行程')}</a></li></ul></div>`;
  wireSeek();
  $$('details[data-id]', view).forEach(d => d.addEventListener('toggle', () => openTrips.set(d.dataset.id, d.open)));
  $$('details[data-more]', view).forEach(d => d.addEventListener('toggle', e => { e.stopPropagation(); d.open ? moreOpen.add(d.dataset.more) : moreOpen.delete(d.dataset.more); }));
  if (landed.length) {
    const xs = landed.map(id => $(`.pile li[data-id="${id}"]`)).filter(Boolean); landed = [];
    if (xs[0]) requestAnimationFrame(() => { const y = xs[0].getBoundingClientRect().top + scrollY; if (y > innerHeight * .6) scrollTo(0, y - innerHeight * .38); xs.forEach((e, i) => move(e, { y: [-90, 0], opacity: [0, 1] }, .35, .06 + i * .07, [.2, .9, .25, 1])); });
  }
  const again = async () => { const y = scrollY; await pageAll(); scrollTo(0, y); };
  $$('[data-f]').forEach(b => b.onclick = () => { kindOf.set(b.dataset.t, b.dataset.f); again(); });
  $$('[data-ok]').forEach(b => b.onclick = () => { ignore(b.dataset.ok); again(); });
  const people = byMe(await getAll('people'));
  $$('[data-cal]').forEach(b => b.onclick = () => {
    const t = trips.find(t => t.id === b.dataset.cal), who = new Set(t.items.flatMap(b => b.people)), c = calendar(t.items, { link: link(), passports: people.filter(p => p.me || who.has(p.id)), start: t.start, end: t.end });
    if (!c.n) return toast(L('這趟還沒有可以提醒的票'));
    hand(ics(c, t.name)); toast(L('匯入後打開一筆，看提醒有沒有跟著進去'));
  });
}
const safe = s => s.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'TripDeck';
const ics = (c, name) => new File([c.text], safe(name) + '.ics', { type: 'text/calendar' });
// 交給系統分享或下載；要緊接在點擊之後呼叫
async function hand(file) {
  if ((isIOS || /Android/.test(navigator.userAgent)) && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (x) { if (x.name === 'AbortError') return; }
  }
  const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
}
const noTrip = () => { view.innerHTML = `<h1>${L('找不到這趟行程')}</h1>${dock(L('<a class="btn" href="#/all">看全部行程</a>'))}`; };
async function pageTrip(id) {
  const isNew = id === 'new', trips = await load(), t = isNew ? null : trips.find(t => t.id === id);
  if (!isNew && !t) return noTrip();
  const def = t?.def ? t : null; dirty = false;
  view.innerHTML = `<h1>${isNew ? L('先排一趟行程') : L('編輯行程')}</h1><p class="lead">${L('日期落在這段期間的票，會自動排進來。跨幾個國家都放在同一趟。')}</p>
  <form novalidate id="form" class="slip"><div class="slip-main whole"><label>${L('名稱')}<input name="name" value="${esc(isNew ? '' : t.name)}" placeholder="${L('春節，曼谷和華欣')}" autocomplete="off"></label><p class="err" id="e-name" role="alert"></p>
  <div class="two even"><label>${L('出發')}<input type="date" name="start" value="${esc(t && t.start < '9999' ? t.start : '')}"></label><label>${L('回家')}<input type="date" name="end" value="${esc(t && t.start < '9999' ? t.end : '')}"></label></div><p class="err" id="e-when" role="alert"></p>
  <label>${L('會去的城市')}<textarea name="cities" placeholder="${L('巴塞隆納、慕尼黑、布拉格')}">${esc((t?.cities || []).map(c => L(c)).join(L('、')))}</textarea></label></div></form>
  ${isNew ? '' : `<h2 class="sec">${L('刪除')}</h2><ul class="links">${t.items.length ? `<li><button id="delall">${L`整趟刪除，連同 ${t.items.length} 張票`}</button></li>` : ''}${def ? `<li><button id="del">${t.items.length ? L('只刪除行程，票留著') : L('刪除這趟行程')}</button></li>` : ''}</ul>`}
  ${dock(L('<div class="row"><button class="btn" id="back">取消</button><button class="btn main" id="save" form="form">儲存</button></div>'))}`;
  const f = $('#form'); f.oninput = () => { dirty = true; };
  $('#back').onclick = async () => { if (dirty && !await ask(L('放棄還沒儲存的修改？'), L('放棄'))) return; dirty = false; back('#/all'); };
  f.onsubmit = async e => {
    e.preventDefault();
    const n = { id: def ? def.id : uid(), name: f.elements.name.value.trim(), start: f.start.value, end: f.end.value, cities: f.cities.value.trim() };
    $('#e-name').textContent = n.name ? '' : L('取個名字');
    $('#e-when').textContent = !n.start || !n.end ? L('兩個日期都要選，票才排得進來') : n.end < n.start ? L('回家要晚於出發') : '';
    if ($('#e-name').textContent || $('#e-when').textContent) return;
    try {
      const mine = t ? t.items : [], all = await getAll('bookings');
      await write((bs, fs, ts) => { ts.put(n); all.filter(b => mine.some(x => x.id === b.id)).forEach(b => bs.put({ ...b, trip: n.id })); });
      dirty = false; openTrips.set(n.id, true); toast(L('排好了')); if (location.hash.startsWith('#/trip')) location.replace('#/all');
    } catch (x) { toast(dbError(x)); }
  };
  if ($('#delall')) $('#delall').onclick = async () => {
    const ids = t.items.map(b => b.id), kept = def && (await getAll('trips')).find(x => x.id === def.id);
    if (!await ask(`${L`刪除「${t.name}」和裡面的 ${ids.length} 張票？票會放進「我的」的「最近刪除」，${KEEP_DAYS} 天內可以找回來。`}`, L('整趟刪除'))) return;
    try {
      for (const i of ids) await removeBooking(i);
      if (kept) await write((bs, fs, ts) => ts.delete(kept.id));
      dirty = false; location.replace('#/all');
      toast(`${L`已刪除，${KEEP_DAYS} 天內可以找回來`}`, async () => { try { if (kept) await write((bs, fs, ts) => ts.put(kept)); for (const i of ids) await bringBack(i); route(); } catch (e) { toast(dbError(e)); } });
    } catch (e) { toast(dbError(e)); }
  };
  if ($('#del')) $('#del').onclick = async () => {
    if (!await ask(`${L`刪除「${t.name}」這趟行程？裡面的票會留著，改依日期自動分組。`}`, L('刪除行程'))) return;
    const all = await getAll('bookings');
    await write((bs, fs, ts) => { ts.delete(def.id); all.filter(b => b.trip === def.id).forEach(b => bs.put({ ...b, trip: '' })); });
    dirty = false; toast(L('已刪除行程')); location.replace('#/all');
  };
}
async function pageCheck(id) {
  const t = (await load()).find(t => t.id === id); if (!t) return noTrip();
  const g = gaps(t.items, await getAll('files')), m = new Map(); g.forEach(([b, s]) => m.set(b, [...(m.get(b) || []), s]));
  view.innerHTML = `<h1>${L('行前檢查')}</h1><p class="lead">${L`${esc(t.name)}。放進來的憑證和 QR code 都已經存在手機裡，沒有網路也打得開。`}</p>
  ${m.size ? `<ul class="links">${[...m].map(([b, s]) => `<li><a class="gap" href="#/edit/${b.id}"><b>${esc(b.title)}</b><small>${esc(s.join(GAP))}</small></a></li>`).join('')}</ul>` : L('<p class="lead"><b>都齊了，可以出發。</b></p>')}
  <p class="lead">${L('地圖不會跟著存。有網路時先在 Google 地圖下載離線區域，或把地圖截圖加進那張票。')}</p>${dock(L('<button class="btn" id="back">返回</button>'))}`;
  $('#back').onclick = () => back('#/all');
}
// 一頁行程：不放訂單號、電話和 QR code，傳出去比較安心
async function pagePlan(id) {
  const t = (await load()).find(t => t.id === id); if (!t) return noTrip();
  view.innerHTML = `<h1 class="sr">${L('一頁行程')}</h1><canvas id="plan" role="img" aria-label="${L`${esc(t.name)}行程表`}"></canvas><p class="lead">${L('沒有放訂單號、電話和 QR code，可以直接傳給家人。')}</p>${dock(L('<div class="row"><button class="btn" id="back">返回</button><button class="btn main" id="send" disabled>傳出去</button></div>'))}`;
  $('#back').onclick = () => back('#/all');
  await Promise.all(['400 16px TC', '600 16px TC', '400 16px TC2', '600 16px TC2', '400 16px Latin', '600 16px Latin'].map(f => document.fonts.load(f, '旅0').catch(() => {})));
  const c = $('#plan'); if (!c) return; drawPlan(c, t);
  c.toBlob(b => { if (!b || !c.isConnected) return; const f = new File([b], `${t.name.replace(/[\\/:*?"<>|]/g, ' ')}.png`, { type: 'image/png' }); $('#send').disabled = false; $('#send').onclick = () => hand(f); });
}
function drawPlan(c, t) {
  const W = 1080, P = 84, css = getComputedStyle(document.documentElement), col = k => css.getPropertyValue('--sheet' + k).trim(), INK = col('-ink'), SOFT = col('-soft'), serif = css.getPropertyValue('--serif').trim(), rows = []; let y = 0, land = '';
  const g = c.getContext('2d'); c.width = W;
  const cut = (s, w) => { if (g.measureText(s).width <= w) return s; while (s && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
  const wrap = (s, w) => { const o = ['']; for (const ch of s) { if (g.measureText(o.at(-1) + ch).width > w) o.push(''); o[o.length - 1] += ch; } return o; };
  const put = (h, draw) => { rows.push([y, draw]); y += h; };
  put(110, () => {});
  g.font = `600 76px ${serif}`; for (const l of wrap(t.name, W - P * 2).slice(0, 2)) put(96, y => { g.font = `600 76px ${serif}`; g.fillStyle = INK; g.fillText(l, P, y + 72); });
  g.font = `400 34px ${serif}`; for (const l of wrap(tripMeta(t), W - P * 2)) put(50, y => { g.font = `400 34px ${serif}`; g.fillStyle = SOFT; g.fillText(l, P, y + 36); });
  put(44, () => {});
  for (const d of t.days) {
    const cross = t.countries.length > 1 && d.country && d.country !== land; if (d.country) land = d.country;
    put(96, y => { g.fillStyle = INK; g.font = `600 40px ${serif}`; g.fillText(`${L`第${han(d.n)}天${d.city ? `　${cross ? `${L(d.country)}　` : ''}${L(d.city)}` : ''}`}`, P, y + 58); g.font = `400 30px ${serif}`; g.fillStyle = SOFT; g.textAlign = 'right'; g.fillText(fmtDate(d.date).replace('　', ' '), W - P, y + 58); g.textAlign = 'left'; g.fillStyle = SOFT; g.fillRect(P, y + 80, W - P * 2, 2); });
    for (const b of d.items) {
      const a = arrival(b), sub = b.type === 'flight' && a ? `${L`${a.plus ? `${L`+${a.plus}天`} ` : ''}${clock(a.time)} 抵達，${a.zone || L('當地')}時間`}` : b.type === 'hotel' && b.endDate ? `${L`住到${fmtDate(b.endDate).split('　')[0]}`}` : (b.address || '').split('\n')[0];
      put(sub ? 104 : 70, y => { g.fillStyle = INK; g.font = `400 34px ${serif}`; g.fillText(clock(b.time) || L('全天'), P, y + 48); g.font = `600 34px ${serif}`; g.fillText(cut(b.title, W - P * 2 - 180), P + 180, y + 48); if (sub) { g.font = `400 28px ${serif}`; g.fillStyle = SOFT; g.fillText(cut(sub, W - P * 2 - 180), P + 180, y + 88); } });
    }
    put(30, () => {});
  }
  put(60, () => {});
  c.height = Math.min(y, 14000); g.fillStyle = col(''); g.fillRect(0, 0, W, c.height); g.fillStyle = INK; g.fillRect(0, 0, W, 28);
  g.textBaseline = 'alphabetic'; rows.forEach(([y, f]) => f(y));
}

/* ---------- 一張票的內容 ---------- */
async function pageBooking(id) {
  const b = await getOne(id);
  if (!b) return missing();
  const files = await filesOf(id), ss = slides(files), pass = files.find(f => f.type === PASS), mapQ = b.addressLocal || b.address, clash = isDone(b) ? [] : clashes(await getAll('bookings')).filter(c => c.ids.includes(id));
  const people = byMe(await getAll('people')), who = people.filter(p => b.people.includes(p.id));
  const group = (t, rows) => rows.trim() ? `<h2 class="sec">${t}</h2><dl class="facts" id="info">${rows}</dl>` : '';
  const f = (k, v, act = '') => v ? `<div><dt>${k}</dt><dd>${v}</dd>${act}</div>` : '';
  const m = v => `<span class="mono">${esc(v)}</span>`;
  const when = (d, t) => `${esc(fmtDate(d))}${t ? `　${m(clock(t))}` : ''}`;
  const cp = v => v ? `<button data-copy="${esc(v)}">${L('複製')}</button>` : '';
  const phone = b.tz && b.time ? wall(startOf(b), '') : null, other = phone && (phone.time !== b.time || phone.date !== b.date);
  const hotel = b.type === 'hotel', first = ss.find(s => s.main) || ss[0], a = arrival(b);
  const local = b.addressLocal.trim(), addr = b.address.trim();
  sheet.innerHTML = `<div class="grip"><i></i></div><div class="sheet-body"><div class="stub ${tone(b)}"><div class="stub-main">${ticketTop(b, Date.now())}</div></div><h1 class="sr">${esc(b.title)}</h1>${b.used ? `<p class="lead">${usedWord(b)}</p>` : ''}
  ${clash.map(c => `<div class="warn"><p>${esc(c.text)}</p></div>`).join('')}
  ${flags(b).map(x => `<p class="lead">${esc(x)}</p>`).join('')}
  ${ss.length || b.code ? `<div class="proof">${first ? `<button class="pic" data-zoom data-i="${ss.indexOf(first)}" aria-label="${L`出示 ${esc(first.name)}`}"><img src="${first.thumb || first.src}" alt=""></button>` : ''}<div>${b.code ? `<small>${L('訂單號')}</small><button class="mono" data-copy="${esc(b.code)}">${esc(b.code)}</button>` : `<small>${esc(first.name)}</small>`}</div></div>` : ''}
  ${ss.length ? '' : pass ? `<p class="lead">${L('官方票面在 Apple 錢包裡。想在這裡直接看，加一張錢包的截圖。')}</p>` : L('<p class="lead">還沒附上原始票券。出發前把截圖或 PDF 加進來。</p>')}
  ${mapQ ? `<div class="addr"><small>${L('地址')}</small><p class="${local ? 'loc' : ''}">${esc(local || addr)}</p>${local && addr ? `<p>${esc(addr)}</p>` : ''}<div class="row"><a class="btn" href="#/driver/${id}">${L('給司機看')}</a><button class="btn" id="nav">${L('導航')}</button></div><div class="row maps" id="maps" hidden><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&amp;destination=${encodeURIComponent(mapQ)}">${L('Google 地圖')}</a><a class="btn" target="_blank" rel="noopener" href="https://maps.apple.com/?daddr=${encodeURIComponent(mapQ)}">${L('Apple 地圖')}</a></div></div>` : ''}
  ${official(b) ? `<div class="row site">${official(b)}</div>` : ''}
  ${group(L('票的資料'), `${f(L('電話'), b.phone && m(b.phone), b.phone ? `<a href="tel:${esc(b.phone.replace(/[^\d+*#,]/g, ''))}">${L('撥打')}</a>` : '')}${f(L('旅客'), esc(b.guest))}${b.endDate ? `${f(hotel ? L('退房') : b.type === 'rental' ? L('還車') : ['flight', 'train'].includes(b.type) ? L('抵達') : L('結束'), b.endDate ? when(b.endDate, b.endTime) : a ? `${m(clock(a.time))}${plus(a.plus)}` : b.endTime ? m(clock(b.endTime)) : '')}` : ''}${f(L('免費取消'), b.cancelBy ? `${L`${esc(fmtDate(b.cancelBy))}${b.cancelTime ? `　${m(clock(b.cancelTime))}` : ''}前`}` : '')}${f(L('備註'), esc(b.note))}`)}
  <details class="fold info-more"><summary>${L('更多資料')}</summary><dl class="facts">${f(hotel ? L('入住') : b.type === 'rental' ? L('取車') : L('時間'), when(b.date, b.time))}${b.endDate ? '' : `${f(hotel ? L('退房') : b.type === 'rental' ? L('還車') : ['flight', 'train'].includes(b.type) ? L('抵達') : L('結束'), b.endDate ? when(b.endDate, b.endTime) : a ? `${m(clock(a.time))}${plus(a.plus)}` : b.endTime ? m(clock(b.endTime)) : '')}`}
  ${(FIELDS[b.type] || []).map(([k, n]) => f(n, k === 'addressEnd' ? esc(b[k]) : b[k] && m(b[k]))).join('')}${f(L('時區'), b.tz ? `${esc(zoneName(b.tz))}${b.endTz && b.endTz !== b.tz ? `${esc(L`，抵達 ${zoneName(b.endTz)}`)}` : ''}${other ? `<br><small>${L`手機時間${dayDiff(b.date, phone.date) ? '　' + esc(fmtDate(phone.date).split('　')[0]) : ''}　${m(clock(phone.time))}`}</small>` : ''}` : '')}${f(L('城市'), esc(L(cityOf(b))))}
  ${f(L('線上報到'), b.type === 'flight' && b.checkin ? (b.checked ? L('報到好了') : `${L`起飛前 ${b.checkin} 小時開放`}`) : '')}${f(L('人數'), esc(b.party))}${f(L('金額'), b.price && m(money(b)))}${f(L('訂票平台'), esc(b.source && L(b.source)))}</dl></details>
  <h2 class="sec">${L('同行旅伴')}</h2>${people.length ? `<div class="ppl box">${people.map(p => `<label class="check"><input type="checkbox" data-p="${p.id}" ${b.people.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div>` : `<ul class="links"><li><a href="#/person/new">${L('加一位旅伴')}</a></li></ul>`}
  ${files.length ? `<h2 class="sec">${L('原始檔')}</h2><div class="thumbs">${ss.map((s, i) => s.thumb && !s.code ? `<button class="pic" data-i="${i}" aria-label="${L`出示 ${esc(s.name)}`}"><img src="${s.thumb}" alt=""></button>` : '').join('')}</div><ul class="links">${files.map((f, i) => `<li><button data-file="${i}">${f.type === PASS ? L('用錢包打開官方票面') : `${L`打開原始檔　${esc(f.name)}`}`}</button></li>`).join('')}</ul>` : ''}
  <h2 class="sec">${L('可以做的事')}</h2><ul class="links"><li><a href="#/edit/${id}">${L('修改這張票')}</a></li><li><button id="cal">${L('加到行事曆，含提醒')}</button></li><li><button id="sum">${L('傳文字摘要')}</button></li>${files.length ? `<li><button id="raw">${L('傳原票，對方可以拿去用')}</button></li>` : ''}${b.type === 'flight' && b.service ? `<li><a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(b.service + ' flight status')}">${L`查 ${esc(b.service)} 登機門和延誤（需要網路）`}</a></li>` : ''}<li><button id="used">${b.used ? L('改回還沒用') : `${L`標記為${usedWord(b)}`}`}</button></li><li><button id="del">${L('刪除這張票')}</button></li></ul></div>
  ${dock(`<div class="row"><button class="btn" id="back">${L('收起')}</button>${ss.length ? `<a class="btn main" href="#/show/${id}">${L('出示原本的票')}</a>` : pass ? `<button class="btn main" id="wallet">${L('用錢包打開')}</button>` : `<a class="btn main" href="#/edit/${id}">${L('加入原始票券')}</a>`}</div>`)}`;
  $('#back', sheet).onclick = closeSheet;
  dragToClose();
  $$('[data-copy]', sheet).forEach(x => x.onclick = () => copy(x.dataset.copy));
  $$('.pic', sheet).forEach(x => x.onclick = () => go(`/show/${id}/${x.dataset.i}`));
  $$('[data-file]', sheet).forEach(x => x.onclick = () => { const f = files[+x.dataset.file]; f.type === PASS ? openPass(f) : hand(original(f)); });
  if ($('#wallet', sheet)) $('#wallet', sheet).onclick = () => openPass(pass);
  if ($('#nav')) $('#nav').onclick = e => { $('#maps').hidden = false; e.currentTarget.hidden = true; };
  $$('[data-p]', sheet).forEach(x => x.onchange = async () => { try { const ids = $$('[data-p]', sheet).filter(y => y.checked).map(y => y.dataset.p); await write(bs => bs.put({ ...b, people: ids, updated: Date.now() })); b.people = ids; } catch (e) { toast(dbError(e)); } });
  $('#cal').onclick = () => { const c = calendar([b], { link: link() }); if (!c.n) return toast(L('這張票已經用過了')); hand(ics(c, b.title)); toast(L('匯入後打開一筆，看提醒有沒有跟著進去')); };
  $('#sum').onclick = () => say(b);
  if ($('#raw')) $('#raw').onclick = () => handAll(files.map(original));
  $('#used').onclick = async () => { try { await markUsed(id, !b.used); const y = $('.sheet-body').scrollTop; await pageBooking(id); $('.sheet-body').scrollTop = y; stale = true; } catch (e) { toast(dbError(e)); } };
  $('#del').onclick = async () => {
    try {
      await removeBooking(id); const undo = async () => { try { await bringBack(id); stale = false; if (base === 'all') landed = [id]; shown = ''; await route(); } catch (e) { toast(dbError(e)); } };
      if (drawn === 'all') { // 卡片往左滑出，其他卡片補上空位
        leaving = id; closeSheet();
      } else { stale = true; closeSheet(); }
      toast(`${L`已刪除，${KEEP_DAYS} 天內可以找回來`}`, undo);
    } catch (e) { toast(L('刪除失敗：') + e.message); }
  };
}
const original = f => new File([f.data], f.type === PASS && !/\.pkpass$/i.test(f.name) ? f.name + '.pkpass' : f.name, { type: f.type });
// 摘要不含訂單號和 QR code
async function say(b) {
  const a = arrival(b), q = b.addressLocal || b.address;
  const text = [b.title, `${fmtDate(b.date).replace('　', ' ')}${b.time ? ' ' + clock(b.time) : ''}${b.tz ? `${L`（${zoneName(b.tz)}時間）`}` : ''}`, a ? `${L`${['flight', 'train'].includes(b.type) ? L('抵達') : L('結束')} ${clock(a.time)}${a.plus ? ` ${a.plus > 0 ? '+' : '−'}${Math.abs(a.plus)}${L('天')}` : ''}${a.zone ? `${L`（${a.zone}時間）`}` : ''}`}` : '', b.service, b.address, b.addressLocal, q ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) : ''].filter(Boolean).join('\n');
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (x) { if (x.name === 'AbortError') return; } }
  copy(text, L('已複製摘要，貼到聊天室就可以'));
}
async function handAll(fs) {
  if (fs.length > 1 && navigator.canShare?.({ files: fs })) { try { await navigator.share({ files: fs }); return; } catch (x) { if (x.name === 'AbortError') return; } }
  for (const f of fs) await hand(f);
}
function missing() {
  closeNow(); view.innerHTML = isApp ? `<h1>${L('找不到這張票')}</h1><p class="lead">${L('可能已經刪除。三十天內可以在「我的」裡找回來。')}</p>${dock(L('<a class="btn" href="#/all">看全部行程</a>'))}`
    : `<h1>${L('從主畫面打開 TripDeck')}</h1><p class="lead">${L('票存在主畫面的 TripDeck 裡，瀏覽器看不到。回到主畫面點圖示，再找這張票。')}</p>${dock(L('<a class="btn" href="#/today">留在這裡</a>'))}`;
}

/* ---------- 底部面板 ---------- */
let opened = false, stale = false, leaving = '';
async function leave(id) {
  const e = $(`.pile li[data-id="${id}"]`), y = scrollY; if (e && !asked) await move(e, { x: [0, '-115%'], opacity: [1, 0] }, .24, .06);
  const old = places(); await pageAll(); scrollTo(0, y); settle(old);
}
const closeSheet = () => back('#/' + base);
const under = on => { document.body.classList.toggle('under', on); document.body.classList.toggle('locked', on); if (on) view.style.transformOrigin = `50% ${scrollY + innerHeight / 2}px`; };
async function openSheet(morph = false) {
  if (opened) return;
  opened = true; $('#shade').hidden = sheet.hidden = false; sheet.style.opacity = $('#shade').style.opacity = ''; under(true);
  view.inert = $('#tabs').inert = true;
  sheet.focus({ preventScroll: true });
  if (morph) return; // 卡片從原位長大，由 View Transition 處理
  move($('#shade'), { opacity: [0, 1] }, .24); await move(sheet, still.matches ? { opacity: [0, 1] } : { y: ['100%', '0%'] }, .34, 0, RISE);
}
// 點票卡：卡片從原位放大成詳情裡的那張票；瀏覽器不支援時走一般的滑出
async function grow(src, draw) {
  const name = (el, v) => { if (el) el.style.viewTransitionName = v; };
  name(src, 'ticket'); document.documentElement.classList.add('growing');
  const vt = document.startViewTransition(async () => { name(src, ''); await draw(); if ($('.sheet-body')) { openSheet(true); name(sheet, 'sheet'); name($('.stub', sheet), 'ticket'); } });
  vt.ready.catch(() => {});
  await vt.updateCallbackDone.catch(() => {}); await vt.finished.catch(() => {});
  name(sheet, ''); name($('.stub', sheet), ''); document.documentElement.classList.remove('growing');
}
function closeNow() {
  opened = false; $('#shade').hidden = sheet.hidden = true; sheet.innerHTML = ''; sheet.className = ''; sheet.style.transform = sheet.style.opacity = ''; under(false);
  view.inert = $('#tabs').inert = false;
}
async function slideAway() {
  if (!opened) return;
  opened = false; view.inert = $('#tabs').inert = false; under(false);
  move($('#shade'), { opacity: 0 }, .22); await move(sheet, still.matches ? { opacity: 0 } : { y: '100%' }, .24);
  if (!opened) closeNow();
}
function dragToClose() { // 抓住上緣往下拉就收起
  const zone = $$('.grip, .stub-main', sheet); let y0 = 0, t0 = 0, dy = 0, on = false;
  zone.forEach(z => {
    z.onpointerdown = e => { if (e.button) return; on = true; y0 = e.clientY; t0 = e.timeStamp; dy = 0; z.setPointerCapture(e.pointerId); };
    z.onpointermove = e => { if (!on) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; $('#shade').style.opacity = 1 - dy / sheet.offsetHeight; };
    z.onpointerup = z.onpointercancel = e => {
      if (!on) return; on = false;
      if (dy > 120 || (dy > 24 && dy / (e.timeStamp - t0) > .5)) closeSheet();
      else if (dy) { $('#shade').style.opacity = ''; if (still.matches) sheet.style.transform = ''; else move(sheet, { y: [dy, 0] }, .3, 0, [.2, 1.25, .4, 1]); }
    };
  });
}
$('#shade').onclick = () => closeSheet();
addEventListener('keydown', e => { if (e.key === 'Escape' && opened && !$('dialog[open]')) closeSheet(); });

/* ---------- 出示：一律先給官方原檔 ---------- */
let lock;
async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* 省電模式會拒絕，不影響出示 */ } }
async function pageShow(id, at) {
  const b = await getOne(id);
  if (!b) return missing();
  const files = await filesOf(id), ss = slides(files);
  if (!ss.length) return location.replace('#/b/' + id);
  const codeAt = ss.findIndex(s => s.code), full = codeAt < 0 ? ss.length : codeAt, pass = files.find(f => f.type === PASS);
  const start = at != null && at !== '' ? Math.min(+at || 0, ss.length - 1) : Math.max(0, ss.findIndex(s => s.main));
  view.innerHTML = `<div class="show"><header><h1>${esc(b.title)}</h1><span class="mono">${esc(clock(b.time))}</span></header>
  <div class="rail">${ss.map(s => `<div class="slide ${s.code ? 'qr' : ''}"><button aria-label="${L('放大或縮小')}"><img ${s.src ? `src="${s.src}"` : ''} alt="${esc(s.name)}"></button></div>`).join('')}</div>
  <footer>${b.code ? `<div class="mono code">${esc(b.code)}</div>` : ''}<p id="count" role="status"></p></footer>
  ${full && codeAt >= 0 ? L('<div class="modes"><button data-go="0">原本的票</button><button data-go="1">放大條碼</button></div>') : ''}
  ${pass ? L('<div class="row one"><button class="btn main" id="wallet">用錢包打開官方票面</button></div>') : ''}
  ${mayRefresh(b) && official(b) ? `<div class="row one">${official(b, b.online ? 'btn main' : 'btn')}</div>` : ''}
  <div class="row"><button class="btn" id="back">${L('收起')}</button>${b.used ? '' : `<button class="btn" id="used">${usedWord(b)}</button>`}</div></div>`;
  const rail = $('.rail'), now = () => Math.min(ss.length - 1, Math.round(rail.scrollLeft / rail.clientWidth));
  const fetchPage = async i => { const s = ss[i], im = $$('.slide img')[i]; if (!s?.load || s.busy) return; s.busy = true; try { const u = await s.load(); if (im.isConnected) im.src = u; s.load = null; } catch { if (im.isConnected) $('#count').textContent = L('這一頁畫不出來，改用「附件」打開原始檔'); } s.busy = false; };
  const n = () => {
    const i = now(), s = ss[i], code = s.code, of = code ? ss.length - full : full, k = code ? i - full : i; fetchPage(i);
    $('#count').textContent = [of > 1 ? `${L`第${han(k + 1)}張，共${of === 2 ? L('兩') : han(of)}張`}` : '', b.online ? L('QR code 會更新，到場請開官方 App') : code ? L('從原票截下來放大，內容一樣') : L('原始檔案。點一下放大，螢幕調亮比較好掃')].filter(Boolean).join(GAP);
    $$('.modes button').forEach(x => x.setAttribute('aria-pressed', (x.dataset.go === '1') === !!code));
  };
  rail.scrollLeft = rail.clientWidth * start;
  rail.onscroll = n; n();
  $$('.modes button').forEach(x => x.onclick = () => { rail.scrollTo({ left: rail.clientWidth * (x.dataset.go === '1' ? codeAt : Math.max(0, ss.findIndex(s => s.main))), behavior: still.matches ? 'auto' : 'smooth' }); });
  $$('.slide:not(.qr)').forEach(s => $('button', s).onclick = () => s.classList.toggle('zoom'));
  if (pass) $('#wallet').onclick = () => openPass(pass);
  $('#back').onclick = () => back('#/b/' + id);
  if ($('#used')) $('#used').onclick = async () => {
    try {
      await markUsed(id, true); torn = tornFrom(b, ss.find(s => s.main) || ss[0]); base = 'today'; location.replace('#/today');
      toast(`${b.title}，${usedWord(b)}`, async () => { try { await markUsed(id, false); route(); } catch (e) { toast(dbError(e)); } });
    } catch (e) { toast(dbError(e)); }
  };
  keepAwake();
  const show = $('.show'), side = turnOver, slide = $$('.slide', show)[start]; turnOver = null;
  if (side && !still.matches) { // 票面翻過去，背面就是官方原檔
    const card = document.createElement('div'); card.className = 'turning'; card.inert = true; card.append(side.node);
    Object.assign(card.style, { left: side.r.left + 'px', top: side.r.top + 'px', width: side.r.width + 'px' }); document.body.append(card);
    const rest = $$('.show>:not(.rail)', view); rest.forEach(e => move(e, { opacity: [0, 1] }, .2, .15)); slide.style.opacity = 0;
    move(show, { opacity: [0, 1] }, .12);
    await move(card, { flip: [0, 90] }, .15, 0, [.5, 0, 1, .6]); card.remove(); slide.style.opacity = '';
    if (slide.isConnected) move(slide, { flip: [-90, 0] }, .19, 0, [.1, .5, .3, 1]);
  } else move(show, { opacity: [0, 1] }, .2);
  from = null;
}
// 原始檔一個位元都沒動過，錢包才驗得過簽章
function openPass(f) { return hand(original(f)); }
const tornFrom = (b, s) => `<article class="stub ${tone(b)}"><div class="stub-main">${ticketTop(b, Date.now())}</div><div class="stub-code"><img src="${s.thumb || s.src}" alt=""></div></article>`;
async function pageDriver(id) {
  const b = await getOne(id);
  if (!b) return missing();
  view.innerHTML = `<div class="show"><header><h1>${esc(b.title)}</h1></header><div class="driver"><p class="big">${esc(b.addressLocal || b.address)}</p>${b.addressLocal && b.address ? `<p>${esc(b.address)}</p>` : ''}${b.phone ? `<p class="mono">${esc(b.phone)}</p>` : ''}</div><div class="row"><button class="btn" id="back">${L('收起')}</button></div></div>`;
  $('#back').onclick = () => back('#/b/' + id);
  keepAwake();
}

/* ---------- 加入與編輯 ---------- */
const dropped = []; let queue = [], round = 0; // queue：一次加好幾張票時，排隊等著逐張核對 // 拖進視窗的檔案
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault(); const fl = [...(e.dataTransfer?.files || [])]; if (!fl.length || dirty || $('dialog[open]')) return;
  dropped.push(...fl); if (current === '#/new') route(); else go('/new');
});
let pasteNext = false, pasted = null;
async function readClip() {
  try {
    const got = []; let text = '';
    for (const it of await navigator.clipboard.read()) {
      const t = it.types.find(t => t.startsWith('image/'));
      if (t) got.push(new File([await it.getType(t)], L('貼上的圖片') + '.png', { type: t })); else if (it.types.includes('text/plain')) text += await (await it.getType('text/plain')).text();
    }
    if (got.length || text.trim()) return { got, text }; toast(L('剪貼簿是空的'));
  } catch (e) { toast(e.name === 'NotAllowedError' ? L('沒有取得貼上的權限，改用選擇檔案') : L('這裡不能讀剪貼簿，改用選擇檔案')); }
  return null;
}
/* ＋：檔案只有一個入口（截圖、PDF、Wallet 都自動判斷），另外是貼上和自己填。
   選檔不設 accept：iPhone 才會同時給照片圖庫和檔案，.pkpass 也不會變成不能選 */
async function pageAdd() {
  const say = (k, name, sub) => `${icon(k)}<span><b>${name}</b><small>${sub}</small></span>`;
  sheet.className = 'low';
  sheet.innerHTML = `<div class="grip"><i></i></div><div class="sheet-body"><h1>${L('加入一張票')}</h1>
  <label class="way first"><input type="file" id="w-file" multiple>${say('ticket', L('選擇票券'), L('手機裡有截圖、PDF 或 Wallet 票券'))}</label>
  ${isIOS ? `<p class="way-tip">${L('截圖選「照片圖庫」，PDF 和 Wallet 票券選「選擇檔案」。')}</p>` : ''}
  <a class="way" href="#/import" id="w-ai">${say('mail', L('用 AI 找訂單'), L('訂單在信箱裡，讓 Muse 或 Claude Duet 去找'))}</a>
  <button class="way" id="w-paste">${say('paste', L('貼上文字'), L('已經複製了 AI 的回覆或訂票信'))}</button>
  <a class="way" href="#/new" id="w-hand">${say('pen', L('自己填'), L('手邊什麼都沒有，先記名稱和日期'))}</a>
  <p class="lead">${L('先給你核對，按儲存才會收進來。')}</p></div>${dock(`<button class="btn" id="back">${L('取消')}</button>`)}`;
  dragToClose(); $('#back', sheet).onclick = closeSheet;
  $('#w-file').onchange = e => { const fl = [...e.target.files]; if (!fl.length) return; dropped.push(...fl); location.replace('#/new'); };
  $('#w-ai').onclick = e => { e.preventDefault(); location.replace('#/import'); };
  $('#w-hand').onclick = e => { e.preventDefault(); location.replace('#/new'); };
  $('#w-paste').onclick = async () => { const p = await readClip(); if (!p) { pasteFail = true; return location.replace('#/import'); } pasted = p; if (!p.got.length && looksAI(p.text)) return location.replace('#/import'); pasteNext = true; location.replace('#/new'); };
}
async function takeInbox() {
  if (!('caches' in window) || !await caches.has('travel-tickets-inbox')) return [];
  const c = await caches.open('travel-tickets-inbox'), out = [];
  for (const k of await c.keys()) {
    const r = await c.match(k), bl = await r.blob();
    out.push({ key: k, file: new File([bl], decodeURIComponent(r.headers.get('x-name')), { type: r.headers.get('content-type') }) });
  }
  return out;
}
function zoneOptions(sel, blank) {
  const known = new Set(Object.values(ZONES).flatMap(Object.keys)), extra = [...new Set([sel, phoneZone()])].filter(z => z && !known.has(z));
  const opt = (z, n) => `<option value="${esc(z)}" ${z === sel ? 'selected' : ''}>${esc(n)}（${zoneOffset(z)}）</option>`;
  return `<option value="">${blank}</option>${extra.map(z => opt(z, zoneName(z))).join('')}${Object.entries(ZONES).map(([g, zs]) => `<optgroup label="${g}">${Object.entries(zs).map(([z, n]) => opt(z, n)).join('')}</optgroup>`).join('')}`;
}
function lastZone() { const z = pref('zone'); return validZone(z) ? z : phoneZone(); }
// 憑證上的訂單號對得到已經有的票，問過再放進去；對不到的留在表單
async function intoOld(files) {
  const have = await getAll('bookings'), hits = files.map(f => ({ f, b: ownerOf(f, have) })).filter(x => x.b); if (!hits.length) return false;
  const names = [...new Set(hits.map(x => x.b.title))];
  if (!await ask(`${L`${hits.length} 個檔案的訂單號，對得上已經有的票：`}\n${names.join('\n')}\n${L('要放進這些票嗎？')}`, L('放進去'))) return false;
  try {
    for (const b of new Set(hits.map(x => x.b))) {
      const old = await filesOf(b.id), mine = hits.filter(x => x.b === b).map(x => x.f).filter(f => !old.some(o => o.name === f.name && o.data?.byteLength === f.data.byteLength));
      if (mine.length) await saveBooking({ ...b, words: [b.words, ...mine.map(f => f.words || '')].filter(Boolean).join('\n').slice(0, 8000), updated: Date.now() }, [...old, ...mine].map(({ hint, ocr, inbox, ...f }) => f));
    }
    const c = hits.some(x => x.f.inbox) && await caches.open('travel-tickets-inbox'); if (c) for (const x of hits) if (x.f.inbox) await c.delete(x.f.inbox);
  } catch (e) { toast(dbError(e)); return false; }
  hits.forEach(x => files.splice(files.indexOf(x.f), 1)); persist(); toast(`${L`${hits.length} 個檔案放好了`}`);
  if (!files.length) { dirty = false; landed.push(...hits.map(x => x.b.id)); location.replace(names.length === 1 ? '#/b/' + hits[0].b.id : '#/all'); }
  return true;
}
// 選了自動分的那一趟，或另開一趟：先把那趟固定下來，票才搬得過去
async function settleTrip(n, autos) {
  const t = autos.find(t => t.id === n.trip), to = { id: uid(), name: t ? t.name : L(n.city) || n.title, start: t ? t.start : '', end: t ? t.end : '', cities: '' };
  await write((bs, fs, ts) => { ts.put(to); (t?.items || []).filter(b => b.id !== n.id).forEach(b => bs.put({ ...b, trip: to.id })); });
  n.trip = to.id;
}
async function pageForm(id) {
  const old = id ? await getOne(id) : null, turn = ++round;
  if (id && !old) return missing();
  let files = id ? await filesOf(id) : [], inbox = [];
  const queued = !id && queue.length ? queue.shift() : null, people = byMe(await getAll('people'));
  const trips = await load(), defs = trips.filter(t => t.def), autos = trips.filter(t => !t.def && t.items.some(x => x.id !== id)), b = old || normalize({ type: 'ticket', tz: lastZone() }), v = k => esc(b[k]);
  const more = !!id && ['endDate', 'endTime', 'code', 'address', 'addressLocal', 'phone', 'cancelBy', 'note', 'service', 'coach', 'seat', 'terminal', 'gate', 'addressEnd', 'price', 'source', 'party', 'guest', 'link'].some(k => b[k]) || b.online || b.idcheck;
  dirty = false;
  view.innerHTML = `<h1>${id ? L('編輯這張票') : queued ? `${L`核對第 ${queued.n} 張，共 ${queued.of} 張`}` : L('加入一張票')}</h1>${id || queued ? '' : installNote()}
  <form novalidate id="form" class="slip">
  <div class="slip-top"><div class="thumbs" id="th"></div>
  <label class="btn pick"><input type="file" id="file" multiple accept="image/*,application/pdf,.pdf,.pkpass,application/vnd.apple.pkpass"><span id="pick">${L('加截圖、PDF 或 Wallet 票券')}</span></label><button type="button" class="btn" id="paste">${L('從剪貼簿貼上')}</button><p class="err" id="ferr" role="alert"></p><button type="button" class="plain" id="split" hidden>${L('這些是不同的票，分開核對')}</button></div>
  <div class="slip-main"><p class="hint" id="hint" role="status"></p><p class="lack" id="lack" role="status"></p><details class="fold raw" id="raw" hidden><summary>${L('看讀到的文字')}</summary><pre></pre></details><label>${L('名稱')}<input name="title" value="${v('title')}" placeholder="${L('機場接送，或台北 → 曼谷')}" autocomplete="off"></label><p class="err" id="e-title" role="alert"></p>
  <label>${L('類型')}<select name="type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${b.type === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <div class="two"><label><span id="l1">${L('日期')}</span><input type="date" name="date" value="${v('date')}"></label><label>${L('時間')}<input type="time" name="time" value="${v('time')}"></label></div><p class="err" id="e-date" role="alert"></p>
  <label>${L('城市')}<input name="city" value="${esc(L(b.city))}" placeholder="${L('曼谷')}" autocomplete="off"></label>
  <label>${L('哪裡的時間')}<select name="tz">${zoneOptions(b.tz, L('跟著手機所在地'))}</select></label>
  <label>${L('行程')}<select name="trip"><option value="">${L('依日期自動安排')}</option>${defs.map(t => `<option value="${t.id}" ${b.trip === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}${autos.map(t => `<option value="${t.id}">${esc(`${t.name}　${fmtDate(t.start).split('　')[0]}`)}</option>`).join('')}<option value="new">${L('另開一趟')}</option></select></label>
  <details id="more" ${more ? 'open' : ''}><summary>${L('更多')}</summary>
  <div class="two"><label><span id="l2"></span><input type="date" name="endDate" value="${v('endDate')}"></label><label>${L('時間')}<input type="time" name="endTime" value="${v('endTime')}"></label></div><p class="err" id="e-end" role="alert"></p>
  <label id="ez">${L('抵達地的時間')}<select name="endTz">${zoneOptions(b.endTz, L('和出發地相同'))}</select></label>
  <div class="two even kindf" data-for="flight train"><label data-l="${L('flight:航班|train:車次')}"><input class="mono" name="service" value="${v('service')}" placeholder="ICE 577" autocomplete="off" autocapitalize="characters"></label><label data-for="train">${L('車廂')}<input class="mono" name="coach" value="${v('coach')}" autocomplete="off"></label><label data-for="flight">${L('航廈')}<input class="mono" name="terminal" value="${v('terminal')}" autocomplete="off"></label></div>
  <div class="two even kindf" data-for="flight train ticket event"><label data-for="flight ticket event" data-l="${L('flight:登機門|ticket:入口|event:入口')}"><input class="mono" name="gate" value="${v('gate')}" autocomplete="off"></label><label>${L('座位')}<input class="mono" name="seat" value="${v('seat')}" autocomplete="off"></label></div>
  <label data-for="rental" class="kindf">${L('還車地點，和取車不同才填')}<textarea name="addressEnd">${v('addressEnd')}</textarea></label>
  <label>${L('訂單號')}<input class="mono" name="code" value="${v('code')}" autocomplete="off" autocapitalize="characters"></label>
  <label>${L('地址')}<textarea name="address">${v('address')}</textarea></label>
  <label>${L('當地文字的地址，給司機看')}<textarea name="addressLocal">${v('addressLocal')}</textarea></label>
  <label>${L('電話')}<input class="mono" type="tel" name="phone" value="${v('phone')}"></label>
  <div class="two"><label>${L('免費取消到')}<input type="date" name="cancelBy" value="${v('cancelBy')}"></label><label>${L('時間')}<input type="time" name="cancelTime" value="${v('cancelTime')}"></label></div>
  <label data-for="flight">${L('線上報到')}<select name="checkin">${[[24, L('起飛前 24 小時開放')], [48, L('起飛前 48 小時開放')], [0, L('不用提醒')]].map(([n, t]) => `<option value="${n}" ${b.checkin === n ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  ${people.length ? `<fieldset class="ppl"><legend>${L('旅伴')}</legend>${people.map(p => `<label class="check"><input type="checkbox" name="who" value="${p.id}" ${b.people.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</fieldset>` : ''}
  <div class="two"><label>${L('金額')}<input class="mono" name="price" inputmode="decimal" value="${v('price')}" autocomplete="off"></label><label>${L('幣別')}<select name="cur"><option value=""></option>${[...new Set([b.cur, ...CUR])].filter(Boolean).map(c => `<option ${b.cur === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>
  <label>${L('訂票平台')}<input name="source" list="srcs" value="${v('source')}" autocomplete="off"><datalist id="srcs">${NAMES.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
  <label>${L('官方連結')}<input name="link" type="url" inputmode="url" value="${v('link')}" placeholder="https://" autocomplete="off" autocapitalize="off"></label>
  <div class="two even"><label>${L('人數')}<input name="party" value="${v('party')}" autocomplete="off"></label><label>${L('旅客姓名')}<input name="guest" value="${v('guest')}" autocomplete="off"></label></div>
  <label>${L('備註')}<textarea name="note">${v('note')}</textarea></label>
  <label class="check"><input type="checkbox" name="online" ${b.online ? 'checked' : ''}><span>${L('QR code 會更新，或不能用截圖')}</span></label>
  <label class="check"><input type="checkbox" name="idcheck" ${b.idcheck ? 'checked' : ''}><span>${L('要核對護照或身分證')}</span></label></details></div></form>
  ${dock(L('<div class="row"><button class="btn" id="back">取消</button><button class="btn main" id="save" form="form">儲存</button></div>'))}`;
  const form = $('#form'), btn = $('#save');
  const touched = new Set(id ? [...TEXT, 'type', 'tz', 'endTz'].filter(k => b[k]) : []);
  form.addEventListener('input', e => { if (e.isTrusted) touched.add(e.target.name); });
  // 用讀到的內容預填，不蓋掉已經填過的
  const fill = g => {
    let n = 0;
    for (const [k, x] of Object.entries(g || {})) { const el = form.elements[k]; if (!x || !el || touched.has(k)) continue; if (el.type === 'checkbox') { el.checked = true; touched.add(k); n++; continue; } el.value = k === 'city' ? L(x) : x; if (el.value) { touched.add(k); n++; } }
    if (n) { dirty = true; labels(); if (g.endDate || g.code || g.address || g.service || g.seat || g.phone || g.party) $('#more').open = true; $('#hint').textContent = g.unsure ? L('日期寫法有兩種可能，月和日可能相反。儲存前一定要核對。') : files.some(f => f.ocr) ? L('這些是從圖片認出來的字，可能認錯。對照原圖再儲存。') : L('已經從檔案讀出內容，儲存前看一眼日期和時間。'); }
    if (n || g?.noYear) lack(g);
  };
  // 沒讀到的不猜，直接說是哪幾項
  const lack = g => {
    const el = form.elements, need = [['title', L('名稱')], ['date', L('日期')], ['time', L('時間')], ['code', L('訂單號')], ...(['hotel', 'car', 'rental', 'ticket', 'event'].includes(el.type.value) ? [['address', L('地址')]] : [])].filter(([k]) => !el[k].value).map(x => x[1]);
    $('#lack').textContent = [need.length ? `${L`沒讀到：${need.join(L('、'))}。請自己填。`}` : '', g?.noYear && !el.date.value ? `${L`票上只寫 ${g.noYear}，沒有年份。`}` : ''].filter(Boolean).join(L('　'));
  };
  const fromPlace = () => { // 認得城市就順手選好時區
    const t = form.type.value, r = cities({ type: t, title: form.elements.title.value }), c = r ? place(r[0]) : place(form.city.value) || (form.elements.title.value && place(form.elements.title.value));
    if (c && !touched.has('tz')) form.tz.value = c.tz;
    if (r && !touched.has('endTz') && place(r[1])) form.endTz.value = place(r[1]).tz;
    if (!touched.has('city')) { const n = r ? place(r[1])?.name : c?.name; if (n) form.city.value = L(n); }
  };
  ['title', 'city', 'type'].forEach(k => form.elements[k].addEventListener('change', fromPlace));
  const labels = () => {
    const t = form.type.value;
    $('#l1').textContent = t === 'hotel' ? L('入住日期') : t === 'flight' ? L('起飛日期') : t === 'rental' ? L('取車日期') : L('日期');
    $('#l2').textContent = t === 'hotel' ? L('退房日期') : ['flight', 'train'].includes(t) ? L('抵達日期') : t === 'rental' ? L('還車日期') : L('結束日期');
    $$('[data-for]', form).forEach(x => { x.hidden = !x.dataset.for.split(' ').includes(t); });
    $$('[data-l]', form).forEach(x => { const w = Object.fromEntries(x.dataset.l.split('|').map(y => y.split(':')))[t]; if (w) { if (x.firstChild.nodeType !== 3) x.prepend(''); x.firstChild.data = w; } });
    $('#ez').hidden = !['flight', 'train'].includes(t);
  };
  labels();
  form.type.onchange = () => { labels(); if (['hotel', 'flight', 'train', 'rental', 'event'].includes(form.type.value)) $('#more').open = true; };
  form.addEventListener('input', () => { dirty = true; $$('.err[id^=e-]', form).forEach(x => { x.textContent = ''; }); });
  const draw = () => {
    if (!form.isConnected) return;
    $('#th').innerHTML = files.map((f, i) => `<div class="att"><span class="pic${f.type === PASS ? ' pass' : ''}">${f.type === PASS ? icon('phone') : `<img src="${thumb(f)}" alt="">`}</span><small>${f.type !== PASS && f.qr.length ? `${L`找到 ${f.qr.length} 個條碼`}` : esc(f.name)}</small><button type="button" data-i="${i}" aria-label="${L`移除 ${esc(f.name)}`}">${L('移除')}</button></div>`).join('');
    const read = files.map(f => f.words?.trim()).filter(Boolean).join('\n\n'); $('#raw').hidden = !read || !!id; $('#raw pre').textContent = read.slice(0, 6000);
    $('#split').hidden = !!id || !!queued || files.length < 2;
    $$('#th button').forEach(x => x.onclick = () => { files.splice(+x.dataset.i, 1); dirty = true; draw(); });
  };
  draw();
  const add = async fl => {
    btn.disabled = true; const errs = [], ocr = await ocrReady().catch(() => false);
    for (const [i, x] of fl.entries()) {
      if (!$('#th .bone')) $('#th').insertAdjacentHTML('beforeend', '<div class="att"><span class="pic bone"></span></div>');
      const isPic = /^image\//.test(x.type); $('#pick').textContent = `${isPic && ocr ? L('辨識文字中') : L('處理中')} ${i + 1}／${fl.length}`;
      try {
        const r = await processFile(x, ocr ? readImage : null); r.inbox = x.inbox; if (turn !== round || !form.isConnected) return;
        files.push(r); dirty = true; if (!files.slice(0, -1).some(x => x.hint)) fill(r.hint); draw();
        if (isPic && !ocr && !r.hint) $('#hint').textContent = L('文字辨識還沒下載好，這張先自己填。');
        if (r.total > MAX_PAGES) errs.push(`${L`${x.name}：共 ${r.total} 頁都收好了，只在前 ${MAX_PAGES} 頁找條碼`}`);
      } catch (e) { errs.push(`${x.name}：${e.message}`); }
      if (!form.isConnected) return;
    }
    $$('#th .att:has(>.bone)').forEach(e => e.remove()); $('#pick').textContent = L('加截圖、PDF 或 Wallet 票券'); $('#ferr').textContent = errs.join('\n'); btn.disabled = false;
    // 剩下對不到的另開一張乾淨的表單，不留前一份讀到的內容
    if (!id && !queued && await intoOld(files)) { if (files.length) split(); return; }
    // 讀到不同的票就排隊，一張一張給使用者核對，不直接存
    const xs = files.filter(f => f.hint?.date), k = f => [f.hint.title, f.hint.date, f.hint.time, f.hint.code].join('|');
    if (!id && !queued && xs.length > 1 && xs.length === files.length && new Set(xs.map(k)).size === xs.length && await ask(`${L`讀到 ${xs.length} 張不同的票。要一張一張核對，再收進各自的日期嗎？`}`, L('逐張核對'))) split();
  };
  const split = () => { queue = files.map((f, i) => ({ f, n: i + 1, of: files.length })); dirty = false; pageForm(); scrollTo(0, 0); };
  $('#split').onclick = split;
  $('#paste').onclick = async () => { const p = await readClip(); if (!p) return; if (p.got.length) await add(p.got); else { fill(guess(p.text)); form.dataset.said = p.text; if (!$('#hint').textContent) toast(L('這段文字讀不出日期或訂單號')); } };
  const clearInbox = async () => { if (inbox.length) { const c = await caches.open('travel-tickets-inbox'); for (const x of inbox) await c.delete(x.key); } };
  if (pasteNext) { pasteNext = false; if (pasted) { const { got, text } = pasted; pasted = null; if (got.length) setTimeout(() => add(got)); else if (text) { fill(guess(text)); form.dataset.said = text; } } }
  $('#file').onchange = e => { const fl = [...e.target.files]; e.target.value = ''; add(fl); };
  $('#back').onclick = async () => { const rest = queue.length; if ((dirty || rest) && !await ask(rest ? `${L`這張和後面 ${rest} 張都不收了？已經儲存的會留著。`}` : L('放棄還沒儲存的修改？'), L('放棄'))) return; dirty = false; queue = []; await clearInbox(); if (landed.length) location.replace('#/all'); else back(id ? '#/b/' + id : '#/today'); };
  form.onsubmit = async e => {
    e.preventDefault();
    const n = { ...b, id: b.id || uid(), trip: form.trip.value, type: form.type.value, tz: form.tz.value, endTz: ['flight', 'train'].includes(form.type.value) ? form.endTz.value : '', checkin: +form.checkin.value, people: people.length ? $$('[name=who]', form).filter(x => x.checked).map(x => x.value) : b.people, words: [...files.map(f => f.words || ''), form.dataset.said || ''].join('\n').trim().slice(0, 8000) || b.words || '', online: form.online.checked, idcheck: form.idcheck.checked, updated: Date.now() };
    TEXT.forEach(k => { n[k] = form.elements[k].value.trim(); });
    n.city = place(n.city)?.name || n.city;
    if (n.link && !/^https?:\/\//i.test(n.link)) n.link = 'https://' + n.link;
    n.link = n.link.replace(/^http:/i, 'https:'); n.source = sourceOf(n.source)?.name || n.source;
    $('#e-title').textContent = n.title ? '' : L('取一個認得出來的名稱');
    $('#e-date').textContent = validDate(n.date) ? '' : L('選日期，才知道什麼時候要用');
    $('#e-end').textContent = n.endDate && n.date && ((n.endDate < n.date && n.type !== 'flight') || finishOf(n) <= startOf(n)) ? L('結束要晚於開始') : '';
    if ($('#e-end').textContent) $('#more').open = true;
    if (old && (old.date !== n.date || old.time !== n.time)) n.checked = 0;
    const bad = $$('.err[id^=e-]', form).find(x => x.textContent);
    if (bad) return bad.scrollIntoView({ block: 'center' });
    btn.disabled = true;
    try {
      if (n.trip === 'new' || n.trip.startsWith('auto-')) await settleTrip(n, autos);
      await saveBooking(n, files.map(({ hint, ocr, inbox, ...f }) => f));
      if (queue.length || queued) { const c = files[0]?.inbox && await caches.open('travel-tickets-inbox'); if (c) await c.delete(files[0].inbox); } else await clearInbox();
      dirty = false; persist();
      if (n.tz) setPref('zone', n.tz);
      if (queue.length) { landed.push(n.id); toast(`${L`收好了，還有 ${queue.length} 張`}`); await pageForm(); scrollTo(0, 0); return; }
      toast(L('收好了'));
      const hit = clashes(await getAll('bookings')).filter(c => c.ids.includes(n.id));
      if (id) back('#/b/' + id); else { landed.push(n.id); asked = ''; location.replace('#/all'); }
      if (hit.length) { await new Promise(r => setTimeout(r, 450)); await ask(hit.map(c => c.text).join('\n'), L('知道了'), true); }
    } catch (x) { btn.disabled = false; toast(dbError(x)); }
  };
  if (queued) { files = [queued.f]; dirty = true; fill(queued.f.hint); draw(); return; }
  if (!id) {
    // 別的網站也能把東西送進來，所以先問過才讀
    inbox = await takeInbox(); if (inbox.length && !await ask(`${L`有 ${inbox.length} 項內容從其他 App 或網頁傳進來。是你剛剛分享的嗎？`}\n${L('不是的話按取消，會直接丟掉。')}`, L('是，收下'))) { await clearInbox(); inbox = []; }
    if (inbox.length) {
    const said = inbox.find(x => x.file.name === 'text'), fl = inbox.filter(x => x !== said).map(x => { x.file.inbox = x.key; return x.file; });
    if (dropped.length) fl.push(...dropped.splice(0)); if (fl.length) await add(fl); if (said && form.isConnected) fill(guess(await said.file.text()));
  } else if (dropped.length) add(dropped.splice(0)); }
}

/* ---------- 我的 ---------- */
const top = (t, sub = '') => `<h1>${t}</h1>${sub ? `<p class="lead">${sub}</p>` : ''}`;
const backDock = (more = '') => dock(`<div class="row"><button class="btn" id="back">${L('返回')}</button>${more}</div>`);
const wireBack = (to = '#/me') => { $('#back').onclick = () => back(to); };
const byMe = xs => [...xs].sort((a, b) => b.me - a.me || a.name.localeCompare(b.name));
async function pageMe() {
  const people = byMe(await getAll('people')), trash = await getTrash(), last = +pref('backup') || 0, me = people.find(p => p.me), pals = people.filter(p => !p.me);
  const it = (href, name, note = '') => `<li><a href="#/${href}">${name}<small>${note}</small></a></li>`;
  const ago = last ? dayDiff(wall(last, '').date, todayIn('')) : -1;
  view.innerHTML = `<h1 class="big-h">${L('我的')}</h1>
  <a class="sos" href="#/sos"><b>${L('緊急資訊')}</b><small>${L('當地報警和救護、駐外館處、旅平險')}</small></a>
  <h2 class="sec">${L('旅行文件')}</h2><ul class="links">${it('docs', L('護照與簽證'), me?.expiry ? `${L`效期到 ${esc(fmtDate(me.expiry).split('　')[0])}`}` : L('還沒填'))}${it('people', L('同行旅伴'), pals.length ? `${L`${pals.length} 位`}` : '')}</ul>
  <h2 class="sec">${L('資料')}</h2><ul class="links">${it('import', L('用 AI 找訂單'), L('Muse、Claude Duet'))}${it('settings', L('備份與匯入'), ago < 0 ? L('還沒備份過') : ago ? `${L`上次是 ${ago} 天前`}` : L('今天備份過'))}${it('trash', L('最近刪除'), trash.length ? `${L`${trash.length} 張`}` : '')}</ul>
  <h2 class="sec">${L('設定')}</h2><ul class="links">${it('lock', L('密碼鎖'), hasPin() ? L('開啟') : L('關閉'))}${it('prefs', L('語言與時間格式'))}${it('help', L('使用教學'))}</ul>${installNote()}`;
}
const flag = p => { if (!p.expiry) return ''; const t = todayIn(''); return p.expiry < t ? L('已經過期') : dayDiff(t, p.expiry) < 184 ? L('不到六個月') : ''; };
async function pageDocs() {
  const people = byMe(await getAll('people'));
  view.innerHTML = `${top(L('護照與簽證'), L('只記國別和效期，不用填號碼。很多國家要求護照至少還有六個月，快到時首頁會提醒。'))}
  ${people.length ? `<ul class="links">${people.map(p => `<li><a class="gap" href="#/person/${p.id}"><b>${esc(p.name)}</b><small>${p.expiry ? esc([p.country && L(p.country), `${L`護照效期到 ${fmtDate(p.expiry).split('　')[0]}`}`, flag(p)].filter(Boolean).join(GAP)) : L('還沒填護照效期')}</small>${p.visas.map(v => `<small>${esc(L`${L(v.country)}簽證${v.until ? `${L`到 ${fmtDate(v.until).split('　')[0]}`}` : ''}`)}</small>`).join('')}</a></li>`).join('')}</ul>` : ''}
  ${backDock(`<a class="btn main" href="#/person/${people.some(p => p.me) ? 'new' : 'me'}">${people.some(p => p.me) ? L('加一位旅伴') : L('填我的護照')}</a>`)}`; wireBack();
}
async function pagePeople() {
  const people = byMe(await getAll('people')).filter(p => !p.me), list = await getAll('bookings');
  view.innerHTML = `${top(L('同行旅伴'), L('加進來之後，可以在每張票裡勾選是誰的票，也能用名字搜尋。'))}
  ${people.length ? `<ul class="links">${people.map(p => { const n = list.filter(b => b.people.includes(p.id)).length; return `<li><a href="#/person/${p.id}">${esc(p.name)}<small>${n ? `${L`${n} 張票`}` : ''}</small></a></li>`; }).join('')}</ul>` : `<div class="empty">${art('pair')}<p>${L('還沒有旅伴，自己走也很好。')}</p></div>`}
  ${backDock(`<a class="btn main" href="#/person/new">${L('加一位旅伴')}</a>`)}`; wireBack();
}
async function pagePerson(id) {
  const people = await getAll('people'), old = people.find(p => p.id === id), p = old || cleanPerson({ id: uid(), me: id === 'me' && !people.some(x => x.me), name: id === 'me' ? L('我') : '', country: zh ? '台灣' : '' });
  if (!old && !['me', 'new'].includes(id)) return location.replace('#/people');
  const lands = [...new Set([...CITY.values()].map(c => c.country))], opt = v => `<option value=""></option>${lands.map(c => `<option value="${c}" ${c === v ? 'selected' : ''}>${esc(L(c))}</option>`).join('')}`;
  const visa = (v = { country: '', until: '' }) => `<div class="two even visa"><label>${L('簽證國家')}<select name="vc">${opt(v.country)}</select></label><label>${L('簽證到期')}<input type="date" name="vu" value="${esc(v.until)}"></label></div>`;
  dirty = false;
  view.innerHTML = `${top(p.me ? L('我的護照') : old ? L('編輯旅伴') : L('加一位旅伴'))}<form novalidate id="form" class="slip"><div class="slip-main whole"><label>${L('名字')}<input name="name" value="${esc(p.name)}" autocomplete="off"></label><p class="err" id="e-name" role="alert"></p>
  <label>${L('護照國別')}<select name="country">${opt(p.country)}</select></label><label>${L('護照效期')}<input type="date" name="expiry" value="${esc(p.expiry)}"></label><div id="visas">${p.visas.map(visa).join('')}</div><button type="button" class="plain" id="addv">${L('加一個簽證')}</button></div></form>
  ${old ? `<ul class="links"><li><button id="del">${L('刪除這個人')}</button></li></ul>` : ''}${dock(L('<div class="row"><button class="btn" id="back">取消</button><button class="btn main" id="save" form="form">儲存</button></div>'))}`;
  const f = $('#form'); f.oninput = () => { dirty = true; };
  $('#addv').onclick = () => { $('#visas').insertAdjacentHTML('beforeend', visa()); dirty = true; };
  $('#back').onclick = async () => { if (dirty && !await ask(L('放棄還沒儲存的修改？'), L('放棄'))) return; dirty = false; back('#/me'); };
  f.onsubmit = async e => {
    e.preventDefault(); const name = f.elements.name.value.trim(); $('#e-name').textContent = name ? '' : L('填一個名字'); if (!name) return;
    const n = cleanPerson({ ...p, name, country: f.country.value, expiry: f.expiry.value, updated: Date.now(), visas: $$('.visa', f).map(v => ({ country: $('[name=vc]', v).value, until: $('[name=vu]', v).value })).filter(v => v.country) });
    try { await write((bs, fs, ts, ps) => ps.put(n)); dirty = false; toast(L('存好了')); back('#/me'); } catch (x) { toast(dbError(x)); }
  };
  if ($('#del')) $('#del').onclick = async () => {
    if (!await ask(`${L`刪除「${p.name}」？護照效期和簽證會一起刪掉，無法復原。票會留著。`}`, L('刪除'))) return;
    const raw = await getRaw('bookings');
    try { await write((bs, fs, ts, ps) => { ps.delete(p.id); raw.filter(b => b.people.includes(p.id)).forEach(b => bs.put({ ...b, people: b.people.filter(x => x !== p.id) })); }); dirty = false; back('#/me'); } catch (x) { toast(dbError(x)); }
  };
}
/* 緊急資訊：完全離線，依行程決定先列哪個國家 */
const dial = n => `tel:${n}`, shownNo = n => n.replace(/^(\+(?:66|81|61|420|49|43|421|36|34|39|886))(\d+)$/, '$1 $2');
let sosAt = '';
async function pageSos() {
  const trips = (await load()).filter(t => !t.over), mine = [...new Set(trips.flatMap(t => t.countries))].filter(c => c !== '台灣'), ins = cleanNote(await getNote('insurance')), me = (await getAll('people')).find(p => p.me);
  const known = [...Object.keys(SOS), ...EU_ONLY], all = [...new Set([...mine, ...known])], at = all.includes(sosAt) ? sosAt : mine[0] || known[0], d = SOS[at] || (EU_ONLY.includes(at) ? EU_LOCAL : null), tw = !me?.country || me.country === '台灣';
  const no = (n, k, ...subs) => `<li><a class="call" href="${dial(n)}"><span>${esc(L(k))}${subs.filter(Boolean).map(x => `<small>${esc(L(x))}</small>`).join('')}</span><b class="mono">${esc(shownNo(n))}</b></a></li>`;
  view.innerHTML = `${top(L('緊急資訊'))}<label class="set">${L('國家')}<select id="land">${all.map(c => `<option value="${c}" ${c === at ? 'selected' : ''}>${esc(L(c))}</option>`).join('')}</select></label>
  ${d ? `<ul class="links calls">${d.local.map(([k, n]) => no(n, k)).join('')}</ul>` : `<p class="lead">${L`還沒有查證過${esc(L(at))}的當地電話，出發前先自己查好存起來。`}</p>`}
  ${tw ? `<h2 class="sec">${L('台灣駐外館處')}</h2><p class="lead">${L('急難電話只給車禍、搶劫這類危及安全的狀況。一般護照問題打上班時間的電話。')}</p>
  ${(d?.office || []).map(([name, sos, day, area]) => `<ul class="links calls">${no(sos, name, '急難電話', area)}${day ? no(day, '上班時間') : ''}</ul>`).join('')}<ul class="links calls">${no(MOFA.free, '外交部緊急聯絡中心', '二十四小時，國外撥打要付費')}</ul>` : ''}
  <h2 class="sec">${L('旅平險')}</h2><form id="ins" class="slip"><div class="slip-main whole"><label>${L('保險公司')}<input name="name" value="${esc(ins.name)}" autocomplete="off"></label><label>${L('海外急難電話')}<input class="mono" type="tel" name="phone" value="${esc(ins.phone)}"></label><label>${L('保單號碼')}<input class="mono" name="no" value="${esc(ins.no)}" autocomplete="off"></label></div></form>${ins.phone ? `<ul class="links calls">${no(ins.phone.replace(/[^\d+*#,]/g, ''), ins.name || '保險公司')}</ul>` : ''}
  <details class="fold"><summary>${L`資料來源，${esc(CHECKED)} 查證`}</summary><ul class="links src">${[...(d?.src || []), MOFA.src].map(u => `<li><a target="_blank" rel="noopener" href="${u}">${esc(new URL(u).hostname)}</a></li>`).join('')}</ul><p class="lead">${L('號碼會變，出發前連網打開來源再看一次。')}</p></details>${backDock()}`;
  wireBack(); $('#land').onchange = e => { sosAt = e.target.value; pageSos(); };
  $('#ins').onsubmit = e => e.preventDefault();
  $('#ins').onchange = async () => { const f = $('#ins').elements; try { await write((bs, fs, ts, ps, ns) => ns.put({ id: 'insurance', name: f.name.value.trim(), phone: f.phone.value.trim(), no: f.no.value.trim() })); toast(L('存好了')); } catch (x) { toast(dbError(x)); } };
}
async function pageTrash() {
  const xs = await getTrash();
  view.innerHTML = `${top(L('最近刪除'), `${L`刪掉的票在這裡留 ${KEEP_DAYS} 天，之後連同附件清掉。`}`)}
  ${xs.length ? `<ul class="links trash">${xs.map(b => `<li><span>${esc(b.title)}<small>${esc(fmtDate(b.date).split('　')[0])}${GAP}${L`剩 ${daysLeft(b)} 天`}</small></span><button data-back="${b.id}">${L('找回來')}</button><button data-rm="${b.id}">${L('永久刪除')}</button></li>`).join('')}</ul>` : `<div class="empty">${art('bin')}<p>${L('這裡是空的。')}</p></div>`}${backDock()}`;
  wireBack();
  $$('[data-back]').forEach(x => x.onclick = async () => { try { await bringBack(x.dataset.back); toast(L('放回行程了')); pageTrash(); } catch (e) { toast(dbError(e)); } });
  $$('[data-rm]').forEach(x => x.onclick = async () => { const b = xs.find(b => b.id === x.dataset.rm); if (!await ask(`${L`永久刪除「${b.title}」和它的附件？這個動作無法復原。`}`, L('永久刪除'))) return; try { await purge(b.id); pageTrash(); } catch (e) { toast(dbError(e)); } });
}
async function pagePrefs() {
  view.innerHTML = `${top(L('語言與時間格式'))}<div class="two even"><label class="set">${L('語言')}<select id="lang"><option value="">${L('自動')}</option><option value="zh" ${pref('lang') === 'zh' ? 'selected' : ''}>中文</option><option value="en" ${pref('lang') === 'en' ? 'selected' : ''}>English</option></select></label><label class="set">${L('時間格式')}<select id="clock"><option value="">${L('自動')}</option><option value="24" ${pref('clock') === '24' ? 'selected' : ''}>${L('24 小時制')}</option><option value="12" ${pref('clock') === '12' ? 'selected' : ''}>${L('12 小時制')}</option></select></label></div><p class="lead">${L('日期和金額的寫法跟著手機的地區設定。')}</p>${backDock()}`;
  wireBack(); ['lang', 'clock'].forEach(k => { $('#' + k).onchange = e => { setPref(k, e.target.value); location.reload(); }; });
}
/* ---------- 使用教學 ---------- */
let stepAt = 0;
function pageGuide() {
  const xs = steps(where), jumps = n => where.jump && xs[n][0] === 'home', end = () => { stepAt = 0; setPref('seen', '1'); location.replace(location.hash === '#/guide/again' ? '#/help' : '#/today'); };
  if (stepAt >= xs.length) stepAt = 0;
  view.innerHTML = `<div class="guide"><button class="plain skip">${L('略過')}</button><div class="g-body"></div></div>${dock(`<div class="g-nav"><div class="dots" role="group" aria-label="${L('教學進度')}">${xs.map((x, i) => `<button aria-label="${L`第 ${i + 1} 步，共 ${xs.length} 步`}"></button>`).join('')}</div><button class="btn main" id="next"></button></div>`)}`;
  const box = $('.g-body');
  const draw = (n, focus) => {
    stepAt = n; const [k, t, d] = xs[n];
    box.innerHTML = `<div class="g-stage" aria-hidden="true">${scene(k)}</div><h1>${t}</h1>${Array.isArray(d) ? `<ol class="g-text how">${d.map(x => `<li>${x}</li>`).join('')}</ol>` : `<p class="g-text">${d}</p>`}`;
    $$('.dots button').forEach((b, i) => i === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    $('#next').textContent = jumps(n) ? isIOS ? L('用 Safari 開啟') : L('用瀏覽器開啟') : n === xs.length - 1 ? L('開始使用') : L('下一步'); $('.skip').hidden = n === xs.length - 1;
    ['.g-stage', 'h1', '.g-text'].forEach((q, i) => move($(q, box), { opacity: [0, 1], ...(q === '.g-stage' ? {} : { y: [8, 0] }) }, .28, i * .08)); // 錯開 80 毫秒
    if (focus) view.focus({ preventScroll: true });
  };
  $('.skip').onclick = end; $('#next').onclick = () => jumps(stepAt) ? location.assign(OUT) : stepAt === xs.length - 1 ? end() : draw(stepAt + 1, true);
  $$('.dots button').forEach((b, i) => { b.onclick = () => draw(i, true); });
  const g = $('.guide'); let x0 = null, y0 = 0; const by = d => { const n = stepAt + d; if (n >= 0 && n < xs.length) draw(n); };
  g.onpointerdown = e => { x0 = e.target.closest('button') ? null : e.clientX; y0 = e.clientY; if (x0 != null) g.setPointerCapture(e.pointerId); };
  g.onpointerup = e => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - y0) * 1.3) by(dx < 0 ? 1 : -1); x0 = null; };
  g.onpointercancel = () => { x0 = null; };
  view.onkeydown = e => { if (!$('.guide')) { view.onkeydown = null; return; } if (e.key === 'ArrowRight') by(1); if (e.key === 'ArrowLeft') by(-1); };
  draw(stepAt);
}
function pageHelp() {
  view.innerHTML = `${top(L('使用教學'))}<a class="sos play" href="#/guide/again"><b>${L('看一次動畫')}</b><small>${L('一分鐘看完怎麼加票、出示和備份')}</small></a>
  <div class="folds asks">${topics(isIOS).map(([k, q, a]) => `<details class="fold"><summary>${icon(k)}<span>${q}</span></summary><p class="lead">${a}</p></details>`).join('')}</div>${backDock()}`;
  wireBack();
}
/* ---------- 密碼鎖 ---------- */
async function pageLock() {
  const on = hasPin();
  view.innerHTML = `${top(L('密碼鎖'), L('打開 TripDeck 時要先輸入密碼。它擋住拿起你手機的人，但資料本身沒有加密，備份檔也沒有。'))}
  ${on ? `<ul class="links"><li><button id="off">${L('關閉密碼鎖')}</button></li></ul>${backDock()}` : `<form id="form" class="slip"><div class="slip-main whole"><label>${L('設四到八位數字')}<input name="a" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8"></label><label>${L('再輸入一次')}<input name="b" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8"></label><p class="err" role="alert"></p></div></form>${backDock(`<button class="btn main" form="form">${L('開啟')}</button>`)}`}`;
  wireBack();
  if (on) { $('#off').onclick = async () => { if (await askPin(true)) { clearPin(); toast(L('密碼鎖關掉了')); pageLock(); } }; return; }
  $('#form').onsubmit = async e => {
    e.preventDefault(); const { a, b } = e.target.elements, err = $('.err', e.target);
    err.textContent = !validPin(a.value) ? L('要四到八位數字') : a.value !== b.value ? L('兩次輸入不一樣') : ''; if (err.textContent) return;
    try {
      const code = await setPin(a.value);
      view.innerHTML = `${top(L('記下救援碼'), L('忘記密碼時用它打開。只會顯示這一次，抄在紙上或存進密碼管理工具，不要只存在這支手機的相簿。'))}<p class="rescue mono">${esc(code)}</p>${dock(`<div class="row"><button class="btn" id="cp">${L('複製')}</button><button class="btn main" id="ok">${L('記好了')}</button></div>`)}`;
      $('#cp').onclick = () => copy(code); $('#ok').onclick = () => location.replace('#/me');
    } catch { err.textContent = L('沒有設定成功，再試一次'); }
  };
}
// 蓋住整個畫面，答對才放行。確認身分時可以取消
function askPin(cancel = false) {
  const el = $('#lock'); el.hidden = false; document.body.classList.add('locked');
  for (const s of ['#view', '#tabs', '#sheet']) $(s).inert = true;
  el.innerHTML = `<form autocomplete="off"><h1>TripDeck</h1><label>${L('密碼')}<input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="16"></label><p class="err" role="alert"></p><button class="btn main">${L('打開')}</button><button type="button" class="plain" id="lost">${L('忘記密碼，用救援碼')}</button>${cancel ? `<button type="button" class="plain" id="no">${L('取消')}</button>` : ''}</form>`;
  const pin = $('#pin'), err = $('.err', el), f = $('form', el); pin.focus();
  return new Promise(ok => {
    const end = v => { el.hidden = true; el.innerHTML = ''; $('#view').inert = $('#tabs').inert = opened; $('#sheet').inert = false; if (!opened) document.body.classList.remove('locked'); ok(v); };
    $('#lost').onclick = () => { pin.inputMode = 'text'; pin.type = 'text'; pin.autocapitalize = 'characters'; pin.value = ''; pin.placeholder = 'XXXX-XXXX-XXXX'; pin.focus(); };
    if (cancel) $('#no').onclick = () => end(false);
    f.onsubmit = async e => {
      e.preventDefault(); const w = waitFor(); if (w) { err.textContent = `${L`錯太多次，等 ${w} 秒再試`}`; return; }
      const r = await tryPin(pin.value);
      if (!r) { pin.value = ''; err.textContent = L('密碼不對'); return; }
      if (r === 'key' && !cancel) { clearPin(); toast(L('密碼鎖關掉了，到「我的」重設一組')); }
      end(true);
    };
  });
}
/* ---------- 備份與匯入 ---------- */
async function offlineReady() {
  if (!navigator.serviceWorker?.controller) return false;
  for (const k of await caches.keys()) if (/^travel-tickets-app-/.test(k) && await (await caches.open(k)).match('./')) return true;
  return false;
}
const mb = n => n < 1e5 ? `${Math.max(0, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`;
async function measure() { // 一次只讀一個檔，避免整批塞進記憶體
  let original = 0, extra = 0, own = await fileOwners(), n = 0;
  for (const { bid } of own) for (const f of await filesOf(bid)) { const s = sizeOf(f); original += s.original; extra += s.extra; n++; }
  let app = 0; for (const k of await caches.keys()) if (k.startsWith('travel-tickets-')) { const c = await caches.open(k); for (const r of await c.keys()) app += (await (await c.match(r)).blob()).size; }
  return { original, extra, app, n };
}
const ocrState = async () => await ocrReady().catch(() => false) ? L('已下載，沒有網路也能認字') : L('還沒下載');
async function pageSettings() {
  const n = (await getAll('bookings')).length, last = +pref('backup') || 0;
  const keep = await navigator.storage?.persisted?.().catch(() => false), ready = await offlineReady(), ocr = await ocrReady().catch(() => false);
  view.innerHTML = `${top(L('備份與匯入'))}<p class="ready ${ready ? 'ok' : ''}"><span class="yes">${icon('check')}</span><span class="no">${icon('offline')}</span><span id="off">${ready ? L('已準備好，沒有網路也能開') : L('還沒準備好，連網後重新打開一次')}</span></p>${installNote()}
  <p class="lead">${L('備份是一個檔案，包含所有票、原檔、旅伴和護照效期。沒有加密，只傳給信任的人。')}</p>
  <ol class="steps"><li>${L('按下面的「製作備份」，再按一次儲存')}</li><li>${isIOS ? L('選「儲存到檔案」，放進 iCloud 雲碟的 TripDeck 資料夾') : L('存到雲端硬碟的 TripDeck 資料夾，不要只留在這支手機')}</li><li>${L('換手機時，在新手機打開這一頁，按「還原備份」選那個檔')}</li></ol>
  <p class="note"><strong>${L('重開機、換電信卡都不影響。')}</strong>${L('刪掉主畫面圖示、清除瀏覽器資料、換手機時，資料可能不見，要靠備份檔還原。')}</p>
  <label class="btn pick"><input type="file" id="rs" accept=".zip,application/zip"><span>${L('還原備份')}</span></label><p class="err" role="alert"></p>
  <dl class="facts wide"><div><dt>${L('上次備份')}</dt><dd>${last ? esc(fmtDate(wall(last, '').date).split('　')[0]) : L('還沒備份過')}</dd></div>
  <div><dt>${L('截圖認字')}</dt><dd id="ocr">${ocr ? L('已下載，沒有網路也能認字') : L('還沒下載，約 8 MB')}</dd>${ocr ? '' : `<button id="getocr">${L('下載')}</button>`}</div>
  <div><dt>${L('資料保留')}</dt><dd>${keep ? L('瀏覽器答應不自動清除') : L('空間不足時可能被清除，請留一份備份')}</dd></div>
  <div><dt>${L('已用空間')}</dt><dd id="size">${L('計算中')}</dd></div>
  <div><dt>${L('隱私')}</dt><dd>${L('資料只存在這支手機，不會上傳。護照號碼和信用卡號不要放進來。')}</dd></div></dl>
  ${backDock(`<button class="btn main" id="bk" ${n ? '' : 'disabled'}>${L('製作備份')}</button>`)}`;
  wireBack();
  measure().then(s => { if ($('#size')) $('#size').innerHTML = `${L`${n} 張票，${s.n} 個附件`}<br>${L`原檔 ${mb(s.original)}`}<br>${L`縮圖和條碼 ${mb(s.extra)}`}<br>${L`TripDeck 本身 ${mb(s.app)}`}`; }).catch(() => { if ($('#size')) $('#size').textContent = L('算不出來'); });
  if ($('#getocr')) $('#getocr').onclick = async e => { e.target.disabled = true; $('#ocr').textContent = L('下載中'); try { await getOcr(); } catch { toast(L('下載沒有完成，連網後再試')); } if ($('#ocr')) $('#ocr').textContent = await ocrState(); if (e.target.isConnected) e.target.hidden = await ocrReady(); e.target.disabled = false; };
  let made;
  $('#bk').onclick = async e => {
    const bt = e.currentTarget, done = () => { setPref('backup', String(Date.now())); toast(L('備份檔交出去了，確認它有存好')); };
    if (made) { // 第二次點擊才分享，iPhone 規定分享必須緊接在點擊之後
      if (isIOS && navigator.canShare?.({ files: [made] })) { try { await navigator.share({ files: [made] }); done(); } catch (x) { if (x.name !== 'AbortError') $('.err').textContent = L('分享失敗：') + x.message; } }
      else { const a = document.createElement('a'), u = URL.createObjectURL(made); a.href = u; a.download = made.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); done(); }
      return;
    }
    bt.disabled = true; bt.textContent = L('製作中');
    try { made = await makeBackup(); bt.textContent = L('儲存備份檔'); } catch (x) { bt.textContent = L('製作備份'); $('.err').textContent = L('備份失敗：') + x.message; }
    bt.disabled = false;
  };
  $('#rs').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!await ask(L('還原這份備份？相同的票會換成備份裡的版本，其他票保留。'), L('還原'))) return;
    try { const c = await restore(f); persist(); toast(`${L`已還原 ${c} 張票`}`); go('/all'); } catch (x) { $('.err').textContent = x.name === 'QuotaExceededError' ? dbError(x) : x.message; }
  };
}
/* 用 AI 整理：把說明傳給 AI → 貼回結果 → 逐筆核對、可改 → 才存。
   這兩頁顯示貼進來的內容時只用 textContent 和 value，不用 innerHTML */
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag), { text, on, data, ...p } = o; if (text != null) e.textContent = text; Object.assign(e, p); for (const [k, v] of Object.entries(data || {})) e.dataset[k] = v; for (const [k, f] of Object.entries(on || {})) e.addEventListener(k, f); e.append(...kids.flat().filter(Boolean)); return e; };
const looksAI = t => { try { return readAI(t).items.length > 0; } catch { return false; } };
// 首頁、＋、第二步共用：讀剪貼簿，讀不到就留一個格子自己貼
async function pasteAI() {
  const p = await readClip();
  if (!p || !p.text) { pasteFail = true; pasteWhy = p ? L('剪貼簿裡是圖片。要複製 AI 回覆的文字。') : ''; setPref('ai', '1'); } else pasted = p;
  if (current === '#/import') pageImport(); else go('/import');
}
let pasteWhy = '';
async function pageImport() {
  const said = pasted?.text || ''; pasted = null;
  if (said || pref('ai') || pasteFail) return pageBack(said);
  const trips = (await load()).filter(t => !t.over && t.start < '9999').slice(0, 4), span = t => `${fmtDate(t.start).split('　')[0]}${t.end && t.end !== t.start ? ` – ${fmtDate(t.end).split('　')[0]}` : ''}`;
  const picks = [{ k: 'all', t: L('全部還沒出發的旅行'), s: trips.length ? L('之前匯入過也選這個，已經有的不會重複') : L('最省事，什麼都不用填'), w: '' }, ...trips.map((t, i) => ({ k: 't' + i, t: t.name, s: span(t), w: `${t.name}，${t.start} – ${t.end}` })), { k: 'own', t: L('指定地點和日期') }];
  let at = 'all'; const own = el('input', { id: 'place', placeholder: L('例如：義大利'), autocomplete: 'off', ariaLabel: L('目的地') }), a = el('input', { type: 'date', id: 'from' }), z = el('input', { type: 'date', id: 'to' });
  const words = () => prompt(at === 'own' ? [own.value.trim(), [a.value, z.value].filter(Boolean).join(' – ')].filter(Boolean).join('，') : picks.find(p => p.k === at).w);
  const box = el('form', { className: 'ownbox', hidden: true, on: { submit: e => e.preventDefault(), input: () => paint() } }, el('label', { text: L('要去哪裡') }, own), el('div', { className: 'two even' }, el('label', { text: L('哪天出發') }, a), el('label', { text: L('哪天回來') }, z)));
  const list = el('div', { className: 'picks', role: 'radiogroup', ariaLabel: L('要找哪些訂單') }, picks.map(p => el('button', { type: 'button', data: { k: p.k }, on: { click: () => { at = p.k; paint(); if (at === 'own') own.focus(); } } }, el('span', {}, el('b', { text: p.t }), p.s && el('small', { text: p.s })))));
  const send = el('button', { className: 'btn main', id: navigator.share ? 'sh' : 'cp', text: navigator.share ? L('傳給 AI App') : L('複製給 AI') }), alt = navigator.share && el('button', { className: 'plain', type: 'button', id: 'cp', text: L('清單裡沒有？改用複製') });
  const paint = () => {
    list.querySelectorAll('button').forEach(b => { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(b.dataset.k === at)); }); box.hidden = at !== 'own';
    const off = at === 'own' && !own.value.trim(); send.disabled = off; if (alt) alt.disabled = off; if ($('pre', view)) $('pre', view).textContent = words();
  };
  const next = () => { setPref('ai', '1'); pageImport(); };
  const cp = async () => { await copy(words(), L('複製好了，去 AI 的 App 貼上送出')); next(); };
  if (alt) alt.onclick = cp;
  send.onclick = navigator.share ? async () => { try { await navigator.share({ text: words() }); next(); } catch (e) { if (e.name !== 'AbortError') cp(); } } : cp;
  view.replaceChildren(el('p', { className: 'step', text: L('第一步，共兩步') }), el('h1', { text: L('要找哪些訂單？') }), list, box,
    el('p', { className: 'lead', text: L('按下面的按鈕，選 Muse 或 Claude Duet，送出就好。它們的 App 要先連好 Gmail。') }), ...(alt ? [alt] : []),
    el('details', { className: 'fold raw' }, el('summary', { text: L('看會傳出去的內容') }), el('pre')),
    el('p', { className: 'note', text: L('用 AI 整理時，訂單內容會經過那家 AI 服務。TripDeck 本身不會上傳，資料仍然只存在這支手機裡。') }),
    el('div', { className: 'dock' }, el('div', { className: 'row' }, el('button', { className: 'btn', id: 'back', text: L('返回'), on: { click: () => back('#/today') } }), send)));
  paint(); scrollTo(0, 0);
}
function pageBack(said) {
  const read = async text => {
    const { items, broken, twice } = readAI(text);
    if (items.length) return review(matchOld(items, await getRaw('bookings')), broken, twice);
    $('.err').textContent = L('這段文字裡沒有找到訂單。回到 AI 的 App，複製它的整段回覆，再貼一次。'); $('#byhand').open = true;
  };
  view.replaceChildren(el('p', { className: 'step', text: L('第二步，共兩步') }), el('h1', { text: L('把 AI 的回覆貼回來') }),
    el('ol', { className: 'ways' }, el('li', {}, el('p', { text: L('打開 AI 的 App，等它回覆完。') })), el('li', {}, el('p', { text: L('複製它的整段回覆。') })), el('li', {}, el('p', { text: L('回到這裡，按「貼上 AI 的回覆」。') }))),
    el('p', { className: 'err', text: pasteWhy }),
    el('details', { className: 'fold', id: 'byhand', open: pasteFail || !!said }, el('summary', { text: L('按了沒反應，自己貼在這裡') }), el('textarea', { id: 'paste', rows: 6, value: said, spellcheck: false, ariaLabel: L('AI 的回覆') }), el('button', { className: 'btn', id: 'im', text: L('讀這段文字') })),
    el('button', { className: 'plain', id: 'again', text: L('重新傳一次給 AI') }),
    el('div', { className: 'dock' }, el('div', { className: 'row' }, el('button', { className: 'btn', id: 'back', text: L('返回') }), el('button', { className: 'btn main', id: 'pa', text: L('貼上 AI 的回覆') }))));
  pasteFail = false; pasteWhy = ''; $('.err').setAttribute('role', 'alert'); scrollTo(0, 0);
  $('#back').onclick = () => back('#/today'); $('#again').onclick = () => { setPref('ai', ''); pageImport(); };
  $('#pa').onclick = pasteAI; $('#im').onclick = () => read($('#paste').value);
  if (said) read(said);
}
let pasteFail = false;
const ASK = [['title', '名稱'], ['type', '類型'], ['date', '開始日期', 'date'], ['time', '開始時間', 'time'], ['endDate', '結束日期', 'date'], ['endTime', '結束時間', 'time'], ['tz', '時區'], ['endTz', '抵達地時區'], ['city', '城市'], ['code', '訂單號'], ['source', '訂票平台'], ['address', '地址（英文或中文）'], ['addressLocal', '地址（當地文字）'], ['phone', '電話', 'tel'], ['guest', '旅伴姓名'], ['party', '人數'], ['cancelBy', '免費取消到', 'date'], ['cancelTime', '取消時間', 'time'], ['service', '航班或車次'], ['coach', '車廂'], ['seat', '座位'], ['terminal', '航廈'], ['gate', '登機門或入口'], ['addressEnd', '還車地點'], ['link', '官方連結', 'url'], ['note', '備註']];
const ONLY = { endTz: ['flight', 'train'], service: ['flight', 'train'], coach: ['train'], seat: ['flight', 'train', 'ticket', 'event'], terminal: ['flight'], gate: ['flight', 'ticket', 'event'], addressEnd: ['rental'] };
const readable = (k, v) => !v ? L('空白') : v === true ? L('是') : ['date', 'endDate', 'cancelBy'].includes(k) ? fmtDate(v).split('　')[0] : ['time', 'endTime', 'cancelTime'].includes(k) ? clock(v) : k === 'tz' || k === 'endTz' ? zoneName(v) : k === 'type' ? TYPES[v] : v;
async function review(xs, broken, twice = 0) {
  // 先照存好後的樣子分一次行程，讓使用者存之前就看到
  for (const x of xs) { x.touched = new Set(); x.keys = () => plan(x.b, x.old, x.touched).filter(k => k !== 'code' || !x.old.code || x.touched.has(k)); x.pick = { new: 'new', ask: '', gone: 'skip' }[x.kind] ?? (x.keys().length ? 'update' : 'skip'); }
  const put1 = x => x.pick === 'new' ? normalize(x.b) : merge(x.b, x.old, x.keys());
  const fresh = xs.filter(x => x.kind === 'new' || x.kind === 'ask'), known = xs.filter(x => !fresh.includes(x));
  const have = await getAll('bookings'), defs = await getAll('trips'), later = fresh.map(x => x.old ? merge(x.b, x.old, x.keys()) : normalize(x.b)), mine = new Map(later.map((b, i) => [b.id, fresh[i]]));
  const groups = groupTrips([...have.filter(b => !mine.has(b.id)), ...later.filter(b => b.date)], defs).map(t => ({ t, old: t.items.some(b => !mine.has(b.id) || mine.get(b.id).old), xs: t.items.filter(b => mine.has(b.id)).map(b => mine.get(b.id)) })).filter(g => g.xs.length), lost = fresh.filter(x => !x.old && !x.b.date);
  if (lost.length) groups.push({ t: null, xs: lost });
  const done = async () => {
    const go1 = xs.filter(x => x.pick === 'new' || x.pick === 'update'), put = go1.map(put1), shown = go1.filter(x => fresh.includes(x) || x.pick === 'new' || x.kind === 'gone').length;
    const sad = xs.find(x => (x.pick === 'new' || x.pick === 'update') && (x.pick === 'new' ? !x.b.title || !validDate(x.b.date) : false));
    if (sad) { sad.box.open = true; sad.box.scrollIntoView({ block: 'start' }); $('.err').textContent = L('名稱和日期要填，才存得進去。'); return; }
    $('#ok').disabled = true;
    try { await write(bs => put.forEach(b => bs.put(b))); persist(); dirty = false; setPref('ai', ''); openTrips.clear(); landed.push(...put.filter((b, i) => fresh.includes(go1[i])).map(b => b.id)); toast(shown ? `${L`存好 ${shown} 張`}` : L('都已經有了，沒有重複加入')); location.replace('#/all'); } catch (e) { tell(); $('.err').textContent = dbError(e); }
  };
  const tell = () => {
    const wait = xs.filter(x => !x.pick).length, n = xs.filter(x => (x.pick === 'new' || x.pick === 'update') && (fresh.includes(x) || x.pick === 'new' || x.kind === 'gone')).length;
    $('#ok').textContent = wait ? `${L`還有 ${wait} 張要選`}` : n ? `${L`存入 ${n} 張`}` : L('完成'); $('#ok').disabled = !!wait;
  };
  const card = x => {
    x.same = x.kind === 'same' || x.kind === 'gone';
    const head = el('b'), line = el('small'), lack = el('small', { className: 'miss' }), diff = el('small'), acts = el('div', { className: 'pickone' });
    const paint = () => {
      const b = x.b, gone = lacks(b), core = gone.filter(k => ['title', 'date', 'time', 'code'].includes(k)); head.textContent = b.title || L('沒有名稱');
      line.textContent = [TYPES[b.type], b.date && fmtDate(b.date).split('　')[0], b.time && clock(b.time), b.code].filter(Boolean).join(GAP);
      lack.textContent = core.length ? `${L`沒抓到：${core.map(nameOf).join(L('、'))}`}` : ''; lack.hidden = !core.length || x.same; box.classList.toggle('out', x.pick === 'skip' && !x.same);
      const d = x.old && x.kind !== 'gone' ? x.keys() : [], list = d.map(k => { const n = nameOf(ASK.find(a => a[0] === k)?.[1] || { online: 'QR code 會更新', idcheck: '要核對證件', price: '金額', cur: '幣別' }[k]); return x.old[k] ? `${n} ${readable(k, x.old[k])} → ${readable(k, b[k])}` : n; }).join(L('、'));
      diff.textContent = !x.old ? '' : x.kind === 'gone' ? L('你之前刪掉了這張。') : x.kind === 'same' ? (d.length ? `${L('會補上：')}${list}` : '') : x.maybe ? `${L`可能和手機裡的「${x.old.title}」是同一張。`}${x.old.code && b.code && x.old.code !== b.code ? `${L`訂單號不同：${x.old.code}、${b.code}`}` : ''}` : `${L('手機裡已經有這張。不一樣的：')}${list || L('名稱')}`; diff.hidden = !diff.textContent;
      for (const w of box.querySelectorAll('label[data-k]')) { const k = w.dataset.k; w.classList.toggle('lacking', k === 'address' || k === 'addressLocal' ? gone.includes('address') : gone.includes(k)); w.hidden = !!ONLY[k] && !ONLY[k].includes(b.type); }
      acts.querySelectorAll('button').forEach(a => a.setAttribute('aria-pressed', String(a.dataset.v === x.pick)));
    };
    const field = ([k, n, kind]) => {
      const now = x.b[k] || '', set = e => { x.b[k] = e.target.value.trim(); x.touched.add(k); dirty = true; if (k === 'link' && x.b.link && !/^https:\/\//i.test(x.b.link)) x.b.link = ''; paint(); };
      let input;
      if (k === 'type') input = el('select', { on: { change: set } }, Object.entries(TYPES).map(([v, t]) => el('option', { value: v, text: t, selected: v === now })));
      else if (k === 'tz' || k === 'endTz') { input = el('select', { on: { change: set } }, el('option', { value: '', text: L('還沒選') }), [...new Set([now, ...Object.values(ZONES).flatMap(Object.keys)])].filter(Boolean).map(z => el('option', { value: z, text: zoneName(z), selected: z === now }))); }
      else input = el(['address', 'addressLocal', 'note'].includes(k) ? 'textarea' : 'input', { value: now, autocomplete: 'off', ...(kind ? { type: kind } : {}), on: { input: set } });
      return el('label', { data: { k } }, el('span', { text: L(n) }), input);
    };
    const box = el('details', { className: 'one' }, el('summary', {}, el('span', {}, head, line, lack, diff)), x.warn.map(w => el('p', { className: 'lead', text: w })), el('form', { className: 'asks2', on: { submit: e => e.preventDefault() } }, ASK.map(field)));
    x.box = box;
    const opt = (v, t) => el('button', { type: 'button', text: t, data: { v }, on: { click: () => { x.pick = v; paint(); tell(); } } });
    // 一顆字按鈕，在「加入」和「不加」之間切換
    const flip = (on, off, yes, no) => el('button', { type: 'button', className: 'plain', text: x.pick === yes ? off : on, on: { click: e => { x.pick = x.pick === yes ? no : yes; e.currentTarget.textContent = x.pick === yes ? off : on; dirty = true; paint(); tell(); } } });
    const was = x.pick;
    acts.append(...(x.kind === 'new' ? [flip(L('加回來'), L('不要這張'), 'new', 'skip')] : x.kind === 'gone' ? [flip(L('加回來'), L('不要這張'), 'update', 'skip')] : x.kind === 'same' ? [flip(L('這是另一張，也要加入'), L('不要加入'), 'new', was)] : x.maybe ? [opt('update', L('是同一張')), opt('new', L('另外加入'))] : [opt('update', L('更新')), opt('skip', L('略過')), opt('new', L('另外加入'))]));
    paint(); return el('li', {}, box, acts);
  };
  const trips = groups.filter(g => g.t && !g.old).length, news = fresh.filter(x => x.kind === 'new').length;
  view.replaceChildren(el('h1', { text: news ? `${L`${news} 張新的票`}` : fresh.length ? L('有幾張要確認') : L('沒有新的票') }), el('p', { className: 'lead', text: !fresh.length ? L('AI 找到的票，手機裡都已經有了，不會重複加入。') : `${trips > 1 ? L`分成 ${trips} 趟。` : ''}${L('對照一下日期和時間。點一張可以打開修改。')}` }),
    ...[broken && el('p', { className: 'note', text: L('這段文字有缺漏，只讀出看得懂的部分。票的數量也核對一下。') }), twice && el('p', { className: 'lead', text: `${L`AI 重複列出的 ${twice} 張已經合併。`}` })].filter(Boolean), ...groups.flatMap(g => [el('h2', { className: 'sec' }, el('span', { text: g.t ? g.t.name : L('還沒有日期') }), g.t && el('small', { text: g.old ? L('加進已有的行程') : tripMeta({ ...g.t, countries: [] }) })), el('ul', { className: 'found' }, g.xs.map(card))]),
    ...[known.length && el('details', { className: 'fold known' }, el('summary', {}, el('span', { text: `${L`已經有的 ${known.length} 張`}` }), el('small', { text: L('不會重複加入') })), el('ul', { className: 'found' }, known.map(card)))].filter(Boolean),
    el('p', { className: 'err' }), ...(fresh.length ? [el('p', { className: 'lead', text: L('存好後，再把官方的 PDF 或截圖加進每張票。') }), el('p', { className: 'lead', text: L('分錯趟也沒關係，存好後打開那張票，按「修改這張票」，在「行程」換一趟。') })] : []),
    el('div', { className: 'dock' }, el('div', { className: 'row' }, el('button', { className: 'btn', id: 'back', text: L('不存了') }), el('button', { className: 'btn main', id: 'ok' }))));
  $('.err').setAttribute('role', 'alert'); $('#ok').onclick = done; $('#back').onclick = async () => { if (dirty && !await ask(L('放棄還沒儲存的修改？'), L('放棄'))) return; dirty = false; go('/today'); }; tell(); scrollTo(0, 0);
}

/* ---------- 路由 ---------- */
const TABS = [['today', L('現在')], ['all', L('行程')], ['add', ''], ['me', L('我的')]], BASE = ['today', 'all', 'me'], SHEETS = ['b', 'add'];
// 往下捲時，大標題縮成頂部的小標題
const barEl = $('#bar'); let headAt = 0;
function heading() {
  const name = drawn, h = $('h1:not(.sr)', view); $('b', barEl).textContent = name === 'today' ? L('現在') : h?.textContent || '';
  headAt = name === 'today' ? 24 : h ? h.getBoundingClientRect().bottom + scrollY - 12 : 40; barEl.hidden = ['show', 'driver', 'guide'].includes(name); onScroll();
}
const onScroll = () => barEl.classList.toggle('on', scrollY > headAt);
addEventListener('scroll', onScroll, { passive: true });
let current = '', fresh = false, base = 'today', drawn = '';
const onToday = () => /^#\/today|^$/.test(current);
async function route() {
  const h = location.hash || '#/today';
  if ((dirty || queue.length) && h !== current) { // 手勢返回時保護未儲存的內容
    history.pushState(null, '', current);
    if (!await ask(L('放棄還沒儲存的修改？'), L('放棄'))) return;
    dirty = false; queue = []; return location.replace(h);
  }
  const [, p, id, x] = h.split('/');
  if (fresh && p === 'today') { current = h; return location.reload(); } // 換成新版
  current = h; inApp++;
  lock?.release?.().catch(() => {}); lock = null;
  const pages = { today: () => pageToday(), all: pageAll, me: pageMe, new: () => pageForm(), edit: () => pageForm(id), b: () => pageBooking(id), add: pageAdd, show: () => pageShow(id, x), driver: () => pageDriver(id), import: pageImport, settings: pageSettings, trip: () => pageTrip(id), check: () => pageCheck(id), plan: () => pagePlan(id), docs: pageDocs, people: pagePeople, person: () => pagePerson(id), sos: pageSos, trash: pageTrash, prefs: pagePrefs, lock: pageLock, help: pageHelp, guide: pageGuide };
  const name = Object.hasOwn(pages, p) ? p : 'today';
  const tabs = n => { document.body.dataset.page = n; $('#tabs').innerHTML = TABS.map(([k, t]) => k === 'add' ? `<a class="plus" href="#/add" aria-label="${L('加入一張票')}">${icon('plus')}</a>` : `<a href="#/${k}" ${n === k ? 'aria-current="page"' : ''}>${t}</a>`).join(''); };
  try {
    if (SHEETS.includes(name)) { // 內容用底部面板蓋在原本的頁面上
      if (drawn !== base) { tabs(base); await pages[base](); drawn = base; }
      const was = opened, src = !was && name === 'b' && tap?.href === h && tap.el.isConnected && document.startViewTransition && !still.matches ? (tap.el.closest('.stub') || tap.el) : null; tap = null; sheet.className = '';
      if (src) { grow(src, pages[name]); return; }
      await pages[name](); if ($('.sheet-body')) { if (was) sheet.focus({ preventScroll: true }); else openSheet(); }
      return;
    }
    if (opened && name === drawn) { // 收起面板，底下的頁面還在
      if (stale) { stale = false; const y = scrollY; shown = ''; await (name === 'today' ? pageToday(true) : pages[name]()); scrollTo(0, y); }
      slideAway(); if (leaving) { const x = leaving; leaving = ''; stale = false; leave(x); } return;
    }
    closeNow(); stale = false;
    if (BASE.includes(name)) { if (name !== base) asked = ''; base = name; }
    tabs(name); drawn = name; view.classList.remove('seeking'); const before = view.firstElementChild, slow = setTimeout(() => { if (name !== 'show' && view.firstElementChild === before) view.innerHTML = bones; }, 180); /* 頁面已經畫出來就不能再蓋上骨架 */ try { await pages[name](); } finally { clearTimeout(slow); }
  } catch (e) { closeNow(); view.innerHTML = `<h1>${L('票讀不出來')}</h1><p class="lead">${esc(e.message)}</p>`; }
  scrollTo(0, 0); view.focus({ preventScroll: true });
  heading(); view.classList.remove('in'); if (!['today', 'show', 'guide'].includes(name)) { void view.offsetWidth; view.classList.add('in'); setTimeout(() => view.classList.remove('in'), 320); }
}

/* ---------- 啟動 ---------- */
// 舊手機跑毛玻璃會卡，改用不透明底色
if ((navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2) document.documentElement.classList.add('solid');
// 被放進別的網頁裡就不啟動，避免有人蓋上假按鈕騙點擊
const framed = window.top !== window.self;
const AWAY = 5 * 6e4; let left = 0, locked = framed, swap = () => {};
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') { left = Date.now(); if (hasPin()) document.body.classList.add('away'); return; }
  if (hasPin() && !locked && Date.now() - left > AWAY) { locked = true; document.body.classList.remove('away'); await askPin(); locked = false; }
  document.body.classList.remove('away');
  if (/^#\/(show|driver)/.test(current)) keepAwake();
  else if (onToday() && !locked) { swap(); route(); }
});
setInterval(() => { if (document.visibilityState === 'visible' && onToday() && !locked && !opened) pageToday(true).catch(() => {}); }, 20000);
// 閒下來才做的整理：清掉過期的刪除、替舊附件補縮圖、下載認字用的檔案
async function tidyUp() {
  await sweep().catch(() => {});
  if (pref('slim') !== '4') {
    try { for (const { bid } of await fileOwners()) for (const f of await filesOf(bid)) if (!f.thumb && f.type !== PASS) { await slim(f.id); await new Promise(r => setTimeout(r, 50)); } setPref('slim', '4'); } catch { /* 下次再試 */ }
  }
  if (isApp && navigator.onLine && !navigator.connection?.saveData && await offlineReady()) getOcr().catch(() => {});
}
(async () => {
  if (framed) { const a = document.createElement('a'); a.className = 'btn main'; a.target = '_blank'; a.rel = 'noopener'; a.href = location.pathname; a.textContent = L('直接開啟 TripDeck'); view.replaceChildren(a); return; }
  persist();
  if (hasPin()) { locked = true; await askPin(); locked = false; }
  // 第一次打開、還沒有票時，先放教學
  if (!pref('seen') && /^(#\/today)?$/.test(location.hash) && !(await getRaw('bookings').catch(() => [1])).length) history.replaceState(null, '', '#/guide');
  addEventListener('hashchange', route);
  await route();
  setTimeout(tidyUp, 4000);
})();
if (!framed && 'serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { fresh = true; if (onToday() && !opened && !asked && !locked) location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(async reg => {
    // 新版裝好後，只在首頁、沒有開著東西時才換上
    swap = () => { if (reg.waiting && navigator.serviceWorker.controller && onToday() && !opened && !dirty && !asked) reg.waiting.postMessage('go'); };
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') swap(); }); });
    swap(); await navigator.serviceWorker.ready;
    setTimeout(async () => { const el = $('#off'); if (el && await offlineReady()) { el.textContent = L('已準備好，沒有網路也能開'); el.closest('.ready')?.classList.add('ok'); } }, 800);
  }).catch(() => {});
}
