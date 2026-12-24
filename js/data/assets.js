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
     tree.wide / tree.tall  許願樹畫面的大樹（橫的／直的），掛點在 systems/treeLayout.js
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
  'decor.temple': 'assets/open/temple.png',
  /* ── 地面、樹、花草、房子、人物：LPC Revised（OGA-BY 3.0，作者見 assets/lpc/CREDITS.md），由 tools/make_lpc_map.py 組成 ── */
  'decor.ground': 'assets/lpc/ground.png',   // 58×63 格（地圖外多 4 格）
  'ent.tree1': 'assets/lpc/tree1.png',
  'ent.tree2': 'assets/lpc/tree2.png',
  'ent.pine': 'assets/lpc/pine.png',
  'ent.stump': 'assets/lpc/stump.png',
  'ent.rock1': 'assets/lpc/rock1.png',
  'ent.rock2': 'assets/lpc/rock2.png',
  'ent.rock3': 'assets/lpc/rock3.png',
  'ent.cliff1': 'assets/lpc/cliff1.png', 'ent.cliff2': 'assets/lpc/cliff2.png', 'ent.cliff3': 'assets/lpc/cliff3.png',
  'ent.rose1': 'assets/lpc/rose1.png',
  'ent.rose2': 'assets/lpc/rose2.png',
  'ent.rose3': 'assets/lpc/rose3.png',
  'ent.rose4': 'assets/lpc/rose4.png',
  'ent.fern': 'assets/lpc/fern.png',
  'ent.barrel': 'assets/lpc/barrel.png',
  'ent.crate': 'assets/lpc/crate.png',
  'ent.planter': 'assets/lpc/planter.png',
  'ent.fence': 'assets/lpc/fence.png',
  'ent.reeds': 'assets/lpc/reeds.png', 'ent.reeds.side0': 'assets/lpc/reeds-side0.png', 'ent.reeds.side1': 'assets/lpc/reeds-side1.png', 'ent.reeds.side2': 'assets/lpc/reeds-side2.png',
  'ent.hut': 'assets/lpc/hut.png', 'ent.hut.night': 'assets/lpc/hut-night.png',
  'ent.market': 'assets/lpc/market.png', 'ent.market.night': 'assets/lpc/market-night.png',
  'ent.casino': 'assets/lpc/casino.png', 'ent.casino.night': 'assets/lpc/casino-night.png',
  'ent.bridge': 'assets/open/bridge.png',   // 6×3.5 格的木橋
  // 角色行走圖：每格 48×56，四列依序 上、左、下、右，每列 4 格。外觀清單在 data/skins.js（Pixel-boy，CC0）
  'skin.default': { src: 'assets/superpowers/hero-default.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.scarf': { src: 'assets/superpowers/hero-scarf.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.plain': { src: 'assets/superpowers/hero-plain.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.hat': { src: 'assets/superpowers/hero-hat.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.red': { src: 'assets/superpowers/hero-red.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.elder': { src: 'assets/superpowers/hero-elder.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.mask': { src: 'assets/superpowers/hero-mask.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.boss': { src: 'assets/superpowers/hero-boss.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.panda': { src: 'assets/superpowers/hero-panda.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.blonde': { src: 'assets/superpowers/hero-blonde.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.ice': { src: 'assets/superpowers/hero-ice.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.bones': { src: 'assets/superpowers/hero-bones.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.ninja': { src: 'assets/superpowers/hero-ninja.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'skin.dark': { src: 'assets/superpowers/hero-dark.png', frameW: 48, frameH: 56, frames: 4, fps: 8 },
  'ent.tree': 'assets/lpc/wish-tree.png',
  'ent.altar': 'assets/open/altar.png',
  'ent.column': 'assets/open/column.png',
  'ent.column.broken': 'assets/open/column-broken.png',
  'ent.tank': { src: 'assets/open/tank.png', frameW: 112, frameH: 88, frames: 6, fps: 5 },
  'ent.board': 'assets/open/board.png',
  'ent.bush': 'assets/lpc/bush.png',
  'ent.dig': 'assets/open/dig.png',
  'ent.dig.used': 'assets/open/dig-used.png',
  'ent.lantern': 'assets/open/lamp.png',
  'ent.lantern.lit': 'assets/open/lamp-lit.png',
  'ent.plot.empty': 'assets/open/plot-empty.png',
  'ent.plot.growing': 'assets/open/plot-growing.png',
  'ent.plot.ripe': 'assets/open/plot-ripe.png',
  'ent.fishspot': 'assets/open/fish-sign.png',
  'ent.pond': 'assets/open/pond.png',
  'ent.pond.found': 'assets/open/pond-found.png',
  'ent.offering': 'assets/open/offering.png',
  /* ── 南邊的營地、花園、沙灘：tools/make_south.py ── */
  'ent.dock': 'assets/south/dock.png', 'ent.fishspot.sea': 'assets/south/sea-rod.png', 'ent.requests': 'assets/south/requests.png',
  'ent.fire': { src: 'assets/south/fire.png', frameW: 48, frameH: 48, frames: 4, fps: 7 },
  'ent.cook': { src: 'assets/south/cook.png', frameW: 48, frameH: 56, frames: 4, fps: 5 },
  'ent.parasol': 'assets/south/parasol.png', 'ent.bottle': 'assets/south/bottle.png',
  'ent.song': 'assets/south/tablet.png', 'ent.songchest': 'assets/south/chest.png', 'ent.songchest.open': 'assets/south/chest-open.png',
  'ent.note.0': 'assets/south/note-0.png', 'ent.note.0.lit': 'assets/south/note-0-lit.png',
  'ent.note.1': 'assets/south/note-1.png', 'ent.note.1.lit': 'assets/south/note-1-lit.png',
  'ent.note.2': 'assets/south/note-2.png', 'ent.note.2.lit': 'assets/south/note-2-lit.png',
  'ent.note.3': 'assets/south/note-3.png', 'ent.note.3.lit': 'assets/south/note-3-lit.png',
  'ent.note.4': 'assets/south/note-4.png', 'ent.note.4.lit': 'assets/south/note-4-lit.png',
  'ent.mushroom.0': 'assets/south/mushroom-0.png', 'ent.beach.0': 'assets/south/beach-0.png',
  'ent.mushroom.1': 'assets/south/mushroom-1.png', 'ent.beach.1': 'assets/south/beach-1.png',
  'ent.mushroom.2': 'assets/south/mushroom-2.png', 'ent.beach.2': 'assets/south/beach-2.png',
  'ent.cat.walk': { src: 'assets/south/cat-walk.png', frameW: 48, frameH: 40, frames: 2, fps: 6 }, 'ent.cat.sit': 'assets/south/cat-sit.png', 'ent.cat.nap': 'assets/south/cat-nap.png',
  'ent.duck': { src: 'assets/south/duck.png', frameW: 48, frameH: 40, frames: 2, fps: 2 }, 'ent.duckling': { src: 'assets/south/duckling.png', frameW: 32, frameH: 28, frames: 2, fps: 3 },
  'ent.bugspot': { src: 'assets/open/bug.png', frameW: 32, frameH: 32, frames: 4, fps: 5 },

  /* ── 以下由 tools/make_pixel_scenes.py 產生 ── */
  'card.back.default': 'assets/cards/back-default.png',
  'card.back.sakura': 'assets/cards/back-sakura.png',
  'card.back.tide': 'assets/cards/back-tide.png',
  'card.back.star': 'assets/cards/back-star.png',
  'tree.wide': 'assets/lpc/tree-wide.png',   // 許願畫面的大樹：橫的／直的（手機直拿）
  'tree.tall': 'assets/lpc/tree-tall.png',
  'scene.ring': 'assets/open/scene-ring.png',
  'scene.card': 'assets/scenes/card.png',
  'scene.tree': 'assets/lpc/scene-tree.png',
  'scene.tank': 'assets/lpc/scene-study.png',
  'bg.fishing': 'assets/lpc/scene-fishing.png',   // 釣魚畫面由 fishingView 自己畫（1024×704，人物站在 288,400）
  'bg.fishing.sea': 'assets/lpc/scene-fishing-sea.png', 'scene.camp': 'assets/lpc/scene-camp.png',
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

  /* ── 以下由 tools/make_open_rooms.py、make_open_temple.py 產生：房間、家具、遊戲近景、獎盃、物品圖示 ── */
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
  'room.casino.tall': 'assets/rooms/casino-hall-tall.png', 'room.bj.tall': 'assets/rooms/bj-close-tall.png', 'room.dice.tall': 'assets/rooms/dice-close-tall.png',   // 手機直拿用
  'room.hut.mirror': 'assets/rooms/mirror.png',
  'room.hut': 'assets/rooms/hut-room.png',
  'room.hut.tall': 'assets/rooms/hut-room-tall.png',
  // 釣魚畫面與魚缸裡的魚（36×18，側面頭朝右；tools/make_pixel_fish.py）
  'fish.fish_small': 'assets/fish/fish_small.png',
  'fish.fish_koi': 'assets/fish/fish_koi.png',
  'fish.yuyu': 'assets/fish/yuyu.png',      // 魚魚本人
  'fish.fish_odd': 'assets/fish/fish_odd.png',
  'fish.fish_tai': 'assets/fish/fish_tai.png',
  'fish.fish_squid': 'assets/fish/fish_squid.png',
  'fish.fish_lobster': 'assets/fish/fish_lobster.png',
  'fish.fish_sword': 'assets/fish/fish_sword.png',
  'fish.fish_jelly': 'assets/fish/fish_jelly.png',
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
  'item.fish_tai': 'assets/items/fish_tai.png',
  'item.fish_squid': 'assets/items/fish_squid.png',
  'item.fish_lobster': 'assets/items/fish_lobster.png',
  'item.fish_sword': 'assets/items/fish_sword.png',
  'item.fish_jelly': 'assets/items/fish_jelly.png',
  'item.shell_scallop': 'assets/items/shell_scallop.png',
  'item.shell_star': 'assets/items/shell_star.png',
  'item.shell_pearl': 'assets/items/shell_pearl.png',
  'item.mush_brown': 'assets/items/mush_brown.png',
  'item.mush_gold': 'assets/items/mush_gold.png',
  'item.mush_morel': 'assets/items/mush_morel.png',
  'item.dish_fish': 'assets/items/dish_fish.png',
  'item.dish_soup': 'assets/items/dish_soup.png',
  'item.dish_salad': 'assets/items/dish_salad.png',
  'item.dish_rice': 'assets/items/dish_rice.png',
  'item.dish_sea': 'assets/items/dish_sea.png',
  'item.dish_pie': 'assets/items/dish_pie.png',

  // 範例（把前面的 // 拿掉並放入圖檔即可生效）：
  // 'card.back.default': 'assets/cards/back-default.png',
};
