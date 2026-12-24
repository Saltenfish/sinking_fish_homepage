/* 許願樹上的掛點。橫的樹（assets/lpc/tree-wide.png）的座標範圍是 900 × 540，直的（tree-tall.png，手機直拿）是 540 × 860。
   樹的圖比這個範圍大，多出來的枝葉會延伸到畫面外（bleed，跟 tools/make_wish_tree.py 的 big_trees 一致）。
   x, y 是繩子從葉叢裡垂下來的位置，len 是繩長。換樹的美術時，只要調整這張表。 */
export const TREE_W = 900, TREE_H = 540, EMA_W = 108, EMA_H = 116, SLIP_W = 24, SLIP_H = 76;   // 網站的繪馬、訪客願望的紙籤

/* 前 4 個掛網站的繪馬（樹冠下緣），其餘掛訪客的紙籤（葉團之間）。跑 tools/make_wish_tree.py 會印出來；換了樹的圖要重貼 */
export const ANCHORS = Object.freeze([
  { x: 200, y: 276, len: 16 }, { x: 708, y: 276, len: 16 }, { x: 52, y: 244, len: 16 }, { x: 848, y: 244, len: 16 }, { x: 552, y: 66, len: 26 },
  { x: 296, y: 222, len: 20 }, { x: 390, y: 66, len: 22 }, { x: 136, y: 68, len: 16 }, { x: 256, y: 92, len: 20 }, { x: 412, y: 208, len: 10 },
  { x: 804, y: 94, len: 10 }, { x: 496, y: 208, len: 12 }, { x: 706, y: 100, len: 14 }, { x: 72, y: 34, len: 14 }, { x: 470, y: 66, len: 24 },
  { x: 622, y: 46, len: 24 }, { x: 570, y: 182, len: 20 }, { x: 624, y: 166, len: 18 }, { x: 334, y: 92, len: 10 }, { x: 198, y: 124, len: 8 },
  { x: 752, y: 138, len: 8 },
]);
const TALL_ANCHORS = Object.freeze([
  { x: 92, y: 508, len: 16 }, { x: 448, y: 508, len: 16 }, { x: 156, y: 344, len: 18 }, { x: 384, y: 344, len: 18 }, { x: 146, y: 228, len: 16 },
  { x: 54, y: 228, len: 22 }, { x: 260, y: 234, len: 22 }, { x: 468, y: 234, len: 12 }, { x: 420, y: 136, len: 14 }, { x: 474, y: 88, len: 20 },
  { x: 74, y: 72, len: 22 }, { x: 260, y: 396, len: 16 }, { x: 360, y: 136, len: 18 }, { x: 212, y: 54, len: 20 }, { x: 132, y: 54, len: 14 },
  { x: 56, y: 388, len: 8 }, { x: 264, y: 124, len: 10 },
]);

/* 兩種版面。bleed：樹圖比掛牌範圍多出來的部分 {左右, 上, 下}（同一個座標單位） */
export const TREE_LAYOUTS = Object.freeze({
  wide: Object.freeze({ id: 'wide', w: TREE_W, h: TREE_H, anchors: ANCHORS, bleed: { x: 380, top: 560, bottom: 32 } }),
  tall: Object.freeze({ id: 'tall', w: 540, h: 860, anchors: TALL_ANCHORS, bleed: { x: 300, top: 540, bottom: 32 } }),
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
