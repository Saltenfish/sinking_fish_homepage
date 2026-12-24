/* 背包：物品／換裝／卡冊／圖鑑／成就 五個分頁。ui.show('bag', {tab: '換裝'}) 可以直接打開某一頁。
   物品與圖鑑是「左邊格子、右邊說明」：點一格，說明欄就換成那個東西。 */
import { h } from './dom.js';
import { avatarPane } from './avatarPane.js';
import { assetImg, itemSlot, cssUrl } from './icon.js';

const CAT_NAMES = { seed: '種子', crop: '作物', forage: '採集', fish: '漁獲', bug: '昆蟲', treasure: '寶物', dish: '料理', misc: '道具' };
const MIN_SLOTS = 36;      // 物品格至少畫這麼多格，空的也看得到格子

export function bagView(game, { tab = '物品' } = {}) {
  const { reg, inv, cards, ach, ui, wallet, assets, shop, cooking } = game;
  const content = h('div', { class: 'bag-content' });
  let leave = null;          // 離開目前分頁時要做的事
  const picked = { 物品: null, 圖鑑: null };

  /* 右邊的說明欄 */
  function details(item, { unknown = false, count = null, empty = '' } = {}) {
    if (!item) return h('div', { class: 'details' }, h('p', { class: 'muted', text: empty }));
    return h('div', { class: 'details' }, itemSlot(game, item, { unknown, big: true }),
      h('b', { class: 'details-name', text: unknown ? '？？？' : item.name }), h('span', { class: 'tag', text: CAT_NAMES[item.cat] || '' }),
      h('p', { text: unknown ? '還沒發現。繼續在鎮上逛逛吧。' : item.desc || '' }),
      count === null ? null : h('div', { class: 'kv' }, h('span', { text: '持有' }), h('b', { text: String(count) })),
      unknown || !item.sell ? null : h('div', { class: 'kv' }, h('span', { text: '賣價' }), h('b', { class: 'coin', text: String(item.sell) })),
      count && item.cat === 'dish' ? h('button', { class: 'btn go', type: 'button', text: '吃掉', onclick: () => { if (cooking.eat(item.id).ok) ui.toast('吃飽了，腳步變輕了'); select('物品'); } }) : null);
  }

  const tabs = {
    物品() {
      const all = Object.keys(CAT_NAMES).flatMap((cat) => inv.list().filter((e) => e.item.cat === cat));
      const cur = all.find((e) => e.item.id === picked.物品) || all[0] || null;
      const slots = all.map((e) => itemSlot(game, e.item, { count: e.count, on: e === cur, onclick: () => { picked.物品 = e.item.id; select('物品'); } }));
      while (slots.length < MIN_SLOTS) slots.push(itemSlot(game, null));
      return h('div', { class: 'split' }, h('div', { class: 'slots' }, slots), details(cur?.item, { count: cur?.count, empty: '包包是空的。到處走走看看吧。' }));
    },
    換裝() { const p = avatarPane(game); leave = p.stop; return p.el; },
    卡冊() {
      const owned = cards.ownedCount();
      const back = assets?.url(`card.back.${shop.back()}`);
      const grid = h('div', { class: 'album' }, reg.characters.map((c) => {
        const has = cards.has(c.id);
        if (!has) return h('div', { class: 'mini-card back', 'aria-label': '還沒召喚', style: back ? `background-image:${cssUrl(back)}` : '' });
        return h('button', { class: `mini-card r-${c.rarity || 'N'}`, type: 'button', onclick: () => ui.show('card', { id: c.id }) },
          h('span', { class: 'mini-art' }, c.image ? h('img', { src: c.image, alt: '', loading: 'lazy' }) : c.name.slice(0, 1)), h('span', { class: 'mini-name', text: c.name }));
      }));
      return h('div', null, progress('已召喚', owned, reg.characters.length), grid);
    },
    圖鑑() {
      const seen = reg.items.filter((it) => inv.seen(it.id)).length;
      const cur = reg.items.find((it) => it.id === picked.圖鑑) || reg.items.find((it) => inv.seen(it.id)) || reg.items[0];
      return h('div', null, progress('已發現', seen, reg.items.length), h('div', { class: 'split' },
        h('div', { class: 'slots' }, reg.items.map((it) => itemSlot(game, it, { unknown: !inv.seen(it.id), on: it === cur, onclick: () => { picked.圖鑑 = it.id; select('圖鑑'); } }))),
        details(cur, { unknown: !inv.seen(cur.id) })));
    },
    成就() {
      const list = ach.list();
      return h('div', null, progress('已解鎖', list.filter((a) => a.unlockedAt !== null).length, list.length),
        h('div', { class: 'cards2' }, list.map(({ achievement: a, unlockedAt }) => h('div', { class: `entry${unlockedAt === null ? ' locked' : ''}` },
          h('div', { class: 'slot' }, assetImg(game, unlockedAt === null ? 'trophy.medal' : 'trophy.cup', '', 'slot-img')),
          h('div', { class: 'entry-text' }, h('b', { text: a.name }), h('span', { text: a.desc || '' }))))));
    },
  };
  const names = Object.keys(tabs);
  const buttons = names.map((name) => h('button', { class: 'btn tab', type: 'button', text: name, onclick: () => select(name) }));
  function select(name) {
    leave?.(); leave = null;
    buttons.forEach((b, i) => { b.classList.toggle('on', names[i] === name); b.setAttribute('aria-pressed', String(names[i] === name)); });
    content.replaceChildren(tabs[name]());
  }
  select(names.includes(tab) ? tab : names[0]);
  return ui.panel({ onClose: () => leave?.(),
    onKey: (e) => { if (e.code === 'KeyE' || e.code === 'KeyB') { if (!e.repeat) ui.closeTop(); return true; } return false; },   // 再按一次 E 收起背包
    title: '背包', icon: 'bag', body: content, tabs: buttons, extra: h('span', { class: 'coins', text: String(wallet.coins()) }), cls: 'wide tall bag', scene: 'bag', board: true }).closed;
}

/* 一條進度：文字＋像素進度條 */
export function progress(label, n, total) {
  return h('div', { class: 'progress' }, h('span', { text: `${label} ${n} / ${total}` }), h('div', { class: 'bar' }, h('div', { style: `width:${total ? (n / total) * 100 : 0}%` })));
}
