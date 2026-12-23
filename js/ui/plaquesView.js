/* 許願樹畫面：人就站在樹前面。樹佔滿整個畫面，枝葉伸到畫面外，許願牌用繩子垂掛在枝條上。
   ・一陣一陣的風從左邊吹過來：牌子依位置先後被吹歪、再慢慢盪回來，同時有幾片葉子飄過去（動畫都在 css/ui.css）
   ・每個網站一塊木頭繪馬（data/sites.js），點一下，那塊牌拿到眼前來看說明與連結；點旁邊放回去
   ・訪客自己的願望是直式紙籤，只存在自己的瀏覽器
   ・電腦與手機橫拿用寬的樹，手機直拿用高的樹；掛點位置在 systems/treeLayout.js */
import { h, extLink } from './dom.js';
import { safeUrl } from '../core/util.js';
import { TREE_LAYOUTS, plaqueSpot } from '../systems/treeLayout.js';

const MAX_WISHES = 10, MAX_LEN = 30;
const WIND_S = 7;        // 一陣風的週期（秒），跟 css 的 --wind 一致
const pct = (v, total) => `${(v / total * 100).toFixed(3)}%`;

export function plaquesView(game) {
  const { reg, save, ui, assets, bus } = game;
  const tree = h('img', { class: 'tree-img', alt: '', decoding: 'async', draggable: false });
  const layer = h('div', { class: 'tree-hang' });
  const stage = h('div', { class: 'tree-stage' }, tree, layer);
  const held = h('div', { class: 'held', hidden: true, onclick: (e) => { if (e.target === held) putBack(); } });   // 拿在眼前的牌
  const input = h('input', { type: 'text', maxLength: MAX_LEN, placeholder: '寫下願望，掛到樹上…', 'aria-label': '願望' });
  let L = null;

  /* 一塊垂掛的牌：上半是繩子，下半是牌子；整組以綁點為軸擺動。kind：site 繪馬／wish 紙籤（不顯示文字，點開才看得到） */
  function hang(i, kind, text, onPick) {
    const spot = plaqueSpot(i, L, kind);
    const total = spot.len + spot.h, site = kind === 'site';
    const wrap = h('div', { class: `hang k${i % 4} ${kind}` },
      h('div', { class: 'hang-string', style: `flex-basis:${pct(spot.len, total)}` }),
      h('button', { class: `plaque ${kind}`, type: 'button', text: site ? text : '', title: text, 'aria-label': site ? text : `願望：${text}`, onclick: onPick }));
    Object.assign(wrap.style, { left: pct(spot.x - spot.w / 2, L.w), top: pct(spot.y, L.h), width: pct(spot.w, L.w), height: pct(total, L.h) });
    wrap.style.setProperty('--gust', `${(-WIND_S + (spot.x / L.w) * 1.3 + (i * 37 % 10) / 30).toFixed(2)}s`);      // 風從左到右：越右邊越晚被吹到
    wrap.style.setProperty('--amp', `${((site ? 3.6 : 7) * (0.85 + (i * 53 % 10) / 30)).toFixed(1)}deg`);             // 紙籤輕，擺得比木牌大
    return wrap;
  }

  function hold(i, ...kids) {
    held.replaceChildren(h('div', { class: `held-card k${i % 4}`, role: 'status' }, h('i', { class: 'held-rope' }), h('i', { class: 'held-bow' }), kids, h('button', { class: 'btn', type: 'button', text: '放回樹上', onclick: putBack })));
    held.hidden = false;
  }
  function putBack() { held.hidden = true; held.replaceChildren(); }
  function showSite(s, i) {
    const url = safeUrl(s.url);
    hold(i, h('b', { text: s.name }), h('p', { text: s.desc || '' }), url ? extLink(url, '前往這個網站', 'btn go link') : null);
  }
  function showWish(j, i) {
    hold(i, h('b', { text: '我的願望' }), h('p', { text: save.data.wishes[j] }),
      h('button', { class: 'btn no', type: 'button', text: '取下這塊牌', onclick: () => { save.data.wishes.splice(j, 1); save.commit(); putBack(); render(); } }));
  }
  function render() {
    const nodes = reg.sites.map((s, i) => hang(i, 'site', s.name, () => showSite(s, i)));
    save.data.wishes.forEach((w, j) => { const i = reg.sites.length + j; nodes.push(hang(i, 'wish', w, () => showWish(j, i))); });
    layer.replaceChildren(...nodes);
  }
  function add() {
    const text = input.value.trim().slice(0, MAX_LEN);
    if (!text) return;
    if (save.data.wishes.length >= MAX_WISHES) { ui.toast('樹枝掛滿了，先取下一塊吧'); return; }
    save.data.wishes.push(text); save.commit();
    input.value = ''; render();
    ui.toast('掛上去了');
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } });

  /* 依畫面方向換樹；打字時手機鍵盤會讓畫面變矮，那時候不換 */
  function layout() {
    if (document.activeElement === input && L) return;
    const next = window.innerHeight > window.innerWidth ? TREE_LAYOUTS.tall : TREE_LAYOUTS.wide;
    if (next === L) return;
    L = next;
    const { x, top, bottom } = L.bleed;
    tree.src = assets?.url(`tree.${L.id}`) || '';
    Object.assign(tree.style, { left: pct(-x, L.w), top: pct(-top, L.h), width: pct(L.w + x * 2, L.w), height: pct(L.h + top + bottom, L.h) });
    stage.style.setProperty('--cols', String(L.w / 2));      // 樹的圖一個像素＝座標 2 單位
    stage.style.setProperty('--ratio', String(L.w / L.h));
    stage.dataset.tree = L.id;
    render();
  }
  layout();
  const off = bus?.on?.('view:resize', layout);

  /* 跟著風飄過去的葉子 */
  const leaves = h('div', { class: 'wind-leaves', 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, i) => h('i', { style: `--y:${8 + (i * 29 % 62)}%;--d:${(i * 0.23 - WIND_S).toFixed(2)}s;--fall:${12 + (i * 17 % 22)}vh;--leaf:${i % 4}` })));
  const body = h('div', { class: 'tree' }, stage, leaves, h('div', { class: 'tree-bar' }, input, h('button', { class: 'btn go', type: 'button', text: '掛上去', onclick: add })), held);
  return ui.panel({ title: '許願樹', body, cls: 'full', scene: 'tree', onClose: () => off?.(),
    onKey: (e) => { if (e.code === 'Escape' && !held.hidden) { putBack(); return true; } return false; } }).closed;
}
