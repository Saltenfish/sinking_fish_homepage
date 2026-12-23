/* 小圖示：有素材就回傳 <img>，沒有就回傳 null（呼叫端只顯示文字）。 */
import { h } from './dom.js';

export function assetImg(game, key, alt = '', cls = 'icon') {
  const url = game.assets?.url(key);
  if (!url) return null;
  const img = h('img', { class: cls, alt, decoding: 'async', loading: 'lazy' });
  img.addEventListener('error', () => img.remove());   // 圖檔壞掉就拿掉，不留破圖
  img.src = url;
  return img;
}
/* 給 CSS 變數用的 url()：一定要轉成絕對網址。CSS 變數裡的相對路徑會以 css 檔的位置為基準，而不是網頁 */
export const cssUrl = (url) => `url("${new URL(url, document.baseURI).href}")`;

/* 一格物品：圖示＋右下角數量。props 給按鈕用（onclick、class…），沒有 onclick 就是不能點的格子 */
export function itemSlot(game, item, { count = null, on = false, unknown = false, onclick = null, big = false } = {}) {
  const cls = `slot${on ? ' on' : ''}${unknown ? ' unknown' : ''}${big ? ' big' : ''}`;
  const kids = item ? [assetImg(game, `item.${item.id}`, '', 'slot-img'), count === null ? null : h('span', { class: 'slot-n', text: String(count) })] : [];
  if (!onclick) return h('div', { class: cls }, kids);
  return h('button', { class: cls, type: 'button', title: unknown ? '？？？' : item.name, 'aria-label': unknown ? '還沒發現' : item.name, 'aria-pressed': String(on), onclick }, kids);
}

export const itemIcon = (game, id) => assetImg(game, `item.${id}`);
