/* ============================================================
   可以走進去的房間：背景圖、房間裡可以點的東西放在哪裡
   座標都以 480 × 270 的房間圖為準（像素），網頁會整張等比例放大。
   圖檔的素材鍵在 data/assets.js（room.* 與 trophy.*），由 tools/make_open_rooms.py 產生。
============================================================ */

/* ── 賭場 ──
   每個畫面都有三種排法，畫面大小改變或手機轉向時自動切換（ui/room.js 的 roomMode）：
     wide 電腦：整張寬的房間，操作區在下面　　side 手機橫拿：房間靠左、操作區在右邊一直欄　　tall 手機直拿：房間在上、操作區在下面
   每種排法：bg 背景、w × h 房間大小、ox 從背景的哪一欄開始取（把寬的圖裁窄），其他欄位蓋過共用的位置 */
const wideHall = { bg: 'room.casino', w: 480, h: 270, spots: { slot: [18, 30], wheel: [366, 26], blackjack: [60, 150], dice: [300, 160] } };
export const CASINO_HALL = {
  spots: [
    { id: 'slot', name: '拉霸機', note: '三個一樣就中', sprite: 'room.casino.slots', w: 150, h: 110 },
    { id: 'blackjack', name: '21 點', note: '比荷官接近 21', sprite: 'room.casino.bj', w: 170, h: 100 },
    { id: 'dice', name: '骰子', note: '猜小、七、大', sprite: 'room.casino.dice', w: 130, h: 80 },
    { id: 'wheel', name: '幸運轉盤', note: '最高 ×5', sprite: 'room.casino.wheel', w: 96, h: 120 },
  ],
  views: { wide: wideHall, side: wideHall, tall: { bg: 'room.casino.tall', w: 270, h: 400, spots: { slot: [6, 38], wheel: [166, 30], blackjack: [50, 178], dice: [70, 300] } } },
};
const crop = (ox, w) => ({ w, h: 270, ox });
export const SLOT = {
  bg: 'room.slot', reels: { x: 166, y: 82, w: 46, h: 66, gap: 4 }, sign: { x: 160, y: 24, w: 160, h: 30 },
  buttons: { x: 166, y: 172, w: 24, h: 14, step: 40 }, lever: { x: 345, y: 20, w: 30, h: 110 },
  tray: { x: 166, y: 214, w: 148, h: 34 }, win: { x: 240, y: 115 },
  views: { wide: crop(0, 480), side: crop(110, 276), tall: crop(110, 276) },
};
/* 牌一列置中排開：cx 是這一列的中心，張數多的時候自動疊緊一點（最寬 maxW） */
export const BLACKJACK = {
  bg: 'room.bj', shoe: { x: 46, y: 118 }, card: { w: 38, h: 52, step: 42 }, dealerRow: { cx: 240, y: 116, maxW: 250 }, playerRow: { cx: 240, y: 190, maxW: 250 },
  bubble: { x: 290, y: 24, w: 116 }, tray: { x: 344, y: 220, w: 70, h: 34 }, tags: { dealer: [72, 134], player: [72, 208] }, win: { x: 240, y: 170 },
  views: { wide: crop(0, 480), side: crop(58, 364),
    tall: { bg: 'room.bj.tall', w: 270, h: 310, shoe: { x: 228, y: 112 }, dealerRow: { cx: 146, y: 122, maxW: 222 }, playerRow: { cx: 146, y: 200, maxW: 222 }, bubble: { x: 104, y: 26, w: 154 }, tray: { x: 98, y: 266, w: 76, h: 34 }, tags: { dealer: [6, 140], player: [6, 218] }, win: { x: 135, y: 176 } } },
};
export const DICE = {
  bg: 'room.dice', cup: { x: 192, y: 40, w: 96, h: 100 }, dice: [{ x: 210, y: 92 }, { x: 242, y: 100 }],
  zones: { small: [40, 168, 130, 78], seven: [190, 168, 100, 78], big: [310, 168, 130, 78] }, tray: { x: 370, y: 40, w: 70, h: 34 }, win: { x: 240, y: 110 },
  views: { wide: crop(0, 480), side: crop(26, 428),
    tall: { bg: 'room.dice.tall', w: 270, h: 310, cup: { x: 87, y: 26, w: 96, h: 100 }, dice: [{ x: 104, y: 80 }, { x: 138, y: 88 }], zones: { small: [18, 168, 74, 84], seven: [98, 168, 74, 84], big: [178, 168, 74, 84] }, tray: { x: 98, y: 262, w: 74, h: 30 }, win: { x: 135, y: 100 } } },
};
export const WHEEL = {
  bg: 'room.wheel', disc: { x: 130, y: 12, w: 220, h: 220 }, pointer: { x: 225, y: 0, w: 30, h: 34 }, tray: { x: 198, y: 236, w: 84, h: 32 }, win: { x: 240, y: 122 },
  views: { wide: crop(0, 480), side: crop(102, 276), tall: crop(102, 276) },
};
/* 把共用位置和這種排法的位置合起來 */
export const viewOf = (game, mode) => ({ ox: 0, ...game, ...(game.views[mode] || game.views.wide) });

/* 成就小屋：兩座書架（和 tools/make_open_rooms.py 的 hut_room 一致） */
export const HUT = {
  bg: 'room.hut',
  size: { w: 480, h: 270 },
  // perShelf：每層放幾個（成就、收藏）
  cases: [{ x0: 18, y0: 26, x1: 206, y1: 252, title: '成就', shelves: [80, 132, 184, 236], perShelf: 6 },
    { x0: 274, y0: 26, x1: 462, y1: 252, title: '收藏', shelves: [80, 132, 184, 236], perShelf: 7 }],
  shelfTops: [80, 132, 184, 236],
  notebook: { x: 222, y: 182, w: 36, h: 18 },
  mirror: { x: 222, y: 102, w: 36, h: 76 },
  noteBox: { w: 170, y: 96 },
  trophyKinds: ['cup', 'medal', 'star', 'scroll'],
  collectCats: ['treasure', 'fish', 'bug', 'crop', 'forage'],
};

/* 手機直拿用的成就小屋：兩座書架上下疊，整間一頁看完（圖：assets/rooms/hut-room-tall.png） */
export const HUT_TALL = {
  ...HUT,
  bg: 'room.hut.tall',
  size: { w: 270, h: 480 },
  cases: [{ x0: 14, y0: 30, x1: 256, y1: 216, title: '成就', shelves: [76, 122, 168, 210], perShelf: 7 },
    { x0: 14, y0: 246, x1: 256, y1: 424, title: '收藏', shelves: [290, 334, 378, 418], perShelf: 8 }],
  notebook: { x: 117, y: 434, w: 36, h: 18 },
  mirror: { x: 34, y: 400, w: 36, h: 76 },
  noteBox: { w: 200, y: 150 },
};
