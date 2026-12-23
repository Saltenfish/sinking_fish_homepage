/* ============================================================
   素材清單 —— 把圖檔接進網站的唯一入口（詳細規格見 docs/ASSETS.md）

   用法：把圖檔放進 assets/ 資料夾，然後在下面對應的鍵填上路徑。
         沒填（或圖檔載入失敗）的項目會自動用佔位色塊，網站不會壞。

   值可以是：
     'assets/tiles/grass.png'                          一張靜態圖
     'https://.../grass.png'                           外部網址（必須是 https）
     { src: '...', frameW: 32, frameH: 32, frames: 4, fps: 6 }   動畫（橫向排列的連續影格）
     { src: '...', frameW: 32, frameH: 32, frames: 6, variants: true }   變化款：每一格地圖固定挑一款，不播放

   鍵的命名規則：
     tile.<名稱>        地圖圖塊。名稱是 maps/town.js 的 legend 裡的 key（grass / wall / hallwall / stone / water / bridge / reed / hut / door）
     decor.<名稱>       大型佈景（整棟建築外觀），位置寫在 maps/town.js 的 decor
     ent.<類型>         地圖物件。類型見 js/world/types.js（board / tree / altar / plot / fishspot / pond / bush / dig / lantern / hut / offering / bugspot / market / casino / tank）
                        有狀態的物件另有：ent.plot.empty|growing|ripe、ent.lantern.lit、ent.dig.used、ent.pond.found
     skin.<外觀>        角色行走圖。四列依序是 上、左、下、右，每列 frames 格（清單在 data/skins.js）
     tree.bg            許願樹畫面的整張底圖（比例 900:540）
     tree.plaque        許願牌的圖
     card.back.<花色>   卡背。花色：default / sakura / tide / star
     item.<物品id>      物品小圖示（背包、商店用）
     fish.<物品id>      魚缸與釣魚畫面裡的魚（沒填會退回 item.<物品id>）
     scene.<畫面>       全螢幕畫面的背景：ring / tree / fishing / market / casino / tank / hut / offerings / bag / map
     fx.summon.<階段>   召喚特效的圖：charge / beam / flash / flip / reveal
     room.<房間>        可以走進去的房間與裡面的家具、遊戲近景（位置在 data/rooms.js）
     trophy.<種類>      成就小屋書架上的獎盃：cup / medal / star / scroll
============================================================ */

/* 所有相對路徑前面會加上這個前綴。留空 = 相對於網站根目錄。
   如果素材放在別的地方（例如另一個 repo 的 GitHub Pages），填 'https://saltenfish.github.io/某個repo/' */
export const ASSET_BASE = '';

export const assets = {
  /* ── 以下由 tools/make_pixel_assets.py 產生的暫用像素圖（重新執行該程式會覆蓋這些檔案）──
     換成自己的圖：把路徑改成你的檔案即可。variants: true 代表橫排的是「變化款」而不是動畫 */
  'tile.grass': { src: 'assets/tiles/grass.png', frameW: 32, frameH: 32, frames: 6, variants: true },
  'tile.wall': { src: 'assets/tiles/forest.png', frameW: 32, frameH: 32, frames: 3, variants: true },
  'tile.stone': { src: 'assets/tiles/stone.png', frameW: 32, frameH: 32, frames: 3, variants: true },
  'tile.hallwall': { src: 'assets/tiles/hallwall.png', frameW: 32, frameH: 32, frames: 2, variants: true },
  'tile.water': { src: 'assets/lpc/flow.png', frameW: 32, frameH: 32, frames: 8, fps: 7 },   // 半透明的水光，由上往下流，疊在地面圖上
  'tile.pond': { src: 'assets/lpc/ripple.png', frameW: 32, frameH: 32, frames: 8, fps: 4 },
  'tile.bridge': 'assets/tiles/bridge.png',
  'tile.reed': { src: 'assets/tiles/reed.png', frameW: 32, frameH: 32, frames: 2, variants: true },
  'tile.hut': 'assets/tiles/roof.png',
  'tile.door': 'assets/tiles/door.png',
  'decor.temple': 'assets/decor/temple.png',
  /* ── 地面、樹、花草、房子、人物：LPC Revised（OGA-BY 3.0，作者見 assets/lpc/CREDITS.md），由 tools/make_lpc_map.py 組成 ── */
  'decor.ground': 'assets/lpc/ground.png',   // 58×38 格（地圖外多 4 格樹林）
  'decor.canopy': 'assets/lpc/canopy.png',
  'ent.tree1': 'assets/lpc/tree1.png',
  'ent.tree2': 'assets/lpc/tree2.png',
  'ent.pine': 'assets/lpc/pine.png',
  'ent.stump': 'assets/lpc/stump.png',
  'ent.rock1': 'assets/lpc/rock1.png',
  'ent.rock2': 'assets/lpc/rock2.png',
  'ent.rock3': 'assets/lpc/rock3.png',
  'ent.rose1': 'assets/lpc/rose1.png',
  'ent.rose2': 'assets/lpc/rose2.png',
  'ent.rose3': 'assets/lpc/rose3.png',
  'ent.rose4': 'assets/lpc/rose4.png',
  'ent.fern': 'assets/lpc/fern.png',
  'ent.barrel': 'assets/lpc/barrel.png',
  'ent.crate': 'assets/lpc/crate.png',
  'ent.planter': 'assets/lpc/planter.png',
  'ent.fence': 'assets/lpc/fence.png',
  'ent.reeds': 'assets/lpc/reeds.png',
  'ent.hut': 'assets/lpc/hut.png', 'ent.hut.night': 'assets/lpc/hut-night.png',
  'ent.market': 'assets/lpc/market.png', 'ent.market.night': 'assets/lpc/market-night.png',
  'ent.casino': 'assets/lpc/casino.png', 'ent.casino.night': 'assets/lpc/casino-night.png',
  'ent.bridge': 'assets/sprites/bridge.png',   // 6×3.5 格的木橋
  // 角色行走圖：每格 48×48，四列依序 上、左、下、右，每列 4 格。外觀清單在 data/skins.js（Pixel-boy，CC0）
  'skin.default': { src: 'assets/superpowers/hero-default.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.scarf': { src: 'assets/superpowers/hero-scarf.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.plain': { src: 'assets/superpowers/hero-plain.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.hat': { src: 'assets/superpowers/hero-hat.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.red': { src: 'assets/superpowers/hero-red.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.elder': { src: 'assets/superpowers/hero-elder.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.mask': { src: 'assets/superpowers/hero-mask.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.boss': { src: 'assets/superpowers/hero-boss.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.panda': { src: 'assets/superpowers/hero-panda.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.blonde': { src: 'assets/superpowers/hero-blonde.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.ice': { src: 'assets/superpowers/hero-ice.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.bones': { src: 'assets/superpowers/hero-bones.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.ninja': { src: 'assets/superpowers/hero-ninja.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'skin.dark': { src: 'assets/superpowers/hero-dark.png', frameW: 48, frameH: 48, frames: 4, fps: 8 },
  'ent.tree': 'assets/lpc/wish-tree.png',
  'ent.altar': 'assets/sprites/altar.png',
  'ent.pillar': 'assets/sprites/pillar.png',
  'ent.column': 'assets/sprites/column.png',
  'ent.column.broken': 'assets/sprites/column-broken.png',
  'ent.banner': 'assets/sprites/banner.png',
  'ent.tank': 'assets/sprites/tank.png',
  'ent.board': 'assets/sprites/board.png',
  'ent.bush': 'assets/lpc/bush.png',
  'ent.dig': 'assets/sprites/dig.png',
  'ent.dig.used': 'assets/sprites/dig-used.png',
  'ent.lantern': 'assets/sprites/lantern.png',
  'ent.lantern.lit': 'assets/sprites/lantern-lit.png',
  'ent.plot.empty': 'assets/sprites/plot-empty.png',
  'ent.plot.growing': 'assets/sprites/plot-growing.png',
  'ent.plot.ripe': 'assets/sprites/plot-ripe.png',
  'ent.fishspot': 'assets/sprites/fishspot.png',
  'ent.pond': 'assets/sprites/pond.png',
  'ent.pond.found': 'assets/sprites/pond-found.png',
  'ent.offering': 'assets/sprites/offering.png',
  'ent.bugspot': { src: 'assets/sprites/bug.png', frameW: 32, frameH: 32, frames: 4, fps: 5 },

  /* ── 以下由 tools/make_pixel_scenes.py 產生 ── */
  'card.back.default': 'assets/cards/back-default.png',
  'card.back.sakura': 'assets/cards/back-sakura.png',
  'card.back.tide': 'assets/cards/back-tide.png',
  'card.back.star': 'assets/cards/back-star.png',
  'tree.bg': 'assets/lpc/wish-tree-big.png',
  'scene.ring': 'assets/scenes/ring.png',
  'scene.card': 'assets/scenes/card.png',
  'scene.tree': 'assets/lpc/scene-tree.png',
  'scene.tank': 'assets/lpc/scene-study.png',
  'bg.fishing': 'assets/lpc/scene-fishing.png',   // 釣魚畫面由 fishingView 自己畫（1024×704，人物站在 288,400）
  'fx.splash': 'assets/lpc/fx-splash.png', 'fx.ripple': 'assets/lpc/fx-ripple.png',
  'ui.keeper': 'assets/superpowers/face-keeper.png',
  'ui.minicards': 'assets/ui/mini-cards.png',   // 祭壇上公轉的小卡：列＝卡背、N、R、SR、SSR；欄＝翻轉的 5 個寬度
  'scene.market': 'assets/lpc/scene-shop.png',
  'scene.offerings': 'assets/lpc/scene-shrine.png',
  'scene.bag': 'assets/lpc/scene-study.png',
  'scene.map': 'assets/lpc/scene-study.png',
  'scene.list': 'assets/lpc/scene-study.png',
  'scene.menu': 'assets/lpc/scene-study.png',
  'scene.fishchat': 'assets/lpc/scene-pond.png',

  /* ── 以下由 tools/make_pixel_rooms.py 產生：房間、家具、遊戲近景、獎盃、物品圖示 ── */
  'ui.coin': 'assets/ui/coin.png',
  'room.casino': 'assets/rooms/casino-hall.png',
  'room.casino.slots': 'assets/rooms/slots.png',
  'room.casino.bj': 'assets/rooms/bj-table.png',
  'room.casino.dice': 'assets/rooms/dice-table.png',
  'room.casino.wheel': 'assets/rooms/wheel.png',
  'room.slot': 'assets/rooms/slot-close.png',
  'room.slot.lever': 'assets/rooms/lever-up.png',
  'room.slot.lever.down': 'assets/rooms/lever-down.png',
  'room.bj': 'assets/rooms/bj-close.png',
  'room.dice': 'assets/rooms/dice-close.png',
  'room.dice.cup': 'assets/rooms/dice-cup.png',
  'room.wheel': 'assets/rooms/wheel-close.png',
  'room.wheel.disc': 'assets/rooms/wheel-disc.png',
  'room.wheel.pointer': 'assets/rooms/wheel-pointer.png',
  'room.hut': 'assets/rooms/hut-room.png',
  'room.hut.tall': 'assets/rooms/hut-room-tall.png',
  // 釣魚畫面與魚缸裡的魚（36×18，側面頭朝右；tools/make_pixel_fish.py）
  'fish.fish_small': 'assets/fish/fish_small.png',
  'fish.fish_koi': 'assets/fish/fish_koi.png',
  'fish.fish_odd': 'assets/fish/fish_odd.png',
  'trophy.cup': 'assets/rooms/trophy-cup.png',
  'trophy.medal': 'assets/rooms/trophy-medal.png',
  'trophy.star': 'assets/rooms/trophy-star.png',
  'trophy.scroll': 'assets/rooms/trophy-scroll.png',
  'item.feed': 'assets/items/feed.png',
  'item.fertilizer': 'assets/items/fertilizer.png',
  'item.growth_tonic': 'assets/items/growth_tonic.png',
  'item.bait': 'assets/items/bait.png',
  'item.seed_turnip': 'assets/items/seed_turnip.png',
  'item.seed_star': 'assets/items/seed_star.png',
  'item.crop_turnip': 'assets/items/crop_turnip.png',
  'item.crop_star': 'assets/items/crop_star.png',
  'item.fish_small': 'assets/items/fish_small.png',
  'item.fish_koi': 'assets/items/fish_koi.png',
  'item.fish_odd': 'assets/items/fish_odd.png',
  'item.bug_firefly': 'assets/items/bug_firefly.png',
  'item.bug_glow': 'assets/items/bug_glow.png',
  'item.leaf_pink': 'assets/items/leaf_pink.png',
  'item.leaf_purple': 'assets/items/leaf_purple.png',
  'item.leaf_teal': 'assets/items/leaf_teal.png',
  'item.leaf_gold': 'assets/items/leaf_gold.png',
  'item.coin_old': 'assets/items/coin_old.png',
  'item.shell': 'assets/items/shell.png',

  // 範例（把前面的 // 拿掉並放入圖檔即可生效）：
  // 'tile.grass': 'assets/tiles/grass.png',
  // 'tile.water': { src: 'assets/tiles/water.png', frameW: 32, frameH: 32, frames: 8, fps: 6 },
  // 'tree.bg': 'assets/lpc/wish-tree-big.png',
  // 'card.back.default': 'assets/cards/back-default.png',
};
