/* 營地大鍋：食譜清單（跟商店同一種橫列），下面是做好的料理，可以吃掉。規則在 systems/cooking.js */
import { h } from './dom.js';
import { itemSlot, assetImg } from './icon.js';

const WHY = { short: '材料不夠', full: '帶不下了', none: '沒有這道料理了' };
export function cookView(game) {
  const { cooking, inv, ui, reg } = game;
  const box = h('div', { class: 'shop-list' });
  const mins = () => Math.ceil(cooking.mealLeft() / 60000);
  function render() {
    const rows = cooking.list().map(({ recipe, dish, known, cost, can }) => h('div', { class: 'shop-row' }, itemSlot(game, dish, { unknown: !known, count: inv.count(dish.id) || null }),
      h('div', { class: 'shop-info open' }, h('b', null, dish.name, h('span', { class: 'shop-price coin', text: String(dish.sell) })),
        h('span', { class: 'note cost' }, cost.map((c) => h('span', { class: c.have >= c.n ? 'ok' : 'no' }, c.id === 'any_fish' ? assetImg(game, 'item.fish_small') : assetImg(game, `item.${c.id}`), `${c.name} ${Math.min(c.have, 99)}/${c.n}`)))),
      h('div', { class: 'row' },
        inv.count(dish.id) ? h('button', { class: 'btn', type: 'button', text: '吃', onclick: () => { const r = cooking.eat(dish.id); ui.toast(r.ok ? '吃飽了，腳步變輕了' : WHY[r.reason]); render(); } }) : null,
        h('button', { class: 'btn go', type: 'button', text: '煮', disabled: !can, onclick: () => { const r = cooking.cook(recipe.id); if (!r.ok) ui.toast(WHY[r.reason] || '現在不行'); render(); } }))));
    const left = mins();
    box.replaceChildren(h('p', { class: 'muted', text: left > 0 ? `吃飽了：走路變快，還有 ${left} 分鐘。` : '煮好的料理可以賣掉，也可以吃掉，走路會變快五分鐘。' }), ...rows);
  }
  render();
  return ui.panel({ title: '營地大鍋', body: h('div', { class: 'shop' }, box), extra: h('span', { class: 'muted cook-count', text: `料理 ${reg.recipes.filter((r) => inv.seen(r.dish)).length} / ${reg.recipes.length}` }), cls: 'wide tall', scene: 'camp', board: true }).closed;
}
