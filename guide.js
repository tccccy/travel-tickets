/* 使用教學：每一步都用真正的票卡元件演，不另外畫插圖。動畫是 CSS，只動 transform 和 opacity；
   沒有動畫時（減少動態效果）停在最後一格，也看得懂 */
import { L } from './i18n.js';
import { icon } from './icons.js';
const QR = '<svg class="q" viewBox="0 0 9 9"><path d="M0 0h3v3H0zM6 0h3v3H6zM0 6h3v3H0zM4 0h1v2H4zM4 3h1v1H4zM3 4h1v1H3zM0 4h2v1H0zM5 4h2v1H5zM8 4h1v2H8zM4 5h1v2H4zM6 6h1v1H6zM5 7h1v2H5zM7 7h2v1H7zM8 8h1v1H8zM6 8h1v1H6z"/><path fill="#fff" d="M1 1h1v1H1zM7 1h1v1H7zM1 7h1v1H1z"/></svg>';
const card = (k, time, title, sub, cls = '') => `<div class="card t-${k} ${cls}">${icon(k)}<span class="mono">${time}</span><span><b>${title}</b><small>${sub}</small></span></div>`;
const paper = cls => `<div class="paper ${cls}"><u>${L('範例電子票')}</u>${QR}<s></s><s></s></div>`;
const S = {
  home: () => `<div class="s-home">${'<i></i>'.repeat(7)}<b><img src="icons/icon-180.png" alt=""></b><i></i></div>`,
  add: () => `<div class="s-add">${card('car', '12:45', L('機場接送'), L('素萬那普機場'))}${card('hotel', '15:00', L('河畔飯店'), L('到二月六日'))}
    <div class="card t-flight new">${icon('flight')}<span class="mono p1">09:00</span><span><b class="p2">${L('台北')} → ${L('曼谷')}</b><small class="p3">${L('二月四日')}</small><small class="mono p4">SAMPLE-0201</small></span></div>${paper('fly')}<em class="plus-btn">${icon('plus')}</em></div>`,
  show: () => `<div class="s-dim"></div><div class="s-show"><div class="turn"><div class="front"><div class="stub t-flight"><div class="stub-main"><div class="kind"><span class="k">${icon('flight')}${L('機票')}</span><span>${L('二月四日')}</span></div><div class="route"><span>${L('台北')}</span><i></i><span>${L('曼谷')}</span></div><dl class="cells"><div><dt>${L('出發')}</dt><dd class="mono">09:00</dd></div><div><dt>${L('座位')}</dt><dd class="mono">12A</dd></div></dl></div><div class="stub-code">${paper('mini')}<span><b>${L('出示原本的票')}</b></span></div></div></div><div class="back">${paper('full')}</div></div><i class="finger"></i></div>`,
  find: () => `<div class="s-find"><div class="field"><span>0</span><span>2</span><span>0</span><span>4</span></div>${card('flight', '09:00', `${L('台北')} → ${L('曼谷')}`, 'SAMPLE-0201', 'off')}${card('hotel', '15:00', L('河畔飯店'), 'SAMPLE-<mark>0204</mark>', 'hit')}${card('ticket', '09:30', L('大皇宮'), 'SAMPLE-0317', 'off z')}</div>`,
  back: () => `<div class="s-back"><div class="pack">${card('flight', '09:00', `${L('台北')} → ${L('曼谷')}`, L('二月四日'))}${card('car', '12:45', L('機場接送'), L('素萬那普機場'))}${card('hotel', '15:00', L('河畔飯店'), L('到二月六日'))}</div>
    <svg class="dir" viewBox="0 0 180 130"><path d="M8 24a8 8 0 0 1 8-8h42l14 16h92a8 8 0 0 1 8 8v78a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8z"/></svg><div class="zip"><img src="icons/icon-180.png" alt=""><b class="mono">TripDeck</b></div><svg class="dir lid" viewBox="0 0 180 130"><path d="M8 58h164v60a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8z"/></svg><svg class="tick" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/><path d="m12.500 20.500 5.500 5.500 10-11.500"/></svg></div>`
};
// 手機上分步寫；在別的 App 裡要先換到 Safari
const install = ({ isIOS, inBox, jump }) => {
  if (!isIOS && !inBox) return ['home', L('先放到主畫面'), L('瀏覽器選單點「安裝應用程式」')];
  const last = isIOS ? [L('Safari 點「分享」，沒看到先點「⋯」'), L('往下找，選「加入主畫面」')] : [L('從瀏覽器選單點「安裝應用程式」')];
  if (!inBox) return ['home', L('先放到主畫面'), [...last, L('點「加入」，之後都從這個圖示打開')]];
  const out = jump ? isIOS ? L('按下面的「用 Safari 開啟」') : L('按下面的「用瀏覽器開啟」') : isIOS ? L('點角落的選單，選用 Safari 或瀏覽器開啟') : L('點角落的選單，選用瀏覽器開啟');
  return ['home', isIOS ? L('先用 Safari 開啟') : L('先用瀏覽器開啟'), [out, ...last]];
};
export const steps = where => [
  !where.isApp && install(where),
  ['add', L('把票丟進來'), L('截圖或 PDF 都可以，核對後才存')],
  ['show', L('驗票時點一下'), L('翻過來就是官方原票，沒網路也能開')],
  ['find', L('要找就搜尋'), L('訂單號、飯店、城市都找得到')],
  ['back', L('出發前備份一次'), L('存進「檔案」，換手機才帶得走')]
].filter(Boolean);
export const scene = k => S[k]();
export const topics = isIOS => [
  ['plus', L('怎麼加票'), L('按「＋」再按「選擇票券」，截圖、PDF、Wallet 票券都從這裡加。也可以貼上或自己填。一次選好幾張時，會一張一張給你核對。從圖片認出來的字可能有錯，對照原圖再儲存。')],
  ['ticket', L('驗票時給對方看什麼'), L('給「原本的票」，那是官方的原始檔。Wallet 票券按「用錢包打開官方票面」。TripDeck 自己的票卡只用來整理，不要拿來驗票。')],
  ['code', L('QR code 掃不到'), L('把螢幕調到最亮，點一下原票放大，或切到「放大條碼」。標示「需要連網出示」的票，要打開原本的 App。')],
  ['days', L('怎麼分行程'), L('日期接近的票會自動歸在同一趟，跨國也可以。想自己決定，到「行程」最下面先排一趟，再填出發和回家的日期。')],
  ['bell', L('怎麼設提醒'), L('打開一張票，在「行事曆和分享」按「加到行事曆」。到時間由手機行事曆提醒。匯入後打開一筆，確認提醒有跟著進去。')],
  ['undo', L('刪錯了怎麼辦'), L('到「我的」的「最近刪除」，三十天內都能找回來。')],
  ['phone', L('換手機或怕資料不見'), isIOS ? L('到「我的」的「備份與匯入」製作備份，選「儲存到檔案」放進 iCloud 雲碟。在新手機打開 TripDeck，按「還原備份」選那個檔。') : L('到「我的」的「備份與匯入」製作備份，存到雲端硬碟。在新手機打開 TripDeck，按「還原備份」選那個檔。')],
  ['offline', L('沒有網路時'), L('票、原檔、搜尋和緊急資訊都能用。地圖導航和航班動態要連網。')]
];
