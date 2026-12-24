# 讓大家看到彼此的願望（一次性設定，約五分鐘）

GitHub Pages 只能放檔案，存不了訪客寫的東西，所以願望要放在一個免費的資料庫：Firebase Realtime Database。
只需要 Google 帳號，免費方案不用綁信用卡（存 1 GB、每月下載 10 GB，願望很短，綽綽有餘）。

## 步驟

1. 打開 <https://console.firebase.google.com/>，登入後建立一個專案（名字隨意，Google Analytics 可以關掉）。
2. 左邊選單找到 **Realtime Database**（在 Databases & Storage 底下），按 **Create database**。
   地區選離台灣近的 **Singapore**；規則選 **Locked mode**。
   注意不是 Firestore，兩個名字很像。
3. 上方切到 **Rules** 分頁，把裡面的內容全部刪掉，貼上 [`wishes.rules.json`](wishes.rules.json) 的全部內容，按 **Publish**。
4. 切回 **Data** 分頁，複製上面那串網址（`https://……firebaseio.com` 或 `https://……firebasedatabase.app`）。
5. 貼到 `js/data/backend.js` 的 `url`，開 PR 合併。

這串網址不是密碼，放在公開的程式碼裡沒關係；誰能做什麼由第 3 步的規則決定。

## 規則允許什麼

- 任何人都能讀願望、掛新的願望（最多 30 字、不能有網址）。
- 沒有人能改別人的願望。只有掛的人用自己的瀏覽器才能取下（取下用的鑰匙存在他的存檔裡，別人讀不到）。
- 站主可以在 Data 分頁直接刪掉任何一張：`wishes` 底下找到那一筆，按旁邊的 ✕。

## 限制

- 「一天最多 5 張」是網頁這邊擋的，有心人可以繞過。真的被洗版時，把規則裡 `wishes/$id` 的 `.write` 暫時改成 `false` 就不能再掛，已經有的還是看得到。
- 沒有髒話過濾，需要站主偶爾看一下。

## 改規則之後

規則用 [targaryen](https://github.com/goldibex/targaryen) 測過：沒有鑰匙不能新增、不能覆寫、不能改字、不能刪別人的、不能整包清空、不能偽造時間。改了規則請重測這幾項。
