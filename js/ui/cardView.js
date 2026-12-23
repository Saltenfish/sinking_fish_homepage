/* 單張卡片：左邊是一張真的卡（可以翻面看卡背），右邊是簡介、標籤與連結。卡面圖在這裡才載入。 */
import { h, extLink } from './dom.js';
import { cssUrl } from './icon.js';
import { safeUrl } from '../core/util.js';

export function cardView(game, { id } = {}) {
  const c = game.reg.characterById.get(id);
  if (!c) return Promise.resolve();
  let flipped = false;

  const art = h('div', { class: 'card-art' }, h('span', { text: c.name.slice(0, 1) }));
  if (c.image) {
    const img = h('img', { alt: c.name, decoding: 'async' });
    img.addEventListener('load', () => art.replaceChildren(img));     // 載入成功才換上去，失敗就留著文字佔位
    img.src = c.image;
  }
  const rarity = c.rarity || 'N', stars = { N: 1, R: 2, SR: 3, SSR: 4 }[rarity] || 1;
  const url = safeUrl(c.url);
  const front = h('div', { class: 'card-side card-front' }, h('div', { class: 'card-top' }, h('span', { class: 'card-name', text: c.name })), art,
    h('div', { class: 'card-stars', 'aria-label': `稀有度 ${rarity}` }, '★'.repeat(stars)), h('div', { class: 'card-foot' }, h('span', { class: 'card-rarity', text: rarity }), h('span', { text: c.tagline || '' })));
  const backUrl = game.assets?.url(`card.back.${game.shop.back()}`);
  const back = h('div', { class: 'card-side card-back', style: backUrl ? `background-image:${cssUrl(backUrl)}` : '' });
  const face = h('div', { class: 'card-3d' }, front, back);
  const flip = () => { flipped = !flipped; face.classList.toggle('flipped', flipped); };
  face.addEventListener('click', flip);
  const body = h('div', { class: `cardview r-${rarity}` }, face,
    h('div', { class: 'card-info' }, h('b', { class: 'details-name', text: c.name }), h('p', { text: c.tagline || '（尚無簡介）' }),
      h('div', { class: 'tags' }, (c.tags || []).map((t) => h('span', { class: 'tag', text: t }))),
      h('div', { class: 'row' }, url ? extLink(url, '前往 Caveduck 聊天', 'btn go link') : null, h('button', { class: 'btn', type: 'button', text: '翻面', onclick: flip }))));

  return game.ui.panel({
    title: '角色卡', body, scene: 'card', cls: 'xl',
    onKey: (e) => { if (['KeyF', 'Space'].includes(e.code)) { if (!e.repeat) flip(); return true; } return false; },
  }).closed;
}
