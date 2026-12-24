/* ============================================================
   地圖上的互動小動畫：碰到東西時它晃一下、噴出幾個像素粒子，主角做個小動作，拿到的東西從頭上冒出來。
   ・純計算＋畫到傳進來的 ctx；時間由主迴圈的 update(dt) 推進，不開計時器
   ・要讓一種物件有動畫：在 world/types.js 的 ACT 表加一行
   ・在別的地方放粒子：game.fx.burst('leaves', x, y)，座標單位是格
============================================================ */
const TILE = 32, MAX = 160;
/* 粒子：n 幾個、colors 顏色、up 往上噴的速度、spread 左右散開、g 重力（像素／秒²）、life 幾秒、size 像素、area 出現範圍（格） */
export const BURSTS = {
  leaves: { n: 14, colors: ['#5fa544', '#8fc95a', '#3c7a37', '#c9dd72'], up: 46, spread: 46, g: 90, life: 0.95, size: 3, area: [1.2, 0.8], sway: 1 },
  petals: { n: 22, colors: ['#f090ae', '#ae92e2', '#79ccb2', '#f3c258', '#ffc6d3'], up: 12, spread: 34, g: 46, life: 1.7, size: 3, area: [4.4, 2.2], sway: 1 },
  dirt: { n: 12, colors: ['#8a5a38', '#b98452', '#5e3a28', '#d6a870'], up: 105, spread: 46, g: 330, life: 0.6, size: 3, area: [0.4, 0.2] },
  water: { n: 16, colors: ['#8fd8f0', '#5ab4dc', '#dff6ff'], up: 50, spread: 26, g: 260, life: 0.6, size: 2, area: [1.4, 0.6] },
  splash: { n: 14, colors: ['#bfeaf4', '#7cc8dc', '#ffffff'], up: 110, spread: 40, g: 330, life: 0.65, size: 2, area: [0.5, 0.2] },
  spark: { n: 12, colors: ['#ffe08a', '#fff6d0', '#f2b84b'], up: 30, spread: 44, g: -20, life: 0.7, size: 2, area: [0.5, 0.5], twinkle: 1 },
  magic: { n: 20, colors: ['#b98cff', '#ffe08a', '#e9dcff', '#7c4de6'], up: 46, spread: 40, g: -50, life: 1, size: 2, area: [2, 1], twinkle: 1 },
  dust: { n: 8, colors: ['#e6d6b0', '#cbb788', '#fff3d6'], up: 16, spread: 42, g: -10, life: 0.45, size: 3, area: [0.8, 0.1] },
  hearts: { n: 7, colors: ['#f2607a', '#ff9ab0', '#ffd0da'], up: 40, spread: 20, g: -14, life: 1.2, size: 3, area: [0.9, 0.4], sway: 1, heart: 1 },
  bubbles: { n: 10, colors: ['#dff6ff', '#9fe0ee'], up: 34, spread: 10, g: -30, life: 0.9, size: 3, area: [2, 0.6], hollow: 1 },
};
const ACT_MS = 0.32, SHAKE_S = 0.55, POP_S = 1.1;

export function createFx({ rng = Math.random, reduced = false } = {}) {
  let parts = [], pops = [], rings = [];
  const shakes = new Map();      // 物件 id → {t, amp}
  let act = 0;
  const api = {
    get count() { return parts.length; },
    burst(kind, x, y, scale = 1) {
      const b = BURSTS[kind];
      if (!b || reduced) return;
      const n = Math.round(b.n * scale);
      for (let i = 0; i < n && parts.length < MAX; i++) {
        parts.push({ b, x: (x + (rng() - 0.5) * b.area[0]) * TILE, y: (y + (rng() - 0.5) * b.area[1]) * TILE, vx: (rng() - 0.5) * 2 * b.spread, vy: -b.up * (0.5 + rng() * 0.7),
          c: b.colors[Math.floor(rng() * b.colors.length) % b.colors.length], t: 0, life: b.life * (0.7 + rng() * 0.5), ph: rng() * 6 });
      }
    },
    ring(x, y) { rings.push({ x: x * TILE, y: y * TILE, t: 0 }); },                              // 水面的一圈漣漪
    shake(id, amp = 2) { shakes.set(id, { t: 0, amp: reduced ? 0 : amp }); },
    player() { act = ACT_MS; },
    /* 拿到東西：圖示從主角頭上冒出來 */
    pop(key, x, y) { if (pops.length < 5) pops.push({ key, x: x * TILE, y: y * TILE - pops.filter((p) => p.t < 0.5).length * 26, t: 0 }); },
    /* 物件目前要左右晃幾個像素 */
    offset(id) { const s = shakes.get(id); return s ? Math.round(Math.sin(s.t * 34) * s.amp * (1 - s.t / SHAKE_S)) : 0; },
    /* 主角做動作時往上跳幾個像素 */
    hop() { return act > 0 ? Math.round(Math.sin((1 - act / ACT_MS) * Math.PI) * 5) : 0; },
    update(dt) {
      act = Math.max(0, act - dt);
      for (const [id, s] of shakes) { s.t += dt; if (s.t >= SHAKE_S) shakes.delete(id); }
      for (const p of parts) { p.t += dt; p.vy += p.b.g * dt; p.x += (p.vx + (p.b.sway ? Math.sin(p.t * 7 + p.ph) * 26 : 0)) * dt; p.y += p.vy * dt; p.vx *= 1 - 1.6 * dt; }
      parts = parts.filter((p) => p.t < p.life);
      for (const p of pops) p.t += dt;
      pops = pops.filter((p) => p.t < POP_S);
      for (const r of rings) r.t += dt;
      rings = rings.filter((r) => r.t < 0.9);
    },
    draw(ctx, cam, image) {
      for (const r of rings) {
        const k = r.t / 0.9, w = 5 + k * 20;
        ctx.strokeStyle = `rgba(223,246,255,${(1 - k) * 0.8})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(Math.round(r.x - cam.x), Math.round(r.y - cam.y), w, w * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      }
      for (const p of parts) {
        const left = 1 - p.t / p.life;
        if (p.b.twinkle && Math.sin(p.t * 30 + p.ph) < -0.3) continue;
        const s = left < 0.3 ? Math.max(1, p.b.size - 1) : p.b.size, x = Math.round(p.x - cam.x), y = Math.round(p.y - cam.y);
        ctx.fillStyle = p.c;
        if (p.b.hollow) { ctx.fillRect(x, y - 1, 2, 1); ctx.fillRect(x, y + 2, 2, 1); ctx.fillRect(x - 1, y, 1, 2); ctx.fillRect(x + 2, y, 1, 2); }
        else if (p.b.heart) { ctx.fillRect(x - 3, y - 2, 3, 3); ctx.fillRect(x + 1, y - 2, 3, 3); ctx.fillRect(x - 3, y, 7, 2); ctx.fillRect(x - 2, y + 2, 5, 1); ctx.fillRect(x, y + 3, 1, 1); }
        else ctx.fillRect(x, y, s, s);
      }
      for (const p of pops) {
        const img = image?.(p.key), k = p.t / POP_S, y = p.y - Math.min(1, k * 3.2) * 20 - 46;
        if (!img) continue;
        ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
        ctx.drawImage(img, Math.round(p.x - cam.x - 12), Math.round(y - cam.y), 24, 24);
        ctx.globalAlpha = 1;
      }
    },
  };
  return api;
}
