/* 繪製：有素材就畫素材（data/assets.js），沒有就畫佔位色塊。
   素材鍵：圖塊 tile.<legend 的 key>、物件 ent.<類型>（或物件自己的 sprite()）、玩家 skin.<外觀>（data/skins.js）。
   ・不會動的地面先畫成一張底圖，每幀只貼上鏡頭範圍
   ・物件只畫鏡頭內的
   ・風、水流、草、飄葉在 nature.js；互動的小動畫在 fx.js
   ・天色依現實時間連續變化；會發光的物件（點亮的石燈、螢火蟲、卡環）在夜色之上再畫一層光 */
import { frameAt, variantAt } from '../core/assets.js';
import { SWAY, windAt, drawSwaying, drawReeds, createNature } from './nature.js';

const ROW = { up: 0, left: 1, down: 2, right: 3 };   // 玩家行走圖的列順序（LPC 的標準：上、左、下、右）
const faceRow = (f) => (f.y > 0 ? ROW.down : f.y < 0 ? ROW.up : f.x < 0 ? ROW.left : ROW.right);

export function createRenderer({ canvas, tile, assets, fx = null, reduced = false }) {
  const ctx = canvas.getContext('2d');
  const WATER = new Set(['water', 'pond', 'bridge']);
  let ground = null, groundFor = null, groundPad = 0;
  const nature = createNature({ tile, reduced });     // 風、水流、草、飄葉

  /* 畫一張素材到指定矩形；動畫素材自動取目前影格。row 用於多列的行走圖 */
  function sprite(key, time, dx, dy, dw, dh, row = 0, playing = true) {
    const img = assets?.image(key);
    if (!img) return false;
    const m = assets.meta(key);
    if (m.frames > 1) ctx.drawImage(img, frameAt(m, playing ? time : 0) * m.frameW, row * m.frameH, m.frameW, m.frameH, dx, dy, dw, dh);
    else ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  /* 地面：圖塊 → 大型佈景，全部先畫成一張底圖。地圖四周多留 pad 格（樹林） */
  function buildGround(map) {
    const pad = map.pad || 0;
    const c = document.createElement('canvas');
    c.width = (map.w + pad * 2) * tile; c.height = (map.h + pad * 2) * tile;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(pad * tile, pad * tile);
    const full = (map.decor || []).find((d) => !d.over && d.w >= map.w && d.h >= map.h && assets?.image(d.sprite));   // 整張地面圖載入好了，就不用一格一格畫
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const t = map.tile(x, y);
      if (full) continue;
      const key = t.key ? `tile.${t.key}` : null, img = key ? assets?.image(key) : null, m = img ? assets.meta(key) : null;
      if (img && !WATER.has(t.key)) g.drawImage(img, m.variants ? variantAt(m, x, y) * m.frameW : 0, 0, m.frameW || img.width, m.frameH || img.height, x * tile, y * tile, tile, tile);
      else { g.fillStyle = t.color || '#000'; g.fillRect(x * tile, y * tile, tile, tile); }
    }
    for (const d of map.decor || []) {
      if (d.over) continue;
      const img = assets?.image(d.sprite);
      if (img) g.drawImage(img, d.x * tile, d.y * tile, d.w * tile, d.h * tile);
    }
    ground = c; groundFor = map; groundPad = pad * tile;
    if (full) nature.build(map, c, pad * tile);
  }

  return {
    /* 圖塊素材載入完成後呼叫：下一幀重畫底圖 */
    invalidateGround() { groundFor = null; },

    draw({ map, entities, player, camera, tint, time, playerKey = 'player' }) {
      const viewW = canvas.width, viewH = canvas.height;
      if (groundFor !== map) buildGround(map);
      ctx.imageSmoothingEnabled = false;          // 畫布改變大小後這個設定會被重置，所以每幀設一次
      ctx.fillStyle = '#10141c';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.drawImage(ground, -camera.x - groundPad, -camera.y - groundPad);
      nature.water(ctx, camera, viewW, viewH, time);
      nature.grass(ctx, camera, viewW, viewH, time);

      ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const glows = [];
      // 排序：貼地的東西（flat：農田、法陣、挖掘點…）永遠在最下層；其餘依「腳底的 y」由後往前畫，
      // 這樣人物走到大樹後面會被樹冠擋住、走到前面會擋住樹
      const list = [];
      for (const e of entities) {
        const px = Math.round(e.x * tile) - camera.x, py = Math.round(e.y * tile) - camera.y, pw = e.w * tile, ph = e.h * tile;
        const a = e.art;   // 圖比佔地大時的範圍（相對於物件左上角，單位是格）
        const ax = a ? px + a.x * tile : px, ay = a ? py + a.y * tile : py, aw = a ? a.w * tile : pw, ah = a ? a.h * tile : ph;
        if (ax > viewW + tile || ay > viewH + tile || ax + aw < -tile || ay + ah < -tile) continue;
        const glow = e.glow ? e.glow() : 0;
        if (glow > 0) glows.push([px + pw / 2, py + ph / 2, glow * tile]);
        if (e.visible && !e.visible()) continue;
        list.push({ e, px, py, pw, ph, ax, ay, aw, ah, layer: e.flat ? 0 : 1, foot: e.y + e.h });
      }
      list.push({ player: true, layer: 1, foot: player.y + player.half });
      list.sort((p, q) => p.layer - q.layer || p.foot - q.foot);

      for (const d of list) {
        if (d.player) { drawPlayer(); continue; }
        const { e, px, py, pw, ph } = d;
        const key = e.sprite ? e.sprite() : `ent.${e.type}`, img = assets?.image(key), jig = fx ? fx.offset(e.id) : 0;
        const flip = e.flip === true;                     // 面向左邊的動物：左右翻轉
        if (flip) { ctx.save(); ctx.translate(Math.round(d.ax * 2 + d.aw), 0); ctx.scale(-1, 1); }
        if (img && key?.startsWith('ent.reeds')) drawReeds(ctx, img, d.ax, d.ay, d.aw, d.ah, e.x, reduced ? 0 : time);
        else if (img && !(assets.meta(key)?.frames > 1) && (SWAY[key] || jig)) drawSwaying(ctx, img, d.ax, d.ay, d.aw, d.ah, (reduced ? 0 : windAt(e.x, time) * (SWAY[key] || 0)) + jig, SWAY[key] ? 0.2 : 0.05);   // 樹和花被風吹、碰到的東西晃一下
        else if (!sprite(key, time, d.ax, d.ay, d.aw, d.ah)) {
          if (e.draw) e.draw(ctx, px, py, tile, time);
          else {
            ctx.fillStyle = e.color();
            ctx.fillRect(px + 3, py + 3, pw - 6, ph - 6);
            const label = e.label();
            if (label) { ctx.fillStyle = '#fff'; ctx.fillText(label, px + pw / 2, py + ph / 2); }
          }
        }
        if (flip) ctx.restore();
        if (e.drawOver) e.drawOver(ctx, px, py, tile, time);     // 疊在素材上面的動態效果（例如法陣周圍公轉的卡）
      }

      function drawPlayer() {
        const r = player.half * tile;
        const cx = player.x * tile - camera.x, cy = player.y * tile - camera.y;
        // 行走圖照原本的比例畫（例如 32×48 → 1×1.5 格），腳底對齊人物站的位置
        const m = assets?.image(playerKey) ? assets.meta(playerKey) : null;
        const dw = m ? (m.frameW / 32) * tile : tile, dh = m ? (m.frameH / 32) * tile : tile;
        const feet = cy + r;
        if (!sprite(playerKey, time, Math.round(cx - dw / 2), Math.round(feet - dh + tile * 0.1) - (fx ? fx.hop() : 0), dw, dh, faceRow(player.face), player.speed > 0)) {
          ctx.fillStyle = '#f6c453';
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.fillStyle = '#3a2a10';                                  // 面向標記
          ctx.fillRect(cx + player.face.x * r * 0.6 - 2, cy + player.face.y * r * 0.6 - 2, 4, 4);
        }
      }

      if (fx) fx.draw(ctx, camera, (k) => assets?.image(k));       // 互動的小動畫

      for (const d of map.decor || []) {                      // 蓋在人物上面的佈景（南邊樹林的樹冠）
        const img = d.over ? assets?.image(d.sprite) : null;
        if (img) ctx.drawImage(img, Math.round(d.x * tile - camera.x), Math.round(d.y * tile - camera.y), d.w * tile, d.h * tile);
      }

      nature.air(ctx, camera, viewW, viewH, time);

      if (tint && tint.a > 0) {
        ctx.fillStyle = `rgba(${tint.r},${tint.g},${tint.b},${tint.a})`;
        ctx.fillRect(0, 0, viewW, viewH);
        if (glows.length) {
          ctx.globalCompositeOperation = 'lighter';
          for (const [gx, gy, gr] of glows) {
            const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
            grad.addColorStop(0, `rgba(255,220,140,${Math.min(0.5, tint.a)})`);
            grad.addColorStop(1, 'rgba(255,220,140,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
          }
          ctx.globalCompositeOperation = 'source-over';
        }
      }
    },
  };
}
