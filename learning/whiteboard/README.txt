v1.5 更新：保留線上 config.js，不要刪除。先將 database.rules.json 貼入獨立 Whiteboard Firebase 規則並發布，再覆蓋其餘檔案。新安裝可將 config.example.js 複製為 config.js 並填入參數。重複提交預設關閉，開啟後學生按修改答案解除提交，再次提交以新時間排名。全員提交自動批改。尚未實際連線測試。
Live Whiteboard v1.2
1. 建立 Firebase 專案與 Realtime Database，啟用 Authentication 的匿名登入。
2. 將 Firebase 網頁應用程式設定填入 config.js。
3. 建議使用獨立資料庫，將 database.rules.json 貼到 Realtime Database Rules。若共用既有資料庫，請合併 whiteboards 節點，不要覆蓋既有規則。
4. 將 whiteboard 資料夾上傳 GitHub Pages，開啟 index.html。
5. 教師建立房間，複製學生連結，學生輸入隊名加入。
6. 開始後學生手寫，教師即時觀看。停止作答後教師判分，再進入下一題或結算。
計分：答對者依提交時間排序，錯誤不占排名。分數 = 四捨五入(配分 × (1 − 0.5 × (正確排名−1) / max(1, 參賽組數−1)))。以參賽組數固定級距，修改判定會重算全題。配分限整數，答錯或未提交為零分。所有已提交答案須完成判定才可換題。
同步：每筆畫開始、每約300毫秒及結束更新一次筆畫資料。未進行實際 Firebase 多裝置測試。教師頁面重新整理後尚無房間恢復功能。匿名房間代碼不是高安全性身分驗證；建議僅供課堂短期使用。

CSV：每列一題，A 欄題目、B 欄配分。可無標題列，亦支援「題目,配分」標題列。請使用 UTF-8 編碼。

v1.3：教師端、學生端及教師出題預覽支援 KaTeX。使用 \(...\) 或 $...$ 包住公式，例如 化簡：\(\frac{x+1}{2}\)。CSV 仍為每列題目、配分。內附 algebra_20_latex.csv（20 題，每題 10 分，無解答）。公式渲染需連線 jsDelivr CDN，若載入失敗則保留原始文字。
