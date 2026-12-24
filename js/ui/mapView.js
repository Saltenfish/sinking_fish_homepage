/* 傳送地圖：把真正的地面圖縮小畫成一張地圖，點地點直接傳送。 */
import { h } from './dom.js';

const PX = 12;            // 地圖上一格畫多大（實際顯示大小由 CSS 決定）
const LAND = new Set(['hut', 'market', 'casino', 'tree', 'altar', 'bridge', 'bridge2', 'dock', 'tank', 'parasol', 'fire']);   // 也畫進地圖的大型物件

export function mapView(game) {
  const { world, progress, ui } = game;
  const map = world.map;
  if (!map) return Promise.resolve();
  const places = world.landmarks.filter((l) => !l.secret || progress.flag(l.secret));

  const cv = h('canvas', { width: map.w * PX, height: map.h * PX, 'aria-hidden': 'true' });
  const repaint = () => paint(cv.getContext('2d'));
  repaint();
  const off = game.bus.on('asset:loaded', repaint);     // 還沒下載好的圖，好了再補畫

  /* 地面圖 → 佈景 → 房子與大樹；秘密入口以南在找到之前看起來是樹林 */
  function paint(g) {
    const { assets } = game;
    g.imageSmoothingQuality = 'high';
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) { g.fillStyle = map.tile(x, y).color || '#000'; g.fillRect(x * PX, y * PX, PX, PX); }
    const put = (key, x, y, w, hh) => { const img = assets?.image(key); if (img) g.drawImage(img, x * PX, y * PX, w * PX, hh * PX); };
    for (const d of map.decor) put(d.sprite, d.x, d.y, d.w, d.h);
    for (const e of [...world.entities].filter((e) => LAND.has(e.type === 'deco' ? e.id : e.type) || /tree|pine|cliff/.test(e.sprite?.() || '')).sort((a, b) => a.y + a.h - b.y - b.h)) {
      const a = e.art || { x: 0, y: 0, w: e.w, h: e.h };
      put(e.sprite ? e.sprite() : `ent.${e.type}`, e.x + a.x, e.y + a.y, a.w, a.h);
    }
    const reed = map.decor.length && [...Array(map.h).keys()].find((y) => map.char(map.w - 3, y) === 'r');
    const tree = assets?.image('ent.tree1'), dark = assets?.image('ent.tree2');
    if (reed && tree && dark && !progress.flag('fishFound')) {
      for (let r = 0; r * 0.8 + reed + 1 < 32; r++) for (let c = 0; c < 11; c++) g.drawImage((r * 3 + c) % 4 ? tree : dark, (35.2 + c * 1.45 + (r % 2) * 0.7 + ((r * 7 + c * 5) % 4) * 0.16) * PX, (reed - 2.6 + r * 0.8 + ((r * 5 + c * 3) % 5) * 0.12) * PX, 3 * PX, 4 * PX);
    }
  }

  let panel = null;
  const go = (l) => { if (world.teleport(l.x, l.y)) panel.close(); else ui.toast('現在去不了那裡'); };
  const at = (x, y) => `left:${(x / map.w) * 100}%;top:${(y / map.h) * 100}%`;
  const body = h('div', { class: 'mapview' },
    h('div', { class: 'minimap', style: `--mw:${map.w};--mh:${map.h}` }, cv,
      places.map((l, i) => h('button', { class: 'pin', type: 'button', style: at(l.x, l.y), title: l.name, 'aria-label': l.name, text: String(i + 1), onclick: () => go(l) })),
      h('span', { class: 'you', style: at(world.player.x, world.player.y), title: '你在這裡' })),
    h('div', { class: 'places' }, places.map((l, i) => h('button', { class: 'btn', type: 'button', onclick: () => go(l) }, h('span', { class: 'num', text: String(i + 1) }), l.name))));
  panel = ui.panel({ scene: 'map', onClose: () => off?.(),
    title: '地圖', icon: 'map', body, cls: 'wide', board: true,
    onKey: (e) => {
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (m && places[Number(m[1]) - 1]) { go(places[Number(m[1]) - 1]); return true; }
      if (e.code === 'KeyM') { if (!e.repeat) panel.close(); return true; }
      return false;
    },
  });
  return panel.closed;
}
