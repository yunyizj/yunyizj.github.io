# 色光解碼 V2｜GitHub Pages

## 部署（首次一次）

1. 在 [Firebase Console](https://console.firebase.google.com/) 建立專案，新增 Web 應用程式（`</>`）。
2. Authentication → Sign-in method → 啟用 Anonymous（匿名）。
3. Realtime Database → Create Database（選擇區域、鎖定模式）。在 Rules 頁籤將 `database.rules.json` 全部內容貼入並發布。
4. 專案設定 → Your apps → Web app → SDK setup and configuration → Config。將 `firebaseConfig` 的欄位值填入 `firebase-config.js`，務必包含 Realtime Database 顯示的 `databaseURL`。不需要服務帳戶私鑰。若使用自訂網域，依 Firebase 設定加入授權網域。
5. 在 GitHub 建立公開 repository（例如 `color-light`），將本資料夾內的檔案上傳至 repository 根目錄（不是把 ZIP 本身上傳）。Settings → Pages → Deploy from a branch → main → / (root) → Save。
6. 開啟 `https://你的帳號.github.io/color-light/teacher.html`。教師端會建立房間及 QR Code，學生掃碼開啟 `student.html?room=...`。

教師端與學生端是不同網址，共用同一 Firebase 專案，不需額外架設伺服器。Firebase Web 設定是公開客戶端設定；不要上傳私鑰或管理員憑證。房間與資料庫寫入由匿名帳號和提供的規則限制。請不要公開分享課堂房間連結；資料僅用座號，勿輸入真實姓名。課程結束後可在 Firebase Console 的 Realtime Database 刪除對應房間，避免留存座號。

## 本機試玩（不需要 Firebase）

保持 `firebase-config.js` 為空白。在資料夾內雙擊 `start-local.bat`（Windows，需已安裝 Python），或開啟終端機執行 `python -m http.server 8765`，再開啟 `http://localhost:8765/teacher.html`。點「開啟學生端」另開一個頁籤。可再手動複製學生連結至新頁籤加入其他組。不要直接雙擊 HTML（ES modules 需要 HTTP）。本機模式僅能在同一瀏覽器、同一來源的不同頁籤同步；手機掃碼無法跨裝置同步，須完成 Firebase 部署。

## 操作

- 教師：建立房間、選擇 3×3／4×4／5×5 題數（各 0–3 題）、每題獨立設定秒數（預設 60）、選擇是否開放學生打光及字形提示。
- 學生：掃碼、輸入多個座號（例如 `3、12、25`），每組一部裝置。選色後點擊或滑過格子；填滿後送出，送出不可修改。庫存有限，替換或擦除會歸還色塊。
- 開始遊戲 → 全畫面公布題目 → 開始作答。教師可看各組作答格子的同步畫面，非裝置螢幕錄影。
- 所有已登記組別送出或倒數結束即進入結算；教師亦可提前結算。按色光檢查、勾選正確或錯誤。正確 10 分、錯誤 0 分、未送出 0 分。送出按伺服器時間排序（同毫秒依識別碼排序），不另加分。判定所有已送出組別後才能下一題。
- 神秘關卡固定在最後，四個 5×5 字格共用 100 格與有限庫存；同一排列紅光顯示 LSJH、藍光顯示 801（第四字格為黑）。不限時，仍可全部送出或提前結算。
- 教師重新整理同一頁籤可恢復房間；學生同一頁籤重新整理可恢復座號及最近已同步的作答。不要關閉教師頁籤：自動結算由教師端執行。不同組請使用不同頁籤或裝置。

## 模型與測試

色塊與照明採理想化 RGB 選擇性反射：可反射的 RGB 分量與光源具有的分量取交集；黑色表示無反射，非實際材料的完整光譜反射率。所有題目已逐格驗證存在符合庫存的可行解。程式語法已檢查；實際 Firebase 跨裝置連線、規則發布及手機瀏覽器需在設定專案後驗收。
