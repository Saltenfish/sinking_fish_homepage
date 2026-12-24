/* ============================================================
   進入點：把所有系統接起來。
   順序：資料檢查 → 存檔 → 各系統 → 介面 → 世界 → 主迴圈。
   所有系統都放在 game 這個物件裡互相取用；系統之間用 bus 事件通知。
============================================================ */
import { CONFIG } from './config.js';
import { createBus } from './core/events.js';
import { buildRegistry } from './core/registry.js';
import { createSave, safeStorage } from './core/save.js';
import { createAssets } from './core/assets.js';

import { characters } from './data/characters.js';
import { sites } from './data/sites.js';
import { items } from './data/items.js';
import { crops } from './data/crops.js';
import { fish as fishTable, loot } from './data/loot.js';
import { achievements } from './data/achievements.js';
import { offerings } from './data/offerings.js';
import { goods } from './data/market.js';
import { casino as casinoCfg } from './data/casino.js';
import { summonFx } from './data/summonFx.js';
import { assets as assetManifest, ASSET_BASE } from './data/assets.js';
import { skins as skinData } from './data/skins.js';
import { town } from './data/maps/town.js';

import { createProgress } from './systems/progress.js';
import { createInventory } from './systems/inventory.js';
import { createCards } from './systems/cards.js';
import { createFarm } from './systems/farm.js';
import { createFishing } from './systems/fishing.js';
import { createAchievements } from './systems/achievements.js';
import { createClock } from './systems/clock.js';
import { createShop } from './systems/shop.js';
import { createSkins } from './systems/skins.js';
import { createWallet } from './systems/wallet.js';
import { createMarket } from './systems/market.js';
import { createCasino } from './systems/casino.js';
import { createWishBoard } from './systems/wishBoard.js';
import { wishBoard as wishConfig } from './data/backend.js';
import { createTank } from './systems/tank.js';
import { createUpgrades } from './systems/upgrades.js';
import { createCooking } from './systems/cooking.js';
import { createRequests } from './systems/requests.js';
import { recipes } from './data/recipes.js';
import { requests as requestData } from './data/requests.js';
import { upgrades as upgradeData } from './data/upgrades.js';
import { createFish } from './fish/index.js';

import { createLoop } from './engine/loop.js';
import { createInput } from './engine/input.js';
import { createCamera } from './engine/camera.js';
import { createView } from './engine/view.js';
import { createRenderer } from './engine/renderer.js';
import { createFx } from './engine/fx.js';
import { createWorld } from './world/world.js';

import { h } from './ui/dom.js';
import { createUI } from './ui/ui.js';
import { ringView } from './ui/ringView.js';
import { cardView } from './ui/cardView.js';
import { plaquesView } from './ui/plaquesView.js';
import { bagView } from './ui/bagView.js';
import { fishChatView } from './ui/fishChatView.js';
import { fishingView } from './ui/fishingView.js';
import { listView } from './ui/listView.js';
import { menuView } from './ui/menuView.js';
import { hutView } from './ui/hutView.js';
import { offeringsView } from './ui/offeringsView.js';
import { mapView } from './ui/mapView.js';
import { createTouchControls } from './ui/touch.js';
import { marketView } from './ui/marketView.js';
import { casinoView } from './ui/casinoView.js';
import { cookView } from './ui/cookView.js';
import { requestsView } from './ui/requestsView.js';
import { tankView } from './ui/tankView.js';
import { summonFxView } from './ui/summonFxView.js';
import { wardrobeView, putAvatar } from './ui/wardrobeView.js';

function boot() {
  const root = document.getElementById('app');
  const canvas = document.getElementById('game');

  /* 1. 資料 */
  const reg = buildRegistry({ characters, sites, items, crops, fish: fishTable, loot, achievements, offerings, goods, casino: casinoCfg, summonFx, upgrades: upgradeData, recipes, requests: requestData });
  if (reg.errors.length) console.warn(`[資料檢查] 有 ${reg.errors.length} 筆資料被略過：\n- ${reg.errors.join('\n- ')}`);

  /* 2. 存檔與素材 */
  const bus = createBus();
  const assets = createAssets({
    manifest: assetManifest, base: ASSET_BASE,
    loadImage: (src) => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; }),
    onLoad: (key) => bus.emit('asset:loaded', { key }),
  });
  if (assets.errors.length) console.warn(`[素材檢查] 有 ${assets.errors.length} 筆素材被略過：\n- ${assets.errors.join('\n- ')}`);
  let ls = null;
  try { ls = window.localStorage; } catch { /* 被瀏覽器封鎖時改用記憶體 */ }
  const storage = safeStorage(ls);
  const save = createSave({ storage, key: CONFIG.SAVE_KEY, bus, delay: CONFIG.SAVE_DELAY_MS });
  const loadStatus = save.load();

  /* 3. 系統 */
  const rng = Math.random;
  const clock = createClock();
  // 預覽用：網址加 ?hour=22 可以固定時間（例如看夜晚的樣子），不影響存檔
  const debugHour = new URLSearchParams(location.search).get('hour');
  if (debugHour !== null && debugHour !== '' && Number.isFinite(Number(debugHour))) clock.setDebugHour(Number(debugHour));
  const progress = createProgress({ save, bus });
  const inv = createInventory({ save, reg, bus, cap: CONFIG.ITEM_CAP });
  const cards = createCards({ save, reg, bus, progress, rng });
  // 農田數與灑水器由「升級」決定；升級系統要用到錢包，所以用函式延後取值
  let upgradesRef = null;
  const plotStep = () => reg.upgradeById.get('farm_plots')?.step ?? 3;
  const farm = createFarm({ save, reg, bus, inv, progress, rng, plots: CONFIG.FARM_PLOTS, maxPlots: CONFIG.FARM_MAX_PLOTS,
    size: () => CONFIG.FARM_PLOTS + (upgradesRef ? upgradesRef.level('farm_plots') * plotStep() : 0),
    sprinkler: () => (upgradesRef ? upgradesRef.level('sprinkler') > 0 : false),
    wetMs: CONFIG.FARM_WET_MS, dryRate: CONFIG.FARM_DRY_RATE, fertRate: CONFIG.FERTILIZER_RATE, tonicRate: CONFIG.TONIC_RATE });
  const fishing = createFishing({ reg, inv, progress, clock, bus, rng, waitMs: CONFIG.FISH_WAIT_MS, biteMs: CONFIG.FISH_BITE_MS, baitRate: CONFIG.BAIT_WAIT_RATE });
  const ach = createAchievements({ save, reg, bus, inv, progress });
  const shop = createShop({ save, reg, inv, progress, bus });
  const skins = createSkins({ save, bus, skins: skinData });
  const wallet = createWallet({ save, bus, progress, cap: CONFIG.COIN_CAP });
  const market = createMarket({ reg, inv, wallet, progress, bus, cap: CONFIG.ITEM_CAP });
  const casino = reg.casino ? createCasino({ cfg: reg.casino, wallet, progress, bus, save, rng }) : null;   // 設定有問題時停用
  const upgrades = createUpgrades({ save, reg, wallet, progress, bus });
  upgradesRef = upgrades;
  const tank = createTank({ save, reg, inv, wallet, progress, bus, capacity: CONFIG.TANK_CAPACITY, happyMs: CONFIG.TANK_HAPPY_MS, giftCdMs: CONFIG.TANK_GIFT_CD_MS, giftPerFish: CONFIG.TANK_GIFT_PER_FISH });
  const fish = createFish({ save, reg, cards, farm, inv, clock, progress, bus, crossStorage: storage, rng });

  const cooking = createCooking({ reg, inv, progress, bus, mealMs: CONFIG.MEAL_MS });
  const requests = createRequests({ save, reg, inv, wallet, progress, bus });
  const board = createWishBoard({ config: wishConfig, save, fetch: (...a) => window.fetch(...a) });      // 大家共用的願望

  /* 4. 介面 */
  const ui = createUI({ root, bus, assets, animMs: CONFIG.SCENE_ANIM_MS });
  const game = { bus, reg, save, storage, assets, rng, clock, progress, inv, cards, farm, fishing, ach, shop, skins, wallet, market, casino, tank, upgrades, fish, board, cooking, requests, ui, world: null };
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  const fx = game.fx = createFx({ reduced });
  putAvatar(game);
  bus.on('skin:changed', () => putAvatar(game));
  ui.register('ring', () => ringView(game));
  ui.register('card', (args) => cardView(game, args));
  ui.register('plaques', () => plaquesView(game));
  ui.register('bag', () => bagView(game));
  ui.register('fishChat', (args) => fishChatView(game, args));
  ui.register('fishing', (args) => fishingView(game, args));
  ui.register('cook', () => cookView(game));
  ui.register('requests', () => requestsView(game));
  ui.register('list', () => listView(game));
  ui.register('menu', () => menuView(game));
  ui.register('hut', () => hutView(game));
  ui.register('offerings', () => offeringsView(game));
  ui.register('map', () => mapView(game));
  ui.register('market', () => marketView(game));
  ui.register('casino', () => casinoView(game));
  ui.register('tank', () => tankView(game));
  ui.register('wardrobe', () => wardrobeView(game));
  ui.register('summonFx', (args) => summonFxView(game, args));

  const open = (name) => { if (!ui.isBlocking()) ui.show(name); };
  const clockEl = h('div', { class: 'hud-clock', title: '小鎮的時間跟你那邊的現實時間一樣' });
  const tickClock = () => { const p = clock.phaseInfo(); const t = clock.label(); clockEl.dataset.phase = p.id; if (clockEl.textContent !== t) { clockEl.textContent = t; clockEl.title = `${p.name || p.id}・小鎮的時間跟你那邊的現實時間一樣`; } };
  const coinEl = h('div', { class: 'hud-clock hud-coins coins', title: '金幣' });
  const tickCoins = () => { coinEl.textContent = String(wallet.coins()); };   // 圖示由 css 畫（時段圖示看 data-phase）
  bus.on('coins:changed', tickCoins);
  tickClock(); setInterval(tickClock, 5000);
  root.append(h('div', { class: 'hud' }, h('div', { class: 'hud-status' }, clockEl, coinEl), h('div', { class: 'hud-menu' },
    h('button', { class: 'btn ico ico-bag', type: 'button', 'aria-label': '背包', text: '背包', title: '背包（E）', onclick: () => open('bag') }),
    h('button', { class: 'btn ico ico-map', type: 'button', 'aria-label': '地圖', text: '地圖', title: '地圖（M）', onclick: () => open('map') }),
    h('button', { class: 'btn ico ico-list', type: 'button', 'aria-label': '目錄', text: '目錄', title: '快速目錄（L）', onclick: () => open('list') }),
    h('button', { class: 'btn ico ico-gear', type: 'button', 'aria-label': '選單', text: '選單', title: '選單（Esc）', onclick: () => open('menu') }))));

  /* 5. 世界 */
  const camera = createCamera(CONFIG.VIEW_MIN_W, CONFIG.VIEW_MIN_H);
  const view = createView({ canvas, camera, config: CONFIG });      // 畫布填滿視窗，視窗變大小時自動調整
  const input = createInput({ canvas, ui, bus, camera, sneak: CONFIG.SNEAK_RATE });
  createTouchControls({ root, input, bus, ui });
  const world = createWorld({ game, maps: { town }, input, camera });
  game.world = world;
  const saved = save.data.player;
  try { world.load(saved && saved.map === 'town' ? saved.map : 'town', saved && saved.map === 'town' ? saved : null); }
  catch (e) { console.error(e); ui.say(['地圖載入失敗，請看主控台的錯誤訊息。']); return; }

  /* 6. 事件 → 通知 */
  bus.on('input:action', ({ action }) => { if (action === 'bag' || action === 'list' || action === 'menu' || action === 'map') open(action); });
  bus.on('inv:changed', ({ id, delta }) => { if (delta > 0) ui.toast(`${reg.itemById.get(id)?.name ?? id} ×${delta}`, `item.${id}`); });
  bus.on('inv:changed', ({ id, delta }) => { if (delta > 0 && !ui.isBlocking()) fx.pop(`item.${id}`, world.player.x, world.player.y); });
  /* 農田：做什麼就播什麼 */
  const FARM_FX = { plant: 'dirt', water: 'water', fertilize: 'spark', tonic: 'magic', harvest: 'leaves' };
  bus.on('farm:changed', ({ index, action }) => { const e = world.entities.find((q) => q.type === 'plot' && q.index === index); if (e && FARM_FX[action]) { fx.player(); fx.shake(e.id, action === 'harvest' ? 2 : 1); fx.burst(FARM_FX[action], e.x + 1, e.y + (action === 'water' ? 0.4 : 1)); } });
  bus.on('ach:unlocked', ({ achievement }) => ui.toast(`成就：${achievement.name}`, 'trophy.cup'));
  bus.on('card:summoned', ({ first, card }) => { if (first) ui.toast(`新卡片：${card.name}`); });
  bus.on('save:failed', () => ui.toast('進度無法保存到這個瀏覽器'));
  bus.on('coins:changed', ({ delta, reason }) => { if (delta > 0 && reason !== 'casino') ui.toast(`+${delta} 金幣`, 'ui.coin'); });

  /* 7. 新手禮（只發一次） */
  if (progress.setFlag('starter')) { inv.add('seed_turnip', 2); inv.add('feed', 1); }
  if (progress.setFlag('starterCoins')) wallet.add(CONFIG.START_COINS, 'starter');   // 舊存檔也會補發一次
  tickCoins();
  ach.check();
  if (loadStatus === 'recovered') ui.toast('舊存檔讀取失敗，已重新開始');

  /* 8. 主迴圈 */
  const renderer = createRenderer({ canvas, tile: CONFIG.TILE, assets, fx, reduced });
  bus.on('asset:loaded', ({ key }) => { if (key.startsWith('tile.') || key.startsWith('decor.')) renderer.invalidateGround(); });
  const loop = createLoop({
    update: (dt) => world.update(dt),
    render: () => {
      world.followCamera();
      renderer.draw({ map: world.map, entities: world.entities, player: world.player, camera, tint: clock.tint(), time: world.time, playerKey: `skin.${skins.current()}` });
    },
  });
  loop.start();

  /* 8.5 背景預先載入：地圖畫好之後，趁空閒把各畫面的背景、卡背、許願樹大圖先下載好，
     點右上角按鈕或進入畫面時就不用等圖片 */
  const preload = () => {
    for (const k of assets.keys()) if (/^(scene|card\.back|tree|fx|room|trophy|item|fish|ent|bg|ui|skin)\./.test(k)) assets.image(k);
  };
  if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 1500 }); else setTimeout(preload, 600);

  /* 9. 離開頁面前把進度寫進去 */
  const persist = () => { world.savePosition(); save.flush(); };
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

  game.view = view;
  window.__sfh = game;   // 開發用：在主控台輸入 __sfh 可以查看所有系統
}

try { boot(); }
catch (e) {
  console.error('[啟動失敗]', e);
  const app = document.getElementById('app');
  if (app) app.append(h('p', { class: 'warn', text: '網站啟動失敗，請重新整理。若持續發生，請看瀏覽器主控台的錯誤訊息。' }));
}
