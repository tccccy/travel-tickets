/* 語言與地區格式。中文原句就是鍵值；要加一種語言，照 EN 的樣子再加一份字典 */
// 同一個 github.io 帳號的網頁共用儲存空間，所以每個鍵都加上自己的前綴
const P = 'travel-tickets:';
try { // 第 3 版以前沒有前綴：抄過來一次，舊的不刪，因為分不出是不是別的網頁的
  if (!localStorage.getItem(P + 'moved')) {
    const ok = { lang: /^(zh|en)$/, clock: /^(12|24)$/, zone: /^[A-Za-z_]+\/[A-Za-z_/]+$/, ignored: /^\[.*\]$/s };
    for (const k in ok) { const v = localStorage.getItem(k); if (v && ok[k].test(v) && !localStorage.getItem(P + k)) localStorage.setItem(P + k, v); }
    localStorage.setItem(P + 'moved', '1');
  }
} catch { /* 讀不到就用預設值 */ }
const get = k => { try { return localStorage.getItem(P + k) || ''; } catch { return ''; } };
export const setPref = (k, v) => { try { v ? localStorage.setItem(P + k, v) : localStorage.removeItem(P + k); return true; } catch { return false; } };
export const pref = get;
const sys = (typeof navigator !== 'undefined' && navigator.languages?.length ? navigator.languages : ['zh-TW']);
export const lang = get('lang') || (sys[0].toLowerCase().startsWith('zh') ? 'zh' : 'en');
export const zh = lang === 'zh';
export const locale = sys.find(l => l.toLowerCase().startsWith(lang)) || (zh ? 'zh-TW' : 'en-GB');
export const GAP = zh ? '　' : ', ';
const region = sys[0];
export const h12 = get('clock') ? get('clock') === '12' : !zh && !!new Intl.DateTimeFormat(region, { hour: 'numeric' }).resolvedOptions().hour12;
// 14:00 → 2:00 PM（依地區或設定）
export function clock(t) {
  if (!h12 || !/^\d\d:\d\d$/.test(t || '')) return t || '';
  const h = +t.slice(0, 2); return `${h % 12 || 12}${t.slice(2)} ${h < 12 ? 'AM' : 'PM'}`;
}
const EN = {
  主選單: 'Main menu',
  復原: 'Undo', 已複製: 'Copied', '無法複製，請長按文字選取': "Couldn't copy. Press and hold the text to select it.",
  '先加到主畫面，再放票進來。': 'Add TripDeck to your Home Screen before adding tickets.',
  '在 Safari 點「分享」，選「加入主畫面」，之後都從主畫面的圖示打開。這裡和主畫面 App 的資料不相通。': 'In Safari, tap Share, then Add to Home Screen, and always open it from that icon. Tickets saved here do not appear in the Home Screen app.',
  '從瀏覽器選單選「安裝應用程式」或「加到主畫面」，資料比較不會被清掉。': 'Choose Install app or Add to Home screen in the browser menu. Your tickets are less likely to be cleared.',
  '{0}天後': 'in {0} days', 兩: '2', 明天: 'tomorrow', 今天: 'Today', 進行中: 'now', '{0}分鐘後': 'in {0} min', '{0}小時{1}後': 'in {0} h {1}', 分: ' min',
  已入住: 'Checked in', 用過了: 'Used', '{0}前可免費取消': 'Free cancellation until {0}', 需要連網出示: 'Needs internet to show',
  退房: 'Check-out', 還車: 'Drop-off', 最後一天: 'Last day', 時間: 'Time', 入住: 'Check-in', 取車: 'Pick-up', 出發: 'Departs', 全天: 'All day', 抵達: 'Arrives', 目前: 'Now', 還有: 'Starts in', 住宿中: 'Staying', 使用中: 'In use',
  '起飛是{0}時間，抵達是{1}時間': 'Departs {0} time, arrives {1} time', 當地: 'local', '{0}時間': '{0} time',
  航班: 'Flight', 航廈: 'Terminal', 登機門: 'Gate', 座位: 'Seat', 車次: 'Train', 車廂: 'Coach', 還車地點: 'Drop-off place', 入口: 'Entrance',
  都用完了: 'All used', 第一張票: 'First ticket', '這趟的票都收在「行程」裡，想翻的時候再翻。': 'Your tickets are kept under Trips.', '從一張截圖開始。飯店、機票、包車的憑證放進來，沒有網路也打得開。': 'Start with a PDF or a screenshot. Hotels, trains, flights and events all open without internet.',
  加入下一張票: 'Add next ticket', 加入第一張票: 'Add first ticket', '{0}，看內容': '{0}, details', 出示票券: 'Show ticket', 看內容: 'Details', 還沒有附上憑證: 'No ticket file yet', 查看內容: 'View details',
  日期還沒定: 'Dates not set', '{0}至{1}': '{0} to {1}', '、': ', ', '{0}天': '{0} days', '{0}起飛，{1}{2} 抵達（{3}時間）': 'Departs {0}. Arrives {1}{2} ({3} time)', '隔天 ': 'next day ', '{0} 天後': '{0} days later', '到{0}': 'until {0}',
  '第{0}天{1}': 'Day {0}{1}', '我知道，不用再提醒': "Got it, don't remind me", 一頁行程: 'One-page plan', '行前檢查{0}': 'Pre-trip check{0}', '（{0}）': ' ({0})', 加到行事曆: 'Add to calendar', 編輯: 'Edit', 全部: 'All',
  '這趟還沒有票。日期落在這段期間的票，會自動排進來。': 'No tickets yet. Tickets dated within this trip are added automatically.', 行程: 'Trips', '票夾還空著。訂好的第一晚，可以先放進來。': 'Nothing here yet. Your first night is a good place to start.', 收起來的旅程: 'Past trips', '{0} 趟': '{0}',
  先排一趟新的行程: 'Plan a new trip', 備份與設定: 'Backup and settings', 這趟還沒有可以提醒的票: 'Nothing to remind you about yet', 找不到這趟行程: 'Trip not found', 看全部行程: 'See all trips', 先排一趟行程: 'Plan a trip', 編輯行程: 'Edit trip',
  '日期落在這段期間的票，會自動排進來。跨幾個國家都放在同一趟。': 'Tickets dated within these days join automatically. One trip can cover several countries.', 名稱: 'Name', '春節，曼谷和華欣': 'Spring by train', 回家: 'Home', 會去的城市: 'Cities', '巴塞隆納、慕尼黑、布拉格': 'Barcelona, Munich, Prague', '刪除這趟行程，票會留著': 'Delete this trip and keep its tickets',
  取消: 'Cancel', 儲存: 'Save', '放棄還沒儲存的修改？': 'Discard unsaved changes?', 放棄: 'Discard', 取個名字: 'Give it a name', '兩個日期都要選，票才排得進來': 'Choose both dates so tickets can be sorted in', 回家要晚於出發: 'Home must be after departure', 排好了: 'Trip saved',
  '刪除「{0}」這趟行程？裡面的票會留著，改依日期自動分組。': 'Delete the trip “{0}”? Its tickets stay and are grouped by date.', 刪除行程: 'Delete trip', 已刪除行程: 'Trip deleted', 行前檢查: 'Pre-trip check', '{0}。放進來的憑證和 QR code 都已經存在手機裡，沒有網路也打得開。': '{0}. Every ticket you added is stored on this phone and opens without internet.', '都齊了，可以出發。': 'All set. Have a good trip.', '地圖不會跟著存。有網路時先在 Google 地圖下載離線區域，或把地圖截圖加進那張票。': 'Maps are not stored. While online, download an offline area in Google Maps, or add a map screenshot to the ticket.',
  返回: 'Back', '{0}行程表': '{0} plan', '沒有放訂單號、電話和 QR code，可以直接傳給家人。': 'Booking numbers, phone numbers and codes are left out, so it is safe to share.', 傳出去: 'Share', '{0}{1} 抵達，{2}時間': '{0}arrives {1}, {2} time', '+{0}天': '+{0} day', '住到{0}': 'until {0}',
  複製: 'Copy', '出示 {0}': 'Show {0}', '還沒有附上憑證。出發前把截圖或 PDF 加進來。': 'No ticket file yet. Add the PDF or screenshot before you go.', 城市: 'City', 時區: 'Time zone', '手機時間{0}　{1}': 'Phone time{0} {1}', 結束: 'Ends', 抵達時區: 'Arrival zone', 訂單號: 'Booking no.', 地址: 'Address', 當地地址: 'Local address', 電話: 'Phone', 撥打: 'Call', 免費取消: 'Free cancel', '{0}前': 'until {0}', 金額: 'Price', 備註: 'Notes',
  'Google 地圖導航': 'Google Maps', 'Apple 地圖導航': 'Apple Maps', '加到 Apple 錢包或 Google 錢包': 'Add to Apple Wallet or Google Wallet', '打開原始檔　{0}': 'Open original file: {0}', '查 {0} 登機門和延誤（需要網路）': 'Check {0} gate and delays (needs internet)', 給司機看地址: 'Show address to driver', 改回還沒用: 'Mark as not used', '標記為{0}': 'Mark as {0}', 刪除這張票: 'Delete ticket', 收起: 'Close', 加入憑證: 'Add ticket file',
  '刪除「{0}」和它的附件？刪除後無法復原。': 'Delete “{0}” and its files? This cannot be undone.', 刪除: 'Delete', 已刪除: 'Deleted', '刪除失敗：': "Couldn't delete: ", 找不到這張票: 'Ticket not found', '可能已經刪除。': 'It may have been deleted.', 放大或縮小: 'Zoom in or out', 原本的票: 'Original ticket', 放大條碼: 'Large code', 用錢包打開官方票面: 'Open the official pass in Wallet',
  '第{0}張，共{1}張': '{0} of {1}', '這張票要連網更新，請改開原本的 App': 'This ticket refreshes online. Open it in its own app.', '驗票員要看票面時，用錢包打開': 'If staff need to see the pass, open it in Wallet', '掃不到時，把螢幕調亮一點': "If it won't scan, turn up the brightness", 點一下放大: 'Tap to enlarge',
  編輯這張票: 'Edit ticket', 加入一張票: 'Add a ticket', '選擇截圖、PDF 或 Wallet 票券': 'Choose PDF, image or Wallet pass', 從剪貼簿貼上: 'Paste from clipboard', '機場接送，或台北 → 曼谷': 'Museum, or Paris → Lyon', 類型: 'Type', 日期: 'Date', 哪裡的時間: 'Time zone of this place', 跟著手機所在地: 'Same as phone', 依日期自動安排: 'By date, automatically', 更多: 'More', 抵達地的時間: 'Arrival time zone', 和出發地相同: 'Same as departure', 'flight:航班|train:車次': 'flight:Flight|train:Train', 'flight:登機門|ticket:入口|event:入口': 'flight:Gate|ticket:Entrance|event:Entrance', '還車地點，和取車不同才填': 'Drop-off place, if different', '當地文字的地址，給司機看': 'Address in the local language, for drivers', 免費取消期限: 'Free cancellation until', 幣別: 'Currency', 'QR code 會定時更新，要連網才能出示': 'The code refreshes and needs internet to show',
  '日期寫法有兩種可能，月和日可能相反。儲存前一定要核對。': 'This date can be read two ways: day and month may be swapped. Check it before saving.', '已經從檔案讀出內容，儲存前看一眼日期和時間。': 'Filled in from your file. Check the date and time before saving.', 入住日期: 'Check-in date', 起飛日期: 'Departure date', 取車日期: 'Pick-up date', 退房日期: 'Check-out date', 抵達日期: 'Arrival date', 還車日期: 'Drop-off date', 結束日期: 'End date', '找到 {0} 個條碼': 'Codes found: {0}', '移除 {0}': 'Remove {0}', 移除: 'Remove', '處理中 {0}／{1}': 'Reading {0} of {1}', '{0}：只收前 {1} 頁，全部共 {2} 頁': '{0}: kept the first {1} of {2} pages', '讀到 {0} 張不同的票。要分別收好，自動排進各自的日期嗎？': 'Found {0} different tickets. Save each one under its own date?', 分別收好: 'Save each', '已收好 {0} 張，{1}': 'Saved {0}. {1}', '月和日可能相反，逐張核對': 'Day and month may be swapped, check each one.', 看一眼日期和時間: 'Check the dates and times.', 這段文字讀不出日期或訂單號: 'No date or booking number found in that text', 剪貼簿是空的: 'The clipboard is empty', '沒有取得貼上的權限，改用選擇檔案': 'Paste was not allowed. Choose a file instead.', '這裡不能讀剪貼簿，改用選擇檔案': "Can't read the clipboard here. Choose a file instead.", 取一個認得出來的名稱: 'Give it a name you will recognise', '選日期，才知道什麼時候要用': 'Choose a date so it shows at the right time', 結束要晚於開始: 'The end must be after the start', 收好了: 'Saved', 知道了: 'OK',
  複製指令: 'Copy prompt', '這裡只匯入文字。QR code 和 PDF 要再到每張票裡加入。': 'This imports text only. Add PDFs and codes to each ticket afterwards.', 匯入: 'Import', 已複製指令: 'Prompt copied', '已匯入 {0} 張{1}': 'Imported {0}{1}', '，略過重複的 {0} 張': ', skipped {0} duplicates',
  '換手機或分給旅伴，用同一個檔案。備份包含所有票和附件，沒有加密，只傳給信任的人。': 'One file moves everything to a new phone or a travel companion. It holds all tickets and is not encrypted, so share it only with people you trust.', 還原備份: 'Restore backup', 離線使用: 'Offline', '已準備好，沒有網路也能開': 'Ready. Opens without internet.', '還沒準備好，連網後重新打開一次': 'Not ready. Connect and open it again.', 資料保留: 'Storage', 系統不會自動清除: 'Will not be cleared automatically', '手機空間不足時可能被清除，請留一份備份': 'May be cleared if the phone runs out of space. Keep a backup.', 已存: 'Stored', '{0} 張票{1}': 'Tickets: {0}{1}', 隱私: 'Privacy', '票只存在這支手機，不會上傳。護照號碼和信用卡號請放在手機的密碼管理工具。': 'Tickets stay on this phone and are never uploaded. Keep passport and card numbers in your password manager.', 製作備份: 'Make backup', '分享失敗：': "Couldn't share: ", 製作中: 'Working', 儲存備份檔: 'Save backup file', '備份失敗：': 'Backup failed: ', '還原這份備份？相同的票會換成備份裡的版本，其他票保留。': 'Restore this backup? Matching tickets are replaced. Others stay.', 還原: 'Restore', '已還原 {0} 張票': 'Restored {0} tickets', 加入: 'Add', 票讀不出來: "Couldn't read your tickets", 語言: 'Language', 時間格式: 'Clock', 自動: 'Automatic', '24 小時制': '24-hour', '12 小時制': '12-hour',
  新的旅程: 'New trip', '重複了：「{0}」有兩張，日期和時間相同': 'Duplicate: “{0}” is saved twice for the same date and time', '同一晚訂了兩間：{0}有「{1}」和「{2}」': 'Two stays on one night: {0}, “{1}” and “{2}”', '時間撞到：{0}「{1}」時還在「{2}」飛機上': 'Clash: at {0} for “{1}” you are still on “{2}”', '有點趕：「{0}」抵達後 {1} 分鐘就是「{2}」': 'Tight: “{2}” starts {1} min after “{0}” lands', '有點趕：「{0}」開始後 {1} 分鐘「{2}」就起飛': 'Tight: “{2}” takes off {1} min after “{0}” starts', 還沒有憑證: 'No ticket file', 憑證要連網才能出示: 'Needs internet to show', 還沒有地址: 'No address', 還沒選時區: 'No time zone', 還沒有時間: 'No time',
  '打開 TripDeck 出示票券': 'Open TripDeck to show the ticket', '取車　{0}': 'Pick-up: {0}', '還車　{0}': 'Drop-off: {0}', '入住　{0}': 'Check-in: {0}', '退房　{0}': 'Check-out: {0}', '訂單沒有退房時間，先以十一點提醒': 'No check-out time on the booking, so 11:00 is assumed', '明天是免費取消期限　{0}': 'Free cancellation ends tomorrow: {0}',
  '這不是 TripDeck 的備份檔': 'This is not a TripDeck backup', '這份備份來自較新的版本。先更新 TripDeck，再還原。': 'This backup is from a newer version. Update TripDeck first.', '備份檔不完整，沒有還原任何資料': 'The backup is incomplete. Nothing was restored.', '圖片太大，無法處理': 'The image is too large', '這張圖片的格式打不開，改存成 JPG 或 PNG 再試': "This image format won't open. Save it as JPG or PNG.", 'PDF 元件沒有載入': 'The PDF reader did not load', 附件: 'File', '這張 Wallet 票券沒有條碼，改用截圖': 'This pass has no code. Use a screenshot.', '這個 PDF 有密碼，先解除密碼或改用截圖': 'This PDF is locked. Remove the password or use a screenshot.', '這個 PDF 打不開，改用截圖試試': "This PDF won't open. Try a screenshot.", '{0} 第 {1} 頁': '{0}, page {1}',
  機票: 'Flight', 住宿: 'Stay', 包車: 'Transfer', 租車: 'Car rental', 火車與巴士: 'Train or bus', 門票: 'Admission', 活動: 'Event', 其他: 'Other', 東亞: 'East Asia', 東南亞: 'Southeast Asia', 南亞與中東: 'South Asia and Middle East', 歐洲: 'Europe', 美洲: 'Americas', 大洋洲: 'Oceania',
  印度: 'India', 加德滿都: 'Kathmandu', 仰光: 'Yangon', 夏威夷: 'Hawaii', 丹佛: 'Denver', 伯斯: 'Perth',
  台灣: 'Taiwan', 泰國: 'Thailand', 日本: 'Japan', 韓國: 'South Korea', 香港: 'Hong Kong', 澳門: 'Macau', 中國: 'China', 新加坡: 'Singapore', 馬來西亞: 'Malaysia', 越南: 'Vietnam', 菲律賓: 'Philippines', 印尼: 'Indonesia', 柬埔寨: 'Cambodia', 寮國: 'Laos', 阿聯: 'UAE', 土耳其: 'Türkiye', 英國: 'United Kingdom', 法國: 'France', 西班牙: 'Spain', 葡萄牙: 'Portugal', 義大利: 'Italy', 德國: 'Germany', 奧地利: 'Austria', 捷克: 'Czechia', 匈牙利: 'Hungary', 斯洛伐克: 'Slovakia', 瑞士: 'Switzerland', 荷蘭: 'Netherlands', 比利時: 'Belgium', 丹麥: 'Denmark', 瑞典: 'Sweden', 挪威: 'Norway', 芬蘭: 'Finland', 希臘: 'Greece', 冰島: 'Iceland', 波蘭: 'Poland', 愛爾蘭: 'Ireland', 克羅埃西亞: 'Croatia', 斯洛維尼亞: 'Slovenia', 盧森堡: 'Luxembourg', 美國: 'United States', 加拿大: 'Canada', 澳洲: 'Australia', 紐西蘭: 'New Zealand',
  'TripDeck 在另一個視窗開著。關掉那個視窗，再打開一次。': 'TripDeck is open in another window. Close it and try again.', 'App 已更新，完全關閉後再打開一次。': 'TripDeck was updated. Close it fully and open it again.', '手機空間不足，沒有存進去。清出空間後再存一次。': 'Not saved: the phone is out of space. Free some up and save again.', '沒有存進去：{0}': 'Not saved: {0}', '找不到 JSON 內容，確認有貼到開頭的 [ 和結尾的 ]': 'No JSON found. Make sure you pasted from the first [ to the last ]', 'JSON 格式不完整，請重新複製整段': 'The JSON is incomplete. Copy the whole reply again.', '第 {0} 筆{1}': 'Item {0} {1} ', '「{0}」': '“{0}”', '{0}沒有名稱 title': '{0}has no title', '{0}的日期要寫成 2027-02-04 這種格式': '{0}needs a date like 2027-02-04', '{0}的 {1} 日期格式不對': '{0}has a bad {1} date', '{0}的 {1} 要寫成 14:30 這種格式': '{0}needs {1} like 14:30', '{0}的 {1} 要寫成 Asia/Bangkok 這種時區名稱': '{0}needs {1} like Europe/Paris', '{0}的結束日期早於開始日期': '{0}ends before it starts', '這個 Wallet 票券打不開，改用截圖試試': "This Wallet pass won't open. Try a screenshot.", 條碼畫不出來: "Couldn't draw the code",
  // 使用教學
  "教學進度": "Tour progress",
  "範例電子票": "Sample e-ticket",
  "機場接送": "Airport transfer",
  "素萬那普機場": "Suvarnabhumi Airport",
  "河畔飯店": "Riverside Hotel",
  "到二月六日": "until 6 Feb",
  "二月四日": "4 Feb",
  "大皇宮": "Grand Palace",
  "Safari 點「分享」，沒看到先點「⋯」": "In Safari, tap Share (or ⋯, then Share)", "往下找，選「加入主畫面」": "Scroll down and choose Add to Home Screen", "點「加入」，之後都從這個圖示打開": "Tap Add, then always open it from that icon",
  "先用 Safari 開啟": "Open in Safari first", "先用瀏覽器開啟": "Open in your browser first", "用 Safari 開啟": "Open in Safari", "用瀏覽器開啟": "Open in browser",
  "按下面的「用 Safari 開啟」": "Tap Open in Safari below", "按下面的「用瀏覽器開啟」": "Tap Open in browser below", "點角落的選單，選用 Safari 或瀏覽器開啟": "Tap the corner menu and open in Safari or your browser", "點角落的選單，選用瀏覽器開啟": "Tap the corner menu and open in your browser", "從瀏覽器選單點「安裝應用程式」": "In the browser menu, tap Install app",
  "先用 Safari 開啟，再放票進來。": "Open in Safari before adding tickets.", "先用瀏覽器開啟，再放票進來。": "Open in your browser before adding tickets.", "現在是在別的 App 裡看 TripDeck，票放在這裡，之後從主畫面打開會看不到。": "You are viewing TripDeck inside another app. Tickets saved here will not appear when you open it from the Home Screen.",
  "瀏覽器選單點「安裝應用程式」": "Browser menu: Install app",
  "截圖或 PDF 都可以，核對後才存": "PDF or screenshot. You check, then save",
  "翻過來就是官方原票，沒網路也能開": "Flip to the official ticket, even offline",
  "訂單號、飯店、城市都找得到": "By booking number, hotel or city",
  "存進「檔案」，換手機才帶得走": "Save it to Files for your next phone",
  "使用教學": "How to use",
  "第 {0} 步，共 {1} 步": "Step {0} of {1}",
  "略過": "Skip",
  "下一步": "Next",
  "開始使用": "Start",
  "看一次動畫": "Watch the tour",
  "一分鐘看完怎麼加票、出示和備份": "Adding, showing and backing up, in one minute",
  "先放到主畫面": "Add to Home Screen",
  "把票丟進來": "Drop your tickets in",
  "驗票時點一下": "One tap at the gate",
  "要找就搜尋": "Search to find it",
  "出發前備份一次": "Back up before you go",
  "怎麼加票": "Adding tickets",
  "按「＋」再按「選擇票券」，截圖、PDF、Wallet 票券都從這裡加。也可以貼上或自己填。一次選好幾張時，會一張一張給你核對。從圖片認出來的字可能有錯，對照原圖再儲存。": "Tap +, then Choose tickets for screenshots, PDFs and Wallet passes. You can also paste or type it in. If you pick several, you check them one by one. Text read from images can be wrong, so compare it with the picture.",
  "驗票時給對方看什麼": "What to show staff",
  "給「原本的票」，那是官方的原始檔。Wallet 票券按「用錢包打開官方票面」。TripDeck 自己的票卡只用來整理，不要拿來驗票。": "Show the original ticket, which is the official file. For Wallet passes, open the official pass in Wallet. TripDeck's own cards are only for organising, not for entry.",
  "QR code 掃不到": "The code won't scan",
  "把螢幕調到最亮，點一下原票放大，或切到「放大條碼」。標示「需要連網出示」的票，要打開原本的 App。": "Turn brightness up, tap the ticket to enlarge it, or switch to Large code. Tickets that need internet must be opened in their own app.",
  "怎麼分行程": "How trips are grouped",
  "日期接近的票會自動歸在同一趟，跨國也可以。想自己決定，到「行程」最下面先排一趟，再填出發和回家的日期。": "Tickets with nearby dates join one trip, across countries too. To decide yourself, plan a trip at the bottom of Trips and set its dates.",
  "怎麼設提醒": "Setting reminders",
  "打開一張票，在「行事曆和分享」按「加到行事曆」。到時間由手機行事曆提醒。匯入後打開一筆，確認提醒有跟著進去。": "Open a ticket and choose Add to calendar under Calendar and sharing. Your phone's calendar sends the alert. Open one imported event to check the alert came along.",
  "刪錯了怎麼辦": "Deleted by mistake",
  "到「我的」的「最近刪除」，三十天內都能找回來。": "Go to Recently deleted under Me. You can restore tickets for 30 days.",
  "換手機或怕資料不見": "New phone or worried about losing data",
  "到「我的」的「備份與匯入」製作備份，選「儲存到檔案」放進 iCloud 雲碟。在新手機打開 TripDeck，按「還原備份」選那個檔。": "Under Me, open Backup and import, make a backup and save it to iCloud Drive with Save to Files. On the new phone open TripDeck, tap Restore backup and pick that file.",
  "到「我的」的「備份與匯入」製作備份，存到雲端硬碟。在新手機打開 TripDeck，按「還原備份」選那個檔。": "Under Me, open Backup and import, make a backup and save it to your cloud drive. On the new phone open TripDeck, tap Restore backup and pick that file.",
  "沒有網路時": "Without internet",
  "票、原檔、搜尋和緊急資訊都能用。地圖導航和航班動態要連網。": "Tickets, original files, search and emergency info all work. Directions and flight status need internet.",
  // 第 4 版
  "存一份到「檔案」，換手機才帶得走": "Save a copy to Files so it can move to a new phone", "換了手機？從備份還原": "New phone? Restore a backup",
  "按下面的「製作備份」，再按一次儲存": "Tap Make backup below, then tap again to save", "選「儲存到檔案」，放進 iCloud 雲碟的 TripDeck 資料夾": "Choose Save to Files and put it in a TripDeck folder in iCloud Drive", "存到雲端硬碟的 TripDeck 資料夾，不要只留在這支手機": "Save it to a TripDeck folder in your cloud drive, not only on this phone", "換手機時，在新手機打開這一頁，按「還原備份」選那個檔": "On a new phone, open this page, tap Restore backup and pick that file",
  "重開機、換電信卡都不影響。": "Restarting or changing SIM is fine.", "刪掉主畫面圖示、清除瀏覽器資料、換手機時，資料可能不見，要靠備份檔還原。": "Deleting the Home Screen icon, clearing browser data or changing phones can lose the data. Use the backup to get it back.",
  "還沒有旅伴，自己走也很好。": "No companions yet. Going solo is fine too.",
  "可以線上報到了": "Online check-in is open", "再 {0} 小時就不能免費取消": "Free cancellation ends in {0} h", "{0}後不能免費取消": "Free cancellation ends {0}", "護照過期了": "Passport expired", "護照效期不到回程後六個月": "Passport expires within 6 months of your return", "護照效期不到六個月": "Passport expires within 6 months",
  "有新的票還沒備份": "New tickets are not backed up", "還沒有備份過": "No backup yet", "換手機或資料被清掉時，靠這份檔案還原": "You need this file if you change phones or data is cleared", "{0}{1}前可免費取消": "Free cancellation until {0}{1}", "還沒選時區，先照手機時間": "No time zone set, using phone time", "要處理的事": "To do",
  "出發是{0}時間，抵達是{1}時間": "Departs {0} time, arrives {1} time", "天": " d", "搜尋訂單號、飯店、城市": "Search booking no., hotel, city", "搜尋": "Search", "原票": "Original", "找不到「{0}」。試試訂單號的一部分，或飯店英文名。": "Nothing for “{0}”. Try part of the booking number or the hotel name.",
  "看票": "See ticket", "去處理": "Open", "報到好了": "Checked in", "先不提醒": "Dismiss", "還有 {0} 件": "{0} more", "打開": "Open",
  "出示 Wallet 票券": "Show Wallet pass", "出示原本的票": "Show original ticket", "點一下，放大到全螢幕": "Tap to open full screen", "點一下加入 PDF 或截圖": "Tap to add a PDF or screenshot", "今天接下來": "Later today", "同一天接下來": "Later that day",
  "前一天 ": "previous day ", "{0}{1} 抵達{2}": "Arrives {0}{1}{2}", "，{0}時間": ", {0} time", "到{0}{1}": "until {0}{1}", "都是當地時間": "All times are local", "{0} 項還沒備齊": "{0} to sort out",
  "{0} 項": "{0}", "一頁行程，傳給家人": "One-page plan to share", "整趟加到行事曆": "Add whole trip to calendar", "匯入後打開一筆，看提醒有沒有跟著進去": "After importing, open one event and check it has its alert", "給司機看": "Show driver", "導航": "Directions",
  "Google 地圖": "Google Maps", "Apple 地圖": "Apple Maps", "{0} 個": "{0}", "旅伴": "Travellers", "還沒選": "None", "加一位旅伴": "Add a traveller",
  "行事曆和分享": "Calendar and sharing", "加到行事曆，含提醒": "Add to calendar with alerts", "傳文字摘要": "Share a text summary", "傳原票，對方可以拿去用": "Share the original ticket (others can use it)", "更多資訊": "More details", "，抵達 {0}": ", arrives {0}",
  "{0}{1}前": "until {0}{1}", "線上報到": "Check-in", "起飛前 {0} 小時開放": "Opens {0} h before departure", "這張票已經用過了": "This ticket is already used", "已刪除，{0} 天內可以找回來": "Deleted. You can restore it for {0} days", "（{0}時間）": " ({0} time)",
  "已複製摘要，貼到聊天室就可以": "Summary copied. Paste it in a chat.", "可能已經刪除。三十天內可以在「我的」裡找回來。": "It may have been deleted. You can restore it from Me for 30 days.", "從主畫面打開 TripDeck": "Open TripDeck from your Home Screen", "票存在主畫面的 TripDeck 裡，瀏覽器看不到。回到主畫面點圖示，再找這張票。": "Tickets are stored in the Home Screen app and this browser can't see them. Tap the icon on your Home Screen and find the ticket there.", "留在這裡": "Stay here", "這一頁畫不出來，改用「附件」打開原始檔": "This page won't draw. Open the original file under Files.",
  "這是備用條碼，不是官方票面": "Backup code, not the official pass", "從原票截下來放大，內容一樣": "Enlarged from the original ticket, same content", "原始檔案。點一下放大，螢幕調亮比較好掃": "Original file. Tap to enlarge and turn up the brightness", "貼上的圖片": "Pasted image", "截圖": "Screenshot", "從相簿選，認出日期和訂單號": "From your photos. Dates and booking numbers are read",
  "選擇票券": "Choose tickets", "截圖、PDF、Wallet 票券，可多選": "Screenshots, PDFs and Wallet passes. Pick several at once", "截圖選「照片圖庫」，PDF 和 Wallet 票券選「選擇檔案」。": "Screenshots: Photo Library. PDFs and Wallet passes: Choose File.", "貼上": "Paste", "剛複製的截圖或訂票信": "A screenshot or booking email you just copied", "自己填": "Type it in", "沒有檔案，先記名稱和時間": "No file yet? Note the name, date and time", "先給你核對，按儲存才會收進來。": "You check everything first. Nothing is saved until you tap Save.",
  "核對第 {0} 張，共 {1} 張": "Check ticket {0} of {1}", "加截圖、PDF 或 Wallet 票券": "Add PDF, image or Wallet pass", "這些是不同的票，分開核對": "These are separate tickets, check each one", "看讀到的文字": "See the text that was read", "免費取消到": "Free cancellation until",
  "起飛前 24 小時開放": "Opens 24 h before departure", "起飛前 48 小時開放": "Opens 48 h before departure", "不用提醒": "No reminder", "這些是從圖片認出來的字，可能認錯。對照原圖再儲存。": "Read from an image, so it may be wrong. Compare with the picture before saving.", "辨識文字中": "Reading text", "處理中": "Reading",
  "文字辨識還沒下載好，這張先自己填。": "Text reading is not downloaded yet. Fill this one in yourself.", "{0}：共 {1} 頁都收好了，只在前 {2} 頁找條碼": "{0}: all {1} pages kept, codes searched in the first {2}", "讀到 {0} 張不同的票。要一張一張核對，再收進各自的日期嗎？": "Found {0} different tickets. Check them one by one and save each under its own date?", "逐張核對": "Check each", "這張和後面 {0} 張都不收了？已經儲存的會留著。": "Drop this one and the next {0}? Tickets already saved stay.", "收好了，還有 {0} 張": "Saved. {0} to go",
  "我的": "Me", "緊急資訊": "Emergency info", "當地報警和救護、駐外館處、旅平險": "Local police and ambulance, consular help, insurance", "旅行文件": "Travel documents", "護照與簽證": "Passport and visas", "效期到 {0}": "until {0}",
  "還沒填": "Not filled in", "同行旅伴": "Travellers", "{0} 位": "{0}", "資料": "Data", "備份與匯入": "Backup and import", "還沒備份過": "No backup yet",
  "上次是 {0} 天前": "{0} days ago", "今天備份過": "Backed up today", "最近刪除": "Recently deleted", "{0} 張": "{0}", "設定": "Settings", "密碼鎖": "PIN lock",
  "開啟": "On", "關閉": "Off", "語言與時間格式": "Language and time", "已經過期": "Expired", "不到六個月": "Less than 6 months left", "只記國別和效期，不用填號碼。很多國家要求護照至少還有六個月，快到時首頁會提醒。": "Only country and expiry, no numbers. Many countries ask for 6 months left on your passport, and the home page warns you in time.",
  "護照效期到 {0}": "Passport until {0}", "還沒填護照效期": "No passport expiry yet", "{0}簽證{1}": "{0} visa{1}", "到 {0}": " until {0}", "填我的護照": "Add my passport", "加進來之後，可以在每張票裡勾選是誰的票，也能用名字搜尋。": "Once added, tick who each ticket is for and search by name.",
  "{0} 張票": "{0} tickets", "我": "Me", "簽證國家": "Visa for", "簽證到期": "Visa expires", "我的護照": "My passport", "編輯旅伴": "Edit traveller",
  "名字": "Name", "護照國別": "Passport country", "護照效期": "Passport expiry", "加一個簽證": "Add a visa", "刪除這個人": "Delete this person", "填一個名字": "Enter a name",
  "存好了": "Saved", "刪除「{0}」？護照效期和簽證會一起刪掉，無法復原。票會留著。": "Delete “{0}”? Their passport and visa dates go too and cannot be restored. Tickets stay.", "國家": "Country", "還沒有查證過{0}的當地電話，出發前先自己查好存起來。": "Local numbers for {0} are not verified yet. Look them up before you go.", "台灣駐外館處": "Taiwan offices abroad", "急難電話只給車禍、搶劫這類危及安全的狀況。一般護照問題打上班時間的電話。": "Emergency lines are for accidents, robbery and other danger. For passport questions call during office hours.",
  "旅平險": "Travel insurance", "保險公司": "Insurer", "海外急難電話": "Emergency phone", "保單號碼": "Policy number", "資料來源，{0} 查證": "Sources, checked {0}", "號碼會變，出發前連網打開來源再看一次。": "Numbers change. Open the sources online again before you go.",
  "刪掉的票在這裡留 {0} 天，之後連同附件清掉。": "Deleted tickets stay here for {0} days, then go with their files.", "剩 {0} 天": "{0} days left", "找回來": "Restore", "永久刪除": "Delete forever", "這裡是空的。": "Nothing here.", "放回行程了": "Back in your trips",
  "永久刪除「{0}」和它的附件？這個動作無法復原。": "Delete “{0}” and its files forever? This cannot be undone.", "日期和金額的寫法跟著手機的地區設定。": "Dates and prices follow your phone's region.", "打開 TripDeck 時要先輸入密碼。它擋住拿起你手機的人，但資料本身沒有加密，備份檔也沒有。": "TripDeck asks for a PIN when it opens. It stops people who pick up your phone, but the data and backups are not encrypted.", "關閉密碼鎖": "Turn off PIN lock", "設四到八位數字": "Choose 4 to 8 digits", "再輸入一次": "Enter it again",
  "密碼鎖關掉了": "PIN lock is off", "要四到八位數字": "Use 4 to 8 digits", "兩次輸入不一樣": "The two entries differ", "記下救援碼": "Write down your rescue code", "忘記密碼時用它打開。只會顯示這一次，抄在紙上或存進密碼管理工具，不要只存在這支手機的相簿。": "It opens TripDeck if you forget the PIN. It is shown only once. Write it on paper or save it in a password manager, not just in this phone's photos.", "記好了": "I saved it",
  "沒有設定成功，再試一次": "That didn't work. Try again.", "密碼": "PIN", "忘記密碼，用救援碼": "Forgot PIN, use rescue code", "錯太多次，等 {0} 秒再試": "Too many tries. Wait {0} s", "密碼不對": "Wrong PIN", "密碼鎖關掉了，到「我的」重設一組": "PIN lock is off. Set a new one under Me.",
  "已下載，沒有網路也能認字": "Downloaded. Works without internet", "還沒下載": "Not downloaded", "備份是一個檔案，包含所有票、原檔、旅伴和護照效期。沒有加密，只傳給信任的人。": "A backup is one file with all tickets, original files, travellers and passport dates. It is not encrypted, so share it only with people you trust.", "上次備份": "Last backup", "截圖認字": "Read images", "還沒下載，約 8 MB": "Not downloaded, about 8 MB",
  "下載": "Download", "瀏覽器答應不自動清除": "The browser agreed not to clear it", "空間不足時可能被清除，請留一份備份": "May be cleared if space runs out. Keep a backup.", "已用空間": "Space used", "計算中": "Counting", "資料只存在這支手機，不會上傳。護照號碼和信用卡號不要放進來。": "Data stays on this phone and is never uploaded. Don't put passport or card numbers here.",
  "{0} 張票，{1} 個附件": "Tickets: {0}, files: {1}", "原檔 {0}": "Original files {0}", "縮圖和條碼 {0}": "Thumbnails and codes {0}", "TripDeck 本身 {0}": "TripDeck itself {0}", "算不出來": "Couldn't work it out",
  "下載中": "Downloading", "下載沒有完成，連網後再試": "Download didn't finish. Try again online.", "備份檔交出去了，確認它有存好": "Backup handed over. Check that it was saved.", "現在": "Now", "從主畫面打開 TripDeck，出示這張票。": "Open TripDeck from your Home Screen to show this ticket.", "可以線上報到　{0}": "Check-in opens: {0}",
  "一天後就不能免費取消　{0}": "Free cancellation ends in 24 h: {0}", "護照效期不到六個月，先確認能不能入境": "Passport has under 6 months left. Check entry rules.", "　": ", ", "警察": "Police", "救護車": "Ambulance", "觀光警察，會說英文": "Tourist police, English spoken",
  "救護車、消防": "Ambulance, fire", "旅客熱線，有中文": "Visitor hotline, English and Chinese", "警察、救護車、消防": "Police, ambulance, fire", "急難電話": "Emergency line", "上班時間": "Office hours", "外交部緊急聯絡中心": "Taiwan MOFA emergency centre",
  "二十四小時，國外撥打要付費": "24 hours, charged from abroad", "駐泰國台北經濟文化辦事處": "Taipei Economic and Cultural Office in Thailand", "台北駐日經濟文化代表處": "Taipei Representative Office in Japan", "駐墨爾本台北經濟文化辦事處": "Taipei Office in Melbourne", "維多利亞州、南澳州、塔斯馬尼亞州": "Victoria, South Australia, Tasmania", "駐捷克台北經濟文化辦事處": "Taipei Office, Prague",
  "駐德國台北代表處": "Taipei Office, Berlin", "柏林、薩克森等東部各邦": "Berlin, Saxony and eastern states", "慕尼黑辦事處": "Munich office", "巴伐利亞、巴登-符騰堡": "Bavaria, Baden-Württemberg", "法蘭克福辦事處": "Frankfurt office", "黑森、北萊茵等西部各邦": "Hesse, North Rhine-Westphalia and western states",
  "漢堡辦事處": "Hamburg office", "漢堡、下薩克森等北部各邦": "Hamburg, Lower Saxony and northern states", "駐奧地利台北經濟文化代表處": "Taipei Office in Austria", "駐斯洛伐克台北代表處": "Taipei Office, Bratislava", "駐匈牙利代表處": "Taipei Office, Budapest", "駐西班牙台北經濟文化辦事處": "Taipei Office, Madrid",
  "用 AI 整理": "Use AI", "讓 Muse、ChatGPT 或 Claude 讀訂票信": "Let Muse, ChatGPT or Claude read your emails", "{0} 個檔案的訂單號，對得上已經有的票：": "Booking numbers in {0} file(s) match these tickets:", "要放進這些票嗎？": "Add the files to them?", "放進去": "Add", "{0} 個檔案放好了": "Files added: {0}", "讓 Muse、ChatGPT 或 Claude 讀訂票信，整理好再貼回來。": "Let Muse, ChatGPT or Claude read your booking emails, then paste the result here.", "目的地和日期": "Destination and dates", "曼谷，二月四日到八日": "Bangkok, 4 to 8 February", "複製指令，貼給你用的 AI。能連 Gmail 的話，它會自己找信。": "Copy the prompt into your AI. If it can read Gmail, it will find the emails itself.", "複製它的整段回覆，回來這裡貼上。": "Copy its whole reply, come back and paste it here.", "貼上回覆": "Paste reply", "不能貼上時，自己貼在這裡": "Can't paste? Use this box", "AI 的回覆": "AI reply", "讀這段回覆": "Read this reply", "AI 只帶回文字。QR code 要用官方憑證：把 PDF 或截圖一次全選進「選擇票券」，會照訂單號放進對的票。": "AI brings back text only. For QR codes use the official vouchers: pick all PDFs or screenshots in Choose tickets, and they go to the ticket with the same booking number.", "你給 AI 看的信，會經過那家公司。不想給它看的，就自己填。": "Emails you show the AI pass through that company. Type in anything you would rather keep private.", "剪貼簿裡是圖片。這裡要貼 AI 回覆的文字。": "That is an image. Paste the text of the AI reply here.", "空白": "empty", "已經有了，不會重複": "Already saved, will not be added twice", "更新": "Update", "新的票": "New ticket", "讀到 {0} 張票": "Tickets found: {0}", "AI 可能看錯。對照確認信，不對的先取消勾選。": "AI can misread. Check against your emails and untick anything wrong.", "重新貼上": "Paste again", "存入 {0} 張": "Save {0}", "沒有要存的": "Nothing to save", "存好 {0} 張": "Saved: {0}", "結束時間": "End time", "當地語言地址": "Local address", "取消時間": "Cancel time", "班次": "Service", "抵達地時區": "Arrival time zone",
  "駐義大利台北代表處": "Taipei Office, Rome", "駐米蘭台北辦事處": "Taipei Office, Milan"
};
const names = new Map();
export const addNames = m => { for (const [k, v] of m) names.set(k, v); };
export const missed = new Set();
function look(k) {
  if (zh) return k;
  if (Object.hasOwn(EN, k)) return EN[k];
  if (names.has(k)) return names.get(k);
  if (k.includes('<')) return k.replace(/>([^<]+)</g, (m, t) => t.trim() ? `>${look(t)}<` : m);
  if (/[\u3400-\u9fff]/.test(k)) missed.add(k);
  return k;
}
export function L(s, ...v) {
  if (!Array.isArray(s)) return look(String(s ?? ''));
  const k = s.reduce((a, x, i) => a + (i ? `{${i - 1}}` : '') + x, '');
  return look(k).replace(/\{(\d+)\}/g, (_, i) => v[+i]);
}
