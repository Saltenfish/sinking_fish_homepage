/* 存檔選單：匯出、匯入、重置。匯入或重置成功後重新載入頁面，確保所有系統讀到新存檔。 */
import { h } from './dom.js';
import { cssUrl } from './icon.js';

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
  /* 換角色：每一格是行走圖的「面向下」第一格 */
  const { skins, assets } = game;
  const skinGrid = h('div', { class: 'skins' });
  function drawSkins() {
    skinGrid.replaceChildren(...skins.list().map((s) => {
      const m = assets?.meta(`skin.${s.id}`), on = s.id === skins.current();
      const face = h('span', { class: 'skin-face' });
      if (m) face.style.backgroundImage = cssUrl(m.src);
      return h('button', { class: `slot${on ? ' on' : ''}`, type: 'button', title: s.name, 'aria-label': s.name, 'aria-pressed': String(on), onclick: () => { skins.set(s.id); drawSkins(); } }, face);
    }));
  }
  drawSkins();
  const btn = (text, fn) => h('button', { class: 'btn', type: 'button', text, onclick: fn });
  const section = (title, ...kids) => h('section', { class: 'sect' }, h('h4', { text: title }), kids);
  const key = (k, what) => h('div', { class: 'key-row' }, h('kbd', { text: k }), h('span', { text: what }));
  const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', text });
  const body = h('div', { class: 'menu' },
    storage.persistent ? null : h('p', { class: 'warn', text: '這個瀏覽器目前無法保存進度（可能是無痕模式）。關掉網頁後進度會消失，請用存檔碼備份。' }),
    section('操作', h('div', { class: 'keys kbd' }, key('WASD', '移動'), key('Shift', '潛行'), key('F', '互動'), key('E', '背包'), key('M', '地圖'), key('L', '目錄')),
      h('p', { class: 'tap', text: '左下搖桿移動，輕推是潛行；右下「互動」鍵，或直接點地圖上的東西。' }),
      document.documentElement.requestFullscreen ? h('div', { class: 'row' }, btn('切換全螢幕', toggleFullscreen)) : null),
    section('換角色', skinGrid),
    section('備份進度', h('p', { class: 'muted', text: '進度只存在這個瀏覽器。換裝置時，把下面的存檔碼複製過去。' }), out, h('div', { class: 'row' }, btn('複製存檔碼', copy))),
    section('讀取存檔碼', inp, h('div', { class: 'row' }, btn('匯入', doImport))),
    section('重新開始', h('div', { class: 'row' }, h('button', { class: 'btn no', type: 'button', text: '清除所有進度', onclick: doReset }))), msg,
    section('素材來源', h('p', { class: 'credits' }, '地圖、房子、樹木、地毯、壁紙與家具取自 ', link('https://github.com/ElizaWy/LPC', 'LPC Revised'), '（OGA-BY 3.0），並有裁切、拼接與改色。作者：Eliza Wyatt (DeathsDarling)、Lanea Zimmerman (Sharm)、Hyptosis、BlueCarrot16、Demetrius 等。',
      link('assets/CREDITS.md', '完整名單'), '。角色、店長與荷官的頭像、撲克牌花色、骰子、酒瓶、天空取自 ', link('https://github.com/sparklinlabs/superpowers-asset-packs', 'Superpowers Asset Packs'), '（CC0），作者 Pixel-boy（Sparklin Labs）。字型：Cubic 11（SIL OFL 1.1）。')));
  return ui.panel({ scene: 'menu', title: '選單', icon: 'gear', body, cls: 'wide', board: true }).closed;
}
