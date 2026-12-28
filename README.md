# 旅票夾

離線旅行訂單夾，iPhone 和 Android 共用同一份程式。純靜態網頁，不需要安裝套件或編譯。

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

改完檔案後，把 `sw.js` 的 `VERSION` 加一再上傳。手機連網打開一次會下載新版，再重開一次生效。訂單不會消失。

不要更換網址：資料跟著網址走，換網址前先在設定頁製作備份。

## 檔案

- `app.js`：畫面與路由
- `data.js`：訂單欄位、時區、下一張票的判斷（`pickNext`）、資料庫、批次匯入
- `files.js`：讀圖片與 PDF、找出 QR code
- `backup.js`：備份與還原
- `sw.js`：離線快取、Android 分享
- `style.css`：樣式，顏色都在最上面的變數
- `fonts/`：思源宋體、IBM Plex Mono（SIL OFL，授權在同一個資料夾）
- `lib/`：pdf.js、jsQR、fflate（授權見 `lib/LICENSES.txt`）

## 資料欄位（第 2 版）

第 1 版的資料會在打開時自動補上新欄位，第 1 版的備份檔也能還原。

- `tz`、`endTz`：時區，例如 `Asia/Bangkok`；空白代表跟著手機所在地
- `used`：標記用過的時間，0 代表還沒用
- `remind`：出發前幾分鐘提醒，預設 60；網頁版還不會提醒，留給 App 版
