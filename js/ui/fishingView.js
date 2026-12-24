/* 釣魚畫面：跟地圖同一種斜俯視，人物站在伸進水裡的棧橋上拋竿。有釣線、漂浮的浮標、咬鉤的水花與釣起來的魚。
   規則全部在 systems/fishing.js，這裡只負責畫面與把「拉竿」傳過去。
   背景是 bg.fishing（tools/make_lpc_scenes.py），畫布用低解析度畫再放大，像素大小才會一致。 */
import { h } from './dom.js';

const TEXT = {
  cast: '拋竿……',
  waiting: '浮標靜靜漂著……咬鉤時點一下畫面',
  bite: '！！　咬鉤了　！！',
  early: '太早拉了，魚被嚇跑了。',
  missed: '慢了一步，魚跑掉了。',
};
const CAST_MS = 550, CATCH_MS = 900;
const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

export function fishingView(game, { place = 'stream' } = {}) {
  const { fishing, clock, ui, assets } = game;
  const cv = h('canvas', { class: 'fish-canvas', 'aria-hidden': 'true' });
  const status = h('div', { class: 'fishing-status', role: 'status', 'aria-live': 'polite' });
  const pullBtn = h('button', { class: 'btn go big', type: 'button', text: '拉竿' });
  const againBtn = h('button', { class: 'btn go big', type: 'button', text: '再釣一次', hidden: true });
  const g = cv.getContext('2d');

  let alive = true, raf = null, t0 = performance.now();
  let phase = 'idle';            // cast → waiting → bite → result（畫面用的階段）
  let phaseAt = 0, result = null, splashAt = -1e9, baited = false;
  const say = (text, cls = '') => { if (status.textContent !== text) status.textContent = text; status.className = `fishing-status ${cls}`; };
  const setPhase = (p) => { phase = p; phaseAt = performance.now(); };

  function begin() {
    if (!fishing.start(clock.now(), place)) return;
    baited = fishing.baited; result = null;
    pullBtn.hidden = false; againBtn.hidden = true;
    setPhase('cast'); say(baited ? `${TEXT.cast}（用了魚餌）` : TEXT.cast);
  }
  function finish(r) {
    result = r; setPhase('result'); splashAt = performance.now();
    say(r.state === 'caught' ? `釣到了：${r.item.name}！` : TEXT[r.state] || '', r.state === 'caught' ? 'caught' : '');
    pullBtn.hidden = true; againBtn.hidden = false;
  }
  function pull() {
    if (!fishing.active) { if (phase === 'result') begin(); return; }
    finish(fishing.pull(clock.now()));
  }
  pullBtn.addEventListener('click', pull);
  againBtn.addEventListener('click', begin);
  cv.addEventListener('pointerdown', pull);

  /* 背景圖上人物站的位置；浮標落在人物右上方的水面 */
  const HERO = { x: 288, y: 400 }, BG = { w: 1024, h: 704 };
  let W = 1, H = 1;
  function resize() {
    const r = cv.getBoundingClientRect();
    const scale = Math.max(1.5, Math.min(4, Math.floor(Math.max(r.width / 640, r.height / 460) * 2) / 2));
    W = Math.max(1, Math.ceil(r.width / scale)); H = Math.max(1, Math.ceil(r.height / scale));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  }

  function draw(now) {
    const t = (now - t0) / 1000, sinceP = now - phaseAt;
    const R = (x, y, w, hh, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, hh); };
    g.imageSmoothingEnabled = false;
    // 鏡頭：人物放在畫面左下，背景不夠大的時候貼齊邊緣
    const camX = Math.round(Math.max(0, Math.min(BG.w - W, HERO.x - W * 0.28))), camY = Math.round(Math.max(0, Math.min(BG.h - H, HERO.y - H * 0.6)));
    R(0, 0, W, H, '#2a8598');
    const bg = assets?.image(place === 'sea' ? 'bg.fishing.sea' : 'bg.fishing');
    if (bg) g.drawImage(bg, -camX, -camY);
    const X = HERO.x - camX, Y = HERO.y - camY;
    for (let i = 0; i < 26; i++) {                         // 水面上慢慢閃過的波光
      const k = (t * 0.25 + i * 0.137) % 1, x = ((i * 197) % W), y = 220 - camY + ((i * 131) % 460);
      if (Math.abs(x - X) < 52 && y > Y - 20) continue;
      R(x + k * 10, y, Math.round(3 + Math.sin(k * Math.PI) * 9), 1, `rgba(170,228,230,${0.55 * Math.sin(k * Math.PI)})`);
    }

    // 浮標：拋竿時飛過去，之後隨水波起伏；咬鉤時下沉抖動
    const rest = { x: Math.min(W - 40, X + Math.max(90, Math.min(210, W * 0.34))), y: Y - 26 };
    const hand = { x: X + 9, y: Y - 12 }, tug = phase === 'bite' ? 6 + Math.sin(now / 45) * 3 : 0;
    const tip = { x: X + 42 + Math.sin(t * 1.3), y: Y - 58 + Math.sin(t * 1.7) + tug };
    let bob = { x: rest.x, y: rest.y + Math.sin(t * 2.1) * 1.5 }, showBob = phase !== 'idle';
    if (phase === 'cast') {
      const k = ease(sinceP / CAST_MS);
      bob = { x: tip.x + (rest.x - tip.x) * k, y: tip.y + (rest.y - tip.y) * k - Math.sin(k * Math.PI) * 50 };
      if (sinceP >= CAST_MS) { setPhase('waiting'); splashAt = now; say(TEXT.waiting); }
    } else if (phase === 'bite') bob = { x: rest.x + Math.sin(now / 30) * 2, y: rest.y + 5 + Math.sin(now / 50) * 2 };
    else if (phase === 'result' && result?.state === 'caught') showBob = false;

    // 水花與漣漪（LPC 的特效圖）
    const fx = (key, frames, x, y, k) => { const im = assets?.image(key); if (!im || k < 0 || k >= 1) return; const fw = im.width / frames; g.drawImage(im, Math.floor(k * frames) * fw, 0, fw, im.height, Math.round(x - fw / 2), Math.round(y - im.height / 2), fw, im.height); };
    if (showBob && phase !== 'cast') fx('fx.ripple', 4, rest.x, rest.y + 4, (now % 1400) / 1400);
    fx('fx.splash', 12, rest.x, rest.y - 2, (now - splashAt) / 700);
    if (phase === 'bite') fx('fx.splash', 12, rest.x, rest.y, (now % 420) / 420);

    // 人物：面向右邊（行走圖第四列第一格）
    const skin = `skin.${game.skins.current()}`, hero = assets?.image(skin), hm = hero ? assets.meta(skin) : null;
    if (hero) g.drawImage(hero, 0, hm.frameH * 3, hm.frameW, hm.frameH, X - hm.frameW / 2, Y - hm.frameH + 6, hm.frameW, hm.frameH);

    // 釣竿與釣線：一格一格的像素線，不用平滑的曲線
    const curve = (p0, p1, p2, n, size, col) => { for (let i = 0; i <= n; i++) { const k = i / n, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k; R(a * p0.x + b * p1.x + c * p2.x, a * p0.y + b * p1.y + c * p2.y, size, size, col); } };
    const mid = { x: X + 24, y: Y - 48 };
    curve({ x: hand.x, y: hand.y + 1 }, { x: mid.x, y: mid.y + 1 }, { x: tip.x, y: tip.y + 1 }, 70, 2, '#2a1722');
    curve(hand, mid, tip, 70, 2, '#b5764a');
    const line = (x, y, sag) => curve(tip, { x: (tip.x + x) / 2, y: Math.max(tip.y, y) + sag }, { x, y }, 160, 1, 'rgba(255,255,255,.75)');
    if (showBob) {
      line(bob.x, bob.y - 4, phase === 'bite' ? -6 : 8);
      R(bob.x - 3, bob.y - 4, 7, 8, '#2a1722'); R(bob.x - 2, bob.y - 3, 5, 3, '#e5484d'); R(bob.x - 2, bob.y, 5, 3, '#fff6dc'); R(bob.x - 1, bob.y - 3, 1, 2, '#ffb0a0');
      if (phase === 'bite') {                              // 驚嘆號
        const y = bob.y - 34 + Math.round(Math.sin(now / 60) * 2);
        R(bob.x - 4, y, 9, 22, '#2a1722'); R(bob.x - 2, y + 2, 5, 11, '#ffd76a'); R(bob.x - 2, y + 15, 5, 5, '#ffd76a');
      }
    }

    // 釣起來的魚：從水面沿弧線飛到人物上方
    if (phase === 'result' && result?.state === 'caught') {
      const k = ease(sinceP / CATCH_MS);
      const px = rest.x + (Math.min(W * 0.55, X + 96) - rest.x) * k, py = rest.y + (Y - 96 - rest.y) * k - Math.sin(k * Math.PI) * 40;
      const img = assets?.image(assets.has(`fish.${result.item.id}`) ? `fish.${result.item.id}` : `item.${result.item.id}`);
      line(px, py - 14, 0);
      if (img) {
        const sc = k > 0.6 ? 2 : 1;
        for (let i = 0; i < 8 && k > 0.9; i++) { const a = i * 0.785 + t, d = 40 + Math.sin(t * 3 + i) * 4; R(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.7, 3, 3, i % 2 ? '#ffe9a8' : '#f2b84b'); }
        g.save(); g.translate(Math.round(px), Math.round(py)); g.rotate(Math.sin(now / 90) * 0.18 * (1 - k * 0.7));
        g.drawImage(img, -img.width * sc / 2, -img.height * sc / 2, img.width * sc, img.height * sc); g.restore();
      } else R(px - 14, py - 6, 28, 12, '#ffb36b');
    }
    const tint = clock.tint();                             // 跟著現實時間變暗
    if (tint.a > 0) R(0, 0, W, H, `rgba(${tint.r},${tint.g},${tint.b},${tint.a})`);
  }

  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    resize();
    if (fishing.active && phase !== 'cast') {             // 依釣魚系統的狀態切換畫面階段
      const r = fishing.update(clock.now());
      if (r.state === 'missed') finish(r);
      else if (r.state === 'bite' && phase !== 'bite') { setPhase('bite'); say(TEXT.bite, 'bite'); }
    } else if (fishing.active) { const r = fishing.update(clock.now()); if (r.state === 'missed') finish(r); }
    draw(now);
  }

  const p = ui.panel({
    title: place === 'sea' ? '海釣' : '釣魚', scene: 'fishing', cls: 'full',
    body: h('div', { class: 'fishing' }, cv, h('div', { class: 'fishing-ui' }, status, h('div', { class: 'row' }, pullBtn, againBtn))),
    onClose: () => { alive = false; if (raf !== null) cancelAnimationFrame(raf); fishing.cancel(); },
    onKey: (e) => { if (['KeyF', 'Space', 'Enter'].includes(e.code)) { if (!e.repeat) pull(); return true; } return false; },
  });
  begin();
  raf = requestAnimationFrame(frame);
  return p.closed;
}
