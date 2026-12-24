# 沉魚的小鎮（sinking_fish_homepage）

Caveduck 角色卡與 GitHub 網站的入口。訪客操作小人在像素小鎮上走動：北邊的**召喚卡殿**翻角色卡、中央的**許願樹**垂掛著各網站的許願牌、西邊可以**種菜**、溪邊可以**釣魚**、天黑後可以**抓蟲**、過橋有**商店**與**小賭場**、小屋旁有**魚缸**、西北的**成就小屋**展示收集成果，另外有一個不在地圖上的地方。

**文件**：接手開發請讀 [AGENTS.md](AGENTS.md)；素材規格、免費素材來源與提供方式見 [docs/ASSETS.md](docs/ASSETS.md)。

> 目前是**底層邏輯骨架**：所有功能都能實際操作，但畫面全部是佔位圖。圖檔做好後填進 `js/data/assets.js` 就會自動換上。

## 怎麼跑

純靜態網站，不需要打包。因為使用 ES Modules，不能直接雙擊 `index.html`，要用本機伺服器開：

```
python -m http.server 8000     # 然後開 http://localhost:8000
npm test                       # 跑邏輯測試（需要 Node 20 以上，沒有任何相依套件）
```

部署：repo 的 Settings → Pages → 選 `main` 分支根目錄即可。

## 操作

| 按鍵 | 動作 |
|---|---|
| WASD／方向鍵、點擊地面 | 移動（點擊物件會自己走過去並互動） |
| 按住 Shift | 潛行（抓蟲時用） |
| F／空白／Enter | 互動、對話下一句 |
| E（或 B） | 開關背包（物品、換裝、卡冊、圖鑑、成就） |
| M | 地圖（可直接傳送） |
| L | 快速目錄（不逛地圖也能找到所有連結） |
| Esc | 選單（存檔匯出／匯入／重置）、關閉視窗 |

**手機**：左下角虛擬搖桿（輕推是潛行、推到底是正常走），右下角互動鍵，也可以直接點地面或物件。

**畫面**：畫布永遠填滿整個視窗；視窗越大，自動放大倍率並看到更廣的範圍（規則在 `engine/view.js`，數值在 `config.js` 的 `VIEW_*`）。

**時間**：小鎮的時間就是訪客的現實時間。時段為清晨 4–7、白天 7–16、傍晚 16–18、夜晚 18–4（在 `js/data/time.js` 設定），天色整天連續變化；傍晚與夜晚才有蟲、夜晚與清晨才釣得到某種魚。想預覽其他時段，網址加 `?hour=22`（0–24，可含小數）。

**金幣**：賣作物、魚、蟲、寶物可以換金幣，到商店買種子、肥料、生長藥水、飼料、魚餌；商店的「升級」分頁可以擴建農地（6 塊最多到 18 塊）和裝自動灑水器。小賭場只使用這種遊戲內金幣。

## 更新方式

所有更新都走 Pull Request：從 `main` 開分支、推上去、開 PR，確認後再合併。

## 平常要改的檔案（都在 `js/data/`）

| 想做的事 | 改哪裡 |
|---|---|
| 新增／修改角色卡 | `characters.js`（檔案開頭有欄位說明） |
| 新增／修改許願牌（網站） | `sites.js` |
| 新增物品 | `items.js` |
| 新增作物 | `crops.js`（種子與收成物要先在 `items.js` 建好） |
| 調整掉落（釣魚、搖樹、草叢、挖掘） | `loot.js` |
| 新增成就 | `achievements.js` |
| 祭壇可以換的東西 | `offerings.js` |
| 商店商品與價格 | `market.js`（賣價在 `items.js` 的 `sell`） |
| 永久升級（擴建農地、灑水器） | `upgrades.js` |
| 賭場賠率 | `casino.js` |
| 時段與天色 | `time.js` |
| 召喚特效的節奏 | `summonFx.js` |
| 接上圖檔 | `assets.js`（規格見 `docs/ASSETS.md`） |
| 許願樹上的掛點位置 | `js/systems/treeLayout.js` |
| 改地圖、擺放物件、傳送地點 | `maps/town.js` |
| 魚魚的台詞 | `js/fish/words-home.js`（格式與 prompt_list 的 `fish-words.js` 相同） |
| 數值（速度、冷卻、生長倍率…） | `js/config.js` |

資料寫錯不會讓網站壞掉：開機時會逐筆檢查，不合格的項目被略過，原因印在瀏覽器主控台（F12）。

**注意**：角色與物品的 `id` 上線後不要改，訪客的存檔靠它對應。

## 架構

完整的架構、規則、事件一覽、存檔結構與「怎麼新增各種東西」都寫在 [AGENTS.md](AGENTS.md)。

## 魚魚（下班版）

- 與 `prompt_list` 是同一條魚：那邊上班講「您」，這邊在家講「你」。
- **語氣**：每次對話前兩句一定溫和；熟悉度（來訪、餵食、聊天次數）越高，之後才越可能偶爾嘴一句，機率上限四成；對方心情不好時一律認真安慰。規則在 `fish/brain.js`，有測試保證。
- **連動**：兩站在同一個 GitHub Pages 網域下，共用 localStorage。本站讀取 prompt_list 寫的 `pp_fish_visits`（魚魚會認出在那邊聊過的人）；訪客找到池塘後本站寫入 `sfh_pond_found = "1"`，prompt_list 之後可以讀它來加台詞。
- 魚魚看得到遊戲狀態：卡片進度、田裡熟了幾格、背包有沒有魚、是不是半夜、幾天沒來。

## 字型、素材與授權

地圖、房子、樹木與畫面背景取自 [LPC Revised](https://github.com/ElizaWy/LPC)（OGA-BY 3.0），經過裁切、拼接與改色。角色、頭像與賭場小物取自 Pixel-boy 的 [Superpowers Asset Packs](https://github.com/sparklinlabs/superpowers-asset-packs)（CC0）。完整來源與作者在 [assets/CREDITS.md](assets/CREDITS.md)，**使用時必須保留**。

介面字型是俐方體 11 號（Cubic 11，作者 ACh-K），以 SIL Open Font License 1.1 授權，原檔未經修改放在 `assets/fonts/`，授權全文見 `assets/fonts/OFL.txt`。

## 尚未製作

- 正式美術（接法見 `docs/ASSETS.md`）
- 真實的角色卡資料與許願牌說明
- prompt_list 那一側的連動台詞
- 自由擺設、音效
