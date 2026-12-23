/* 供奉：用收集品換卡背花色，並選擇要用哪一種卡背。 */
import { h } from './dom.js';
import { itemSlot, cssUrl } from './icon.js';

export function offeringsView(game) {
  const { reg, inv, shop, ui, assets } = game;
  const box = h('div');
  const backImg = (id) => { const u = assets?.url(`card.back.${id}`); return u ? `background-image:${cssUrl(u)}` : ''; };
  function render() {
    const cur = shop.back();
    const mine = [{ id: 'default', name: '預設' }, ...reg.offerings.filter((o) => o.cardBack).map((o) => ({ id: o.cardBack, name: o.name, offering: o }))];
    const have = new Set(shop.backs().map((b) => b.id));
    const state = new Map(shop.list().map((x) => [x.offering.id, x]));
    box.replaceChildren(h('p', { class: 'muted', text: '把收集到的東西獻給祭壇，換取不同花色的卡背。' }), h('div', { class: 'backs' }, mine.map((b) => {
      const o = b.offering, owned = have.has(b.id), can = o && state.get(o.id)?.affordable;
      return h('div', { class: `back-card${b.id === cur ? ' on' : ''}${owned ? '' : ' locked'}` },
        h('div', { class: 'mini-card back', style: backImg(b.id) }), h('b', { text: b.name }),
        owned ? h('p', { class: 'muted', text: o?.desc || '一開始就有的卡背。' })
          : h('div', { class: 'cost' }, Object.keys(o.cost).map((k) => h('div', { class: `cost-item${inv.count(k) >= o.cost[k] ? ' ok' : ''}`, title: reg.itemById.get(k).name },
            itemSlot(game, reg.itemById.get(k)), h('span', { text: `${inv.count(k)}/${o.cost[k]}` }), h('small', { text: reg.itemById.get(k).name })))),
        owned ? h('button', { class: `btn${b.id === cur ? ' on' : ''}`, type: 'button', text: b.id === cur ? '使用中' : '換上', 'aria-pressed': String(b.id === cur), onclick: () => { shop.setBack(b.id); render(); } })
          : h('button', { class: 'btn go', type: 'button', disabled: !can, text: can ? '供奉' : '材料不足', onclick: () => { const r = shop.buy(o.id); if (r.ok) ui.toast(`換到了：${o.name}`); render(); } }));
    })));
  }
  render();
  return ui.panel({ scene: 'offerings', title: '供奉石', body: box, cls: 'wide', board: true }).closed;
}
