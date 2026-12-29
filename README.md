# TripDeck

離線旅行票夾，iPhone 和 Android 共用同一份程式。純靜態網頁，不需要安裝套件、編譯或伺服器。

出示時一律先顯示官方原檔。TripDeck 自己的票卡只用來整理和查詢，不拿來驗票。

本專案以 Claude 協作開發：由我規劃需求與產品方向，並實際試用驗收。

## 放上網（擇一，必須是 https）

GitHub Pages
1. 建一個公開 repo（裡面只有程式，沒有訂單資料）
2. 把這個資料夾裡的所有檔案傳到 repo 根目錄
3. Settings → Pages → Branch 選 `main`、`/ (root)` → Save

Cloudflare Pages
1. 建立 Pages 專案，選直接上傳
2. 拖入這個資料夾

## 裝到手機

- iPhone：用 Safari 打開網址 → 分享 → 加入主畫面 → 從主畫面圖示打開 → 再新增訂單
- Android：用 Chrome 打開網址 → 選單 → 安裝應用程式

出發前檢查：設定頁顯示「已準備好」→ 開飛航模式 → 完全關閉 App → 重新打開 → 出示每張 QR code，用另一支手機掃掃看。

## 本機測試

`python -m http.server 8000`，再打開 http://localhost:8000

## 更新程式

改完檔案後，把 `sw.js` 的 `VERSION` 加一再上傳。所有檔案都抓齊，手機才會在首頁換上新版；少一個檔就繼續用舊版。票不會消失。

不要更換網址：資料跟著網址走，換了就讀不到。

## 儲存

- 資料庫 `travel-tickets`（第 4 版）：`bookings` 票、`files` 附件、`trips` 行程、`people` 旅伴與護照效期、`notes` 旅平險
- 設定：localStorage，鍵都以 `travel-tickets:` 開頭
- 快取：`travel-tickets-app-*` 程式、`travel-tickets-ocr-v1` 認字檔、`travel-tickets-inbox` 分享進來的檔案
- 附件保留原檔，另存一張縮圖和有條碼那頁的清楚畫面，其他頁從原檔即時畫出來
- 刪除的票留 30 天；舊版資料和備份會自動補上新欄位
- 資料和備份都沒有加密。密碼鎖只擋畫面

同一個 `帳號.github.io` 底下的網頁共用儲存空間，前綴只能避免撞名，擋不住其他網頁讀取。不要在這個帳號放來路不明的網頁。

## 上限

單檔 50 MB、PDF 500 頁、圖片一億二千萬像素；還原備份前先看目錄，總量超過 1.5 GB 或解開後大得不合理就拒收。分享進來的內容要使用者確認才讀。頁面被放進別的網站時不會啟動。

## 檔案

- `app.js`：畫面與路由
- `data.js`：欄位、時區、下一張票的判斷、資料庫、批次匯入
- `files.js`：圖片、PDF、Wallet 票券，找條碼，做縮圖
- `ocr.js`、`ocr/`：離線認字，中文和英文
- `sources.js`：訂票平台的寫法、官網、會不會更新 QR code
- `intake.js`：貼上 AI 結果，檢查欄位，用「平台＋訂單號」找重複
- `tests/`：假資料和檢查，`node tests/run.mjs`、`node tests/ai.mjs`、`node tests/trips.mjs`、`node tests/safety.mjs`、`node tests/again.mjs`
- `read.js`：從文字讀出日期、時間、訂單號
- `trips.js`：分行程、分天、衝突、行事曆檔
- `remind.js`：首頁提醒條
- `sos.js`：緊急電話與官方來源，更新號碼時一起改 `CHECKED`
- `lock.js`：密碼鎖與救援碼
- `places.js`：城市、國家、時區對照
- `i18n.js`：中英文字典、地區格式
- `icons.js` 圖示、`art.js` 空狀態插圖和骨架
- `guide.js` 使用教學的動畫和說明
- `style.css`、`backup.js`、`sw.js`
- `fonts/`：思源宋體（手機沒有內建宋體時才讀）、Source Serif 子集（英數字，改名 TripDeck Latin）；都是 SIL OFL
- `lib/`：pdf.js、jsQR、fflate、zxing-wasm；授權連同 Tesseract 都在 `lib/LICENSES.txt`

這個 repo 是公開的，不要把真實訂單、護照或 QR code 放進來。

## AI 匯入格式（schema_version 1）

時間寫當地時間加時差。沒有的欄位填 null。下面是假資料。

```json
{
 "schema_version": 1,
 "bookings": [
  {
   "platform": "Klook",
   "type": "ticket",
   "booking_code": "KLK0000001",
   "title": "大皇宮門票",
   "start": "2027-02-05T09:30+07:00",
   "end": null,
   "timezone": "Asia/Bangkok",
   "end_timezone": null,
   "city": "曼谷",
   "address_local": "",
   "address_en": "1 Example Road, Bangkok",
   "companions": [
    "SAMPLE TEST"
   ],
   "party": "2 位成人",
   "cancel_by": "2027-02-03T23:59+07:00",
   "phone": "+66 2 000 0001",
   "notes": "九點十分在入口集合",
   "service": null,
   "coach": null,
   "seat": null,
   "terminal": null,
   "gate": null,
   "dropoff": null,
   "price": null,
   "currency": null,
   "official_url": "https://www.klook.com/",
   "id_required": false,
   "live_qr": false
  }
 ]
}
```
