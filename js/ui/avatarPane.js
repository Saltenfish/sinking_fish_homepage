/* 換裝：背包裡的一頁。左邊是現在的樣子，中間選造型（‹ › 一個一個換），右邊選顏色，最下面是現成角色。
   造型和顏色都照「由上到下」排：頭髮 → 衣服 → 配件。選了立刻套用，地圖上的主角也一起換。
   圖是 systems/avatarArt.js 當場畫的，選項在 data/avatar.js */
import { h } from './dom.js';
import { cssUrl } from './icon.js';
import { avatarParts, avatarColors } from '../data/avatar.js';
import { creditOf } from '../data/credits.js';
import { renderFrame, VIEWS, FRAMES, CELL_W, CELL_H, SCALE } from '../systems/avatarArt.js';

const W = CELL_W * SCALE, H = CELL_H * SCALE;
const SPIN = ['down', 'left', 'up', 'right'];
const SHAPES = ['bangs', 'length', 'tie', 'top', 'bottom', 'extra'];
const COLORS = ['skin', 'eyes', 'hair', 'top', 'bottom', 'extra'];
const ONE_PIECE = ['dress', 'robe', 'overall'];      // 一整套的衣服，不分下身
const cycle = (n, len) => ((n % len) + len) % len;

/* 把自訂角色的整張行走圖登記成素材 skin.custom，地圖就畫得出來 */
export function putAvatar(game) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), look = game.skins.look();
  cv.width = W * FRAMES; cv.height = H * VIEWS.length;
  VIEWS.forEach((v, r) => { for (let f = 0; f < FRAMES; f++) { const a = renderFrame(look, v, f); g.putImageData(new ImageData(a.data, a.w, a.h), f * W, r * H); } });
  game.assets.put('skin.custom', cv, { frames: FRAMES, fps: 8, frameW: W, frameH: H });
}

/* 回傳 {el, stop}：離開這一頁時要呼叫 stop() 停掉走路的動畫 */
export function avatarPane(game) {
  const { skins, assets } = game;
  let step = 0, turn = 0;
  const isCustom = () => skins.current() === 'custom';
  const cv = h('canvas', { class: 'doll-cv', width: W, height: H, role: 'img', 'aria-label': '現在的樣子' });
  const name = h('b', { class: 'doll-name' });

  function preview() {
    const g = cv.getContext('2d'), img = assets.image(`skin.${skins.current()}`);
    g.clearRect(0, 0, W, H);
    if (img) g.drawImage(img, (step % FRAMES) * W, VIEWS.indexOf(SPIN[turn]) * H, W, H, 0, 0, W, H);
  }
  const wear = (part) => { skins.wear(part); update(); };
  const arrow = (dir, label, onclick) => h('button', { class: `doll-arrow ${dir < 0 ? 'prev' : 'next'}`, type: 'button', 'aria-label': label, onclick });

  /* 造型：每一列是「名稱　‹ 現在的 ›」 */
  function change(k, dir) {
    const look = skins.look(), opts = avatarParts[k].options, next = opts[cycle(opts.findIndex((o) => o.id === look[k]) + dir, opts.length)].id;
    wear({ ...(k === 'length' && ['bun', 'buns'].includes(look.tie) ? { tie: 'down' } : {}), [k]: next });       // 丸子頭看不出長度，換長度時先放下來
  }
  const shapes = SHAPES.map((k) => {
    const value = h('span', { class: 'doll-value', role: 'status' }), title = avatarParts[k].name;
    const prev = arrow(-1, `${title}：上一個`, () => change(k, -1)), next = arrow(1, `${title}：下一個`, () => change(k, 1));
    const el = h('div', { class: 'doll-row' }, h('span', { class: 'doll-label', text: title }), prev, value, next);
    return { el, update(look) {
      const off = k === 'bottom' && ONE_PIECE.includes(look.top);
      value.textContent = off ? '一整套' : avatarParts[k].options.find((o) => o.id === look[k]).name;
      prev.disabled = next.disabled = off; el.classList.toggle('off', off);
    } };
  });

  /* 顏色：每一列是一條色盤，最後一格是自己調 */
  const palettes = COLORS.map((k) => {
    const key = `${k}Color`, title = avatarColors[k].name.replace('顏色', '');
    const chips = avatarColors[k].swatches.map((c, i) => h('button', { class: 'tint', type: 'button', style: `--c:${c}`, 'aria-label': `${avatarColors[k].name} ${i + 1}`, onclick: () => wear({ [key]: c }) }));
    const pick = h('input', { type: 'color', 'aria-label': `${avatarColors[k].name}：自己調` });
    pick.addEventListener('change', () => wear({ [key]: pick.value }));
    const own = h('label', { class: 'tint any', title: '自己調顏色' }, pick);
    const el = h('div', { class: 'doll-row' }, h('span', { class: 'doll-label', text: title }), h('div', { class: 'tints' }, chips, own));
    return { el, update(look) {
      const cur = look[key], off = (k === 'bottom' && ONE_PIECE.includes(look.top)) || (k === 'extra' && look.extra === 'none');
      pick.value = cur;
      chips.forEach((b, i) => { const on = avatarColors[k].swatches[i] === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      own.classList.toggle('on', !avatarColors[k].swatches.includes(cur));
      el.classList.toggle('off', off);
    } };
  });

  /* 現成角色：第一格是自己的搭配，隨時可以換回來 */
  const mine = h('canvas', { width: W, height: H });
  const tile = (id, title, pic) => ({ id, title, el: h('button', { class: 'doll-tile', type: 'button', title, 'aria-label': title, onclick: () => { if (id === 'custom') wear({}); else { skins.set(id); update(); } } }, pic) });
  const tiles = [tile('custom', '我的搭配', mine), ...skins.list().map((s) => {
    const src = assets.url(`skin.${s.id}`), pic = h('span', { class: 'doll-pic' });
    if (src) pic.style.backgroundImage = cssUrl(src);
    return tile(s.id, s.name, pic);
  })];
  const src = creditOf('superpowers');
  const cite = h('span', { class: 'doll-cite' }, '原作者 ', h('a', { href: src.url, target: '_blank', rel: 'noopener noreferrer', title: src.name, text: src.by.replace(/（.*/, '') }), h('span', { class: 'doll-pack', text: `《${src.name}》` }), h('span', { class: 'doll-lic', text: src.license }));

  function update() {
    const look = skins.look(), cur = skins.current();
    name.textContent = tiles.find((t) => t.id === cur)?.title || '';
    shapes.forEach((r) => r.update(look)); palettes.forEach((r) => r.update(look));
    const f = renderFrame(look, 'down', 0, { shadow: false });
    mine.getContext('2d').putImageData(new ImageData(f.data, f.w, f.h), 0, 0);
    tiles.forEach((t) => { t.el.classList.toggle('on', t.id === cur); t.el.setAttribute('aria-pressed', String(t.id === cur)); });
    el.classList.toggle('preset', !isCustom());
    preview();
  }
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = () => wear(Object.fromEntries([...SHAPES.map((k) => [k, any(avatarParts[k].options).id]), ...COLORS.map((k) => [`${k}Color`, any(avatarColors[k].swatches)])]));
  const spin = (d) => { turn = cycle(turn + d, 4); preview(); };

  const el = h('div', { class: 'doll' },
    h('div', { class: 'doll-me' }, h('div', { class: 'doll-stage' }, arrow(-1, '往左轉', () => spin(-1)), cv, arrow(1, '往右轉', () => spin(1))), name, h('button', { class: 'btn', type: 'button', text: '隨機搭配', onclick: shuffle })),
    h('div', { class: 'doll-shapes' }, shapes.map((r) => r.el)),
    h('div', { class: 'doll-colors' }, palettes.map((r) => r.el)),
    h('div', { class: 'doll-ready' }, h('div', { class: 'doll-title' }, h('b', { text: '現成角色' }), cite), h('div', { class: 'doll-tiles' }, tiles.map((t) => t.el))));
  const timer = setInterval(() => { step++; preview(); }, 170);
  update();
  return { el, stop: () => clearInterval(timer) };
}
