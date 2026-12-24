/* 許願樹畫面：人就站在樹前面。樹佔滿整個畫面，枝葉伸到畫面外，許願牌用繩子從樹冠垂下來。
   ・一陣一陣的風從左邊吹過來：牌子依位置先後被吹歪、再慢慢盪回來，同時有幾片葉子飄過去（動畫都在 css/ui.css）
   ・每個網站一塊木頭繪馬（data/sites.js），點一下，那塊牌拿到眼前來看說明與連結；點旁邊放回去
   ・訪客的願望是直式紙籤，大家都看得到（systems/wishBoard.js；data/backend.js 沒填網址時只存在自己的瀏覽器）
   ・電腦與手機橫拿用寬的樹，手機直拿用高的樹；掛點位置在 systems/treeLayout.js */
import { h, extLink } from './dom.js';
import { safeUrl } from '../core/util.js';
import { TREE_LAYOUTS, plaqueSpot } from '../systems/treeLayout.js';

const MAX_LEN = 100;
const WHY = { empty: '', link: '願望裡不能放網址喔', have: '一個人掛一張喔，先取下原本的吧', limit: '今天這裡掛很多張了，明天再來吧', net: '現在連不上許願樹，等一下再試試' };
const ago = (at) => { const d = Math.floor((Date.now() - at) / 86400000); return !at ? '' : d <= 0 ? '今天掛的' : d < 30 ? `${d} 天前掛的` : new Date(at).toLocaleDateString('zh-TW'); };
const WIND_S = 7;        // 一陣風的週期（秒），跟 css 的 --wind 一致
const pct = (v, total) => `${(v / total * 100).toFixed(3)}%`;

export function plaquesView(game) {
  const { reg, save, ui, assets, bus, board } = game;
  let page = 0, closed = false;
  const tree = h('img', { class: 'tree-img', alt: '', decoding: 'async', draggable: false });
  const layer = h('div', { class: 'tree-hang' });
  const stage = h('div', { class: 'tree-stage' }, tree, layer);
  const held = h('div', { class: 'held', hidden: true, onclick: (e) => { if (e.target === held) putBack(); } });   // 拿在眼前的牌
  const input = h('textarea', { rows: 1, maxLength: MAX_LEN, enterKeyHint: 'send', placeholder: board.enabled ? '寫下願望，大家都看得到…' : '寫下願望，掛到樹上…', 'aria-label': '願望' });
  const count = h('span', { class: 'tree-count', 'aria-hidden': 'true' });
  let L = null;

  /* 一塊垂掛的牌：上半是繩子，下半是牌子；整組以綁點為軸擺動。kind：site 繪馬／wish 紙籤（不顯示文字，點開才看得到） */
  function hang(i, kind, text, onPick, color = i % 4) {
    const spot = plaqueSpot(i, L, kind);
    const total = spot.len + spot.h, site = kind === 'site';
    const wrap = h('div', { class: `hang k${color} ${kind}` },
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
  /* 樹上的願望：大家的（新的在前）＋只存在這個瀏覽器的 */
  const wishes = () => [...save.data.wishes.map((text, j) => ({ text, local: j, color: j % 4 })), ...board.list()];
  function showWish(w, i) {
    const own = w.local !== undefined || board.isMine(w.id);
    const take = h('button', { class: 'btn no', type: 'button', text: '取下這張', onclick: async () => {
      if (w.local !== undefined) { save.data.wishes.splice(w.local, 1); save.commit(); }
      else { take.disabled = true; const r = await board.remove(w.id); if (!r.ok) { ui.toast(WHY.net); take.disabled = false; return; } }
      putBack(); render();
    } });
    const note = w.local !== undefined ? (board.enabled ? '只有你看得到' : '') : ago(w.at);
    hold(w.color ?? i % 4, h('b', { text: own ? '我的願望' : '有人許的願' }), h('p', { class: `held-wish${[...w.text].length > 40 ? ' long' : ''}`, text: w.text }), note ? h('span', { class: 'held-note', text: note }) : null, own ? take : null);
  }
  const more = h('button', { class: 'btn tree-more', type: 'button', hidden: true, text: '看其他願望', onclick: () => { page++; render(); } });
  function render() {
    const all = wishes(), room = L.anchors.length - reg.sites.length, pages = Math.max(1, Math.ceil(all.length / room));
    page %= pages; more.hidden = pages < 2;
    const nodes = reg.sites.map((s, i) => hang(i, 'site', s.name, () => showSite(s, i)));
    all.slice(page * room, (page + 1) * room).forEach((w, j) => { const i = reg.sites.length + j; nodes.push(hang(i, 'wish', w.text, () => showWish(w, i), w.color ?? i % 4)); });
    layer.replaceChildren(...nodes);
    bar();
  }
  /* 一個裝置一張：已經掛了就把輸入列換成「看我的願望」 */
  const canAdd = () => (board.enabled ? board.left() > 0 : save.data.wishes.length === 0);
  const own = h('button', { class: 'btn go', type: 'button', text: '看我的願望', onclick: () => { const i = wishes().findIndex((w) => (board.enabled ? board.isMine(w.id) : w.local !== undefined)); if (i >= 0) showWish(wishes()[i], reg.sites.length + i); } });
  function bar() { const ok = canAdd(); input.hidden = send.hidden = count.hidden = !ok; own.hidden = ok; }
  /* 輸入框跟著內容長高，最多三行 */
  function grow() {
    input.style.height = 'auto'; input.style.height = `${input.scrollHeight + input.offsetHeight - input.clientHeight}px`;
    const n = [...input.value].length; count.textContent = n ? `${n}/${MAX_LEN}` : '';
  }
  input.addEventListener('input', grow);
  let sending = false;
  async function add() {
    const text = input.value.trim().slice(0, MAX_LEN);
    if (!text || sending) return;
    if (board.enabled) {
      sending = true; send.disabled = true;
      const r = await board.add(text);
      sending = false; send.disabled = false;
      if (!r.ok) { if (WHY[r.reason]) ui.toast(WHY[r.reason]); return; }
    } else {
      if (!canAdd()) { ui.toast(WHY.have); return; }
      save.data.wishes.push(text); save.commit();
    }
    input.value = ''; grow(); input.blur(); page = 0;
    if (closed) return;
    render(); ui.toast('掛上去了');
  }
  const send = h('button', { class: 'btn go', type: 'button', text: '掛上去', onclick: add });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } });

  /* 依畫面方向換樹（打字時鍵盤蓋上來，ui.js 會維持原本的方向，不會換） */
  function layout() {
    const next = document.documentElement.classList.contains('vp-portrait') ? TREE_LAYOUTS.tall : TREE_LAYOUTS.wide;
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
  if (board.enabled) board.load().then(() => { if (!closed) render(); }).catch((e) => { console.warn('[許願樹] 讀不到大家的願望：', e.message); if (!closed) ui.toast('現在讀不到大家的願望'); });

  /* 跟著風飄過去的葉子 */
  const leaves = h('div', { class: 'wind-leaves', 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, i) => h('i', { style: `--y:${8 + (i * 29 % 62)}%;--d:${(i * 0.23 - WIND_S).toFixed(2)}s;--fall:${12 + (i * 17 % 22)}vh;--leaf:${i % 4}` })));
  const body = h('div', { class: 'tree' }, stage, leaves, more, h('div', { class: 'tree-bar' }, input, count, send, own), held);
  return ui.panel({ title: '許願樹', body, cls: 'full', scene: 'tree', onClose: () => { closed = true; off?.(); },
    onKey: (e) => { if (e.code === 'Escape' && !held.hidden) { putBack(); return true; } return false; } }).closed;
}
