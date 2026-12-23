/* 觸控操作：左下角虛擬搖桿（輕推 = 潛行，推到底 = 正常走），右下角互動鍵。
   ・搖桿是「浮動」的：左下一整塊都是搖桿區，手指按在哪裡，搖桿就移到那裡，不必瞄準；放開後回原位
   ・按在搖桿區或互動鍵附近的手指，都不會被當成「點地圖走過去」；推搖桿的時候，另一隻手指碰到地圖也不算
   只在觸控裝置上顯示；有視窗開著時自動隱藏。 */
import { h } from './dom.js';

const RADIUS = 48;   // 搖桿可推動的半徑（像素）

export function createTouchControls({ root, input, bus, ui, win = window }) {
  const knob = h('div', { class: 'stick-knob' });
  const base = h('div', { class: 'stick', 'aria-hidden': 'true' }, knob);
  const act = h('button', { class: 'touch-act', type: 'button', text: '互動', 'aria-label': '互動' });
  const zone = h('div', { class: 'stick-zone', 'aria-hidden': 'true' });
  const guard = h('div', { class: 'act-zone', 'aria-hidden': 'true' });       // 互動鍵周圍的空白：按偏了也不會讓人物走過去
  const wrap = h('div', { class: 'touch', hidden: true }, zone, guard, base, act);
  root.append(wrap);

  let pid = null, cx = 0, cy = 0;
  const set = (x, y) => { knob.style.transform = `translate(${x * RADIUS}px,${y * RADIUS}px)`; input.setStick(x, y); };
  const move = (e) => {
    let dx = (e.clientX - cx) / RADIUS, dy = (e.clientY - cy) / RADIUS;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    set(dx, dy);
  };
  zone.addEventListener('pointerdown', (e) => {
    if (pid !== null || ui.isBlocking()) return;
    e.preventDefault();
    base.style.transform = '';
    const r = base.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2;
    cx = hx; cy = hy;
    if (Math.hypot(e.clientX - hx, e.clientY - hy) > r.width / 2) {           // 按在圈圈外：把搖桿移到手指底下（不超出畫面）
      cx = Math.max(r.width / 2 + 6, e.clientX); cy = Math.min(win.innerHeight - r.height / 2 - 6, e.clientY);
      base.style.transform = `translate(${cx - hx}px,${cy - hy}px)`;
    }
    pid = e.pointerId; base.classList.add('live'); input.setStickHeld(true);
    try { zone.setPointerCapture(pid); } catch { /* 略 */ }
    move(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); });
  const release = () => { pid = null; base.classList.remove('live'); base.style.transform = ''; set(0, 0); input.setStickHeld(false); };
  const end = (e) => { if (e.pointerId === pid) release(); };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  zone.addEventListener('lostpointercapture', end);
  // 用 pointerdown 觸發：另一隻手指還按著搖桿時，瀏覽器不一定會送出 click
  let handledAt = -1e9;
  const fire = () => { if (!ui.isBlocking()) bus.emit('input:action', { action: 'interact' }); };
  act.addEventListener('pointerdown', (e) => { e.preventDefault(); handledAt = performance.now(); fire(); });
  act.addEventListener('click', () => { if (performance.now() - handledAt > 700) fire(); });   // 鍵盤或輔助工具觸發的 click

  bus.on('ui:block', () => { release(); wrap.classList.add('covered'); });
  bus.on('ui:unblock', () => wrap.classList.remove('covered'));

  const show = () => { wrap.hidden = false; };
  if (win.matchMedia?.('(pointer: coarse)').matches) show();
  win.addEventListener('touchstart', show, { once: true, passive: true });   // 觸控螢幕筆電：第一次碰螢幕時才出現
  return { show, el: wrap };
}
