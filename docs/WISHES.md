# 讓大家看到彼此的願望（一次性設定，約五分鐘）

GitHub Pages 只能放檔案，存不了訪客寫的東西，所以願望放在 Cloudflare：一支小程式（Worker）加一個資料庫（D1）。
免費方案就夠用：每天 10 萬次連線、寫入 10 萬列、讀取 500 萬列。程式在 [`cloudflare/wish-board/`](../cloudflare/wish-board/)。

**目前狀態**：已經接上，後台是 Cloudflare 上名為 `sinking-fish-homepage` 的 Worker，直接連這個 repo，設定裡的 Root directory 是 `cloudflare/wish-board`（改成 `/` 會變成部署整個小鎮網頁，許願樹就會斷線）。`main` 有更新時會自動重新部署。以下步驟只有要重新建一個時才需要。

## 步驟

1. 按這個按鈕，登入 Cloudflare：

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Saltenfish/sinking_fish_homepage/tree/main/cloudflare/wish-board)

2. 照畫面連結 GitHub（它會在你的帳號多開一個 repo 放這支程式），名字都可以不改，按 **Create and deploy**。資料庫會自動建立。
3. 完成後會得到一個網址，像 `https://sinking-fish-wishes.你的名字.workers.dev`。打開看到 `"ok":true` 就是成功了。
4. 把網址貼到 `js/data/backend.js` 的 `url`，開 PR 合併。

網址不是密碼，放在公開的程式碼裡沒關係。

### 按鈕不能用的時候

1. Cloudflare 後台 → **Storage & Databases → D1** → 建一個資料庫，名字隨意。
2. **Workers & Pages** → 建一個 Worker，按 **Edit code**，把 [`src/index.js`](../cloudflare/wish-board/src/index.js) 整份貼上去，部署。
3. 這個 Worker 的 **Settings → Bindings** 加一個 D1，變數名稱填 `DB`，選剛才的資料庫。
4. 同一頁的 **Variables** 加上 `ORIGINS` = `https://saltenfish.github.io`。

## 管理

- **刪掉某一張**：Cloudflare 後台 → D1 → 這個資料庫 → **Console**，貼上 `DELETE FROM wishes WHERE t LIKE '%要刪的字%';`
- **暫停讓人掛願望**：把 Worker 的變數 `ORIGINS` 改成 `off`。已經掛的還是看得到。
- **能掛幾張**：一個裝置同時只能掛 1 張（`backend.js` 的 `max`），取下後可以再寫。這是記在瀏覽器裡的，清除瀏覽資料、用無痕視窗或換瀏覽器就能再掛，所以伺服器對同一個網路位址另外限制一天 20 張（變數 `PER_DAY`）。

## 伺服器會擋什麼

- 超過 100 字會截掉；空白、有網址的不收；不是從這個網站送來的不收（瀏覽器以外的程式可以偽造來源，所以還有每日張數限制）。
- 沒有人能改別人的願望；取下需要鑰匙，鑰匙存在掛的人自己的存檔裡。
- 資料庫只存鑰匙和網路位址的雜湊；網路位址的紀錄只留當天，下次有人掛願望時清掉。
- 沒有髒話過濾，需要站主偶爾看一下。

## 測試

`cd cloudflare/wish-board && npm install && npx wrangler dev` 會在自己電腦上跑一份，把 `backend.js` 的 `url` 暫時改成 `http://localhost:8787` 就能試。
改了 `src/index.js` 請重跑 `npm test`（`tests/wish-worker.test.js` 用假的 D1 檢查上面每一條）。
