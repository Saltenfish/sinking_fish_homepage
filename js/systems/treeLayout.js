/* 許願樹上的掛點。橫的樹（assets/lpc/tree-wide.png）的座標範圍是 900 × 540，直的（tree-tall.png，手機直拿）是 540 × 860。
   樹的圖比這個範圍大，多出來的枝葉會延伸到畫面外（bleed，跟 tools/make_wish_tree.py 的 big_trees 一致）。
   x, y 是繩子綁在枝條上的位置，len 是繩長。換樹的美術時，只要調整這張表。 */
export const TREE_W = 900, TREE_H = 540, EMA_W = 108, EMA_H = 116, SLIP_W = 24, SLIP_H = 76;   // 網站的繪馬、訪客願望的紙籤

export const ANCHORS = Object.freeze([
  // 掛在 tools/make_wish_tree.py 畫的枝條下緣；換了樹的圖要重新調整
  { x: 270, y: 188, len: 10 },
  { x: 856, y: 64, len: 22 },
  { x: 638, y: 366, len: 34 },
  { x: 600, y: 106, len: 10 },
  { x: 102, y: 14, len: 22 },
  { x: 62, y: 280, len: 34 },
  { x: 850, y: 286, len: 10 },
  { x: 398, y: 28, len: 22 },
  { x: 466, y: 260, len: 34 },
  { x: 324, y: 348, len: 10 },
  { x: 720, y: 202, len: 22 },
  { x: 196, y: 306, len: 34 },
  { x: 436, y: 140, len: 10 },
  { x: 182, y: 98, len: 22 },
]);

/* 直的那棵（跑 make_wish_tree.py 會印出枝條下緣的座標） */
const TALL_ANCHORS = Object.freeze([
  { x: 152, y: 323, len: 12 }, { x: 412, y: 314, len: 12 }, { x: 140, y: 460, len: 14 }, { x: 416, y: 452, len: 14 },
  { x: 218, y: 142, len: 18 }, { x: 331, y: 177, len: 18 }, { x: 43, y: 216, len: 12 }, { x: 515, y: 222, len: 12 },
  { x: 118, y: 589, len: 14 }, { x: 440, y: 590, len: 14 }, { x: 42, y: 389, len: 12 }, { x: 514, y: 394, len: 12 },
  { x: 38, y: 552, len: 14 }, { x: 270, y: 420, len: 14 },
]);

/* 訪客的願望多的時候，再加的掛點（只掛紙籤）。跑 tools/make_wish_tree.py 會印出來 */
const WIDE_MORE = Object.freeze([
  { x: 814, y: 290, len: 30 }, { x: 682, y: 224, len: 32 }, { x: 766, y: 304, len: 26 }, { x: 780, y: 128, len: 10 }, { x: 140, y: 44, len: 24 },
  { x: 114, y: 284, len: 16 }, { x: 20, y: 272, len: 10 }, { x: 718, y: 320, len: 12 }, { x: 152, y: 290, len: 30 }, { x: 348, y: 248, len: 10 },
]);
const TALL_MORE = Object.freeze([
  { x: 352, y: 62, len: 16 }, { x: 234, y: 252, len: 10 }, { x: 378, y: 620, len: 30 }, { x: 170, y: 622, len: 10 }, { x: 500, y: 574, len: 32 },
  { x: 306, y: 326, len: 20 }, { x: 334, y: 436, len: 18 }, { x: 198, y: 10, len: 16 },
]);

/* 兩種版面。bleed：樹圖比掛牌範圍多出來的部分 {左右, 上, 下}（同一個座標單位） */
export const TREE_LAYOUTS = Object.freeze({
  wide: Object.freeze({ id: 'wide', w: TREE_W, h: TREE_H, anchors: Object.freeze([...ANCHORS, ...WIDE_MORE]), bleed: { x: 380, top: 560, bottom: 32 } }),
  tall: Object.freeze({ id: 'tall', w: 540, h: 860, anchors: Object.freeze([...TALL_ANCHORS, ...TALL_MORE]), bleed: { x: 300, top: 540, bottom: 32 } }),
});

/* 第 i 塊牌掛在哪裡。掛點用完後會往旁邊錯開、繩子稍微加長，再繞一輪 */
export function plaqueSpot(i, layout = TREE_LAYOUTS.wide, kind = 'site') {
  const { w: W, h: H, anchors } = layout;
  const [pw, ph] = kind === 'site' ? [EMA_W, EMA_H] : [SLIP_W, SLIP_H];
  const a = anchors[i % anchors.length];
  const lap = Math.floor(i / anchors.length);
  const x = Math.min(W - pw / 2, Math.max(pw / 2, a.x + lap * 26));
  const len = Math.min(a.len + lap * 16, H - ph - a.y);
  return { x, y: a.y, len: Math.max(0, len), w: pw, h: ph };
}
