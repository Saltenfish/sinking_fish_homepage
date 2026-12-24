/* ============================================================
   可以走進去的房間（賭場、成就小屋…）
   ・整個畫面是一張像素房間圖，等比例放大到剛好放得下，不捲動；房間裡的東西用同樣的座標擺上去
   ・可以點的東西（hotspot）：滑鼠移過去會微微發光並顯示名字，點下去做事（通常是切到另一個畫面）
   ・切畫面時整個房間淡出淡入，不會跳出任何對話框
   ・按 Esc：在子畫面時回上一層，在最外層時離開房間
   ・dock: true（賭場用）：房間外面多一條標題列（返回、金幣、關閉，永遠固定在同一個地方）和一塊操作區 room.dock。
     操作區是一般大小的按鈕，不跟著房間縮放，手指一定按得到。排法跟著 roomMode() 變：
       wide 電腦：標題列上、房間中、操作區下　　side 手機橫拿：房間左、標題列和操作區在右邊　　tall 手機直拿：標題列上、房間中、操作區下
   用法：const room = openRoom(game, { title, scene, dock, onClose });
         room.show({ views: { wide: {bg, w, h, ox}, side, tall }, back: () => 回上一層 或 null, build: () => { 建立東西 }, arrange: (mode) => { 用 room.move 擺到這種排法的位置 } });
         或（只有一種大小）room.show({ bg, size: {w, h}, back, build })
============================================================ */
import { h } from './dom.js';

export const ROOM_W = 480, ROOM_H = 270;

/* 純函式：目前該用哪一種排法 */
export function roomMode(viewW, viewH) { return viewH <= 520 && viewW > viewH ? 'side' : viewH > viewW && viewW <= 700 ? 'tall' : 'wide'; }
/* 純函式：房間要放大幾倍（整間放得進去的最大倍率） */
export function roomScale(viewW, viewH, { w = ROOM_W, h: rh = ROOM_H } = {}) { return Math.min(viewW / w, viewH / rh); }

/* 放一個元素到房間座標上（單位是房間像素） */
export function place(el, x, y, w, h) {
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, ...(w !== undefined ? { width: `${w}px` } : {}), ...(h !== undefined ? { height: `${h}px` } : {}) });
  return el;
}

export function openRoom(game, { title, scene = '', onClose, onKey, dock = false } = {}) {
  const { ui, assets, bus, wallet } = game;
  const stage = h('div', { class: 'room-stage' });
  const holder = h('div', { class: 'room-holder' }, stage);
  const viewport = h('div', { class: 'room-viewport' }, holder);
  const backBtn = h('button', { class: 'btn', type: 'button', text: '← 返回', hidden: true, onclick: () => back?.() });
  const titleEl = h('b', { text: title });
  const coins = h('span', { class: 'coins', text: dock ? String(wallet.coins()) : '' });
  const bar = dock ? h('div', { class: 'room-bar' }, backBtn, titleEl, coins, h('button', { class: 'btn close', type: 'button', text: '✕', title: '離開', 'aria-label': '離開', onclick: () => panel.close() })) : null;
  const dockEl = dock ? h('div', { class: 'room-dock' }) : null;
  const frame = h('div', { class: `room-frame${dock ? ' docked' : ''}` }, bar, viewport, dockEl);
  let back = null, alive = true, cleanup = [], cur = null, mode = '', RW = ROOM_W, RH = ROOM_H, ox = 0;

  const nowMode = () => roomMode(window.innerWidth, window.innerHeight);
  function layout() {
    if (dock && cur) {                                        // 橫拿：房間高度撐滿，剩下的寬度給操作區
      const W = frame.clientWidth, H = frame.clientHeight;
      frame.style.setProperty('--side', `${Math.round(Math.max(256, Math.min(W * 0.52, W - RW * (H / RH))))}px`);
    }
    const vw = viewport.clientWidth, vh = viewport.clientHeight;
    if (!vw || !vh) return;
    const s = roomScale(vw, vh, { w: RW, h: RH });
    stage.style.transform = `scale(${s})`;
    holder.style.width = `${Math.floor(RW * s)}px`;
    holder.style.height = `${Math.floor(RH * s)}px`;
  }
  /* 套用目前排法的背景、大小，並讓畫面把東西擺好 */
  function arrange() {
    const v = cur.views ? cur.views[mode] || cur.views.wide : { bg: cur.bg, w: cur.size?.w, h: cur.size?.h };
    RW = v.w || ROOM_W; RH = v.h || ROOM_H; ox = v.ox || 0;
    stage.style.width = `${RW}px`; stage.style.height = `${RH}px`;
    const url = v.bg || cur.bg ? assets?.url(v.bg || cur.bg) : null;
    stage.style.backgroundImage = url ? `url("${url}")` : '';
    stage.style.backgroundPosition = `${-ox}px 0`; stage.style.backgroundSize = cur.views && !(v.bg && v.w < ROOM_W) ? `${ROOM_W}px ${ROOM_H}px` : `${RW}px ${RH}px`;
    frame.dataset.mode = mode;
    try { cur.arrange?.(mode); } catch (e) { console.error('[room] 排版失敗', e); }
    layout();
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layout) : null;
  const offs = [bus?.on?.('view:resize', () => { if (!alive || !cur || stage.classList.contains('fading')) return; const m = nowMode(); if (m !== mode) { mode = m; arrange(); } else layout(); })];
  if (dock) offs.push(bus.on('coins:changed', () => { coins.textContent = String(wallet.coins()); }));

  const room = {
    stage, dock: dockEl,
    get alive() { return alive; },
    get mode() { return mode; },
    /* 換畫面：清空房間、換背景、呼叫 build 擺東西。淡出淡入 */
    show(next) {
      back = next.back || null;
      for (const fn of cleanup.splice(0)) { try { fn(); } catch (e) { console.error('[room] 清理出錯', e); } }
      stage.classList.add('fading');
      const swap = () => {
        if (!alive) return;
        cur = next; mode = nowMode();
        stage.replaceChildren(); dockEl?.replaceChildren();
        backBtn.hidden = !back; titleEl.textContent = next.title || title;
        const v = next.views ? next.views[mode] || next.views.wide : null; ox = v?.ox || 0;
        try { next.build?.(stage); } catch (e) { console.error('[room] 畫面建立失敗', e); }
        arrange();
        requestAnimationFrame(() => stage.classList.remove('fading'));
      };
      if (stage.childElementCount) setTimeout(swap, 110); else swap();
    },
    /* 子畫面裡登記「離開這個畫面時要做的事」（停計時器、結算等） */
    onLeave(fn) { cleanup.push(fn); },
    /* 房間裡可以點的東西：滑鼠移過去發光、顯示名字 */
    hotspot({ x = 0, y = 0, w = 0, h: hh = 0, sprite, label, onClick, cls = '' }) {
      const url = sprite ? assets?.url(sprite) : null;
      const el = h('button', { class: `hot ${cls}`, type: 'button', 'aria-label': label || '' },
        url ? h('img', { src: url, alt: '', draggable: false }) : null,
        label ? h('span', { class: 'hot-label', text: label }) : null);
      el.addEventListener('click', (e) => { e.stopPropagation(); onClick?.(); });
      stage.append(place(el, x - ox, y, w, hh));
      return el;
    },
    img(key, x, y, w, hh, cls = '') {
      const url = assets?.url(key);
      const el = h('img', { class: `room-img ${cls}`, alt: '', draggable: false, src: url || '' });
      if (!url) el.hidden = true;
      stage.append(place(el, x - ox, y, w, hh));
      return el;
    },
    add(el, x = 0, y = 0, w, hh) { stage.append(place(el, x - ox, y, w, hh)); return el; },
    /* 移動已經放好的東西（座標是整張寬圖的座標，裁切會自動扣掉） */
    move(el, x, y, w, hh) { return place(el, x - ox, y, w, hh); },
    close: () => panel.close(),
  };

  const panel = ui.panel({
    title, scene, cls: `full room${dock ? ' has-dock' : ''}`, body: frame,
    onKey: (e) => {
      if (onKey?.(e) === true) return true;
      if (e.code === 'Escape' && back) { back(); return true; }
      return false;
    },
    onClose: () => {
      alive = false;
      ro?.disconnect();
      offs.forEach((off) => off?.());
      for (const fn of cleanup.splice(0)) { try { fn(); } catch (err) { console.error('[room] 清理出錯', err); } }
      onClose?.();
    },
  });
  ro?.observe(viewport); ro?.observe(frame);
  requestAnimationFrame(layout);
  room.closed = panel.closed;
  return room;
}

/* 出幣口：遊戲贏的金幣掉進這裡，點一下收進錢包。
   回傳 {drop(金額, from), refresh(), move({x, y, w, h})}；from 是金幣從哪裡掉下來（房間座標） */
export function coinTray(game, room) {
  const { casino, ui, assets } = game;
  const coinUrl = assets?.url('ui.coin') || 'assets/ui/coin.png';
  const label = h('span', { class: 'tray-label' });
  const el = room.add(h('button', { class: 'tray', type: 'button', 'aria-label': '出幣口' }, label));
  let box = { x: 0, y: 0, w: 60, h: 30 };
  const pile = [];
  const spot = (c, i) => room.move(c, box.x + 5 + (i * 11) % (box.w - 16), box.y + box.h - 14 - Math.floor(i / Math.floor((box.w - 16) / 11)) * 4, 12, 12);
  function refresh() {
    const n = casino.tray();
    label.textContent = n > 0 ? `收下 ${n}` : '出幣口';
    el.classList.toggle('has-coins', n > 0);
    const want = Math.min(14, Math.ceil(n / 10));
    while (pile.length > want) pile.pop().remove();
    while (pile.length < want) { const c = room.add(h('img', { class: 'tray-coin', src: coinUrl, alt: '' })); spot(c, pile.length); pile.push(c); }
  }
  function move(b) { box = b; room.move(el, b.x, b.y, b.w, b.h); pile.forEach(spot); }
  /* 金幣一枚一枚從 from 掉進出幣口 */
  function drop(amount, from) {
    const n = Math.min(12, Math.max(1, Math.ceil(amount / 10)));
    for (let i = 0; i < n; i++) {
      const c = h('img', { class: 'falling-coin', src: coinUrl, alt: '' });
      c.style.setProperty('--dx', `${box.x + 8 + Math.random() * (box.w - 26) - from.x}px`);
      c.style.setProperty('--dy', `${box.y + box.h - 16 - from.y}px`);
      c.style.animationDelay = `${i * 70}ms`;
      room.add(c, from.x, from.y, 12, 12);
      setTimeout(() => c.remove(), 900 + i * 70);
    }
    setTimeout(refresh, 600 + n * 70);
  }
  el.addEventListener('click', () => {
    const got = casino.pickup();
    if (got > 0) {
      for (const c of pile.splice(0)) { c.classList.add('picked'); setTimeout(() => c.remove(), 400); }
      ui.toast(`拾取 ${got} 金幣`);
    }
    refresh();
  });
  refresh();
  return { drop, refresh, move, el };
}

/* 中獎特效：畫面閃一下、灑出星星、跳出大字 */
export function winBurst(room, { x, y, text, big = false }) {
  const flash = h('div', { class: `win-flash${big ? ' big' : ''}` }); room.stage.append(flash);
  const banner = room.add(h('div', { class: `win-banner${big ? ' big' : ''}`, text }), x - 100, y - 14, 200);
  const stars = [];
  for (let i = 0; i < (big ? 22 : 12); i++) {
    const s = h('i', { class: 'win-star' });
    s.style.setProperty('--a', `${(i * 360) / (big ? 22 : 12)}deg`);
    s.style.setProperty('--d', `${40 + (i * 37) % 50}px`);
    stars.push(room.add(s, x, y, 6, 6));
  }
  setTimeout(() => { flash.remove(); banner.remove(); stars.forEach((s) => s.remove()); }, big ? 2200 : 1500);
}
