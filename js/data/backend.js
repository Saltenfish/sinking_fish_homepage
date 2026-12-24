/* ============================================================
   大家共用的許願樹：願望存在哪裡
   GitHub Pages 只能放檔案，不能存訪客寫的東西，所以要另外接一個免費的資料庫（Firebase Realtime Database）。
   設定步驟見 docs/WISHES.md，大約五分鐘；做完把資料庫網址貼在下面就生效。
   留空：願望只存在訪客自己的瀏覽器，別人看不到。
   這個網址不是密碼，公開沒關係；誰能寫什麼由資料庫的規則（docs/wishes.rules.json）控制。
============================================================ */
export const wishBoard = {
  url: '',            // 例：'https://sinking-fish-default-rtdb.asia-southeast1.firebasedatabase.app'
  perDay: 5,          // 同一個瀏覽器一天最多掛幾張
};
