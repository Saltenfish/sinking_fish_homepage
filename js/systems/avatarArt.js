/* ============================================================
   畫出自訂角色（純函式：給一組選項，算出像素；不碰畫布）
   ・一格 24×28，畫完放大兩倍變成 48×56，跟其他角色的行走圖同一個規格：四列是 上、左、下、右，每列 4 格
   ・頭的形狀照 Pixel-boy 的 Q 版小人（CC0），頭髮、衣服、配件是一層一層疊上去的
   ・順序：後面的頭髮 → 腿 → 身體 → 頭 → 前面的頭髮 → 配件。每一層畫完會自動加深色外框
   ・座標：x 1～14、y 2～11 是頭（含外框），y 12～16 是身體，y 15～21 是腿和鞋；可以畫到 x -4～19、y -3～24
============================================================ */
import { avatarParts, avatarColors, defaultLook } from '../data/avatar.js';

export const CELL_W = 24, CELL_H = 28, SCALE = 2, VIEWS = ['up', 'left', 'down', 'right'], FRAMES = 4;
const OX = 4, OY = 3;
const INK = [42, 23, 34];
const HEX = /^#[0-9a-f]{6}$/i;

/* 把任何來源的外觀整理成合法的一組；不認得的選項換成預設 */
export function normalizeLook(raw) {
  const out = { ...defaultLook };
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of Object.keys(avatarParts)) if (avatarParts[k].options.some((o) => o.id === raw[k])) out[k] = raw[k];
  for (const k of Object.keys(avatarColors)) if (typeof raw[`${k}Color`] === 'string' && HEX.test(raw[`${k}Color`])) out[`${k}Color`] = raw[`${k}Color`].toLowerCase();
  return out;
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
/* 一個顏色變成四階：0 最暗、1 暗面、2 本色、3 亮面。暗的地方偏紫、亮的地方偏黃，看起來才不會灰灰的 */
export function ramp(hex) { const c = rgb(hex); return [mix(c, [38, 14, 44], 0.58), mix(c, [62, 20, 70], 0.3), c, mix(c, [255, 246, 214], 0.38)]; }

const HEAD = [[2, 4, 11], [3, 3, 12], [4, 2, 13], [5, 1, 14], [6, 1, 14], [7, 1, 14], [8, 1, 14], [9, 1, 14], [10, 1, 14], [11, 2, 13]];   // 頭的每一列 [y, 左, 右]
/* 瀏海：每一欄頭髮蓋到哪一列（x = 1～14）。side 是側面（臉朝左） */
const BANGS = {
  blunt: { down: [10, 9, 7, 6, 7, 7, 6, 7, 7, 6, 7, 7, 9, 10], side: [6, 6, 7, 6, 7, 7, 9, 10, 11, 11, 11, 11, 11, 11] },
  side: { down: [10, 9, 8, 6, 5, 4, 4, 5, 5, 6, 6, 7, 9, 10], side: [5, 5, 5, 6, 6, 7, 9, 10, 11, 11, 11, 11, 11, 11] },
  middle: { down: [10, 9, 8, 6, 5, 4, 3, 3, 4, 5, 6, 8, 9, 10], side: [4, 5, 5, 6, 7, 8, 9, 10, 11, 11, 11, 11, 11, 11] },
  spiky: { down: [9, 8, 6, 7, 5, 7, 5, 6, 7, 5, 7, 6, 8, 9], side: [7, 5, 7, 5, 7, 6, 8, 9, 10, 11, 10, 11, 11, 10] },
  slick: { down: [8, 6, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 6, 8], side: [3, 3, 3, 3, 4, 5, 7, 9, 10, 11, 11, 11, 11, 11] },
  cover: { down: [10, 9, 7, 5, 4, 5, 6, 7, 9, 10, 10, 10, 10, 10], side: [6, 7, 8, 9, 9, 8, 9, 10, 11, 11, 11, 11, 11, 11] },
};
const LENGTH = { short: 0, ear: 13, shoulder: 15, waist: 18, knee: 21 };       // 頭髮的尾端在哪一列
const TAIL = { short: 11, ear: 13, shoulder: 15, waist: 18, knee: 21 };        // 綁起來時尾巴的長度

/* 一格畫面。look 要先經過 normalizeLook；回傳 {w, h, px}，px 是每個像素的 [r,g,b] 或 null */
export function drawFrame(look, view, f) {
  if (view === 'right') return mirror(drawFrame(look, 'left', f));
  const px = new Array(CELL_W * CELL_H).fill(null);
  const put = (x, y, c) => { const X = x + OX, Y = y + OY; if (X >= 0 && Y >= 0 && X < CELL_W && Y < CELL_H) px[Y * CELL_W + X] = c; };
  const get = (x, y) => { const X = x + OX, Y = y + OY; return X >= 0 && Y >= 0 && X < CELL_W && Y < CELL_H ? px[Y * CELL_W + X] : null; };
  const skin = ramp(look.skinColor), hair = ramp(look.hairColor), top = ramp(look.topColor), bot = ramp(look.bottomColor), ex = ramp(look.extraColor);
  const eye = rgb(look.eyesColor), shoe = ramp('#8a5638');
  const down = view === 'down', up = view === 'up', side = view === 'left';
  const bob = f % 2, b = bob;                             // 走路時上半身往下沉一格
  const long = LENGTH[look.length], tail = TAIL[look.length], tied = look.tie !== 'down';

  /* 一層：先收集像素，最後加上外框再疊上去。keep(x, y) 回傳 true 的地方不加外框（例如瀏海蓋在臉上的那一側） */
  function layer(draw, keep = null) {
    const m = new Map();
    const set = (x, y, c) => m.set(`${x},${y}`, [x, y, c]);
    const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
    draw(set, rect, m);
    for (const [x, y] of [...m.values()]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!m.has(k) && !(keep && keep(x + dx, y + dy))) put(x + dx, y + dy, INK);
    }
    for (const [x, y, c] of m.values()) put(x, y, c);
  }
  /* 垂下來的頭髮：一束，下面微微收尖，左亮右暗，走路時尾端會晃 */
  function lock(x0, x1, y0, y1, { dark = 0, point = true, swing = true } = {}) {
    if (y1 < y0) return;
    layer((set) => {
      for (let y = y0; y <= y1; y++) {
        const end = y1 - y, cut = point ? (end === 0 ? Math.floor((x1 - x0) / 3) : 0) : 0;
        const sh = swing && y > y0 + 3 ? (f === 1 ? -1 : f === 3 ? 1 : 0) * (end < (y1 - y0) / 2 ? 1 : 0) : 0;
        for (let x = x0 + cut; x <= x1 - cut; x++) set(x + sh, y + b, hair[Math.max(0, (x === x1 || end === 0 ? 1 : x === x0 + 1 && y < y1 - 1 ? 3 : 2) - dark)]);
      }
    });
  }

  /* 1. 在身體後面的頭髮（面向下的時候） */
  if (down) {
    if (!tied && long) lock(0, 15, 9, long, { dark: 1, point: false });
    if (look.tie === 'pony') lock(11, 14, 9, Math.max(12, tail), { dark: 1 });
  }

  /* 2. 腿、鞋、裙子 */
  const robe = look.top === 'robe', dress = look.top === 'dress', skirt = dress || (look.bottom === 'skirt' && !robe && look.top !== 'overall');
  const shorts = look.bottom === 'shorts' && !skirt && !robe;
  const leg = (x0, x1, y1, dark = 0) => layer((set, rect) => {
    const c = skirt ? skin : bot;
    rect(x0, 15, x1, y1, c[2 - dark]);
    if (shorts) rect(x0, 18, x1, y1, skin[2 - dark]);
    if (robe) rect(x0, 15, x1, y1, bot[1]);
    rect(x0, y1 - 1, x1, y1, shoe[2 - dark]); set(x0, y1 - 1, shoe[3 - dark]);
  });
  if (!side) {
    const a = f === 1 ? 19 : 21, z = f === 3 ? 19 : 21;
    if (a < z) { leg(4, 6, a, 1); leg(9, 11, z); } else { leg(9, 11, z, z < a ? 1 : 0); leg(4, 6, a); }
  } else if (f % 2 === 0) leg(6, 9, 21);
  else { const [n, r] = f === 1 ? [[4, 6], [9, 11]] : [[9, 11], [4, 6]]; leg(r[0], r[1], 20, 1); leg(n[0], n[1], 21); }

  /* 3. 身體 */
  const long2 = look.top === 'hoodie' || look.top === 'sailor' || robe;      // 長袖
  const arm = (x0, x1, dy) => layer((set, rect) => {
    rect(x0, 12 + b, x1, 15 + b + dy, skin[2]);
    rect(x0, 12 + b, x1, (long2 ? 14 : 13) + b + dy, look.top === 'overall' ? mix(top[2], [255, 255, 255], 0.55) : look.top === 'sailor' ? [246, 239, 224] : top[2]);
    if (long2) rect(x0, 14 + b + dy, x1, 14 + b + dy, look.top === 'sailor' ? top[2] : top[1]);
  });
  const bodyFill = (x0, x1) => layer((set, rect) => {
    const y0 = 12 + b, w = x1 - x0, mid = (x0 + x1 + 1) >> 1;
    const base = look.top === 'sailor' ? [[150, 140, 160], [206, 196, 200], [246, 239, 224], [255, 252, 240]] : look.top === 'overall' ? [top[0], mix(top[2], [210, 190, 200], 0.5), mix(top[2], [255, 255, 255], 0.55), [255, 255, 255]] : top;
    rect(x0, y0, x1, 16 + b, base[2]); rect(x1, y0, x1, 16 + b, base[1]); rect(x0, 16 + b, x1, 16 + b, base[1]);
    if (!skirt && !robe) rect(x0, 17, x1, 17, bot[2]);
    if (skirt) {                                           // 裙襬：往外張開，一褶一褶
      const c = dress ? top : bot, y1 = 19;
      for (let y = 16 + b; y <= y1; y++) { const g = Math.min(2, y - 16 - b + 1); for (let x = x0 - g; x <= x1 + g; x++) set(x, y, c[y === y1 ? 1 : (x + (f % 2)) % 3 === 0 ? 1 : 2]); }
      if (dress) rect(x0, 15 + b, x1, 15 + b, ex[2]);
    }
    if (robe) for (let y = 16 + b; y <= 20; y++) { const g = y > 17 ? 1 : 0; for (let x = x0 - g; x <= x1 + g; x++) set(x, y, top[y === 20 || x === x1 + g ? 1 : 2]); }
    if (robe) { rect(x0, 15 + b, x1, 15 + b, ex[2]); if (down) rect(mid, 16 + b, mid, 20, top[1]); }
    if (look.top === 'hoodie') {
      if (down) { rect(x0 + 2, y0, x1 - 2, y0, top[3]); set(mid - 2, y0 + 1, [255, 252, 240]); set(mid + 1, y0 + 1, [255, 252, 240]); rect(x0 + 2, y0 + 3, x1 - 2, y0 + 3, top[1]); }
      if (up) { rect(x0 + 1, y0, x1 - 1, y0 + 2, top[1]); rect(x0 + 2, y0, x1 - 2, y0 + 1, top[0]); }
      if (side) rect(x1 - 1, y0, x1 + 1, y0 + 2, top[1]);
    }
    if (look.top === 'sailor') {
      if (down) { rect(x0, y0, x0 + 1, y0 + 1, top[2]); rect(x1 - 1, y0, x1, y0 + 1, top[2]); set(x0 + 2, y0 + 1, top[2]); set(x1 - 2, y0 + 1, top[2]); rect(mid - 1, y0 + 2, mid, y0 + 3, ex[2]); }
      if (up) { rect(x0, y0, x1, y0 + 2, top[2]); rect(x0, y0 + 2, x1, y0 + 2, [246, 239, 224]); }
      if (side) { rect(mid - 1, y0, x1, y0 + 1, top[2]); set(x0, y0 + 2, ex[2]); }
    }
    if (look.top === 'overall') {
      if (down) { rect(x0 + 1, y0 + 2, x1 - 1, 17, bot[2]); rect(x0 + 1, y0, x0 + 1, y0 + 2, bot[2]); rect(x1 - 1, y0, x1 - 1, y0 + 2, bot[2]); set(x0 + 1, y0 + 2, [255, 224, 138]); set(x1 - 1, y0 + 2, [255, 224, 138]); rect(mid - 1, y0 + 3, mid, y0 + 3, bot[1]); }
      if (up) { rect(x0 + 1, y0 + 3, x1 - 1, 17, bot[2]); for (let i = 0; i < 3; i++) { set(x0 + 1 + i, y0 + i, bot[2]); set(x1 - 1 - i, y0 + i, bot[2]); } }
      if (side) { rect(x0, y0 + 2, x1, 17, bot[2]); rect(mid, y0, mid, y0 + 2, bot[2]); }
    }
    if (look.top === 'tee' && down && w > 4) { rect(mid - 1, y0, mid, y0, skin[1]); rect(x0 + 1, y0 + 2, x1 - 1, y0 + 2, top[3]); }
  });
  if (side) { bodyFill(5, 10); const s = f === 1 ? 9 : f === 3 ? 5 : 7; arm(s, s + 1, 0); }
  else { arm(2, 3, f === 1 ? -1 : 0); arm(12, 13, f === 3 ? -1 : 0); bodyFill(4, 11); }

  /* 4. 頭與臉 */
  const inHead = (x, y) => HEAD.some(([hy, l, r]) => hy === y && x > l && x < r && y > 2);
  layer((set) => {
    for (const [y, l, r] of HEAD) if (y > 2) for (let x = l + 1; x < r; x++) set(x, y + b, y === 11 || y === 10 && (x < l + 3 || x > r - 3) ? skin[1] : skin[2]);
    if (down) {
      for (const x of [5, 10]) { set(x, 8 + b, eye); set(x, 9 + b, eye); }
      set(3, 10 + b, mix(skin[2], [240, 90, 100], 0.4)); set(12, 10 + b, mix(skin[2], [240, 90, 100], 0.4));
    }
    if (side) { set(4, 8 + b, eye); set(4, 9 + b, eye); set(5, 10 + b, mix(skin[2], [240, 90, 100], 0.4)); }
  });

  /* 5. 前面的頭髮：蓋住頭的上半，比頭大一圈 */
  const onFace = (x, y) => !up && inHead(x, y - b) && y - b > 4;
  if (side && look.tie === 'pony') lock(15, 18, 5, Math.max(11, tail), {});
  const curve = BANGS[look.bangs][side ? 'side' : 'down'];
  layer((set) => {
    for (const [y, l, r] of HEAD) for (let x = l; x <= r; x++) {
      const lim = up ? 11 : curve[x - 1];
      if (y > lim) continue;
      const edge = !up && y === lim && lim < 10;
      const shine = (y === 4 && x > 4 && x < 9) || (y === 5 && (x === 3 || x === 4 || x === 9));      // 頭頂一道反光
      set(x, y + b, hair[shine ? 3 : edge || x >= 13 || (up && y >= 10) ? 1 : 2]);
    }
    for (let x = 5; x <= 10; x++) set(x, 1 + b, hair[2]);
    if (!down && !tied && long) {                          // 披在背後的長髮：和頭頂連成一片，一絲一絲往下，尾端參差
      const x0 = up ? 0 : 8;
      for (let y = 7; y <= long; y++) {
        const sh = y > 12 ? (f === 1 ? -1 : f === 3 ? 1 : 0) * (y > (long + 9) / 2 ? 1 : 0) : 0, end = long - y;
        for (let x = x0; x <= 15; x++) {
          if (y < 9 && x < x0 + 1) continue;
          if (end === 0 && (x === x0 || x === 15 || x % 4 === 1)) continue;
          const strand = y > 9 && (x % 4 === 1 || (x % 4 === 3 && y % 5 > 2));
          set(x + sh, y + b, hair[end < 2 || x === 15 || strand ? 1 : x === x0 + 2 && y < long - 3 ? 3 : 2]);
        }
      }
    }
    if (look.bangs === 'spiky') for (const [x, y] of [[3, 2], [2, 1], [5, 0], [6, 0], [8, 0], [9, -1], [10, 0], [12, 1], [13, 2], [12, 2], [3, 1]]) set(x, y + b, hair[2]);
    if (up && (tied || !long)) for (const x of [4, 7, 11]) set(x, 11 + b, hair[1]);
  }, onFace);
  if (down && !tied && long >= 15) { lock(0, 1, 9, Math.min(long, 16), { swing: false }); lock(14, 15, 9, Math.min(long, 16), { swing: false }); }   // 臉旁邊垂在肩膀前的兩束
  if (up && look.tie === 'pony') { lock(6, 9, 5, Math.max(12, tail)); layer((set, rect) => rect(6, 4 + b, 9, 5 + b, ex[2])); }
  if (side && look.tie === 'pony') layer((set, rect) => rect(14, 5 + b, 15, 6 + b, ex[2]));
  if (look.tie === 'twin') {
    const y1 = Math.max(12, tail);
    if (side) { lock(9, 12, 7, y1); layer((set, rect) => rect(9, 5 + b, 11, 6 + b, ex[2])); }
    else { lock(-3, -1, 6, y1); lock(16, 18, 6, y1); layer((set, rect) => { rect(-1, 5 + b, 0, 6 + b, ex[2]); }); layer((set, rect) => { rect(15, 5 + b, 16, 6 + b, ex[2]); }); }
  }
  const bun = (cx, cy, r) => layer((set) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1) set(cx + x, cy + y + b, hair[x < 0 && y < 0 ? 3 : x + y > r - 1 ? 1 : 2]); });
  if (look.tie === 'bun') { bun(side ? 10 : 8, 0, 2); }
  if (look.tie === 'buns') { if (side) bun(9, 1, 2); else { bun(2, 1, 2); bun(13, 1, 2); } }

  /* 6. 配件 */
  const e = look.extra;
  if (e === 'cat') {
    const ear = (x, inner) => layer((set, rect) => { rect(x, 1 + b, x + 3, 2 + b, hair[2]); rect(x + 1, -1 + b, x + 2, 0 + b, hair[2]); if (inner && !up) rect(x + 1, 0 + b, x + 2, 1 + b, [246, 160, 178]); });
    if (side) ear(6, true); else { ear(1, true); ear(11, true); }
  }
  if (e === 'bow') {
    const [cx, cy] = side ? [10, 2] : up ? [4, 2] : [11, 2];
    layer((set, rect) => { rect(cx - 3, cy - 1 + b, cx - 1, cy + 1 + b, ex[2]); rect(cx + 1, cy - 1 + b, cx + 3, cy + 1 + b, ex[2]); set(cx, cy + b, ex[1]); set(cx - 3, cy - 1 + b, ex[3]); set(cx + 1, cy - 1 + b, ex[3]); set(cx - 1, cy + 1 + b, ex[1]); set(cx + 3, cy + 1 + b, ex[1]); });
  }
  if (e === 'flower' && !up) {
    const [cx, cy] = side ? [9, 5] : [12, 4];
    layer((set) => { for (const [x, y] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) set(cx + x, cy + y + b, ex[2]); set(cx - 1, cy - 1 + b, ex[3]); set(cx + 1, cy - 1 + b, ex[2]); set(cx - 1, cy + 1 + b, ex[2]); set(cx + 1, cy + 1 + b, ex[1]); set(cx, cy + b, [255, 224, 138]); });
  }
  if (e === 'glasses' && !up) {
    const ring = (x0, x1) => { for (let x = x0; x <= x1; x++) { put(x, 7 + b, ex[1]); put(x, 10 + b, ex[1]); } for (let y = 8; y <= 9; y++) { put(x0, y + b, ex[1]); put(x1, y + b, ex[1]); } };
    if (side) { ring(2, 5); for (let x = 6; x <= 8; x++) put(x, 8 + b, ex[1]); } else { ring(3, 6); ring(9, 12); put(7, 8 + b, ex[1]); put(8, 8 + b, ex[1]); }
  }
  if (e === 'straw') {
    const s = [[122, 78, 34], [190, 134, 62], [236, 192, 104], [255, 232, 164]];
    layer((set, rect) => {
      rect(4, -1 + b, 11, 1 + b, s[2]); rect(5, -2 + b, 10, -2 + b, s[3]); rect(4, 2 + b, 11, 3 + b, ex[2]); rect(11, -1 + b, 11, 1 + b, s[1]);
      rect(0, 4 + b, 15, 4 + b, s[2]); rect(-1, 5 + b, 16, 5 + b, s[1]); for (let x = 1; x < 15; x += 3) set(x, 4 + b, s[3]);
    });
  }
  if (e === 'duck') {
    const y = 0, d = [[176, 112, 30], [240, 180, 54], [255, 216, 92], [255, 240, 168]];
    layer((set, rect) => {
      if (side) { rect(6, y + b, 11, y + 2 + b, d[2]); rect(5, y - 2 + b, 7, y + b, d[2]); set(12, y + b, d[2]); rect(8, y + 1 + b, 10, y + 1 + b, d[1]); rect(3, y - 1 + b, 4, y - 1 + b, [236, 120, 48]); set(6, y - 1 + b, INK); }
      else { rect(5, y + 1 + b, 10, y + 2 + b, d[2]); rect(6, y - 2 + b, 9, y + b, d[2]); set(4, y + 1 + b, d[1]); set(11, y + 1 + b, d[1]); set(6, y - 2 + b, d[3]); if (down) { set(6, y - 1 + b, INK); set(9, y - 1 + b, INK); rect(7, y + b, 8, y + b, [236, 120, 48]); } }
    });
  }
  return { w: CELL_W, h: CELL_H, px, get };
}

function mirror(fr) {
  const px = new Array(fr.px.length);
  for (let y = 0; y < fr.h; y++) for (let x = 0; x < fr.w; x++) px[y * fr.w + x] = fr.px[y * fr.w + (fr.w - 1 - x)];
  return { ...fr, px };
}

/* 放大兩倍，斜線補圓（EPX），跟其他角色的輪廓一樣順。回傳 RGBA 的 Uint8ClampedArray，寬高是 48×56 */
export function renderFrame(look, view, f, { shadow = true } = {}) {
  const { w, h, px } = drawFrame(look, view, f);
  const W = w * SCALE, H = h * SCALE, out = new Uint8ClampedArray(W * H * 4);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : px[y * w + x]);
  const same = (p, q) => p === q || (p && q && p[0] === q[0] && p[1] === q[1] && p[2] === q[2]);
  if (shadow) for (let y = 46; y <= 54; y++) for (let x = 12; x <= 35; x++) if (((x - 23.5) / 12) ** 2 + ((y - 50) / 4.6) ** 2 <= 1) out.set([20, 26, 40, 90], (y * W + x) * 4);
  const dot = (x, y, c) => { if (c) out.set([c[0], c[1], c[2], 255], (y * W + x) * 4); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    dot(2 * x, 2 * y, same(C, A) && !same(C, D) && !same(A, B) ? A : P);
    dot(2 * x + 1, 2 * y, same(A, B) && !same(A, C) && !same(B, D) ? B : P);
    dot(2 * x, 2 * y + 1, same(D, C) && !same(D, B) && !same(C, A) ? C : P);
    dot(2 * x + 1, 2 * y + 1, same(B, D) && !same(B, A) && !same(D, C) ? D : P);
  }
  return { w: W, h: H, data: out };
}
