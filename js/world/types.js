/* ============================================================
   地圖物件類型。地圖資料裡的 objects 用 type 指到這裡。
   新增一種互動物件：在最下面 register('名稱', (def, game) => ({ ... })) 即可。

   每個類型回傳的物件可以有：
     prompt()    靠近時顯示的提示文字（回傳 null = 不顯示）
     interact()  按下互動鍵時做的事（可以是 async）
     color()     佔位色塊顏色          label()  佔位文字
     draw(ctx, px, py, tile, time)   自己畫（有的話取代色塊）
     update(dt)  每幀更新（需要時才寫）
     flat        true = 貼在地上（永遠畫在人物下面），例如農田、法陣
     art         圖比佔地大時，圖的範圍 {x, y, w, h}（相對於物件左上角，單位是格）。也可以寫在地圖資料裡
     visible()   回傳 false 時不畫       glow()  夜晚的發光半徑（格），0 = 不發光
   物件只透過 game.ui / game.farm 等系統做事，不直接碰畫面。
============================================================ */
import { CONFIG } from '../config.js';
import { rollLoot } from '../systems/loot.js';
import { splitRings } from '../systems/ringModel.js';
import { bugReaction } from '../systems/bugs.js';
import { boxBlocked } from '../engine/collision.js';
import { talks } from '../data/talks.js';
import { playNote } from '../core/sound.js';

const types = new Map();
export function register(name, factory) {
  if (types.has(name)) throw new Error(`物件類型重複註冊：${name}`);
  types.set(name, factory);
}

/* 依地圖資料建立物件；資料有問題時回傳 null 並印出原因 */
/* 各類物件的圖比佔地大時，圖的範圍（相對於物件左上角，單位是格）。
   所有圖都是 1 倍像素密度（1 格 = 32px），比例一致：人物 1×1.5 格、路燈 1×3、告示牌 2×1.5、草叢 1.5×1.25…
   圖的底部對齊佔地那一格的底部（tools/make_open_temple.py 畫圖時也照這個對齊）。地圖資料裡寫了 art 的以地圖為準 */
export const ART = Object.freeze({
  lantern: { x: 0, y: -2, w: 1, h: 3 },
  board: { x: -0.5, y: -0.5, w: 2, h: 1.5 },
  bush: { x: -0.25, y: -0.25, w: 1.5, h: 1.25 },
  fishspot: { x: 0, y: -0.5, w: 1, h: 1.5 },
  offering: { x: 0, y: -0.5, w: 1, h: 1.5 },
  pond: { x: -0.25, y: 0, w: 1.5, h: 1 },
  market: { x: 0, y: -3, w: 5, h: 5 },
  tank: { x: -0.25, y: -1.75, w: 3.5, h: 2.75 },
  requests: { x: -0.5, y: -1, w: 2, h: 2 },
  fire: { x: -0.25, y: -0.4, w: 1.5, h: 1.5 },
  cook: { x: -0.25, y: -0.7, w: 1.5, h: 1.75 },
  parasol: { x: -0.75, y: -2.1, w: 3, h: 3 },
  song: { x: 0, y: -0.5, w: 1, h: 1.5 },
  songchest: { x: 0, y: -0.5, w: 1, h: 1.5 },
  casino: { x: -0.25, y: -4.25, w: 6.5, h: 6.25 },
});

/* 互動的小動畫：burst 噴什麼粒子（engine/fx.js 的 BURSTS）、at 從哪裡噴（相對物件左上角，格）、shake 晃幾個像素、ring 水面漣漪、wait 等幾毫秒再打開畫面 */
export const ACT = Object.freeze({
  tree: { burst: 'petals', at: [1, -1.6], shake: 2, wait: 220 },
  bush: { burst: 'leaves', at: [0.5, 0.2], shake: 3, wait: 380 },
  dig: { burst: 'dirt', at: [0.5, 0.6], wait: 320 },
  lantern: { burst: 'spark', at: [0.5, -1.4], shake: 1, wait: 0 },
  board: { burst: 'dust', at: [0.5, 0.8], shake: 1, wait: 160 },
  fishspot: { burst: 'splash', at: [1.9, 0.6], ring: true, wait: 420 },
  pond: { burst: 'splash', at: [2.8, 0.8], ring: true, wait: 380 },
  altar: { burst: 'magic', at: [1, 0.6], wait: 380 },
  offering: { burst: 'spark', at: [0.5, 0], wait: 260 },
  tank: { burst: 'bubbles', at: [1.5, -0.6], wait: 320 },
  hut: { burst: 'dust', at: [1, 1], wait: 240 }, market: { burst: 'dust', at: [2.5, 2], wait: 240 }, casino: { burst: 'dust', at: [3, 2], wait: 240 },
  bugspot: { burst: 'spark', at: [0.5, 0.5], wait: 0 },
  requests: { burst: 'dust', at: [0.5, 0.8], shake: 1, wait: 160 },
  cook: { burst: 'bubbles', at: [0.5, -0.1], shake: 1, wait: 300 }, fire: { burst: 'spark', at: [0.5, 0], wait: 260 },
  pickup: { burst: 'dust', at: [0.5, 0.7], wait: 160 }, bottle: { burst: 'splash', at: [0.5, 0.6], ring: true, wait: 300 },
  parasol: { burst: 'dust', at: [1.3, 0.6], wait: 200 }, song: { burst: 'magic', at: [0.5, 0.2], wait: 200 }, songchest: { burst: 'spark', at: [0.5, 0.2], shake: 2, wait: 260 },
});
/* 播放一個物件的互動動畫，回傳要等幾毫秒 */
export function playAct(game, e, strength = 1) {
  const a = ACT[e.type];
  if (e.type === 'plot') { game.fx.player(); return 0; }              // 農田依做的事播（main.js 聽 farm:changed）
  if (!a) return 0;
  game.fx.player();
  if (a.shake) game.fx.shake(e.id, a.shake * strength);
  const x = e.x + a.at[0], y = e.y + a.at[1];
  if (a.burst) game.fx.burst(a.burst, x, y, strength);
  if (a.ring) game.fx.ring(x, y);
  return a.wait;
}

export function createEntity(def, game) {
  const factory = types.get(def?.type);
  if (!factory) { console.warn(`[world] 未知的物件類型，已略過：`, def); return null; }
  if (typeof def.id !== 'string' || !Number.isFinite(def.x) || !Number.isFinite(def.y)) { console.warn('[world] 物件缺少 id / x / y，已略過：', def); return null; }
  let art = def.art && [def.art.x, def.art.y, def.art.w, def.art.h].every(Number.isFinite) && def.art.w > 0 && def.art.h > 0 ? { ...def.art } : null;
  if (!art && ART[def.type]) art = { ...ART[def.type] };
  const base = {
    id: def.id, type: def.type, x: def.x, y: def.y, w: def.w || 1, h: def.h || 1, solid: def.solid === true, art,
    prompt: () => null, interact: () => {}, color: () => '#888', label: () => '',
  };
  try { return Object.assign(base, factory(def, game)); }
  catch (e) { console.error(`[world] 物件「${def.id}」建立失敗`, e); return null; }
}

/* 共用：從掉落表拿一樣東西（有冷卻）。回傳 'cooldown' / 'nothing' / 物品 id */
function forage(game, key, cdMs, tableName) {
  if (game.progress.cooldownLeft(key, cdMs) > 0) return 'cooldown';
  game.progress.markCooldown(key);
  const id = rollLoot(game.reg.lootTables[tableName], { rng: game.rng, phase: game.clock.phase() });
  if (!id) return 'nothing';
  return game.inv.add(id, 1) > 0 ? id : 'nothing';
}

/* 房子：黃昏之後窗戶亮燈（換成 .night 的圖；沒有那張圖就用白天的） */
function lampLit(game, key) {
  const dark = ['dusk', 'night'].includes(game.clock.phase()) && game.assets?.has(`${key}.night`);
  return dark ? `${key}.night` : key;
}

/* ---------- 公告欄 ---------- */
register('board', (def, game) => ({
  color: () => '#8d6e63', label: () => '告',
  prompt: () => '閱讀公告',
  interact: () => game.ui.say(Array.isArray(def.lines) && def.lines.length ? def.lines : ['（空白的公告欄）']),
}));

/* ---------- 許願樹 ---------- */
register('tree', (def, game) => ({
  color: () => '#9c6b98', label: () => '許願樹',
  prompt: () => '許願樹',
  async interact() {
    const pickIdx = await game.ui.choose('許願樹', ['看許願牌', '搖一搖樹']);
    if (pickIdx === 0) return game.ui.show('plaques');
    if (pickIdx !== 1) return undefined;
    if (game.fx) { const me = game.world.entities.find((e) => e.id === def.id); if (me) { playAct(game, me, 2); await new Promise((r) => setTimeout(r, 600)); } }
    const got = forage(game, 'tree', CONFIG.TREE_SHAKE_CD_MS, 'tree');
    if (got === 'cooldown') return game.ui.say(['樹葉還在晃。等一下再搖吧。']);
    game.progress.inc('treeShakes');
    if (got === 'nothing') return game.ui.say(['沙沙沙……只有風吹過。']);
    return undefined;   // 拿到東西時由通知顯示
  },
}));

/* ---------- 召喚法陣 ---------- */
register('altar', (def, game) => ({
  color: () => '#6c5ce7', label: () => '法陣',
  prompt: () => '站上法陣',
  flat: true,
  glow: () => 3,
  interact: () => game.ui.show('ring'),
  draw(ctx, px, py, tile) {
    ctx.fillStyle = '#6c5ce7';
    ctx.fillRect(px + 3, py + 3, tile * 2 - 6, tile * 2 - 6);
  },
  drawOver(ctx, px, py, tile, time) {
    const cx = px + tile, cy = py + tile;
    // 召喚台上的光：幾道慢慢轉動的光芒，加上往上飄的紫色、金色亮點
    ctx.save();
    for (let i = 0; i < 5; i++) {                        // 光芒：從法陣中心往外、貼著台面轉
      const a = time * 0.5 + (i / 5) * Math.PI * 2;
      const len = tile * (1.15 + 0.15 * Math.sin(time * 1.3 + i));
      const ex = cx + Math.cos(a) * len, ey = cy - 2 + Math.sin(a) * len * 0.7;
      const grad = ctx.createLinearGradient(cx, cy - 2, ex, ey);
      const col = i % 2 ? '224,168,58' : '139,92,240';                // 白天的白色台面上也看得到：用飽和一點的金、紫
      grad.addColorStop(0, `rgba(${col},0.7)`); grad.addColorStop(1, `rgba(${col},0)`);
      ctx.strokeStyle = grad; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy - 2); ctx.lineTo(ex, ey); ctx.stroke();
    }
    const beam = 0.25 + 0.15 * Math.sin(time * 1.7);     // 中央往上的一柱淡光
    const g2 = ctx.createLinearGradient(0, cy - tile * 2.2, 0, cy);
    g2.addColorStop(0, 'rgba(167,124,240,0)'); g2.addColorStop(1, `rgba(167,124,240,${beam + 0.1})`);
    ctx.fillStyle = g2; ctx.fillRect(Math.round(cx - tile * 0.28), Math.round(cy - tile * 2.2), Math.round(tile * 0.56), Math.round(tile * 2.2));
    for (let i = 0; i < 22; i++) {                       // 亮點：從台面上冒出來、往上飄、慢慢淡掉
      const ph = (time * (0.28 + (i % 5) * 0.04) + i * 0.137) % 1;
      const ang = i * 2.399, rad = tile * (0.25 + ((i * 7) % 10) / 10 * 0.95);
      const x = Math.round(cx + Math.cos(ang) * rad + Math.sin(time * 2 + i) * 2);
      const y = Math.round(cy - 2 + Math.sin(ang) * rad * 0.7 - ph * tile * 1.8);
      const al = Math.sin(ph * Math.PI);
      const gold = i % 3 === 0;
      ctx.fillStyle = gold ? `rgba(224,168,58,${al})` : `rgba(124,77,230,${al})`;      // 外圈深一點
      ctx.fillRect(x - 1, y - 1, 4, 4);
      ctx.fillStyle = gold ? `rgba(255,240,190,${al})` : `rgba(233,220,255,${al})`;    // 亮心
      ctx.fillRect(x, y, 2, 2);
      if (al > 0.8 && i % 4 === 0) {                     // 偶爾閃成十字星
        ctx.fillStyle = gold ? `rgba(224,168,58,${al})` : `rgba(124,77,230,${al})`;
        ctx.fillRect(x - 3, y + 0.5, 8, 1); ctx.fillRect(x + 0.5, y - 3, 1, 8);
      }
    }
    ctx.restore();
    // 地圖上的卡環：依卡片數自動分圈，交替反向公轉。蓋著的是卡背，召喚過的露出正面；一道波浪輪流把卡片翻過去
    const img = game.assets?.image('ui.minicards');
    const CW = 20, CH = 28, ROWS = { back: 0, N: 1, R: 2, SR: 3, SSR: 4 };
    const chars = game.reg.characters;
    const draw = [];
    let n = 0;
    splitRings(chars.length, CONFIG.RING_PER_RING).forEach((count, ri) => {
      const radius = tile * (3.0 + ri * 1.1), dir = ri % 2 ? -1 : 1;
      for (let i = 0; i < count; i++, n++) {
        const a = (i / count) * Math.PI * 2 + dir * time * 0.2;
        const wave = ((time * 0.35 - i / count) % 1 + 1) % 1;                       // 0～1：翻轉的波浪走到哪裡
        const turn = wave < 0.22 ? Math.cos((wave / 0.22) * Math.PI * 2) : 1;        // 只有波浪經過時轉一圈
        draw.push({ c: chars[n], turn, x: cx + Math.cos(a) * radius, y: cy + 2 + Math.sin(a) * radius * 0.62, bob: Math.round(Math.sin(time * 1.8 + i * 0.9) * 2) });
      }
    });
    draw.sort((p, q) => p.y - q.y);                                                // 後面的先畫
    for (const d of draw) {
      const x = Math.round(d.x), y = Math.round(d.y);
      ctx.fillStyle = 'rgba(30,18,50,0.28)'; ctx.fillRect(x - 7, y + 13, 14, 3); ctx.fillRect(x - 5, y + 12, 10, 5);
      const col = Math.min(4, Math.round((1 - Math.abs(d.turn)) * 4)), up = game.cards.has(d.c.id) && d.turn > 0;
      const top = y - 18 + d.bob;
      if (img) ctx.drawImage(img, col * CW, (up ? ROWS[d.c.rarity] ?? 1 : 0) * CH, CW, CH, x - CW / 2, top, CW, CH);
      else { ctx.fillStyle = '#f2b84b'; ctx.fillRect(x - 8, top, 16, 24); ctx.fillStyle = '#35206b'; ctx.fillRect(x - 6, top + 2, 12, 20); }
      if (d.turn < 0.2 && d.turn > -0.2) { ctx.fillStyle = '#fff6d0'; ctx.fillRect(x - 1, top - 4, 2, 2); ctx.fillRect(x + 6, top + 6, 2, 2); }   // 翻面時的小閃光
    }
  },
}));

/* ---------- 農田 ---------- */
register('plot', (def, game) => {
  const i = def.index;
  if (!Number.isInteger(i) || i < 0 || i >= game.farm.maxSize) throw new Error(`農田 index 不合法：${i}`);
  const st = () => game.farm.status(i);
  const open = () => i < game.farm.size;               // 還沒擴建到這一塊：不顯示、不能互動
  return {
    index: i,
    visible: open,
    color() { const s = st(); return s.state === 'empty' ? '#6d4c41' : s.state === 'ripe' ? '#f4a261' : s.wet ? '#4e6b3a' : '#7a6a3a'; },
    label() { const s = st(); return s.state === 'empty' ? '' : s.state === 'ripe' ? '熟' : `${Math.floor(s.pct * 100)}%`; },
    prompt() { if (!open()) return null; const s = st(); return s.state === 'empty' ? '播種' : s.state === 'ripe' ? `收成${s.crop.name}` : s.wet ? `照顧${s.crop.name}` : '澆水'; },
    flat: true,
    /* 素材鍵依狀態切換：ent.plot.empty / ent.plot.growing / ent.plot.ripe */
    sprite() { return `ent.plot.${st().state}`; },
    async interact() {
      const s = st();
      if (s.state === 'ripe') { game.farm.harvest(i); return; }
      if (s.state === 'growing') {
        const canFert = !s.fertilized && game.inv.has('fertilizer');
        const canTonic = game.inv.has('growth_tonic');
        if (!s.wet && !canFert && !canTonic) { game.farm.water(i); game.ui.toast('澆水了'); return; }
        if (!canFert && !canTonic) { await game.ui.say([`${s.crop.name}正在長大（${Math.floor(s.pct * 100)}%）。土還是濕的。`, '商店有賣肥料和生長藥水，可以讓它長快一點。']); return; }
        const opts = [...(s.wet ? [] : ['澆水']), ...(canFert ? ['施肥（每株一次）'] : []), ...(canTonic ? [`生長藥水（剩 ${game.inv.count('growth_tonic')}）`] : [])];
        const idx = await game.ui.choose(`${s.crop.name}（${Math.floor(s.pct * 100)}%）`, opts);
        if (idx < 0) return;
        if (opts[idx] === '澆水') { game.farm.water(i); game.ui.toast('澆水了'); }
        else if (opts[idx].startsWith('施肥')) { if (game.farm.fertilize(i).ok) game.ui.toast('施肥了，長大了一截'); }
        else if (game.farm.tonic(i).ok) game.ui.toast('喝了藥水，一下子長大了一半');
        return;
      }
      const seeds = game.farm.plantable();
      if (!seeds.length) { await game.ui.say(['手上沒有種子。草叢和地上發亮的地方也許找得到。']); return; }
      const idx = await game.ui.choose('要種什麼？', seeds.map((e) => `${e.seed.name} ×${e.count}`));
      if (idx < 0) return;
      const r = game.farm.plant(i, seeds[idx].seed.id);
      if (r.ok) game.ui.toast(`種下了${r.crop.name}`);
    },
  };
});

/* ---------- 釣魚點 ---------- */
register('fishspot', (def, game) => ({
  // place: 'sea' 是海邊的棧橋，釣到的東西不一樣
  color: () => '#90caf9', label: () => '釣',
  sprite: () => (def.place === 'sea' ? 'ent.fishspot.sea' : 'ent.fishspot'),
  prompt: () => (def.place === 'sea' ? '海釣' : '釣魚'),
  interact: () => game.ui.show('fishing', { place: def.place }),
}));

/* ---------- 隱藏池塘（魚魚的家） ---------- */
register('pond', (def, game) => ({
  color: () => (game.fish.found() ? '#ff8a65' : '#5c8fb0'), label: () => (game.fish.found() ? '魚' : ''),
  sprite: () => (game.fish.found() ? 'ent.pond.found' : 'ent.pond'),
  prompt: () => (game.fish.found() ? '找魚魚' : '看看水面'),
  async interact() {
    const found = game.fish.found();
    const hasFeed = game.inv.has('feed');
    if (!found && !hasFeed) { await game.ui.say([await game.fish.misc('NO_FEED') || '水面很平靜。']); return; }
    let feedNow = hasFeed;
    if (found && hasFeed) {
      const idx = await game.ui.choose('池塘', ['餵飼料', '只是來聊天']);
      if (idx < 0) return;
      feedNow = idx === 0;
    }
    if (feedNow) {
      if (!found) await game.ui.say(await game.fish.misc('FIRST_FEED') || ['（你把飼料撒進水裡。）']);
      feedNow = game.fish.feed();
    }
    await game.ui.show('fishChat', { justFed: feedNow });
  },
}));

/* ---------- 草叢 ---------- */
register('bush', (def, game) => ({
  color: () => '#4caf50', label: () => '草',
  prompt: () => '翻翻草叢',
  async interact() {
    const got = forage(game, `bush:${def.id}`, CONFIG.DAILY_CD_MS, 'bush');
    if (got === 'cooldown') await game.ui.say(['草叢已經翻過了。晚點再來。']);
    else if (got === 'nothing') await game.ui.say(['沙沙……什麼都沒有。']);
  },
}));

/* ---------- 挖掘點 ---------- */
register('dig', (def, game) => {
  const key = `dig:${def.id}`;
  const ready = () => game.progress.cooldownLeft(key, CONFIG.DAILY_CD_MS) === 0;
  return {
    color: () => (ready() ? '#ffe082' : '#8d7b5a'), label: () => (ready() ? '✦' : ''),
    flat: true,
    sprite: () => (ready() ? 'ent.dig' : 'ent.dig.used'),
    prompt: () => (ready() ? '挖挖看' : null),
    async interact() {
      const got = forage(game, key, CONFIG.DAILY_CD_MS, 'dig');
      if (got === 'cooldown') return;
      game.progress.inc('digs');
      if (got === 'nothing') await game.ui.say(['挖了半天，只有土。']);
    },
  };
});

/* ---------- 路燈 ---------- */
register('lantern', (def, game) => {
  const key = `lit:${def.id}`;
  const lit = () => game.progress.flag(key);
  return {
    color: () => (lit() ? '#ffd54f' : '#607d8b'), label: () => '燈',
    sprite: () => (lit() ? 'ent.lantern.lit' : 'ent.lantern'),
    glow: () => (lit() ? 3.5 : 0),
    prompt: () => (lit() ? '熄燈' : '點燈'),
    interact() {
      if (lit()) { game.progress.clearFlag(key); return; }
      game.progress.setFlag(key);
      const all = game.world.entities.filter((e) => e.type === 'lantern');
      if (all.length && all.every((e) => game.progress.flag(`lit:${e.id}`))) {
        if (game.progress.setFlag('lanternsAll')) game.ui.toast('所有路燈都亮了');
      }
    },
  };
});

/* ---------- 成就小屋 ---------- */
register('hut', (def, game) => ({
  color: () => '#d7a86e', label: () => '成就小屋',
  sprite: () => lampLit(game, 'ent.hut'), glow: () => 2.2,
  prompt: () => '進入小屋',
  interact: () => game.ui.show('hut'),
}));

/* ---------- 供奉石（祭壇兌換） ---------- */
register('offering', (def, game) => ({
  color: () => '#c9b6ff', label: () => '供',
  prompt: () => '供奉',
  interact: () => game.ui.show('offerings'),
}));

/* ---------- 蟲（黃昏與夜晚才出現；靠太快會飛走） ---------- */
register('bugspot', (def, game) => {
  const caughtKey = `bug:${def.id}`, fleeKey = `bugflee:${def.id}`;
  const table = () => (game.reg.lootTables.bugs || []).filter((t) => !t.phases || t.phases.includes(game.clock.phase()));
  const active = () => table().length > 0
    && game.progress.cooldownLeft(caughtKey, CONFIG.BUG_CATCH_CD_MS) === 0
    && game.progress.cooldownLeft(fleeKey, CONFIG.BUG_FLEE_CD_MS) === 0;
  return {
    sneak: true,          // 點擊牠時，玩家會自動用潛行速度走過去
    visible: active,
    glow: () => (active() ? 1.2 : 0),
    prompt: () => (active() ? '抓蟲' : null),
    update() {
      if (!active()) return;
      const p = game.world.player;
      const dist = Math.hypot(p.x - (def.x + 0.5), p.y - (def.y + 0.5));
      if (bugReaction(dist, p.speed, { alertRadius: CONFIG.BUG_ALERT_RADIUS, sneakSpeed: CONFIG.BUG_SNEAK_SPEED }) === 'flee') {
        game.progress.markCooldown(fleeKey);
        game.ui.toast('蟲被嚇跑了。下次慢慢靠近（按住 Shift 或輕推搖桿）');
      }
    },
    interact() {
      if (!active()) return;
      const id = rollLoot(table(), { rng: game.rng });
      game.progress.markCooldown(caughtKey);
      if (id && game.inv.add(id, 1) > 0) game.progress.inc('bugsCaught');
    },
    draw(ctx, px, py, tile, time) {
      const bob = Math.sin(time * 3 + def.x) * 4;
      ctx.fillStyle = '#eaff8f';
      ctx.fillRect(px + tile / 2 - 2, py + tile / 2 - 2 + bob, 4, 4);
    },
  };
});

/* ---------- 商店 ---------- */
register('market', (def, game) => ({
  color: () => '#e0a458', label: () => '商店',
  sprite: () => lampLit(game, 'ent.market'), glow: () => 2.5,
  prompt: () => '逛商店',
  interact: () => game.ui.show('market'),
}));

/* ---------- 小賭場 ---------- */
register('casino', (def, game) => ({
  color: () => '#c0392b', label: () => '賭場',
  sprite: () => lampLit(game, 'ent.casino'), glow: () => 3.5,
  prompt: () => (game.casino ? '進小賭場' : null),
  interact: () => game.ui.show('casino'),
}));

/* ---------- 魚缸 ---------- */
register('tank', (def, game) => ({
  color: () => '#4dd0e1', label: () => `魚缸 ${game.tank.count()}`,
  prompt: () => '看魚缸',
  interact: () => game.ui.show('tank'),
}));

/* ---------- 純裝飾（柱子、旗子…）：不能互動。地圖資料寫 sprite: '素材鍵'（例如 ent.pillar） ---------- */
register('deco', (def) => ({
  color: () => '#77758a', label: () => '',
  sprite: () => (typeof def.sprite === 'string' ? def.sprite : 'ent.deco'),
  flat: def.flat === true,
}));

/* ════════════ 南邊：營地、花園、沙灘 ════════════ */
const oneOf = (game, list) => list[Math.min(list.length - 1, Math.floor(game.rng() * list.length))];
const isNight = (game) => game.clock.phase() === 'night';

/* ---------- 委託板 ---------- */
register('requests', (def, game) => ({
  color: () => '#a4573a', label: () => '委託',
  prompt: () => '看委託',
  interact: () => game.ui.show('requests'),
  /* 今天還有沒完成的委託：板子上方有一個小小的驚嘆號 */
  drawOver(ctx, px, py, tile, time) {
    if (!game.requests || time - (this.at || -9) > 1) { this.at = time; this.todo = game.requests ? game.requests.left() > 0 : false; }
    if (!this.todo) return;
    const x = px + tile / 2 - 3, y = py - tile * 1.6 + Math.round(Math.sin(time * 3) * 2);
    ctx.fillStyle = '#2a1722'; ctx.fillRect(x - 1, y - 1, 8, 18);
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(x + 1, y + 1, 4, 9); ctx.fillRect(x + 1, y + 12, 4, 3);
  },
}));

/* ---------- 營地大鍋、營火、海灘傘 ---------- */
register('cook', (def, game) => ({
  color: () => '#4a4458', label: () => '鍋',
  glow: () => 1.8,
  prompt: () => '煮東西',
  interact: () => game.ui.show('cook'),
}));
register('fire', (def, game) => ({
  color: () => '#e07a30', label: () => '火',
  glow: () => 4,
  prompt: () => '烤火',
  interact: () => game.ui.say(oneOf(game, isNight(game) ? [...talks.fireNight, ...talks.fire] : talks.fire)),
}));
register('parasol', (def, game) => ({
  color: () => '#d9483f', label: () => '傘',
  prompt: () => '躺一下',
  interact: () => game.ui.say(oneOf(game, talks.parasol)),
}));

/* ---------- 採集：蘑菇、貝殼。table 是掉落表的名字；拿走之後過一段時間才再出現 ---------- */
register('pickup', (def, game) => {
  const key = `pick:${def.id}`, ready = () => game.progress.cooldownLeft(key, CONFIG.DAILY_CD_MS) === 0;
  return {
    color: () => '#e8a878', label: () => '',
    sprite: () => `ent.${def.table}.${def.kind || 0}`,
    visible: ready,
    prompt: () => (ready() ? (def.table === 'beach' ? '撿起來' : '採蘑菇') : null),
    interact() {
      const got = forage(game, key, CONFIG.DAILY_CD_MS, def.table);
      if (got !== 'cooldown') game.progress.inc('foraged');
    },
  };
});

/* ---------- 漂流瓶：每隔幾個小時漂來一個。接了共用許願樹的話，裡面會是別人的願望 ---------- */
register('bottle', (def, game) => {
  const ready = () => game.progress.cooldownLeft('bottle', CONFIG.DAILY_CD_MS) === 0;
  return {
    color: () => '#78c4b2', label: () => '瓶',
    visible: ready,
    prompt: () => (ready() ? '打開瓶子' : null),
    async interact() {
      game.progress.markCooldown('bottle'); game.progress.inc('bottles');
      let wishes = [];
      if (game.board?.enabled) wishes = (await game.board.load().catch(() => [])).filter((w) => !game.board.isMine(w.id));
      const lines = wishes.length && game.rng() < 0.6 ? [`「${oneOf(game, wishes).text}」`, '（好像是從許願樹那邊漂來的。）'] : oneOf(game, talks.bottle);
      await game.ui.say(['（瓶子裡有一張捲起來的紙。）', ...lines]);
    },
  };
});

/* ---------- 音符花園：照石碑的順序踩石頭 ---------- */
export const SONG = Object.freeze([0, 2, 4, 3, 1]);
const NOTE_NAMES = ['紅', '黃', '綠', '藍', '紫'];
/* 純函式：踩了 seq 之後又踩 n，回傳新的進度。踩錯就從頭（踩到的剛好是第一個音就算第一步） */
export function songStep(seq, n) {
  if (seq.length >= SONG.length) seq = [];
  if (SONG[seq.length] === n) return [...seq, n];
  return SONG[0] === n ? [n] : [];
}
register('song', (def, game) => ({
  color: () => '#958680', label: () => '碑',
  prompt: () => '讀石碑',
  async interact() {
    const muted = game.progress.flag('muted');
    await game.ui.say(game.progress.flag('songDone') ? ['「謝謝你的歌。」', '石頭隨時都可以踩著玩。'] : ['石碑上刻著：', `「${SONG.map((n) => NOTE_NAMES[n]).join('、')}。照著走，寶箱會為你打開。」`, '踩錯了就從頭來。不想踩到的石頭，從旁邊繞過去就好。']);
    const i = await game.ui.choose('石頭的聲音', [muted ? '打開聲音' : '關掉聲音', '就這樣']);
    if (i === 0) { if (muted) game.progress.clearFlag('muted'); else game.progress.setFlag('muted'); }
  },
}));
register('note', (def, game) => {
  let on = false, lit = 0;
  return {
    flat: true, color: () => '#b8a8d8', label: () => '♪',
    sprite: () => `ent.note.${def.note}${lit > 0 ? '.lit' : ''}`,
    glow: () => (lit > 0 ? 1.4 : 0),
    update(dt) {
      lit = Math.max(0, lit - dt);
      const p = game.world.player, here = Math.abs(p.x - def.x - 0.5) < 0.5 && Math.abs(p.y - def.y - 0.55) < 0.42;
      if (here && !on) {
        lit = 0.7;
        if (!game.progress.flag('muted')) playNote(def.note);
        game.fx?.burst('spark', def.x + 0.5, def.y + 0.2, 0.6);
        game.song = songStep(game.song || [], def.note);
        if (game.song.length === SONG.length && game.progress.setFlag('songDone')) { game.ui.toast('喀。寶箱打開了'); game.fx?.burst('magic', 44.5, 36); }
      }
      on = here;
    },
  };
});
register('songchest', (def, game) => {
  const open = () => game.progress.flag('songChest');
  return {
    color: () => '#8a5638', label: () => '箱',
    sprite: () => (open() ? 'ent.songchest.open' : 'ent.songchest'),
    prompt: () => (open() ? null : '寶箱'),
    interact() {
      if (!game.progress.flag('songDone')) return game.ui.say(['鎖住了。鎖孔的形狀像一個音符。']);
      game.progress.setFlag('songChest');
      game.wallet.add(200, 'chest'); game.inv.add('seed_star', 2); game.inv.add('shell_pearl', 1);
      return undefined;
    },
  };
});

/* ---------- 會走動的小動物。area 是活動範圍 [x0, y0, x1, y1]；follow 是跟著誰 ---------- */
const CRITTERS = {
  cat: { speed: 1.1, art: { x: -0.25, y: -0.35, w: 1.5, h: 1.25 }, prompt: '橘貓', love: 'catLove', talk: 'cat', gift: 'cat' },
  duck: { speed: 0.9, art: { x: -0.25, y: -0.35, w: 1.5, h: 1.25 }, prompt: '鴨子', water: true, love: 'duckLove', talk: 'duck', gift: 'duck' },
  duckling: { speed: 1.15, art: { x: 0, y: 0, w: 1, h: 0.875 }, water: true },
};
register('critter', (def, game) => {
  const C = CRITTERS[def.kind];
  if (!C || !Array.isArray(def.area)) throw new Error(`不認得的動物：${def.kind}`);
  const [x0, y0, x1, y1] = def.area;
  let goal = null, rest = 2, moving = false;
  const free = (x, y) => (C.water ? game.world.map.solid(Math.floor(x + 0.5), Math.floor(y + 0.5)) : !boxBlocked(game.world.map, game.world.solids, x + 0.5, y + 0.7, 0.3));
  const near = (e, d) => Math.hypot(game.world.player.x - e.x - 0.5, game.world.player.y - e.y - 0.5) < d;
  return {
    art: { ...C.art }, flip: false,
    color: () => '#f0a04c', label: () => '',
    sprite() { return def.kind !== 'cat' ? `ent.${def.kind}` : moving ? 'ent.cat.walk' : isNight(game) && !near(this, 1.6) ? 'ent.cat.nap' : 'ent.cat.sit'; },
    prompt: () => C.prompt || null,
    update(dt) {
      const p = game.world.player;
      moving = false;
      if (def.follow) {                                      // 小鴨排隊跟著前面那隻
        const lead = game.world.entities.find((e) => e.id === def.follow);
        if (lead) { const dx = lead.x - this.x, dy = lead.y + 0.12 - this.y, d = Math.hypot(dx, dy); goal = d > 0.95 ? { x: this.x + (dx / d) * (d - 0.9), y: this.y + (dy / d) * (d - 0.9) } : null; }
      } else if (C.water && near(this, 7) && !near(this, 1)) goal = { x: Math.min(x1, Math.max(x0, p.x - 0.5)), y: Math.min(y1, Math.max(y0, p.y - 0.5)) };       // 鴨子看到人會游過來
      else if (def.kind === 'cat' && near(this, 1.5)) { goal = null; rest = 1.5; this.flip = p.x < this.x + 0.5; return; }   // 貓看到人走近會坐下來等
      else if (!goal && (rest -= dt) <= 0) {
        const t = { x: x0 + game.rng() * (x1 - x0), y: y0 + game.rng() * (y1 - y0) };
        rest = 2 + game.rng() * (isNight(game) && def.kind === 'cat' ? 25 : 5);
        if (free(t.x, t.y)) goal = t;
      }
      if (!goal) return;
      const dx = goal.x - this.x, dy = goal.y - this.y, d = Math.hypot(dx, dy), step = C.speed * dt;
      if (d < 0.08) { goal = null; return; }
      const nx = this.x + (dx / d) * Math.min(step, d), ny = this.y + (dy / d) * Math.min(step, d);
      if (!free(nx, ny)) { if (free(nx, this.y) && Math.abs(dx) > 0.1) this.x = nx; else if (free(this.x, ny) && Math.abs(dy) > 0.1) this.y = ny; else goal = null; }
      else { this.x = nx; this.y = ny; }
      if (Math.abs(dx) > 0.05) this.flip = dx < 0;
      moving = true;
    },
    async interact() {
      if (!C.prompt) return;
      const cat = def.kind === 'cat', food = cat ? game.inv.list('fish').sort((a, b) => (a.item.sell || 0) - (b.item.sell || 0))[0] : game.inv.list().find((e) => e.item.id === 'feed' || e.item.id === 'crop_turnip');
      const act = await game.ui.choose(C.prompt, [cat ? '摸摸牠' : '打招呼', food ? `餵${food.item.name}（剩 ${food.count}）` : (cat ? '餵魚（沒有魚）' : '餵東西（沒有飼料或蕪菁）')]);
      if (act < 0 || (act === 1 && !food)) return;
      const heart = () => game.fx?.burst('hearts', this.x + 0.5, this.y - 0.1);
      if (act === 0) {
        heart();
        if (game.progress.cooldownLeft(`pet:${def.kind}`, 60000) === 0) { game.progress.markCooldown(`pet:${def.kind}`); game.progress.inc(C.love); }
        await game.ui.say(oneOf(game, cat && isNight(game) ? talks.catNight : talks[C.talk]));
        return;
      }
      if (!game.inv.remove(food.item.id, 1)) return;
      heart(); game.progress.inc(C.love, 3);
      const got = forage(game, `gift:${def.kind}`, CONFIG.TANK_GIFT_CD_MS, C.gift);
      await game.ui.say(got === 'cooldown' || got === 'nothing' ? [cat ? '（牠吃得很開心，尾巴豎得高高的。）' : '（牠們圍過來，一下子就吃完了。）'] : [cat ? '（牠吃完之後跑進草叢，叼了一樣東西放在你腳邊。）' : '（鴨子鑽進水裡，叼了一樣東西上來給你。）']);
    },
  };
});

