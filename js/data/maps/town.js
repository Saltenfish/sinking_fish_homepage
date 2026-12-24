/* ============================================================
   地圖：小鎮（目前用程式畫格子，之後可換成 Tiled 匯出的資料，格式維持 {id, legend, rows, spawn, landmarks, objects} 即可）
   legend：每種字元的性質。key = 圖塊名稱（對應素材 tile.<key>）；solid = 擋路；color = 沒有圖塊時的佔位顏色
   objects：地圖上的互動物件。type 對應 js/world/types.js 裡註冊的類型
============================================================ */
const W = 50, H = 55;
const g = Array.from({ length: H }, () => Array(W).fill('.'));
const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; };

rect(0, 0, W - 1, H - 1, '#'); rect(1, 1, W - 2, H - 2, '.');   // 外圍樹牆
// 召喚神殿遺跡（斜俯視的 2D 地圖，看得到東西的頂面和正面）：
// 中間是一座墊高的石台（P），召喚台在上面，正面是一道石牆、中間有台階；
// 四周是倒塌散落在草地上的石塊與碎石（m）和幾段斷牆（R）。
// P：石台頂面（可以走）　m：散落的石塊（可以走）　R：斷牆（擋路）　.：草地
// 石台南邊露出來的那一格是石台的正面（擋路），只有 TEMPLE_STAIRS 那幾格是台階可以走上去。
// 這張表從地圖 (9, 1) 開始，一列是一行。tools/make_open_temple.py 會讀同一張表畫佈景圖 decor.temple，
// 所以只要改這裡、再重跑那支程式，碰撞和畫面就會一致。
export const RUINS_ORIGIN = [9, 1];
export const RUINS = [
  // RUINS-BEGIN
  '.................RR...',
  '..R.....PPPPPPP.mmm...',
  '..RmmmPPPPPPPPPP......',
  '...mmmPPPPPPPPPPP.....',
  '....mmPPPPPPPPPPP.....',
  '......PPPPPPPPPPPmmm..',
  '.......PPPPPPPPPPmmmm.',
  '.......PPPPPPPPP..mm..',
  '........PPPPPPP.......',
  '..mmm..............R..',
  '...mmm.m.......RR..R..',
  '....m........mm.......',
  // RUINS-END
];
RUINS.forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== '.') g[RUINS_ORIGIN[1] + dy][RUINS_ORIGIN[0] + dx] = c; }));
export const TEMPLE_STAIRS = [18, 19, 20, 21];   // 四格寬
for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {   // 石台正面：P 正下方不是 P 的那一格
  if (g[y - 1][x] === 'P' && g[y][x] !== 'P') g[y][x] = TEMPLE_STAIRS.includes(x) ? 'S' : 'F';
}
// 溪流：主要 4 格寬，岸線有寬有窄。水岸的圖畫在水格的內側（見 tools/make_lpc_map.py），所以凸出去的地方至少要 2 格長才看得到
rect(31, 0, 34, H - 1, '~');
rect(30, 3, 30, 5, '~'); rect(35, 6, 35, 11, '~'); rect(30, 23, 30, 26, '~'); rect(35, 23, 35, 27, '~');
rect(31, 14, 34, 15, '=');                                       // 木橋（2 格寬，外觀是物件 bridge）
rect(39, 20, 48, 20, 'r'); rect(39, 20, 39, 28, 'r');            // 高草叢（L 形，圍住池塘）：看起來擋路，其實走得過去（秘密入口）。西邊 x 36～38 是往南的石頭小徑
rect(42, 23, 44, 26, 'o'); rect(41, 24, 46, 25, 'o'); rect(43, 22, 45, 23, 'o'); rect(43, 26, 45, 27, 'o');   // 隱藏池塘
/* ── 南邊（y 29 以後）：樹林帶 → 營地與草原 → 第二座橋 → 沙灘 → 海 ── */
rect(1, 29, 16, 33, '#'); rect(24, 29, 30, 33, '#'); rect(39, 29, 48, 33, '#');             // 樹林帶（擋路）；樹是下面的 BELT，會和人物排前後
rect(30, 36, 30, 38, '~');
rect(31, 39, 34, 40, '=');                                       // 南橋
rect(1, 44, 48, 48, ','); rect(5, 43, 12, 43, ','); rect(19, 43, 28, 43, ','); rect(38, 43, 45, 43, ',');   // 沙灘，上緣有凹凸
rect(31, 43, 34, 48, '~'); rect(30, 45, 35, 48, '~'); rect(29, 47, 36, 48, '~');                            // 河口越來越寬
rect(0, 49, W - 1, H - 1, '~');                                  // 海；下面兩行讓海岸線凹凸
rect(2, 48, 6, 48, '~'); rect(18, 48, 20, 48, '~'); rect(41, 48, 46, 48, '~');
rect(8, 49, 16, 49, ','); rect(22, 49, 27, 49, ','); rect(37, 49, 39, 49, ',');
rect(12, 49, 13, 52, 'D');                                       // 棧橋（可以走到海上）
rect(3, 5, 8, 8, 'H'); rect(5, 8, 6, 8, 'd');                    // 成就小屋與門口
rect(3, 5, 3, 8, '.'); rect(8, 5, 8, 8, '.');                    // 房子的圖比 6 格窄，兩側留草地

/* 小路（只是外觀，不影響碰撞）：每條是一串折線點（格座標）。
   dirt：西邊的泥土路，斷斷續續、寬窄不一；stone：東邊的石頭小徑，一路連續、石塊大小不規則。
   tools/make_lpc_map.py 讀這張表畫進整張地面圖 decor.ground（改了要重跑那支程式） */
export const PATHS = [
  // PATHS-BEGIN
  ['dirt', [[20.5, 22], [20.2, 26], [20.6, 30], [20.4, 34], [21.5, 37]]],
  ['dirt', [[21.5, 37], [18.5, 39.6], [15.8, 41.4]]],
  ['dirt', [[21.5, 37], [25, 38.8], [30.5, 39.9]]],
  ['stone', [[35.2, 40], [38, 39.6], [41, 38.4], [44, 38.4]]],
  ['dirt', [[20.5, 24.5], [17, 24], [14.5, 24.5], [9, 26.2], [4, 26.5]]],
  ['dirt', [[19.5, 21], [15, 17.5], [10, 13.5], [7, 10.5], [6, 9.6]]],
  ['dirt', [[19.8, 12.5], [20, 15.5]]],
  ['dirt', [[21.5, 21], [25, 17.5], [28, 15.5], [30.5, 14.8]]],
  ['dirt', [[10.6, 8.6], [9.4, 10.6], [8.2, 11.6]]],
  ['stone', [[35.2, 14.8], [38, 14.5], [41, 12.5], [42, 10], [42, 8.4]]],
  ['stone', [[42, 9.2], [38.6, 7.8]]],
  ['stone', [[42, 9.2], [43.8, 7.6]]],
  ['stone', [[41, 13], [44, 15.5], [45, 18.4]]],
  ['stone', [[38, 14.6], [37.4, 18], [37.1, 21], [37.5, 24.5], [37, 28], [37.3, 32], [37, 35.5], [37.8, 38.8]]],   // 東岸往南，穿過樹林到音符花園
  // PATHS-END
];

/* 點綴：[種類, x, y]。樹和岩石擋路（佔 1 格），花叢走得過去。種類對應素材 ent.<種類>，大小寫在 SCENERY_ART */
const SCENERY_ART = {
  tree1: { x: -1, y: -3, w: 3, h: 4 }, tree2: { x: -1, y: -3, w: 3, h: 4 }, pine: { x: -1, y: -3, w: 3, h: 4 }, stump: { x: -0.5, y: -0.5, w: 2, h: 1.5 },
  rock1: { x: -0.5, y: -1, w: 2, h: 2 }, rock2: { x: -0.5, y: 0, w: 2, h: 1 }, rock3: { x: 0, y: 0, w: 1, h: 1 },
  cliff1: { x: -0.5, y: -1.5, w: 2, h: 2.5 }, cliff2: { x: -0.5, y: 0, w: 2, h: 1 }, cliff3: { x: -0.1, y: -0.1, w: 1.2, h: 1.1 },
  rose1: null, rose2: null, rose3: null, rose4: null, fern: null, barrel: { x: 0, y: -0.5, w: 1, h: 1.5 }, crate: { x: 0, y: -0.5, w: 1, h: 1.5 }, planter: { x: 0, y: -1, w: 1, h: 2 },
};
/* 樹林帶的樹：兩排交錯，樹冠互相蓋住 */
const BELT = [];
for (let r = 0; r < 2; r++) for (let x = 0 + r; x < W; x += 2) if ((x < 17 || x > 23) && (x < 30 || x > 39)) BELT.push([(x * 7 + r * 3) % 9 === 0 ? 'pine' : (x * 5 + r) % 3 ? 'tree1' : 'tree2', x, 32 + r]);
const WALKABLE = new Set(['rose1', 'rose2', 'rose3', 'rose4', 'fern']);
const SCENERY = [
  ['tree1', 2, 12], ['tree2', 4, 15], ['tree1', 14, 15], ['tree1', 27, 23], ['tree2', 26, 27], ['tree1', 15, 28], ['pine', 1, 16],
  ['tree1', 41, 17], ['tree2', 47, 17], ['tree1', 46, 13], ['pine', 48, 11], ['tree1', 48, 25], ['tree2', 47, 28], ['tree1', 1, 5],
  ['stump', 29, 22], ['rock1', 29, 25], ['rock2', 44, 11], ['rock2', 41, 28], ['rock3', 40, 26], ['rock1', 47, 22], ['rock3', 8, 16], ['rock2', 24, 13],
  ['rose1', 3, 9], ['rose2', 4, 9], ['rose1', 7, 9], ['rose3', 8, 9], ['rose4', 24, 23], ['rose2', 17, 21], ['rose3', 23, 20], ['rose1', 36, 7], ['rose4', 41, 7], ['rose2', 45, 7], ['rose3', 47, 7],
  ['rose2', 41, 22], ['rose4', 46, 23], ['fern', 42, 27], ['fern', 2, 14], ['fern', 29, 9], ['fern', 42, 21], ['fern', 48, 22],
  // ── 南邊：蘑菇林（西）、營地（中）、音符花園（東）、沙灘 ──
  ['tree2', 3, 37], ['pine', 6, 36], ['tree1', 9, 38], ['tree2', 13, 36], ['pine', 4, 41], ['tree1', 12, 41], ['pine', 15, 38], ['tree1', 1, 39], ['fern', 5, 38], ['fern', 10, 40], ['fern', 2, 42], ['rock3', 7, 40], ['stump', 11, 37],
  ['crate', 28, 36], ['barrel', 29, 36], ['stump', 23, 35], ['stump', 25, 38], ['rose4', 18, 37], ['rose3', 28, 42], ['rose1', 19, 41], ['rock1', 28, 41], ['tree1', 17, 36],
  ['tree2', 47, 37], ['tree1', 47, 42], ['rose1', 39, 36], ['rose3', 40, 35], ['rose4', 46, 38], ['rose1', 46, 40], ['rose3', 39, 41], ['rose2', 44, 41], ['fern', 37, 42], ['rose4', 42, 41],
  ['cliff1', 2, 46], ['cliff2', 47, 45], ['cliff3', 27, 46], ['cliff3', 38, 47], ['cliff2', 6, 44],
].concat(BELT).map(([kind, x, y], i) => ({ id: `scenery${i}`, type: 'deco', sprite: `ent.${kind}`, x, y, solid: !WALKABLE.has(kind), ...(SCENERY_ART[kind] ? { art: SCENERY_ART[kind] } : {}) }));

export const town = {
  id: 'town',
  legend: {
    '.': { key: 'grass', solid: false, color: '#7fb069', name: '草地' },
    '#': { key: 'wall', solid: true, color: '#2f5d3a', name: '樹牆' },
    'm': { key: 'grass', solid: false, color: '#ece8f2', name: '大理石地板' },   // 崩落的地板邊緣由 decor.temple 畫，底下是草地
    'R': { key: 'grass', solid: true, color: '#d9d3e3', name: '斷牆' },   // 外觀由 decor.temple 畫
    'P': { key: 'grass', solid: false, color: '#e6dccb', name: '石台' },
    'F': { key: 'grass', solid: true, color: '#b8a994', name: '石台的牆' },
    'S': { key: 'grass', solid: false, color: '#d8ccb8', name: '台階' },
    '~': { key: 'water', solid: true, color: '#4f8fc0', name: '水' },
    '=': { key: 'bridge', solid: false, color: '#a47148', name: '橋' },
    ',': { key: 'sand', solid: false, color: '#f0d49a', name: '沙灘' },
    'D': { key: 'bridge', solid: false, color: '#a47148', name: '棧橋' },
    'r': { key: 'grass', solid: false, color: '#3a6b45', name: '蘆葦' },   // 外觀是 decor.paths 裡亂亂的一叢叢蘆葦
    'H': { key: 'grass', solid: true, color: '#b5651d', name: '小屋' },   // 外觀是 decor.hut（屋頂兩側是斜的，底下露出草地）
    'o': { key: 'pond', solid: true, color: '#4f8fc0', name: '池塘' },
    'd': { key: 'door', solid: false, color: '#5d4037', name: '門口' },
  },
  rows: g.map((r) => r.join('')),
  spawn: { x: 20.5, y: 24.5 },
  /* 大型佈景：蓋在圖塊上的整張圖（建築外觀等），只是裝飾、不影響碰撞。sprite 對應素材鍵 */
  /* 地圖外面再多畫幾格樹林，鏡頭走到邊緣時才有深度（只是畫面，走不出去） */
  pad: 4,
  decor: [
    { id: 'ground', x: -4, y: -4, w: 58, h: 63, sprite: 'decor.ground' },   // 整張地面：草地、小路、水岸、沙灘與海、花草、外圍樹林（tools/make_lpc_map.py）
    { id: 'temple', x: 9, y: 0, w: 22, h: 14, sprite: 'decor.temple' },     // 召喚神殿遺跡的地板與斷牆
  ],
  /* 傳送地圖上的地點。secret 是要先達成的旗標（沒達成就不顯示） */
  landmarks: [
    { id: 'plaza', name: '中央草地', x: 20.5, y: 24.5 },
    { id: 'tree', name: '許願樹', x: 20, y: 20.5 },
    { id: 'hall', name: '召喚卡殿', x: 20, y: 8.5 },
    { id: 'hut', name: '成就小屋', x: 6, y: 9.5 },
    { id: 'farm', name: '農田', x: 8, y: 25.6 },
    { id: 'stream', name: '溪邊釣點', x: 30.5, y: 20.5 },
    { id: 'market', name: '商店與小賭場', x: 42.6, y: 8.6 },
    { id: 'camp', name: '南林營地', x: 23, y: 37.5 },
    { id: 'garden', name: '音符花園', x: 41.5, y: 40.6 },
    { id: 'beach', name: '沙灘', x: 16.5, y: 46 },
    { id: 'pond', name: '魚魚的池塘', x: 40.5, y: 25.6, secret: 'fishFound' },
  ],
  objects: [
    { id: 'board', type: 'board', x: 22, y: 23, solid: true,
      lines: ['【公告欄】', '歡迎來到沉魚的小鎮。', '北邊是召喚卡殿，中間是許願樹，西邊有田，西北有成就小屋。', '溪邊可以釣魚。聽說許願樹搖一搖會掉東西。', '天黑之後草地上會有蟲。要慢慢靠近才抓得到（鍵盤按住 Shift，手機輕推搖桿）。', '過了橋，沿著石頭小徑往北是商店和小賭場，往南可以走到音符花園；小屋旁邊有魚缸。', '許願樹往南穿過樹林，有營地、花園和海邊。', '右上角的「地圖」可以直接傳送。'] },
    { id: 'tree', type: 'tree', x: 19, y: 18, w: 2, h: 2, solid: true, art: { x: -2, y: -4, w: 6, h: 6 } },   // 圖是 6×6 格，樹冠往上、往兩邊伸出去
    { id: 'altar', type: 'altar', x: 19, y: 5, w: 2, h: 2, solid: true, art: { x: -0.5, y: -0.5, w: 3, h: 3 } },   // 圖是 3×3 格的大理石圓台
    // 卡殿裡的裝飾：石柱（佔 1 格、圖往上高 1 格）與牆上的掛旗
    // 白色大理石柱：只剩四根（一根是斷的），一根在石台上、其他站在零散的石板上
    { id: 'col1', type: 'deco', sprite: 'ent.column', x: 16, y: 3, solid: true, art: { x: 0, y: -2, w: 1, h: 3 } },
    { id: 'col2', type: 'deco', sprite: 'ent.column.broken', x: 26, y: 2, solid: true, art: { x: 0, y: -2, w: 1, h: 3 } },
    { id: 'col3', type: 'deco', sprite: 'ent.column', x: 27, y: 7, solid: true, art: { x: 0, y: -2, w: 1, h: 3 } },
    { id: 'col4', type: 'deco', sprite: 'ent.column', x: 13, y: 10, solid: true, art: { x: 0, y: -2, w: 1, h: 3 } },

    // 農田：6 × 3 共 18 塊，每塊 2×2 格（一畦菜圃），一開始只開放前 6 塊，其餘要在商店「擴建農地」才會出現
    ...Array.from({ length: 18 }, (_, i) => ({ id: `plot${i}`, type: 'plot', x: 2 + (i % 6) * 2, y: 19 + Math.floor(i / 6) * 2, w: 2, h: 2, index: i })),

    { id: 'fishspot', type: 'fishspot', x: 30, y: 19 },
    { id: 'pond', type: 'pond', x: 40, y: 24 },
    { id: 'bridge', type: 'deco', sprite: 'ent.bridge', x: 30, y: 14, w: 6, h: 2, flat: true, art: { x: 0, y: -1, w: 6, h: 3.5 } },   // 木橋的外觀（走在上面的是 = 圖塊）

    { id: 'bush1', type: 'bush', x: 8, y: 14 },
    { id: 'bush2', type: 'bush', x: 14, y: 25 },
    { id: 'bush3', type: 'bush', x: 26, y: 22 },
    { id: 'bush4', type: 'bush', x: 46, y: 10 },
    { id: 'bush5', type: 'bush', x: 35, y: 21 },

    { id: 'dig1', type: 'dig', x: 4, y: 26 },
    { id: 'dig2', type: 'dig', x: 25, y: 14 },
    { id: 'dig3', type: 'dig', x: 46, y: 16 },
    { id: 'dig4', type: 'dig', x: 8, y: 42 },
    { id: 'dig5', type: 'dig', x: 43, y: 46 },

    { id: 'hut', type: 'hut', x: 5, y: 8, w: 2, h: 1, solid: true, art: { x: -1.81, y: -5, w: 4.5, h: 6 } },   // 整棟房子的圖
    { id: 'offering', type: 'offering', x: 14, y: 4, solid: true },

    { id: 'bug1', type: 'bugspot', x: 10, y: 16 },
    { id: 'bug2', type: 'bugspot', x: 24, y: 26 },
    { id: 'bug3', type: 'bugspot', x: 47, y: 13 },
    { id: 'bug4', type: 'bugspot', x: 15, y: 13 },

    { id: 'market', type: 'market', x: 36, y: 5, w: 5, h: 2, solid: true },   // 房子的圖比佔地高（types.js 的 ART）
    { id: 'casino', type: 'casino', x: 42, y: 5, w: 6, h: 2, solid: true },
    { id: 'tank', type: 'tank', x: 9, y: 7, w: 3, h: 1, solid: true },

    // 路燈：沿著路擺，和遺跡保持一點距離
    { id: 'lantern1', type: 'lantern', x: 12, y: 16, solid: true },
    { id: 'lantern2', type: 'lantern', x: 26, y: 15, solid: true },
    { id: 'lantern3', type: 'lantern', x: 11, y: 27, solid: true },
    { id: 'lantern4', type: 'lantern', x: 29, y: 18, solid: true },
    { id: 'lantern5', type: 'lantern', x: 37, y: 12, solid: true },
    { id: 'lantern6', type: 'lantern', x: 18, y: 33, solid: true },
    { id: 'lantern7', type: 'lantern', x: 26, y: 41, solid: true },
    { id: 'lantern9', type: 'lantern', x: 35, y: 30, solid: true },
    { id: 'lantern8', type: 'lantern', x: 15, y: 48, solid: true },

    // 高草叢（秘密入口）：和人物一起排前後，走進去會被草遮住
    { id: 'reeds', type: 'deco', sprite: 'ent.reeds', x: 39, y: 20, w: 10, h: 1, art: { x: -0.4, y: -1.5, w: 10.4, h: 2.5 } },
    ...Array.from({ length: 8 }, (_, i) => ({ id: `reedside${i}`, type: 'deco', sprite: `ent.reeds.side${i % 3}`, x: 39, y: 21 + i, art: { x: -0.5, y: -1.2, w: 2, h: 2.2 } })),

    /* ── 南邊的互動 ── */
    { id: 'requests', type: 'requests', x: 18, y: 26, solid: true },
    { id: 'fire', type: 'fire', x: 24, y: 36, solid: true },
    { id: 'cook', type: 'cook', x: 26, y: 36, solid: true },
    { id: 'cat', type: 'critter', kind: 'cat', x: 22, y: 38, area: [20, 36, 28, 41] },
    { id: 'duck1', type: 'critter', kind: 'duck', x: 32, y: 46, area: [30, 45, 35, 50] },
    { id: 'duck2', type: 'critter', kind: 'duckling', follow: 'duck1', x: 33, y: 46, area: [30, 45, 35, 50] },
    { id: 'duck3', type: 'critter', kind: 'duckling', follow: 'duck2', x: 34, y: 46, area: [30, 45, 35, 50] },
    ...[[7, 38], [10, 34], [9, 40], [6, 42], [15, 40]].map(([x, y], i) => ({ id: `mush${i + 1}`, type: 'pickup', table: 'mushroom', kind: i % 3, x, y })),
    ...[[4, 47], [9, 45], [19, 47], [25, 45], [40, 45], [45, 47]].map(([x, y], i) => ({ id: `shore${i + 1}`, type: 'pickup', table: 'beach', kind: i % 3, x, y })),
    { id: 'bottle', type: 'bottle', x: 22, y: 48 },
    { id: 'dock', type: 'deco', sprite: 'ent.dock', x: 12, y: 48, w: 2, h: 5, flat: true, art: { x: -0.25, y: 0, w: 2.5, h: 5.5 } },
    { id: 'seaspot', type: 'fishspot', place: 'sea', x: 13, y: 52 },
    { id: 'parasol', type: 'parasol', x: 23, y: 45, solid: true },
    { id: 'song', type: 'song', x: 41, y: 36, solid: true },
    { id: 'chest', type: 'songchest', x: 44, y: 36, solid: true },
    ...[0, 1, 2, 3, 4].map((n) => ({ id: `note${n}`, type: 'note', note: n, x: 38 + n * 2, y: 39 })),
    { id: 'bush6', type: 'bush', x: 13, y: 38 },
    { id: 'bush7', type: 'bush', x: 45, y: 42 },
    { id: 'bug5', type: 'bugspot', x: 16, y: 41 },
    { id: 'bug6', type: 'bugspot', x: 42, y: 42 },
    { id: 'bridge2', type: 'deco', sprite: 'ent.bridge', x: 30, y: 39, w: 6, h: 2, flat: true, art: { x: 0, y: -1, w: 6, h: 3.5 } },

    // 農田北邊的木柵欄（東邊留了出入口）
    { id: 'fence', type: 'deco', sprite: 'ent.fence', x: 1, y: 18, w: 10, h: 1, solid: true },

    // 散在草地上的樹、岩石、花叢（SCENERY 表）
    ...SCENERY,
  ],
};
