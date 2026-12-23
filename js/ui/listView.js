/* 快速目錄：不想逛地圖的人可以直接在這裡找到所有連結。 */
import { h } from './dom.js';
import { assetImg } from './icon.js';
import { safeUrl } from '../core/util.js';

const LEAF = ['pink', 'teal', 'purple', 'gold'];      // 跟許願樹的葉子同色

export function listView(game) {
  const { reg, cards, ui } = game;
  /* 一張連結牌：左邊小圖、中間名字與說明、右邊箭頭。網址不合法就只顯示文字 */
  const entry = (thumb, name, url, note, cls = '') => {
    const u = safeUrl(url);
    const kids = [thumb, h('span', { class: 'entry-text' }, h('b', { text: name }), h('span', { text: note })), u ? h('span', { class: 'arrow', text: '▶' }) : null];
    return u ? h('a', { class: `entry link ${cls}`, href: u, target: '_blank', rel: 'noopener noreferrer' }, kids) : h('div', { class: `entry ${cls}` }, kids);
  };
  const body = h('div', null,
    h('h4', { text: `網站　${reg.sites.length}` }),
    h('div', { class: 'cards2' }, reg.sites.map((s, i) => entry(h('span', { class: 'slot' }, assetImg(game, `item.leaf_${LEAF[i % LEAF.length]}`, '', 'slot-img')), s.name, s.url, s.desc || ''))),
    h('h4', { text: `角色　${reg.characters.length}` }),
    h('div', { class: 'cards2' }, reg.characters.map((c) => entry(
      h('span', { class: `chip-card r-${c.rarity || 'N'}` }, c.image ? h('img', { src: c.image, alt: '', loading: 'lazy' }) : c.name.slice(0, 1)),
      c.name, c.url, [cards.has(c.id) ? '已召喚' : '', c.tagline || ''].filter(Boolean).join('・')))));
  return ui.panel({ scene: 'list', title: '快速目錄', icon: 'list', body, cls: 'wide tall', board: true }).closed;
}
