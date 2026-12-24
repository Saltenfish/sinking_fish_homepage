/* 委託板：今天的三張委託單。規則在 systems/requests.js，內容在 data/requests.js */
import { h } from './dom.js';
import { itemSlot } from './icon.js';

export function requestsView(game) {
  const { requests, ui } = game;
  const box = h('div', { class: 'req-list' });
  function render() {
    const list = requests.list();
    box.replaceChildren(...list.map((q, i) => h('div', { class: `req c${i}${q.done ? ' done' : ''}` },
      h('b', { text: q.who }), h('p', { text: q.text }),
      h('div', { class: 'req-need' }, itemSlot(game, q.item, {}), h('span', { text: `${q.item.name}　${Math.min(q.have, 99)} / ${q.n}` })),
      h('div', { class: 'req-foot' }, h('span', { class: 'coin', text: String(q.coins) }),
        q.done ? h('span', { class: 'stamp', text: '完成' }) : h('button', { class: 'btn go', type: 'button', text: '交出去', disabled: q.have < q.n, onclick: () => {
          const r = requests.deliver(q.id);
          if (r.ok && r.all) ui.toast('今天的委託都完成了，收到額外謝禮');
          render();
        } })))));
  }
  render();
  return ui.panel({ title: '委託板', body: h('div', { class: 'req-wrap' }, box, h('p', { class: 'muted', text: '每天午夜換新的委託。三張都完成會多一份謝禮。' })), cls: 'wide', scene: 'camp', board: true }).closed;
}
