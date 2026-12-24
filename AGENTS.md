# 給接手這個專案的 AI／開發者

這份文件是**交接說明**。動手之前請讀完「必守規則」與「架構」兩節；要加內容時查「常見工作」。
給人看的簡介在 `README.md`，素材規格在 `docs/ASSETS.md`。

## 這是什麼

`sinking_fish_homepage` 是一個**純靜態、無打包**的網站（GitHub Pages）。訪客操作小人在像素小鎮上走動，
目的有兩個：瀏覽站主在 Caveduck 上的**角色卡**（召喚卡殿），以及前往站主其他的 **GitHub 網站**（許願樹上的許願牌）。
其餘玩法（種田、釣魚、捕蟲、商店、小賭場、魚缸、成就）是為了讓逛的過程有趣。

- 技術：原生 JavaScript（ES Modules）＋ CSS，沒有框架、沒有相依套件、沒有建置步驟。
- 地圖用 Canvas 畫；所有介面（對話框、全螢幕畫面）用 DOM 疊在上面。
- 進度存在訪客自己的瀏覽器（localStorage），沒有伺服器、沒有帳號。
- 介面文字與程式註解一律使用**繁體中文**。

## 必守規則

1. **資料與程式分離。** 角色、網站、物品、價格、機率、時間、台詞全部放在 `js/data/` 或 `js/fish/words-home.js`。
   程式裡不可以寫死任何一個角色、網站或數值；可調數值放 `js/config.js`。
2. **`js/systems/`、`js/core/`、`js/fish/brain.js` 不可以碰 DOM、不可以直接呼叫 `Date.now()` 或 `Math.random()`。**
   時間（`now`）與亂數（`rng`）一律由外部傳入，這樣才能測試。畫面相關的東西只放在 `js/ui/` 與 `js/engine/renderer.js`。
3. **系統之間不直接互相呼叫畫面。** 用事件匯流排 `bus` 通知（事件一覽見下）。地圖物件要開畫面時呼叫 `game.ui.show('名稱')`。
4. **存檔一律即時取值：`save.data.xxx`。** 不要把 `save.data` 的子物件存成自己的變數（匯入、重置時整份會換掉）。
   改完存檔內容要呼叫 `save.commit()`。
5. **存檔要向後相容。** 新增欄位時在 `core/save.js` 的 `blankSave()` 給預設值、在 `normalize()` 加檢查即可，不用升版。
   只有「改變既有欄位的意義或結構」才把 `SAVE_VERSION` 加一並在 `MIGRATIONS` 補一條轉換函式。
   角色、物品、成就的 `id` 上線後**不可以改名**。
6. **所有角色卡從一開始就能召喚、所有網站連結隨時可達。** 收集玩法只影響紀錄與外觀，不可以把連結鎖在進度後面。
   「快速目錄」（L 鍵）必須永遠列出全部**網站**（使用者指定只放網站）；角色卡在召喚卡殿看。
7. **壞資料不可以讓網站掛掉。** 資料由 `core/registry.js` 在開機時檢查，不合格的項目略過並在主控台說明原因。
   新增資料種類時，要一併在 registry 加檢查。
8. **安全。** 顯示文字只用 `textContent`（透過 `ui/dom.js` 的 `h()`），不使用 `innerHTML`。
   對外連結先經過 `safeUrl()`，並帶 `rel="noopener noreferrer"`。素材路徑經過 `resolveSrc()`。
9. **經濟不可以被套利。** 商店買價必須高於賣價；賭場每個玩法的期望值必須小於 1。這兩件事開機時會檢查，測試也會擋。
   賭場只使用遊戲內金幣，不可以接任何真實金流。
10. **效能。** 動畫只動 `transform` / `opacity`；Canvas 只畫鏡頭內的東西；長列表只建立看得到的元素（參考卡環）；
    需要時間推進的東西（作物、魚缸）用時間戳計算，不要開計時器輪詢。尊重 `prefers-reduced-motion`。
11. **每次修改都要：** 跑 `npm test` 全數通過 → 開分支 → 推上去 → 開 Pull Request。不要直接推 `main`。
    新增或修改規則時，同一個 PR 內要有對應的測試。

## 操作按鍵

- 鍵盤：F／空白／Enter 互動與對話下一句；E（或 B）開關背包；M 地圖；L 目錄；Esc 選單；按住 Shift 潛行。
- 互動提示在桌機顯示「F　…」，在觸控裝置只顯示要做的事。

## 像素風介面

- 字型：`assets/fonts/Cubic_11.woff2`（俐方體 11 號，SIL OFL 1.1，**不可修改後沿用原名**，所以放的是未修改的原檔；授權檔 `OFL.txt` 必須一起保留）。
- **樣式分兩個檔**：`css/ui.css` 是共用介面（木框、按鈕、格子、清單、對話框、狀態列、手機版面），`css/base.css` 是場景與動畫（卡環、許願樹、召喚特效、房間）。改介面只動 `ui.css`。
  - 整站只有一套：木框＋羊皮紙。顏色只用 `:root` 的變數（`--ink --paper --cream --gold --green --red`…），字只有 `--big --mid --small` 三種大小，不要另外加。
  - 框、按鈕、格子是 9 宮格像素圖（`assets/ui/frame、btn、btn-go、btn-no、btn-dark、btn-off、btn-magic、slot、plate、pick.png`，由 `tools/make_lpc_scenes.py` 產生），用 `border-image` 套，1 像素固定放大 2 倍。
  - 按鈕：一般 `.btn`、主要動作 `.btn.go`（綠）、危險 `.btn.no`（紅）、選中 `.btn.on`。物品格用 `ui/icon.js` 的 `itemSlot()`；清單牌用 `.entry`；兩欄用 `.split`＋`.details`。
- **地圖的美術**：地面、水岸、樹林、花草、房子都來自開源的 [LPC Revised](https://github.com/ElizaWy/LPC)（OGA-BY 3.0，**一定要標示作者**：`assets/CREDITS.md`、`assets/lpc/CREDITS.md` 與選單裡的「素材來源」都不可以拿掉；用了新的檔案要補進名單）。
  - `tools/make_lpc_map.py` 讀 `town.js` 組出整張地面圖 `decor.ground`（含地圖外 `pad` 格的樹林與海）與所有物件；`tools/make_lpc_scenes.py` 組出各畫面的背景。**改了地圖格子或 PATHS 就要重跑**（需要先 clone LPC，用 `LPC_DIR` 指過去）。
  - 水岸是「四個角」拼接：水格四個角都是水才會畫成整格水，所以岸邊那半格畫在水格內側，走得到的地方不會被水蓋到。溪流往外凸的地方至少要 2 格長。
  - **角色是平面的 Q 版像素小人**（使用者指定，不要用有立體光影的人物），來自 Pixel-boy 的 [Superpowers Asset Packs](https://github.com/sparklinlabs/superpowers-asset-packs)（CC0）。現成角色清單在 `js/data/skins.js`；圖由 `tools/make_wish_tree.py` 的 `SKINS` 產生（`SUPERPOWERS_DIR` 指到 clone）。
  - `tools/make_wish_tree.py` 還畫許願樹（地圖上一棵、許願畫面一棵，樹葉一片一片疊亮）與祭壇上公轉的小卡 `ui.minicards`；`tools/make_open_rooms.py` 畫賭場、成就小屋的房間圖。`tools/make_open_temple.py` 畫遺跡、祭壇、地圖上的小物件（輸出到 `assets/open/`）、物品圖示與獎盃。
  - 點綴用的樹、岩石、花叢寫在 `town.js` 的 `SCENERY` 表；房子黃昏後換成 `ent.*.night`（窗戶亮燈）。
- **換裝**：在背包的「換裝」分頁（`js/ui/avatarPane.js`；成就小屋的鏡子用 `ui.show('bag', { tab: '換裝' })` 直接打開）。全部排在一頁：造型用 ‹ › 切換、顏色用色盤、最下面是現成角色並標出原作者，不要再拆成分頁。自訂角色由 `js/systems/avatarArt.js` 一層一層用程式畫（髮型、衣服、配件、顏色），登記成素材 `skin.custom`；選項在 `js/data/avatar.js`，新增選項要兩個檔一起改。存在 `settings.look`。
- **素材出處**：選單的「素材來源」與換裝頁的作者標示都讀 `js/data/credits.js`；用了新素材要同時補這裡和 `assets/CREDITS.md`。
- **許願樹的願望**：大家共用，存在 Cloudflare Worker＋D1（後台程式 `cloudflare/wish-board/`，網頁這邊 `js/systems/wishBoard.js`，網址填在 `js/data/backend.js`，設定見 `docs/WISHES.md`）。沒填網址時只存在自己的瀏覽器。 一個裝置同時只能掛一張（`backend.js` 的 `max`），最多 100 字（網頁 `WISH_MAX` 與後台 `MAX` 要一致）。
- **手機打字**：鍵盤彈出時 `ui.js` 不重新排版，只加上 `.typing` 和 `--kb`（鍵盤高度），輸入框用它移到鍵盤上面。觸控裝置的輸入框字級不可以小於 16px（iPhone 會自動放大整頁）。
- 介面圖示是 `assets/ui/` 的 16×16 像素圖，由 `tools/make_pixel_ui.py` 用字元畫產生；CSS 以相對路徑 `../assets/ui/名稱.png` 引用。
  時段圖示看 `.hud-clock[data-phase]`，骰子看 `.die[data-v]`，拉霸看 `.reel[data-v]`（對應 `data/casino.js` 的 id）。
- **手機直式／橫式**：`ui.js` 依目前畫面大小在 `<html>` 加上 `vp-portrait`／`vp-landscape`、`vp-narrow`（寬 ≤ 560，直拿）、`vp-short`（高 ≤ 520，橫拿），並設定 `--app-h`；手機自動旋轉、網址列縮放時會重新判斷，並送出 `view:resize`。
  - 手機版面的規則都寫在 `css/ui.css` 最後兩段（直拿、橫拿）：橫拿時標題列變薄、地圖／角色卡改成左右兩欄；直拿時狀態列排成一行（很窄時只留圖示）。
  - 互動提示：電腦版顯示「F　進入小屋」，手機只顯示「進入小屋」（提示本身可以點）。
- **比例與畫法（地圖上所有東西都要遵守）**：1 格 = 32 像素，所有圖都是 1 倍像素密度（不要把 32px 的小圖放大成兩格）。
  - 參考大小：人物約 1×1.4 格（行走圖每格 48×56，人物 32×46，腳底在 y=52）、路燈 1×3、告示牌 2×1.5、草叢 1.5×1.25、魚缸 3.5×2.75（六格動畫）、樹 3×4、小屋 4.5×6、商店 5×5、賭場 6.5×6、許願樹 6×6。
  - 圖比佔地大時的範圍寫在 `js/world/types.js` 的 `ART`（圖的底部對齊佔地那一格的底部）；地圖資料裡寫了 `art` 的以地圖為準。
  - 角色行走圖每格 48×56，四列依序 上、左、下、右，每列 4 格。Pixel-boy 的原圖只畫到腰，腿和鞋子是 `make_wish_tree.py` 的 `with_legs()` 補的，新增角色要在 `LEGS` 填褲子和鞋子的顏色。
  - 斜俯視：光從左上來，頂面亮、正面暗；站著的東西有一圈深色外框；影子是深綠色、落在腳下偏右下。
  - 小路：`js/data/maps/town.js` 的 `PATHS` 是折線點，`dirt` 是西邊斷續的泥土路、`stone` 是東邊連續的石頭小徑，畫在 `decor.ground` 裡。改了要重跑 `tools/make_lpc_map.py`。
  - 地圖 50×55 格：溪流約在 x 30～35（岸線有寬有窄），木橋在 y 14～15、南橋在 y 39～40（`=` 圖塊可走、外觀是 `bridge` 物件），東岸有商店、賭場，一條石頭小徑沿著河（x 36～38）往南穿過樹林到音符花園；小徑東邊是 L 形的高草叢（`r`，秘密入口），圍住隱藏池塘（`o`）。
  - **南邊**（y 29 以後，海從最後 6 列開始）：樹林帶（`BELT`，樹是物件，會和人物排前後）、營地、音符花園、沙灘、棧橋。物件、動物、海鮮與料理的圖由 `tools/make_south.py` 產生（輸出 `assets/south/`）；沙灘和海岸由 `make_lpc_map.py` 依格子 `,`（沙）、`~`（水）、`D`（棧橋）自動拼接。
    - `requests` 委託板（`systems/requests.js`、`data/requests.js`，依日期固定挑三張）；`cook` 大鍋（`systems/cooking.js`、`data/recipes.js`）；`fishspot` 加 `place: 'sea'` 是海釣（掉落表 `loot.sea`）；`pickup` 採集點（`table` 指到掉落表）；`critter` 會走動的動物（`area` 活動範圍、`follow` 跟著誰）；`note`／`song`／`songchest` 音符石謎題；短句在 `data/talks.js`。
    - 加新的收藏品或成就前，先看成就小屋的書架還放不放得下（`tests/south.test.js` 會檢查）。
  - **風和水**（`js/engine/nature.js`）：水流、白浪、魚影、搖草、飄葉、風的線條都是依時間即時算的，沒有素材。水的範圍從地面圖的顏色判斷（`isWaterColor`），換水的顏色要一起改。會被風吹的物件列在 `SWAY` 表。
  - **互動小動畫**（`js/engine/fx.js`）：每種物件的動畫在 `world/types.js` 的 `ACT` 表（噴什麼粒子、晃多少、等多久再開畫面）；農田的在 `main.js` 聽 `farm:changed`。
- **召喚神殿遺跡（地圖上抽卡的地方）**：斜俯視（3/4 視角）的 2D 畫法，看得到東西的頂面和正面。中間是一座墊高的石台（正面石牆＋台階），召喚台在上面；四周是倒塌散落在草地上的石塊與碎石、幾段斷牆、四根柱子。
  - 石台（`P`）、散落的石塊（`m`）、斷牆（`R`）寫在 `js/data/maps/town.js` 的 `RUINS` 表（`RUINS-BEGIN`～`RUINS-END`）。石台南邊露出的那一格自動變成石牆（`F`，擋路），`TEMPLE_STAIRS` 那兩格是台階（`S`）。
  - 外觀是一整張佈景圖 `decor.temple`，由 `tools/make_open_temple.py` 讀同一張表，用 LPC 的石磚、石牆、台階、石板組成；**改了表要重跑那支程式**。
tools/make_lpc_map.py       用 LPC Revised 組出地面、樹林、水岸、房子、花草（要先 clone LPC，LPC_DIR 指過去）
tools/make_wish_tree.py     許願樹、祭壇小卡、角色外觀
tools/make_open_temple.py   遺跡、祭壇、柱子、告示牌、路燈、菜圃、木橋、魚缸、物品圖示、獎盃、卡環背景、籌碼
tools/make_open_rooms.py    賭場、成就小屋的房間圖、許願樹畫面的背景
tools/make_lpc_scenes.py    用 LPC Revised 組出各畫面背景，並畫出介面的木框、按鈕、格子
  - 畫法規則（新畫的物件請照做）：光從左上來；頂面亮、正面暗；外面一圈深色外框；影子是深綠色、落在正下方和右邊。
  - 召喚台上的光芒與飄起的紫色、金色亮點，以及繞著召喚台公轉的卡片（蓋著是卡背、召喚過的露出正面、波浪輪流翻面），都畫在 `world/types.js` 的 `altar.drawOver`。
- **走進去的房間**（`js/ui/room.js`）：賭場和成就小屋不是彈窗，是一個 480×270 的房間舞台，整個用 transform 放大填滿螢幕。
  - 房間裡的座標一律是「房間像素」，和背景圖（`assets/rooms/*.png`）一一對應；版位寫在 `js/data/rooms.js`，要和 `tools/make_open_rooms.py` 畫的位置一致。
  - `openRoom()` 給 `room.show({views 或 bg＋size, back, build, arrange})` 換畫面、`room.move()` 擺位置、`room.hotspot()` 放可以點的東西、`coinTray()` 出幣口、`winBurst()` 中獎特效。
  - 房間一律整間放進畫面，**不可以左右捲動**。
  - 賭場用 `dock: true`：返回、金幣、關閉在房間外面的標題列，押注和按鈕在 `room.dock` 操作區（一般大小，不跟房間縮放）。三種排法 `wide`（電腦）／`side`（手機橫拿）／`tall`（手機直拿）的位置都在 `js/data/rooms.js` 的 `views`，由 `roomMode()` 決定；新增遊戲三種都要給。轉向時只重新擺位置（`arrange`），牌局不會中斷。
  - 賭場四種遊戲：拉霸、21 點、骰子、幸運轉盤。贏的錢先放進 `save.data.casinoTray`（出幣口），點一下才收進錢包；離開房間時自動收走，不會不見。
  - 成就小屋：左邊書架放成就獎盃、右邊放收藏過的道具；沒拿到的是黑影，拿到才點亮。
  - 房間可以換大小：`room.show({ size: {w, h} })`。成就小屋在手機直拿時用直式的 `HUT_TALL`（270×480，兩座書架上下疊，一頁看完），轉向時自動切換；直式房間一律整間放進畫面、不捲動。
- 不要再用 emoji 當圖示（不同裝置長得不一樣，也不像素）。

## 畫面的樣式（沒有灰色彈窗）

全螢幕畫面用 `ui.panel({ title, icon, body, scene, board, tabs, extra })`，背景是 `scene.<名稱>` 整張場景圖，**不要用半透明灰底**。
- `board: true`：內容放在場景裡的一塊木框告示板（背包、商店、地圖、目錄、選單、供奉、魚魚、魚缸）。`tabs` 是黏在內容上緣的分頁，`extra` 放標題列右邊的金幣。
- 許願樹：沒有框，樹佔滿畫面、枝葉伸到畫面外。橫的 `tree.wide` 與直的 `tree.tall`（手機直拿）各有自己的掛點，都在 `systems/treeLayout.js` 的 `TREE_LAYOUTS`；點許願牌會「拿到眼前」（`.held`）。牌子的圖由 `make_wish_tree.py` 的 `plaques()` 產生：網站是木頭繪馬 `ema-*.png`、訪客願望是直式紙籤 `slip-*.png`，像素大小用 `--px` 跟樹對齊。紙籤刻意做得細小、不顯示文字（點開才看得到），不要搶過繪馬。風的動畫是 `css/ui.css` 的 `wind`／`dangle`／`flutter`／`blow`，每 7 秒一陣、由左到右；擺動幅度在 `plaquesView.js` 的 `--amp`。
- 沒有 `board`：內容直接擺在場景上（卡環、許願樹、角色卡、釣魚、房間）。
- 釣魚與魚缸的畫布用低解析度畫、CSS 放大，新畫的東西座標取整數，像素大小才會一致。
- 通知：地圖上出現在上方；木框畫面開著時出現在下方，不蓋住標題與分頁。

背景、卡背、許願樹大圖在開機後趁空閒預先下載（`main.js` 的 preload），所以打開畫面不會等圖片。

## 手機操作的注意事項

- 手機上的互動有三條路，三條都要保持可用：右下角「互動」鍵、畫面下方的互動提示（本身是按鈕）、直接點地圖上的物件（會自己走過去並互動）。
- 點擊物件有容許誤差（`CONFIG.TAP_SLOP`），手機畫面會自動放大到 1.5 倍（`VIEW_SMALL_*`）。不要把物件做到必須精準點中一格。
- **搖桿是浮動的**：左下整塊 `.stick-zone` 都是搖桿區，手指按在哪裡搖桿就移到那裡；互動鍵周圍有 `.act-zone` 擋住誤觸。這兩區不會變成「點地圖走路」。
- 「點地圖走路」在**放開手指**時才判斷（`engine/input.js` 的 `isTap()`）：滑動超過 14px、按超過 0.4 秒、正在推搖桿或剛放開搖桿都不算；開始推搖桿會取消還沒走完的路徑（`input:stick`）。
- 觸控按鈕用 `pointerdown` 觸發，不要只靠 `click`：另一隻手指按著搖桿時，瀏覽器不一定送出 click。
- `ui.js` 會在視窗剛打開的 350 毫秒內吞掉觸控產生的 click（避免同一次觸碰誤觸剛出現的視窗）。寫自動化測試時，開視窗後要等超過這個時間再點。

## 怎麼跑

```
python -m http.server 8000      # 開 http://localhost:8000 （不能直接雙擊 index.html）
npm test                        # node --test，需要 Node 20+，無相依套件
```

除錯：瀏覽器主控台輸入 `__sfh` 可取得 `game` 物件（所有系統）。網址加 `?hour=22` 可固定時間預覽（0–24，可含小數）。

## 架構

```
index.html              空殼：一個 <canvas id="game"> 加一層介面
css/base.css            場景與動畫樣式（卡環、許願樹、召喚特效、房間）
css/ui.css              共用介面樣式（木框、按鈕、格子、狀態列、手機版面）
js/main.js              進入點：建立所有系統並接線。新系統、新畫面都要在這裡註冊
js/config.js            可調數值
js/core/
  events.js             事件匯流排 createBus()
  save.js               存檔：版本、升級、normalize、延遲寫入、匯出匯入
  registry.js           開機資料檢查，產生 reg（所有資料的查詢入口）
  assets.js             素材載入器（用到才載入，失敗回傳 null）
  util.js               safeUrl、weighted、randInt、pick…
js/data/                ★ 內容都在這裡 ★
  characters.js         角色卡            sites.js        許願牌（網站）
  items.js              物品（含賣價）    crops.js        作物
  loot.js               掉落表（釣魚、搖樹、草叢、挖掘、捕蟲）
  achievements.js       成就              offerings.js    供奉石可換的卡背
  market.js             商店商品          casino.js       賭場賠率
  time.js               時段與天色        summonFx.js     召喚特效時間軸
  assets.js             素材清單          maps/town.js    地圖、物件、傳送地點
js/systems/             遊戲規則（純邏輯）
  progress.js           統計 stat / 旗標 flag / 冷卻 cooldown
  inventory.js          背包              cards.js        卡片收集
  ringModel.js          卡環轉動          farm.js         農田（時間戳）
  fishing.js            釣魚狀態機        bugs.js         捕蟲判定
  shop.js               供奉石與卡背      wallet.js       金幣
  market.js             商店買賣          casino.js       賭場（含期望值計算）
  tank.js               魚缸              summonFx.js     召喚特效時間軸
  achievements.js       成就判定          clock.js        時段與天色
  loot.js               掉落抽選          treeLayout.js   許願樹掛點
js/fish/                魚魚（隱藏角色，用到才動態載入）
  index.js              對外窗口          brain.js        回覆引擎與語氣規則
  words-home.js         詞庫
js/engine/              地圖引擎
  loop.js input.js view.js camera.js tilemap.js collision.js pathfind.js renderer.js
js/world/
  world.js              地圖、玩家、互動判定、點擊移動、傳送
  types.js              ★ 地圖物件類型註冊處 ★
js/ui/
  ui.js                 視窗堆疊、say / choose / panel（全螢幕畫面）/ overlay / toast
  dom.js icon.js touch.js
  *View.js              各個畫面，一個檔一個畫面
tests/                  node --test。helpers.js 的 makeGame() 可組出一套不需瀏覽器的系統
docs/ASSETS.md          素材規格、免費素材來源、提供素材的方式
tools/make_pixel_assets.py  共用的畫圖小函式（只給下面三支 make_pixel_* 用）
tools/make_pixel_scenes.py  四款卡背、角色卡畫面的星空背景
tools/make_pixel_ui.py      產生介面用的 16×16 像素圖示（HUD、金幣、時段、骰子、拉霸）
tools/make_pixel_fish.py    產生釣魚畫面與魚缸裡的魚（36×18，assets/fish/），畫面上用整數倍放大、關掉平滑
```

### `game` 物件

`main.js` 把所有系統放進一個物件，畫面與地圖物件都從這裡取用：

`bus` `reg` `save` `storage` `assets` `rng` `clock` `progress` `inv` `cards` `farm` `fishing` `ach`
`shop`（供奉石）`wallet` `market`（商店）`upgrades`（永久升級）`casino`（設定有誤時為 `null`）`tank` `fish` `ui` `world` `view`

### 事件一覽

| 事件 | 內容 | 發出者 |
|---|---|---|
| `inv:changed` | `{id, delta, count, firstTime}` | inventory |
| `coins:changed` | `{coins, delta, reason}` | wallet |
| `card:summoned` | `{id, first, card}` | cards |
| `summonfx:step` | `{id, step}` | summonFxView |
| `stat:changed` / `flag:set` | `{key, value}` / `{key}` | progress |
| `ach:unlocked` | `{achievement}` | achievements |
| `farm:changed` | `{index, action, crop, qty?}`（action：plant / water / fertilize / harvest） | farm |
| `fishing:end` | `{state, item?}` | fishing |
| `market:trade` | `{kind, itemId, qty, coins}` | market |
| `casino:played` | `{game, bet, mult, payout, net, …}` | casino |
| `tank:changed` | `{action, …}` | tank |
| `shop:bought` / `shop:back` | `{offering}` / `{id}` | shop |
| `fish:opened` | `{}` | fish |
| `asset:loaded` | `{key}` | assets |
| `save:loaded` / `save:failed` | `{status}` / `{}` | save |
| `input:action` / `input:tap` | `{action}` / `{x, y}` | input |
| `ui:block` / `ui:unblock` | `{}` | ui |
| `world:loaded` | `{map}` | world |

### 存檔結構（`save.data`，版本 1）

```
v, createdAt, updatedAt
player      {map, x, y} | null
cards       {角色id: {at, count}}
inv         {物品id: 數量}            seen   {物品id: true}（圖鑑）
coins       整數
farm        {plots: [null | {crop, progress, last, wetUntil, fert}]}
tank        [{item, at, fedAt}]
flags       {旗標: true}              例：fishFound、lanternsAll、lit:<石燈id>、own:<供奉id>、starter、starterCoins
cooldowns   {鍵: 上次時間}            例：tree、bush:<id>、dig:<id>、bug:<id>、bugflee:<id>、tankGift
stats       {統計: 數值}              例：cardsSummoned、harvests、catches、bugsCaught、digs、offerings、sold、bought、
                                          casinoPlays、casinoWins、tankAdded、coinsEarned、treeShakes
achievements {成就id: 解鎖時間}
fish        {visits, feeds, msgs, lastAt}
wishes      [文字]（只在自己瀏覽器的）  myWishes {id: {key, at}}（掛在共用樹上的）
settings    {cardBack, skin, look}        requests {day, done: [委託id]}
upgrades    {升級id: 等級}
```

localStorage 鍵：本站存檔 `sfh_save`；與 `prompt_list` 連動用 `pp_fish_visits`（只讀）與 `sfh_pond_found`（本站寫入）。

## 常見工作

| 要做的事 | 做法 |
|---|---|
| 新增角色卡 | `data/characters.js` 加一筆。卡環會自動容納任意張數 |
| 新增網站（許願牌） | `data/sites.js` 加一筆。掛點由 `systems/treeLayout.js` 依序分配 |
| 新增物品 | `data/items.js`。要能賣就加 `sell` |
| 新增作物 | 先在 items 建種子與收成物，再到 `data/crops.js` |
| 調整掉落 | `data/loot.js`。`phases` 用 `data/time.js` 的時段 id |
| 新增成就 | `data/achievements.js`。條件三種：`{stat, gte}`、`{flag}`、`{seenAll}`。新的統計項用 `progress.inc('名稱')` 累加即可 |
| 商店上架 | `data/market.js`（買價要高於賣價） |
| 永久升級 | `data/upgrades.js`；等級存在 `save.data.upgrades`。農田數 = `CONFIG.FARM_PLOTS` + 擴建等級 × step，最多 `CONFIG.FARM_MAX_PLOTS`（地圖上預留的田數要一樣多） |
| 改賭場賠率 | `data/casino.js`（期望值要小於 1） |
| 改時段、天色 | `data/time.js`。四個時段要剛好涵蓋 24 小時 |
| 改召喚特效節奏 | `data/summonFx.js`；視覺在 `css/base.css` 的 `.sfx[data-step=…]` |
| 接上圖檔 | `data/assets.js`，規格見 `docs/ASSETS.md` |
| 改地圖 | `data/maps/town.js`：`rect()` 畫格子、`objects` 放物件、`landmarks` 是傳送點 |
| 魚魚的台詞 | `fish/words-home.js`。語氣機率規則在 `fish/brain.js`（同一組台詞講過一輪才重複；`CRISIS` 求助資訊永遠優先，不要拿掉；先溫和、熟了才偶爾嘴人、安慰一律真心），有測試保護 |

### 新增一種地圖物件

1. `js/world/types.js` 最下面：

```js
register('bench', (def, game) => ({
  color: () => '#a1887f', label: () => '椅',     // 沒有素材時的佔位樣子
  prompt: () => '坐下',                           // 回傳 null = 目前不能互動
  interact: () => game.ui.say(['你坐了一會兒。風很舒服。']),
  // 可選：update(dt)、visible()、glow()、draw(ctx, px, py, tile, time)、sprite()
}));
```

2. `data/maps/town.js` 的 `objects` 加 `{ id: 'bench1', type: 'bench', x: 12, y: 22, solid: true }`。
   物件不可以放在擋路的格子上，而且從出生點要走得到（測試會檢查）。
3. 素材鍵自動是 `ent.bench`。

### 新增一個全螢幕畫面

1. 新檔 `js/ui/fooView.js`，匯出 `fooView(game, args)`，回傳 `ui.panel({...}).closed`：

```js
export function fooView(game) {
  const body = h('div', null, h('p', { text: '內容' }));
  return game.ui.panel({ title: '標題', body, scene: 'foo', cls: 'wide',   // cls：''｜wide｜xl｜full
    onKey: (e) => false,          // 回傳 true 表示這個按鍵已處理
    onClose: () => { /* 停止動畫、清計時器 */ } }).closed;
}
```

2. `main.js`：`ui.register('foo', () => fooView(game));`
3. 從物件開啟：`game.ui.show('foo')`。背景素材鍵是 `scene.foo`。
4. 有動畫（rAF、setInterval）的畫面一定要在 `onClose` 停掉。

### 新增一個系統

1. `js/systems/foo.js` 匯出 `createFoo({ save, reg, bus, …, now = Date.now, rng = Math.random })`。
2. 需要存檔就在 `core/save.js` 的 `blankSave()` 與 `normalize()` 加欄位。
3. 需要資料就新增 `js/data/foo.js` 並在 `core/registry.js` 加檢查。
4. 在 `main.js` 建立並放進 `game`；在 `tests/helpers.js` 的 `makeGame()` 也加上。
5. 寫測試（`tests/*.test.js`）：正常流程、不合法輸入、存檔後重新讀取、資料被刪除時的行為。

## 測試

- `npm test`：全部是純邏輯測試，不需要瀏覽器。目前 70 項。
- 重要的保護：存檔 normalize 與匯出匯入、資料檢查、地圖可達性（每個物件與傳送點都走得到、隱藏池塘只能穿過蘆葦）、
  卡環一定停在整數張、魚魚的語氣比例、商店不可套利、賭場期望值、時段涵蓋 24 小時、素材路徑安全性。
- 畫面的實測目前是用 Playwright 在外部跑的（不在 repo 裡）。改到畫面時，至少手動確認：
  桌機全螢幕、手機直向（虛擬搖桿與互動鍵）、主控台沒有錯誤。

## 目前狀態與待辦

已完成（邏輯與可操作的佔位畫面）：行走與點擊移動、全螢幕與手機操作、召喚卡環與召喚特效時間軸、許願樹、
背包、農田（含肥料）、釣魚場景（含魚餌）、捕蟲、供奉石、商店、小賭場、魚缸、成就小屋、傳送地圖、
依現實時間的時段與天色、存檔匯出匯入、魚魚（含與 prompt_list 的連動讀取）、素材接入管線。

美術：地圖、樹、房子、畫面背景用 LPC Revised，角色與賭場小物用 Superpowers Asset Packs，其餘由 `tools/` 的程式照同一種畫法補畫（六階色、左上受光、深色外框），來源名單在 `assets/CREDITS.md`。

注意：把素材網址放進 CSS 變數時一定要用 `ui/icon.js` 的 `cssUrl()` 轉成絕對網址，否則會以 css 檔的位置解析而 404。

待辦：
- 其餘美術未做（玩家行走圖、卡面、召喚特效、物品圖示）。接法見 `docs/ASSETS.md`
- `data/characters.js` 目前是範例與測試假卡，待站主填入真實角色
- `data/sites.js` 的說明文字待補、網址待站主確認
- `prompt_list` 那一側的連動台詞（讀 `sfh_pond_found`）
- 自由擺設、音效
