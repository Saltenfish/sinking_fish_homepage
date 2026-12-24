/* ============================================================
   風和水：整張地圖一直都在動的東西。全部由時間算出來，沒有自己的狀態。
   ・windAt(x, t)：t 秒時 x 格那裡的風有多大（0～1）。一陣一陣的，從左吹到右
   ・drawSwaying：樹、花、草這類的圖，底部不動、越上面歪越多（切成幾條橫的，每條整數位移，保持像素感）
   ・createNature：草地上會搖的草、飄過的葉子與風的線條、溪水的水流、岸邊的白浪、水裡的魚影
============================================================ */
export function windAt(x, t) {
  const gust = Math.max(0, Math.sin(t * 0.85 - x * 0.16)) ** 4;               // 一陣風：約 7 秒一次
  const breeze = 0.5 + 0.5 * Math.sin(t * 1.9 - x * 0.7);                     // 平常的微風
  return Math.min(1, breeze * 0.28 + gust * (0.62 + 0.2 * Math.sin(t * 9 + x)));
}
/* 會被風吹動的物件：素材鍵 → 最上面最多歪幾個像素 */
export const SWAY = { 'ent.tree': 5, 'ent.tree1': 5, 'ent.tree2': 5, 'ent.pine': 4, 'ent.bush': 3, 'ent.rose1': 3, 'ent.rose2': 3, 'ent.rose3': 3, 'ent.rose4': 3, 'ent.fern': 4, 'ent.planter': 3, 'ent.plot.growing': 2, 'ent.plot.ripe': 2 };

export function drawSwaying(ctx, img, dx, dy, dw, dh, lean, root = 0.2) {
  if (Math.abs(lean) < 0.5) { ctx.drawImage(img, dx, dy, dw, dh); return; }
  const sy = img.height / dh, still = Math.round(dh * (1 - root));           // 最下面 root 這一段（樹幹、影子）不動
  let from = 0, cur = null;
  const flush = (to) => { if (to > from) ctx.drawImage(img, 0, from * sy, img.width, (to - from) * sy, dx + cur, dy + from, dw, to - from); from = to; };
  for (let y = 0; y < dh; y += 2) {
    const off = y >= still ? 0 : Math.round(lean * (1 - y / still) ** 0.8);
    if (cur === null) cur = off;
    if (off !== cur) { flush(y); cur = off; }
  }
  flush(dh);
}
/* 整排的高草：一叢一叢各自搖，風吹過像波浪 */
export function drawReeds(ctx, img, dx, dy, dw, dh, x0, t) {
  const step = 16, sx = img.width / dw;
  for (let x = 0; x < dw; x += step) {
    const w = Math.min(step, dw - x), lean = Math.round(windAt(x0 + x / 32, t) * 4 + Math.sin(t * 2.2 + x) * 0.6);
    const mid = Math.round(dh * 0.45);
    ctx.drawImage(img, x * sx, 0, w * sx, img.height * 0.45, dx + x + lean, dy, w, mid);
    ctx.drawImage(img, x * sx, img.height * 0.45, w * sx, img.height * 0.55, dx + x + Math.round(lean / 3), dy + mid, w, dh - mid);
  }
}

const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const isWaterColor = (r, g, b) => b > r + 45 && b > g - 4 && g > 70;
const isGrassColor = (r, g, b) => g > r + 30 && g > b + 40;

export function createNature({ tile, reduced = false }) {
  let mask = null, foam = null, tufts = [], box = null, stage = null, pads = [], seaY = 1e9;      // seaY：海從哪一列開始（整列都是水）
  const LEAF = ['#8fc95a', '#5fa544', '#f3c258', '#f090ae', '#c9dd72'];

  /* 地面底圖畫好之後呼叫一次：從底圖的顏色找出哪裡是水、哪裡是草地 */
  function build(map, ground, pad) {
    mask = foam = null; tufts = []; pads = []; box = null;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    const wet = (x, y) => { const k = map.tile(x, y)?.key; return k === 'water' || k === 'pond' || k === 'bridge'; };
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (wet(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); if (map.tile(x, y).key === 'pond') pads.push([x, y]); }
    let px;
    const g = ground.getContext('2d', { willReadFrequently: true });
    try { px = g.getImageData(0, 0, ground.width, ground.height).data; } catch { return; }       // 圖來自別的網域時讀不到：就不畫水流
    const GW = ground.width;
    if (x1 >= 0) {
      // 溪流往地圖外也要流，所以上下各多留 pad
      const bx = x0 * tile + pad, by = 0, bw = (x1 - x0 + 1) * tile, bh = ground.height;
      const m = document.createElement('canvas'), f = document.createElement('canvas');
      m.width = f.width = bw; m.height = f.height = bh;
      const mg = m.getContext('2d'), fg = f.getContext('2d'), md = mg.createImageData(bw, bh), fd = fg.createImageData(bw, bh);
      const W = new Uint8Array(bw * bh);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = ((y + by) * GW + x + bx) * 4, tx = Math.floor((x + x0 * tile) / tile), ty = Math.min(map.h - 1, Math.max(0, Math.floor((y - pad) / tile)));
        if (wet(tx, ty) && isWaterColor(px[i], px[i + 1], px[i + 2])) { W[y * bw + x] = 1; md.data[(y * bw + x) * 4 + 3] = 255; }
      }
      const land = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && !W[y * bw + x];
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        if (!W[y * bw + x]) continue;
        let near = false;
        for (let k = 1; k <= 3 && !near; k++) near = land(x - k, y) || land(x + k, y) || land(x, y - k) || land(x, y + k);
        if (near && hash(x >> 2, y >> 2) < 0.72) fd.data.set([214, 243, 246, 255], (y * bw + x) * 4);
      }
      mg.putImageData(md, 0, 0); fg.putImageData(fd, 0, 0);
      mask = m; foam = f; box = { x: bx - pad, y: -pad, w: bw, h: bh, river: 1e9, riverEnd: -1 };
      for (let x = x0; x <= x1; x++) if (map.tile(x, 1)?.key === 'water') { box.river = Math.min(box.river, x); box.riverEnd = Math.max(box.riverEnd, x); }
      seaY = 1e9;
      for (let y = 0; y < map.h; y++) { let all = true; for (let x = 0; x < map.w && all; x++) all = wet(x, y); if (all) { seaY = y; break; } }
    }
    for (let i = 0; i < map.w * map.h * 0.3; i++) {                          // 草地上會搖的小草
      const x = Math.floor(hash(i, 1) * map.w * tile), y = Math.floor(hash(i, 2) * map.h * tile);
      const at = (dx, dy) => { const j = ((y + dy + pad) * GW + x + dx + pad) * 4; return isGrassColor(px[j], px[j + 1], px[j + 2]); };
      const t = map.tile(Math.floor(x / tile), Math.floor(y / tile));
      if (t && t.key === 'grass' && !t.solid && at(0, 0) && at(-6, 2) && at(6, 2) && at(0, -6)) tufts.push({ x, y, k: hash(i, 3) });
    }
  }

  function water(ctx, cam, vw, vh, t) {
    if (!mask) return;
    const L = Math.max(0, box.x - cam.x), R = Math.min(vw, box.x + box.w - cam.x), T = Math.max(0, box.y - cam.y), B = Math.min(vh, box.y + box.h - cam.y);
    if (R <= L || B <= T) return;
    if (!stage) stage = document.createElement('canvas');
    const w = Math.ceil(R - L), h = Math.ceil(B - T);
    if (stage.width < w || stage.height < h) { stage.width = Math.max(stage.width, w); stage.height = Math.max(stage.height, h); }
    const g = stage.getContext('2d'), ox = cam.x + L, oy = cam.y + T;        // 畫布左上角在地圖上的位置
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, stage.width, stage.height);
    // 溪水：一條一條的水紋往下流，中間快、岸邊慢，順著流會左右飄
    const rx = box.river * tile, rw = (box.riverEnd - box.river + 3) * tile, LEN = 560;
    if (box.riverEnd >= 0 && rx - tile < ox + w && rx + rw > ox) {
      for (let i = 0; i < 104; i++) {
        const fx = hash(i, 11), mid = 1 - Math.abs(fx - 0.45) * 1.5, speed = 26 + mid * 34 + hash(i, 12) * 12, len = 8 + Math.floor(hash(i, 13) * 18), light = hash(i, 14);
        const base = (hash(i, 15) * LEN + t * speed) % LEN;
        for (let y = base + Math.floor((oy - LEN) / LEN) * LEN; y < oy + h + 30; y += LEN) {
          if (y + len < oy || y > (seaY - 1) * tile) continue;
          const x = rx - tile + fx * rw;
          for (let k = 0; k < len; k += 4) {
            const yy = y + k, wob = Math.round(Math.sin(yy * 0.045 + i) * 3);
            g.fillStyle = k === 0 || k >= len - 4 ? 'rgba(84,176,190,.75)' : light > 0.66 ? 'rgba(200,240,244,.85)' : 'rgba(120,208,216,.9)';
            g.fillRect(Math.round(x + wob - ox), Math.round(yy - oy), light > 0.6 ? 3 : 2, 4);
          }
        }
      }
      for (let i = 0; i < 5; i++) {                           // 水裡的魚影，偶爾往上游
        const dir = i % 2 ? 1 : -1, y = (((hash(i, 21) * 1100 + dir * t * (14 + i * 3)) % 1100) + 1100) % 1100 - 60, x = rx + tile * (0.9 + hash(i, 22) * 2.2) + Math.sin(t * 0.7 + i * 2) * 8;
        if (y > seaY * tile) continue;
        const X = Math.round(x - ox), Y = Math.round(y - oy), tail = Math.round(Math.sin(t * 7 + i) * 1.5);
        g.fillStyle = 'rgba(18,66,88,.5)'; g.fillRect(X - 2, Y - 5, 5, 10); g.fillRect(X - 1, Y - 7, 3, 14); g.fillRect(X - 1 + tail, Y - dir * 10 - 1, 3, 4);
      }
    }
    if (seaY < 1e9 && oy + h > (seaY - 2) * tile) {            // 海浪：一道一道橫的浪花，慢慢往岸邊推
      const W2 = 420, H2 = 8 * tile, top = (seaY - 0.5) * tile;
      for (let i = 0; i < 34; i++) {
        const life = (t * 0.075 + hash(i, 61)) % 1, turn = Math.floor(t * 0.075 + hash(i, 61)), a = Math.sin(life * Math.PI);
        const yy = Math.round(top + hash(i + turn * 13, 62) * H2 - life * 26), len = 18 + Math.floor(hash(i, 63) * 34);
        for (let x = hash(i + turn * 7, 64) * W2 + Math.floor((ox - W2) / W2) * W2; x < ox + w; x += W2) {
          g.fillStyle = `rgba(206,240,244,${(a * 0.62).toFixed(2)})`;
          for (let k = 0; k < len; k += 6) g.fillRect(Math.round(x + k - ox), yy - Math.round(Math.sin((k / len) * Math.PI) * 4) - Math.round(oy), 6, 2);
          g.fillStyle = `rgba(110,196,208,${(a * 0.6).toFixed(2)})`; g.fillRect(Math.round(x + 5 - ox), yy + 3 - Math.round(oy), len - 10, 2);
        }
      }
    }
    for (let i = 0; i < pads.length; i++) {                   // 池塘：靜靜的水光
      const [x, y] = pads[i], a = Math.sin(t * 1.3 + i * 2.1);
      if (a <= 0) continue;
      g.fillStyle = `rgba(190,236,240,${(a * 0.7).toFixed(2)})`;
      g.fillRect(Math.round(x * tile + 6 + hash(i, 31) * 14 + a * 3 - ox), Math.round(y * tile + 6 + hash(i, 32) * 20 - oy), 9, 2);
      g.fillRect(Math.round(x * tile + 9 + hash(i, 31) * 14 + a * 3 - ox), Math.round(y * tile + 10 + hash(i, 32) * 20 - oy), 5, 2);
    }
    // 岸邊的白浪：一下進一下退
    g.globalAlpha = 0.34 + 0.2 * Math.sin(t * 1.8);
    g.drawImage(foam, ox - box.x, oy - box.y, w, h, 0, 0, w, h);
    g.globalAlpha = 0.18; g.drawImage(foam, ox - box.x, oy - box.y, w, h, Math.round(Math.sin(t * 1.8) * 2), Math.round(Math.cos(t * 1.1) * 2), w, h);
    if (seaY < 1e9 && oy + h > (seaY - 2) * tile) {            // 打上岸的浪：白邊往外退、再推回來
      const k = Math.sin(t * 1.1), s = Math.round(5 + k * 5), sy = Math.max(0, Math.round((seaY - 2) * tile - oy));
      g.globalAlpha = 0.5 - k * 0.25; g.drawImage(foam, ox - box.x, oy - box.y + sy, w, h - sy, 0, sy + s, w, h - sy);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in';
    g.drawImage(mask, ox - box.x, oy - box.y, w, h, 0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(stage, 0, 0, w, h, L, T, w, h);
  }

  function grass(ctx, cam, vw, vh, t) {
    for (const a of tufts) {
      const x = a.x - cam.x, y = a.y - cam.y;
      if (x < -10 || y < -4 || x > vw + 10 || y > vh + 12) continue;
      const lean = reduced ? 0 : Math.round(windAt(a.x / tile, t) * 4), h = 6 + Math.floor(a.k * 4);
      for (const [dx, hh, c] of [[-3, h - 3, '#3c7a37'], [0, h, '#7db845'], [3, h - 2, '#5fa544']]) {
        ctx.fillStyle = c;
        ctx.fillRect(x + dx, y - Math.floor(hh / 2), 2, Math.ceil(hh / 2)); ctx.fillRect(x + dx + Math.round(lean / 2), y - hh + 2, 2, Math.ceil(hh / 2) - 1); ctx.fillRect(x + dx + lean, y - hh, 2, 2);
      }
    }
  }

  /* 飄在空中的東西：葉子跟著風走，風大的時候看得到幾條風的線 */
  function air(ctx, cam, vw, vh, t) {
    if (reduced) return;
    const span = vw + 160;
    for (let i = 0; i < 9; i++) {
      const speed = 34 + hash(i, 41) * 30, x = (((hash(i, 42) * span * 3 + t * speed - cam.x) % span) + span) % span - 80;
      const y = (((hash(i, 43) * (vh + 80) + t * (9 + hash(i, 44) * 8) - cam.y) % (vh + 80)) + vh + 80) % (vh + 80) - 40 + Math.sin(t * 1.6 + i) * 12;
      const spin = Math.floor(t * 5 + i) % 4, X = Math.round(x), Y = Math.round(y);
      ctx.fillStyle = LEAF[i % LEAF.length];
      if (spin === 0) { ctx.fillRect(X, Y, 5, 3); ctx.fillRect(X + 2, Y - 1, 3, 1); } else if (spin === 1) ctx.fillRect(X, Y + 1, 5, 2); else if (spin === 2) { ctx.fillRect(X, Y, 5, 3); ctx.fillRect(X, Y + 3, 3, 1); } else ctx.fillRect(X + 1, Y - 1, 3, 5);
    }
    ctx.fillStyle = '#f4fff0';
    for (let i = 0; i < 3; i++) {
      const per = 7.4 + i * 2.3, k = ((t + i * 3.1) % per) / 2.2;
      if (k > 1) continue;
      const round = Math.floor((t + i * 3.1) / per), y0 = (0.15 + hash(i + round * 7, 51) * 0.6) * vh, x0 = hash(i + round * 5, 52) * vw * 0.5 - 40, len = 150, head = k * (len + 220);
      for (let s = 0; s < len; s += 4) {
        const p = head - s;
        if (p < 0) continue;
        const curl = p > 190 ? (p - 190) / 9 : 0;                 // 尾端捲一圈
        const x = x0 + (curl ? 190 + Math.sin(curl * 0.75) * 11 : p), y = y0 + Math.sin(p * 0.03) * 5 - (curl ? 11 - Math.cos(curl * 0.75) * 11 : 0);
        ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI) * (1 - s / len) * 0.55;
        ctx.fillRect(Math.round(x), Math.round(y), 4, 2);
      }
    }
    ctx.globalAlpha = 1;
  }
  return { build, water, grass, air, get tufts() { return tufts.length; }, get ready() { return mask !== null; } };
}
