/* 旅票夾：畫面與路由。資料在 data.js，附件在 files.js，備份在 backup.js */
import { TYPES, TEXT, ZONES, PROMPT, uid, zoneName, zoneOffset, phoneZone, validZone, wall, todayIn, validDate, dayDiff, han, fmtDate, startOf, finishOf, byStart, isDone, pickNext, pickAfter, normalize, getAll, getOne, filesOf, write, saveBooking, removeBooking, markUsed, dbError, parseImport } from './data.js';
import { processFile, slides, MAX_PAGES } from './files.js';
import { makeBackup, restore } from './backup.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');

/* ---------- 小工具 ---------- */
let toastT;
function toast(s, undo) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(s)}</span>${undo ? '<button>復原</button>' : ''}`;
  if (undo) $('button', t).onclick = () => { t.classList.remove('on'); undo(); };
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 2600);
}
function ask(text, yes) {
  const d = $('#confirm'); $('#confirm-text').textContent = text; $('#confirm-yes').textContent = yes;
  return new Promise(ok => {
    let r = false;
    $('#confirm-yes').onclick = () => { r = true; d.close(); };
    $('#confirm-no').onclick = () => d.close();
    d.onclose = () => ok(r);
    d.showModal();
  });
}
async function copy(s, msg = '已複製') {
  try { await navigator.clipboard.writeText(s); toast(msg); } catch { toast('無法複製，請長按文字選取'); }
}
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const go = h => { location.hash = h; };
let inApp = 0, dirty = false;
const back = fallback => { if (history.length > 1 && inApp > 1) history.back(); else location.replace(fallback); };
const dock = h => `<div class="dock">${h}</div>`;
const persist = () => navigator.storage?.persist?.().catch(() => {});

const installNote = () => isApp ? '' : `<p class="note"><strong>先加到主畫面，再放票進來。</strong>${isIOS
  ? '在 Safari 點「分享」，選「加入主畫面」，之後都從主畫面的圖示打開。這裡和主畫面 App 的資料不相通。'
  : '從瀏覽器選單選「安裝應用程式」或「加到主畫面」，資料比較不會被清掉。'}</p>`;

function until(b, now = Date.now()) {
  const ms = startOf(b) - now, day = dayDiff(wall(now, b.tz).date, b.date);
  if (!b.time) return day > 1 ? `${han(day)}天後` : day === 1 ? '明天' : day === 0 ? '今天' : '進行中';
  if (ms <= 0) return '進行中';
  const m = Math.ceil(ms / 6e4), h = Math.floor(m / 60);
  if (m < 60) return `${han(m)}分鐘後`;
  if (h < 24) return `${h === 2 ? '兩' : han(h)}小時${m % 60 ? han(m % 60) + '分' : ''}後`;
  return day <= 1 ? '明天' : `${day === 2 ? '兩' : han(day)}天後`;
}
const span = (d, t) => `${fmtDate(d)}${t ? '　' + t : ''}`;
const usedWord = b => b.type === 'hotel' ? '已入住' : '用過了';
function flags(b) {
  const o = [];
  if (b.cancelBy && !b.used) { const n = dayDiff(todayIn(''), b.cancelBy); if (n >= 0 && n <= 14) o.push(`${fmtDate(b.cancelBy).split('　')[0]}前可免費取消`); }
  if (b.online) o.push('需要連網出示');
  return o;
}

/* ---------- 今天 ---------- */
let shown = '';
async function pageToday(soft) {
  const list = await getAll('bookings'), now = Date.now(), b = pickNext(list, now);
  let h, foot = '';
  if (!b) {
    h = `<div class="empty"><h1>${list.length ? '這趟的票都用完了。' : '第一張票，從一張截圖開始。'}</h1><p>${list.length ? '用過的票還收在「全部」裡。' : '飯店、機票、包車的截圖或 PDF 都可以，放進來之後沒有網路也打得開。'}</p></div>${installNote()}`;
    foot = `<a class="btn main" href="#/new">${list.length ? '加入下一張票' : '加入第一張票'}</a>`;
  } else {
    const first = slides(await filesOf(b.id))[0], after = pickAfter(list, b, now), staying = b.endDate && startOf(b) <= now && wall(now, b.tz).date !== b.date;
    const to = first ? `#/show/${b.id}` : `#/b/${b.id}`;
    const where = (b.address || b.addressLocal).split('\n')[0];
    h = `<div class="top"><span>${esc(fmtDate(staying ? wall(now, b.tz).date : b.date))}</span><span>${esc(zoneName(b.tz))}</span></div>
    <a class="stub" href="${to}">
      <div class="stub-main"><div class="stub-time"><time class="${b.time || staying ? 'mono' : 'word'}">${esc(staying ? (b.endTime || '住宿中') : b.time || '全天')}</time><span>${esc(staying ? `${fmtDate(b.endDate).split('　')[0]}${b.type === 'hotel' ? '退房' : '結束'}` : until(b, now))}</span></div>
      <h1>${esc(b.title)}</h1>${where ? `<p>${esc(where)}</p>` : ''}</div>
      <div class="tear"></div>
      <div class="stub-code">${first ? `<img class="${first.qr ? 'qr' : 'doc'}" src="${first.src}" alt="${first.qr ? 'QR code' : '憑證'}">` : ''}${b.code ? `<span class="mono">${esc(b.code)}</span>` : ''}${b.online ? '<span>需要連網出示</span>' : ''}${first ? '' : '<span>還沒有附上憑證</span>'}</div>
    </a>
    ${after ? `<a class="after" href="#/b/${after.id}"><span class="mono">${esc(dayDiff(b.date, after.date) > 0 && dayDiff(todayIn(after.tz), after.date) > 0 ? '' : after.time)}</span><span>接著　${esc(after.title)}${dayDiff(todayIn(after.tz), after.date) > 0 ? `　${until(after, now)}` : ''}</span></a>` : ''}${installNote()}`;
    foot = `<a class="btn main" href="${to}">${first ? '出示票券' : '查看訂單'}</a>`;
  }
  h += dock(foot);
  if (soft && h === shown) return;
  shown = h; view.innerHTML = h;
}

/* ---------- 全部 ---------- */
let filter = '';
function row(b) {
  const sub = [TYPES[b.type], b.endDate && b.endDate !== b.date ? `到${fmtDate(b.endDate).split('　')[0]}` : ''].filter(Boolean).join('　');
  return `<li><a class="item" href="#/b/${b.id}"><span class="mono">${esc(b.time || '—')}</span><span><b>${esc(b.title)}</b>${[sub, ...flags(b)].map(x => `<small>${esc(x)}</small>`).join('')}</span></a></li>`;
}
async function pageAll() {
  const all = (await getAll('bookings')).sort(byStart), now = Date.now();
  if (filter && !all.some(b => b.type === filter)) filter = '';
  const list = all.filter(b => !filter || b.type === filter);
  const groups = xs => { const m = new Map(); xs.forEach(b => m.set(b.date, [...(m.get(b.date) || []), b])); return [...m].map(([k, v]) => `<section><h2>${esc(fmtDate(k))}</h2><ul>${v.map(row).join('')}</ul></section>`).join(''); };
  const open = list.filter(b => !isDone(b, now)), past = list.filter(b => isDone(b, now)).reverse();
  const kinds = Object.entries(TYPES).filter(([k]) => all.some(b => b.type === k));
  view.innerHTML = `<h1>全部的票</h1>${all.length
    ? `${kinds.length > 1 ? `<div class="kinds"><button data-f="" aria-pressed="${!filter}">全部</button>${kinds.map(([k, v]) => `<button data-f="${k}" aria-pressed="${filter === k}">${v}</button>`).join('')}</div>` : ''}${groups(open)}${past.length ? `<details ${open.length ? '' : 'open'}><summary>用過的 ${past.length} 張</summary>${groups(past)}</details>` : ''}`
    : `<p class="lead">還空著。訂好的第一晚，可以先放進來。</p>`}
  <ul class="links"><li><a href="#/import">批次匯入</a></li><li><a href="#/settings">備份與設定</a></li></ul>`;
  $$('.kinds button').forEach(b => b.onclick = () => { filter = b.dataset.f; pageAll(); });
}

/* ---------- 一張票的內容 ---------- */
async function pageBooking(id) {
  const b = await getOne(id);
  if (!b) return missing();
  const ss = slides(await filesOf(id)), mapQ = b.addressLocal || b.address;
  const f = (k, v, act = '') => v ? `<div><dt>${k}</dt><dd>${v}</dd>${act}</div>` : '';
  const m = v => `<span class="mono">${esc(v)}</span>`;
  const when = (d, t) => `${esc(fmtDate(d))}${t ? `　${m(t)}` : ''}`;
  const cp = v => v ? `<button data-copy="${esc(v)}">複製</button>` : '';
  const phone = b.tz && b.time ? wall(startOf(b), '') : null, other = phone && (phone.time !== b.time || phone.date !== b.date);
  const hotel = b.type === 'hotel';
  view.innerHTML = `<p class="top"><span>${TYPES[b.type]}</span><span>${b.used ? usedWord(b) : ''}</span></p><h1>${esc(b.title)}</h1>
  ${flags(b).map(x => `<p class="lead">${esc(x)}</p>`).join('')}
  ${ss.length ? `<div class="thumbs">${ss.map((s, i) => `<button class="pic" data-i="${i}" aria-label="出示 ${esc(s.name)}"><img src="${s.src}" alt=""></button>`).join('')}</div>` : '<p class="lead">還沒有附上憑證。出發前把截圖或 PDF 加進來。</p>'}
  <dl class="facts">
  ${f(hotel ? '入住' : '時間', when(b.date, b.time))}
  ${f('時區', b.tz ? `${esc(zoneName(b.tz))}${other ? `<br><small>手機時間${dayDiff(b.date, phone.date) ? '　' + esc(fmtDate(phone.date).split('　')[0]) : ''}　${m(phone.time)}</small>` : ''}` : '')}
  ${f(hotel ? '退房' : b.type === 'flight' ? '抵達' : '結束', b.endDate ? when(b.endDate, b.endTime) : b.endTime ? m(b.endTime) : '')}
  ${f('抵達時區', b.endTz && b.endTz !== b.tz ? esc(zoneName(b.endTz)) : '')}
  ${f('訂單號', b.code && m(b.code), cp(b.code))}
  ${f('地址', esc(b.address), cp(b.address))}
  ${f('當地地址', esc(b.addressLocal), cp(b.addressLocal))}
  ${f('電話', b.phone && m(b.phone), b.phone ? `<a href="tel:${esc(b.phone.replace(/[^\d+*#,]/g, ''))}">撥打</a>` : '')}
  ${f('免費取消', b.cancelBy ? `${esc(fmtDate(b.cancelBy))}前` : '')}
  ${f('備註', esc(b.note))}</dl>
  <ul class="links">${mapQ ? `<li><a href="#/driver/${id}">給司機看地址</a></li><li><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(mapQ)}">在地圖打開（需要網路）</a></li>` : ''}
  <li><button id="used">${b.used ? '改回還沒用' : `標記為${usedWord(b)}`}</button></li><li><button id="del">刪除這張票</button></li></ul>
  ${dock(`<div class="row"><button class="btn" id="back">返回</button><a class="btn" href="#/edit/${id}">編輯</a></div>${ss.length ? `<a class="btn main" href="#/show/${id}">出示票券</a>` : `<a class="btn main" href="#/edit/${id}">加入憑證</a>`}`)}`;
  $('#back').onclick = () => back('#/today');
  $$('[data-copy]').forEach(x => x.onclick = () => copy(x.dataset.copy));
  $$('.pic').forEach(x => x.onclick = () => go(`/show/${id}/${x.dataset.i}`));
  $('#used').onclick = async () => { try { await markUsed(id, !b.used); pageBooking(id); } catch (e) { toast(dbError(e)); } };
  $('#del').onclick = async () => {
    if (!await ask(`刪除「${b.title}」和它的附件？刪除後無法復原。`, '刪除')) return;
    try { await removeBooking(id); toast('已刪除'); location.replace('#/all'); } catch (e) { toast('刪除失敗：' + e.message); }
  };
}
function missing() { view.innerHTML = `<h1>找不到這張票</h1><p class="lead">可能已經刪除。</p>${dock('<a class="btn" href="#/all">看全部的票</a>')}`; }

/* ---------- 出示 ---------- */
let lock;
async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* 省電模式會拒絕，不影響出示 */ } }
async function pageShow(id, at = 0) {
  const b = await getOne(id);
  if (!b) return missing();
  const ss = slides(await filesOf(id));
  if (!ss.length) return location.replace('#/b/' + id);
  view.innerHTML = `<div class="show"><header><h1>${esc(b.title)}</h1><span class="mono">${esc(b.time)}</span></header>
  <div class="rail">${ss.map(s => `<div class="slide ${s.qr ? 'qr' : ''}"><button aria-label="放大或縮小"><img src="${s.src}" alt="${esc(s.name)}"></button></div>`).join('')}</div>
  <footer>${b.code ? `<div class="mono code">${esc(b.code)}</div>` : ''}<p><span id="count"></span>${b.online ? '這張票需要連網更新，請改開原本的 App' : '掃不到時，把螢幕調亮一點'}</p></footer>
  <div class="row"><button class="btn" id="back">收起</button>${b.used ? '' : `<button class="btn" id="used">${usedWord(b)}</button>`}</div></div>`;
  const rail = $('.rail'), n = () => { $('#count').textContent = ss.length > 1 ? `第${han(Math.min(ss.length, Math.round(rail.scrollLeft / rail.clientWidth) + 1))}張，共${ss.length === 2 ? '兩' : han(ss.length)}張　` : ''; };
  rail.scrollLeft = rail.clientWidth * Math.min(+at || 0, ss.length - 1);
  rail.onscroll = n; n();
  $$('.slide:not(.qr)').forEach(s => $('button', s).onclick = () => s.classList.toggle('zoom'));
  $('#back').onclick = () => back('#/b/' + id);
  if ($('#used')) $('#used').onclick = async () => {
    try {
      await markUsed(id, true); location.replace('#/today');
      toast(`${b.title}，${usedWord(b)}`, async () => { try { await markUsed(id, false); route(); } catch (e) { toast(dbError(e)); } });
    } catch (e) { toast(dbError(e)); }
  };
  keepAwake();
}
async function pageDriver(id) {
  const b = await getOne(id);
  if (!b) return missing();
  view.innerHTML = `<div class="show"><header><h1>${esc(b.title)}</h1></header><div class="driver"><p class="big">${esc(b.addressLocal || b.address)}</p>${b.addressLocal && b.address ? `<p>${esc(b.address)}</p>` : ''}${b.phone ? `<p class="mono">${esc(b.phone)}</p>` : ''}</div><div class="row"><button class="btn" id="back">收起</button></div></div>`;
  $('#back').onclick = () => back('#/b/' + id);
  keepAwake();
}

/* ---------- 加入與編輯 ---------- */
async function takeInbox() {
  if (!('caches' in window) || !await caches.has('tickets-inbox')) return [];
  const c = await caches.open('tickets-inbox'), out = [];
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
function lastZone() { try { const z = localStorage.getItem('zone'); return validZone(z) ? z : phoneZone(); } catch { return phoneZone(); } }
async function pageForm(id) {
  const old = id ? await getOne(id) : null;
  if (id && !old) return missing();
  let files = id ? await filesOf(id) : [], inbox = [];
  const b = old || normalize({ type: 'ticket', tz: lastZone() }), v = k => esc(b[k]);
  const more = !!id && ['endDate', 'endTime', 'code', 'address', 'addressLocal', 'phone', 'cancelBy', 'note'].some(k => b[k]) || b.online;
  dirty = false;
  view.innerHTML = `<h1>${id ? '編輯這張票' : '加入一張票'}</h1>${id ? '' : installNote()}
  <form novalidate id="form">
  <div class="thumbs" id="th"></div>
  <label class="btn pick"><input type="file" id="file" multiple accept="image/*,application/pdf,.pdf"><span id="pick">選擇截圖或 PDF</span></label><p class="err" id="ferr" role="alert"></p>
  <label>名稱<input name="title" value="${v('title')}" placeholder="機場接送" autocomplete="off"></label><p class="err" id="e-title" role="alert"></p>
  <label>類型<select name="type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${b.type === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <div class="two"><label><span id="l1">日期</span><input type="date" name="date" value="${v('date')}"></label><label>時間<input type="time" name="time" value="${v('time')}"></label></div><p class="err" id="e-date" role="alert"></p>
  <label>哪裡的時間<select name="tz">${zoneOptions(b.tz, '跟著手機所在地')}</select></label>
  <details id="more" ${more ? 'open' : ''}><summary>更多</summary>
  <div class="two"><label><span id="l2"></span><input type="date" name="endDate" value="${v('endDate')}"></label><label>時間<input type="time" name="endTime" value="${v('endTime')}"></label></div><p class="err" id="e-end" role="alert"></p>
  <label id="ez">抵達地的時間<select name="endTz">${zoneOptions(b.endTz, '和出發地相同')}</select></label>
  <label>訂單號<input class="mono" name="code" value="${v('code')}" autocomplete="off" autocapitalize="characters"></label>
  <label>地址<textarea name="address">${v('address')}</textarea></label>
  <label>當地文字的地址，給司機看<textarea name="addressLocal">${v('addressLocal')}</textarea></label>
  <label>電話<input class="mono" type="tel" name="phone" value="${v('phone')}"></label>
  <label>免費取消期限<input type="date" name="cancelBy" value="${v('cancelBy')}"></label>
  <label>備註<textarea name="note">${v('note')}</textarea></label>
  <label class="check"><input type="checkbox" name="online" ${b.online ? 'checked' : ''}><span>QR code 會定時更新，要連網才能出示</span></label></details></form>
  ${dock('<div class="row"><button class="btn" id="back">取消</button><button class="btn main" id="save" form="form">儲存</button></div>')}`;
  const form = $('#form'), btn = $('#save');
  const labels = () => {
    const t = form.type.value;
    $('#l1').textContent = t === 'hotel' ? '入住日期' : t === 'flight' ? '起飛日期' : '日期';
    $('#l2').textContent = t === 'hotel' ? '退房日期' : t === 'flight' ? '抵達日期' : '結束日期';
    $('#ez').hidden = t !== 'flight';
  };
  labels();
  form.type.onchange = () => { labels(); if (['hotel', 'flight'].includes(form.type.value)) $('#more').open = true; };
  form.addEventListener('input', () => { dirty = true; $$('.err[id^=e-]', form).forEach(x => { x.textContent = ''; }); });
  const draw = () => {
    if (!form.isConnected) return;
    $('#th').innerHTML = files.map((f, i) => `<div class="att"><span class="pic"><img src="${slides([f])[0].src}" alt=""></span><small>${f.qr.length ? `找到 ${f.qr.length} 個 QR` : esc(f.name)}</small><button type="button" data-i="${i}" aria-label="移除 ${esc(f.name)}">移除</button></div>`).join('');
    $$('#th button').forEach(x => x.onclick = () => { files.splice(+x.dataset.i, 1); dirty = true; draw(); });
  };
  draw();
  const add = async fl => {
    btn.disabled = true; const errs = [];
    for (const [i, f] of fl.entries()) {
      $('#pick').textContent = `處理中 ${i + 1}／${fl.length}`;
      try {
        const r = await processFile(f); files.push(r); dirty = true; draw();
        if (r.total > MAX_PAGES) errs.push(`${f.name}：只收前 ${MAX_PAGES} 頁，全部共 ${r.total} 頁`);
      } catch (e) { errs.push(`${f.name}：${e.message}`); }
      if (!form.isConnected) return;
    }
    $('#pick').textContent = '選擇截圖或 PDF'; $('#ferr').textContent = errs.join('\n'); btn.disabled = false;
  };
  const clearInbox = async () => { if (inbox.length) { const c = await caches.open('tickets-inbox'); for (const x of inbox) await c.delete(x.key); } };
  $('#file').onchange = e => { const fl = [...e.target.files]; e.target.value = ''; add(fl); };
  $('#back').onclick = async () => { if (dirty && !await ask('放棄還沒儲存的修改？', '放棄')) return; dirty = false; await clearInbox(); back(id ? '#/b/' + id : '#/today'); };
  form.onsubmit = async e => {
    e.preventDefault();
    const n = { ...b, id: b.id || uid(), type: form.type.value, tz: form.tz.value, endTz: form.type.value === 'flight' ? form.endTz.value : '', online: form.online.checked, updated: Date.now() };
    TEXT.forEach(k => { n[k] = form[k].value.trim(); });
    $('#e-title').textContent = n.title ? '' : '取一個認得出來的名稱';
    $('#e-date').textContent = validDate(n.date) ? '' : '選日期，才知道什麼時候要用';
    $('#e-end').textContent = n.endDate && n.date && (n.endDate < n.date || finishOf(n) <= startOf(n)) ? '結束要晚於開始' : '';
    if ($('#e-end').textContent) $('#more').open = true;
    const bad = $$('.err[id^=e-]', form).find(x => x.textContent);
    if (bad) return bad.scrollIntoView({ block: 'center' });
    btn.disabled = true;
    try {
      await saveBooking(n, files); await clearInbox();
      dirty = false; persist();
      try { if (n.tz) localStorage.setItem('zone', n.tz); } catch { /* 只是方便下次預選 */ }
      toast('收好了');
      if (id) back('#/b/' + id); else location.replace('#/b/' + n.id);
    } catch (x) { btn.disabled = false; toast(dbError(x)); }
  };
  if (!id) { inbox = await takeInbox(); if (inbox.length) add(inbox.map(x => x.file)); }
}

/* ---------- 匯入與設定 ---------- */
async function pageImport() {
  view.innerHTML = `<h1>批次匯入</h1>${installNote()}
  <p class="lead">複製指令貼給 Claude，附上確認信或截圖，再把回覆貼到下面。</p><button class="btn" id="cp">複製指令</button>
  <form id="form"><label>Claude 的回覆<textarea class="mono" id="paste" rows="8" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea></label></form><p class="err" role="alert"></p>
  <p class="lead">這裡只匯入文字。QR code 和 PDF 要再到每張票裡加入。</p>
  ${dock('<div class="row"><button class="btn" id="back">返回</button><button class="btn main" id="im">匯入</button></div>')}`;
  $('#back').onclick = () => back('#/all');
  $('#cp').onclick = () => copy(PROMPT, '已複製指令');
  $('#im').onclick = async () => {
    try {
      const xs = parseImport($('#paste').value), key = b => [b.title, b.date, b.time, b.code].join('\n');
      const have = new Set((await getAll('bookings')).map(key)), add = xs.filter(b => !have.has(key(b)) && have.add(key(b)));
      await write(bs => add.forEach(b => bs.put(b))); persist();
      toast(`已匯入 ${add.length} 張${xs.length > add.length ? `，略過重複的 ${xs.length - add.length} 張` : ''}`); go('/all');
    } catch (e) { $('.err').textContent = e.name === 'QuotaExceededError' ? dbError(e) : e.message; }
  };
}
async function offlineReady() {
  if (!navigator.serviceWorker?.controller) return false;
  for (const k of await caches.keys()) if (/^tickets-v/.test(k) && await (await caches.open(k)).match('./')) return true;
  return false;
}
async function pageSettings() {
  const n = (await getAll('bookings')).length, est = await navigator.storage?.estimate?.().catch(() => null);
  const keep = await navigator.storage?.persisted?.().catch(() => false), ready = await offlineReady();
  view.innerHTML = `<h1>備份與設定</h1>${installNote()}
  <p class="lead">換手機或分給旅伴，用同一個檔案。備份包含所有票和附件，沒有加密，只傳給信任的人。</p>
  <label class="btn pick"><input type="file" id="rs" accept=".zip,application/zip"><span>還原備份</span></label><p class="err" role="alert"></p>
  <dl class="facts"><div><dt>離線使用</dt><dd id="off">${ready ? '已準備好，沒有網路也能開' : '還沒準備好，連網後重新打開一次'}</dd></div>
  <div><dt>資料保留</dt><dd>${keep ? '系統不會自動清除' : '手機空間不足時可能被清除，請留一份備份'}</dd></div>
  <div><dt>已存</dt><dd>${n} 張票${est?.usage ? `，${(est.usage / 1048576).toFixed(1)} MB` : ''}</dd></div>
  <div><dt>隱私</dt><dd>票只存在這支手機，不會上傳。護照號碼和信用卡號請放在手機的密碼管理工具。</dd></div></dl>
  ${dock(`<div class="row"><button class="btn" id="back">返回</button><button class="btn main" id="bk" ${n ? '' : 'disabled'}>製作備份</button></div>`)}`;
  $('#back').onclick = () => back('#/all');
  let made;
  $('#bk').onclick = async e => {
    const bt = e.currentTarget;
    if (made) { // 第二次點擊才分享，iPhone 規定分享必須緊接在點擊之後
      if (isIOS && navigator.canShare?.({ files: [made] })) { try { await navigator.share({ files: [made] }); } catch (x) { if (x.name !== 'AbortError') $('.err').textContent = '分享失敗：' + x.message; } }
      else { const a = document.createElement('a'), u = URL.createObjectURL(made); a.href = u; a.download = made.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
      return;
    }
    bt.disabled = true; bt.textContent = '製作中';
    try { made = await makeBackup(); bt.textContent = '儲存備份檔'; } catch (x) { bt.textContent = '製作備份'; $('.err').textContent = '備份失敗：' + x.message; }
    bt.disabled = false;
  };
  $('#rs').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!await ask('還原這份備份？相同的票會換成備份裡的版本，其他票保留。', '還原')) return;
    try { const c = await restore(f); toast(`已還原 ${c} 張票`); go('/all'); } catch (x) { $('.err').textContent = x.name === 'QuotaExceededError' ? dbError(x) : x.message; }
  };
}

/* ---------- 路由 ---------- */
const TABS = [['today', '今天'], ['all', '全部'], ['new', '加入']];
let current = '', fresh = false;
const onToday = () => /^#\/today|^$/.test(current);
async function route() {
  const h = location.hash || '#/today';
  if (dirty && h !== current) { // 手勢返回時保護未儲存的內容
    history.pushState(null, '', current);
    if (!await ask('放棄還沒儲存的修改？', '放棄')) return;
    dirty = false; return location.replace(h);
  }
  const [, p, id, x] = h.split('/');
  if (fresh && p === 'today') { current = h; return location.reload(); } // 新版下載好了，回到今天時換上
  current = h; inApp++;
  lock?.release?.().catch(() => {}); lock = null;
  const pages = { today: () => pageToday(), all: pageAll, new: () => pageForm(), edit: () => pageForm(id), b: () => pageBooking(id), show: () => pageShow(id, x), driver: () => pageDriver(id), import: pageImport, settings: pageSettings };
  const name = pages[p] ? p : 'today';
  document.body.dataset.page = name;
  $('#tabs').innerHTML = TABS.map(([k, t]) => `<a href="#/${k}" ${name === k ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  try { await pages[name](); }
  catch (e) { view.innerHTML = `<h1>票讀不出來</h1><p class="lead">${esc(e.message)}</p>`; }
  scrollTo(0, 0); view.focus({ preventScroll: true });
  view.classList.remove('in'); void view.offsetWidth; view.classList.add('in');
}
addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (/^#\/(show|driver)/.test(current)) keepAwake();
  else if (onToday()) route();
});
setInterval(() => { if (document.visibilityState === 'visible' && onToday()) pageToday(true).catch(() => {}); }, 20000);
route();
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) fresh = true; });
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    setTimeout(async () => { const el = $('#off'); if (el && await offlineReady()) el.textContent = '已準備好，沒有網路也能開'; }, 800);
  }).catch(() => {});
}
