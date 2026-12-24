/* 存檔選單：匯出、匯入、重置。匯入或重置成功後重新載入頁面，確保所有系統讀到新存檔。 */
import { h } from './dom.js';
import { credits } from '../data/credits.js';

export function menuView(game) {
  const { save, ui, storage } = game;
  save.flush();
  const out = h('textarea', { readOnly: true, rows: 4, value: save.exportCode(), 'aria-label': '存檔碼' });
  const inp = h('textarea', { rows: 4, placeholder: '把存檔碼貼在這裡', 'aria-label': '要匯入的存檔碼' });
  const msg = h('p', { class: 'note', role: 'status' });

  async function copy() {
    try { await navigator.clipboard.writeText(out.value); msg.textContent = '已複製存檔碼。'; }
    catch { out.focus(); out.select(); msg.textContent = '請手動複製上面的文字。'; }
  }
  async function doImport() {
    if (!inp.value.trim()) { msg.textContent = '請先貼上存檔碼。'; return; }
    const sure = await ui.choose('匯入會覆蓋目前的進度，確定嗎？', ['確定匯入', '取消']);
    if (sure !== 0) return;
    const r = save.importCode(inp.value);
    if (r.ok) location.reload(); else msg.textContent = `匯入失敗：${r.error}`;
  }
  async function doReset() {
    const sure = await ui.choose('確定要清除所有進度嗎？這個動作無法復原。', ['確定清除', '取消']);
    if (sure !== 0) return;
    save.reset();
    location.reload();
  }
  async function toggleFullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { msg.textContent = '這個瀏覽器不允許切換全螢幕。'; }
  }
  const btn = (text, fn) => h('button', { class: 'btn', type: 'button', text, onclick: fn });
  const section = (title, ...kids) => h('section', { class: 'sect' }, h('h4', { text: title }), kids);
  const key = (k, what) => h('div', { class: 'key-row' }, h('kbd', { text: k }), h('span', { text: what }));
  const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', text });
  const line = (k, v) => (v ? [h('dt', { text: k }), h('dd', { text: v })] : []);
  const source = (c) => h('article', { class: 'source' }, h('header', null, link(c.url, c.name), h('a', { class: 'tag', href: c.licenseUrl, target: '_blank', rel: 'noopener noreferrer', text: c.license })),
    h('dl', null, line('作者', c.by), line('用在', c.used), line('修改', c.changed)));
  const body = h('div', { class: 'menu' },
    storage.persistent ? null : h('p', { class: 'warn', text: '這個瀏覽器目前無法保存進度（可能是無痕模式）。關掉網頁後進度會消失，請用存檔碼備份。' }),
    section('操作', h('div', { class: 'keys kbd' }, key('WASD', '移動'), key('Shift', '潛行'), key('F', '互動'), key('E', '背包'), key('M', '地圖'), key('L', '目錄')),
      h('p', { class: 'tap', text: '左下搖桿移動，輕推是潛行；右下「互動」鍵，或直接點地圖上的東西。' }),
      document.documentElement.requestFullscreen ? h('div', { class: 'row' }, btn('切換全螢幕', toggleFullscreen)) : null),
    section('備份進度', h('p', { class: 'muted', text: '進度只存在這個瀏覽器。換裝置時，把下面的存檔碼複製過去。' }), out, h('div', { class: 'row' }, btn('複製存檔碼', copy))),
    section('讀取存檔碼', inp, h('div', { class: 'row' }, btn('匯入', doImport))),
    section('重新開始', h('div', { class: 'row' }, h('button', { class: 'btn no', type: 'button', text: '清除所有進度', onclick: doReset }))), msg,
    h('section', { class: 'sect sources' }, h('h4', { text: '素材來源' }), h('div', { class: 'source-list' }, credits.map(source)),
      h('p', { class: 'muted' }, '每一張圖的作者與授權：', link('https://github.com/Saltenfish/sinking_fish_homepage/blob/main/assets/CREDITS.md', '完整名單'), '。其他的圖是這個網站自己畫的。')));
  return ui.panel({ scene: 'menu', title: '選單', icon: 'gear', body, cls: 'wide', board: true }).closed;
}
