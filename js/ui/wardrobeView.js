/* 衣櫃：自己搭配髮型、衣服、配件和顏色，或換成現成角色。
   圖是 systems/avatarArt.js 當場畫的，選了立刻套用，地圖上的主角也一起換。選項在 data/avatar.js */
import { h } from './dom.js';
import { cssUrl } from './icon.js';
import { avatarParts, avatarColors } from '../data/avatar.js';
import { renderFrame, VIEWS, FRAMES, CELL_W, CELL_H, SCALE } from '../systems/avatarArt.js';

const W = CELL_W * SCALE, H = CELL_H * SCALE;
const TABS = [
  { id: 'hair', name: '髮型', parts: ['bangs', 'length', 'tie'], colors: ['hair', 'skin', 'eyes'] },
  { id: 'cloth', name: '衣服', parts: ['top', 'bottom'], colors: ['top', 'bottom'] },
  { id: 'extra', name: '配件', parts: ['extra'], colors: ['extra'] },
  { id: 'preset', name: '現成角色', parts: [], colors: [] },
];
function paint(cv, look, view, f, opt) {
  const r = renderFrame(look, view, f, opt);
  cv.getContext('2d').putImageData(new ImageData(r.data, r.w, r.h), 0, 0);
}
/* 把自訂角色的整張行走圖登記成素材 skin.custom，地圖就畫得出來 */
export function putAvatar(game) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), look = game.skins.look();
  cv.width = W * FRAMES; cv.height = H * VIEWS.length;
  VIEWS.forEach((v, r) => { for (let f = 0; f < FRAMES; f++) { const a = renderFrame(look, v, f); g.putImageData(new ImageData(a.data, a.w, a.h), f * W, r * H); } });
  game.assets.put('skin.custom', cv, { frames: FRAMES, fps: 8, frameW: W, frameH: H });
}

export function wardrobeView(game) {
  const { skins, assets, ui } = game;
  let tab = skins.current() === 'custom' || !game.save.data.settings.look ? 'hair' : 'preset', step = 0, turn = 0;
  const SPIN = ['down', 'left', 'up', 'right'];
  const cv = h('canvas', { class: 'ward-cv', width: W, height: H });
  const name = h('b', { text: '' });
  const options = h('div', { class: 'ward-opts' });
  const isCustom = () => skins.current() === 'custom';

  function preview() {
    const g = cv.getContext('2d'), view = SPIN[turn];
    g.clearRect(0, 0, W, H);
    const img = assets.image(`skin.${skins.current()}`);
    if (img) g.drawImage(img, (step % FRAMES) * W, VIEWS.indexOf(view) * H, W, H, 0, 0, W, H);
    name.textContent = isCustom() ? '我的搭配' : skins.list().find((s) => s.id === skins.current())?.name || '';
  }
  const timer = setInterval(() => { step++; preview(); }, 170);
  const wear = (part) => { skins.wear(part); render(); };

  function render() {
    const T = TABS.find((t) => t.id === tab), look = skins.look();
    for (const t of TABS) tabs[t.id].classList.toggle('on', t.id === tab);
    const kids = [];
    for (const k of T.parts) {
      const off = k === 'bottom' && ['dress', 'robe', 'overall'].includes(look.top) && isCustom();
      kids.push(h('h4', { text: avatarParts[k].name + (off ? '（這件上衣是一整套，不分下身）' : '') }));
      kids.push(h('div', { class: `ward-row${off ? ' off' : ''}` }, avatarParts[k].options.map((o) => {
        const c = h('canvas', { width: W, height: H }), on = isCustom() && look[k] === o.id;
        const extra = k === 'length' ? { tie: look.tie === 'bun' || look.tie === 'buns' ? 'down' : look.tie } : {};       // 丸子頭看不出長度，選長度時先放下來
        paint(c, { ...look, ...extra, [k]: o.id }, k === 'tie' && o.id === 'pony' ? 'left' : 'down', 0, { shadow: false });
        return h('button', { class: `ward-opt${on ? ' on' : ''}`, type: 'button', 'aria-pressed': String(on), disabled: off, onclick: () => wear({ ...extra, [k]: o.id }) }, c, h('span', { text: o.name }));
      })));
    }
    for (const k of T.colors) {
      const key = `${k}Color`, cur = look[key];
      const pick = h('input', { type: 'color', value: cur, 'aria-label': `${avatarColors[k].name}：自己調` });
      pick.addEventListener('change', () => wear({ [key]: pick.value }));
      kids.push(h('h4', { text: avatarColors[k].name }), h('div', { class: 'ward-colors' },
        avatarColors[k].swatches.map((c, i) => h('button', { class: `swatch${isCustom() && c === cur ? ' on' : ''}`, type: 'button', style: `--c:${c}`, 'aria-label': `${avatarColors[k].name} ${i + 1}`, 'aria-pressed': String(c === cur), onclick: () => wear({ [key]: c }) })),
        h('label', { class: 'swatch any', title: '自己調顏色' }, pick)));
    }
    if (tab === 'preset') {
      kids.push(h('div', { class: 'ward-row' }, skins.list().map((s) => {
        const on = s.id === skins.current(), src = assets.url(`skin.${s.id}`), pic = h('span', { class: 'ward-pre' });
        if (src) pic.style.backgroundImage = cssUrl(src);
        return h('button', { class: `ward-opt${on ? ' on' : ''}`, type: 'button', 'aria-pressed': String(on), onclick: () => { skins.set(s.id); render(); } }, pic, h('span', { text: s.name }));
      })));
    }
    options.replaceChildren(...kids);
    preview();
  }
  const any = (a) => a[Math.floor(Math.random() * a.length)];
  function shuffle() {
    const part = {};
    for (const k of Object.keys(avatarParts)) part[k] = any(avatarParts[k].options).id;
    for (const k of Object.keys(avatarColors)) part[`${k}Color`] = any(avatarColors[k].swatches);
    if (tab === 'preset') tab = 'hair';
    wear(part);
  }
  const tabs = Object.fromEntries(TABS.map((t) => [t.id, h('button', { class: 'btn tab', type: 'button', text: t.name, onclick: () => { tab = t.id; render(); options.scrollTop = 0; } })]));
  const body = h('div', { class: 'ward' },
    h('div', { class: 'ward-me' }, h('div', { class: 'ward-stage' }, cv), name,
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', text: '轉身', onclick: () => { turn = (turn + 1) % 4; preview(); } }), h('button', { class: 'btn', type: 'button', text: '隨機', onclick: shuffle }))),
    options);
  render();
  return ui.panel({ title: '衣櫃', body, tabs: TABS.map((t) => tabs[t.id]), cls: 'wide tall wardrobe', scene: 'menu', board: true, onClose: () => clearInterval(timer) }).closed;
}
