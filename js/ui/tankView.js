/* 魚缸：養釣到的魚。魚在缸裡游來游去；餵過飼料的魚比較活潑、會冒泡泡。規則在 systems/tank.js。
   魚的圖是 fish.<物品id>（沒有就退回 item.<物品id>，再沒有就畫佔位的魚）；石頭用地圖上的 ent.rock1～3。 */
import { h } from './dom.js';

const COLORS = ['#ffb36b', '#ff7a90', '#8fd3ff', '#b7f0a0', '#e0b3ff'];
const REASON = { full: '魚缸滿了', 'no-feed': '沒有飼料了。商店有賣。', empty: '缸裡還沒有魚', cooldown: '今天的禮物領過了，明天再來', unhappy: '魚還沒吃飽，先餵牠們吧' };

export function tankView(game) {
  const { tank, inv, ui, assets, reg } = game;
  const cv = h('canvas', { class: 'tank-canvas', 'aria-hidden': 'true' });
  const g = cv.getContext('2d');
  const info = h('div', { class: 'tank-info', role: 'status', 'aria-live': 'polite' });
  const bar = h('div', { class: 'row' });
  let alive = true, raf = null, swimmers = [], last = performance.now();

  /* 把系統裡的魚對應成畫面上游動的魚（位置用編號算出固定的起點，不用亂數） */
  function sync() {
    const list = tank.list();
    swimmers = list.map((f, i) => swimmers[i] && swimmers[i].id === f.item.id ? { ...swimmers[i], happy: f.happy }
      : { id: f.item.id, name: f.item.name, happy: f.happy, x: 0.15 + ((i * 37) % 70) / 100, y: 0.25 + ((i * 53) % 50) / 100, dir: i % 2 ? 1 : -1, phase: i * 1.7, color: COLORS[reg.items.findIndex((it) => it.id === f.item.id) % COLORS.length] });
    info.textContent = list.length ? `${list.length} / ${tank.capacity} 條，其中 ${tank.happyCount()} 條吃飽了。` : '魚缸是空的。把釣到的魚放進來養吧。';
    const btn = (text, fn, disabled) => h('button', { class: 'btn', type: 'button', text, disabled, onclick: fn });
    bar.replaceChildren(
      btn('放魚進去', putIn, !tank.candidates().length || list.length >= tank.capacity),
      btn(`餵飼料（有 ${inv.count('feed')}）`, () => act(tank.feed(), '魚群圍過來吃飼料'), !list.length),
      btn('領禮物', () => { const r = tank.collect(); act(r, r.ok ? `魚吐出了 ${r.coins} 枚金幣` : ''); }, !tank.giftReady()),
      btn('撈一條回背包', takeOut, !list.length));
  }
  const act = (r, okText) => { ui.toast(r.ok ? okText : REASON[r.reason] || '現在不行'); sync(); };
  async function putIn() {
    const c = tank.candidates();
    const i = await ui.choose('要放哪一條？', c.map((e) => `${e.item.name} ×${e.count}`));
    if (i >= 0) act(tank.add(c[i].item.id), `${c[i].item.name}游進了魚缸`);
  }
  async function takeOut() {
    const list = tank.list();
    const i = await ui.choose('要撈哪一條？', list.map((f) => `${f.item.name}${f.happy ? '（吃飽了）' : ''}`));
    if (i >= 0) act(tank.remove(list[i].index), '撈回背包了');
  }

  /* 畫布用低解析度畫、再由 CSS 放大，所有東西的像素才會一樣大 */
  const BANDS = ['#3fa6b4', '#37979f', '#2c8592', '#2a7a90', '#256a82', '#205a73'];
  const PLANTS = [[0.07, 34], [0.12, 22], [0.3, 26], [0.36, 40], [0.62, 24], [0.78, 38], [0.84, 26], [0.95, 32]];
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const r = cv.getBoundingClientRect(), scale = r.width > 700 ? 3 : 2;
    const W = Math.max(1, Math.ceil(r.width / scale)), H = Math.max(1, Math.ceil(r.height / scale));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    const R = (x, y, w, hh, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(hh)); };
    g.imageSmoothingEnabled = false;

    BANDS.forEach((c, i) => {                               // 水：一層一層變深，交界是波浪
      const y = (i / BANDS.length) * H;
      R(0, y, W, H - y, c);
      if (i) for (let x = 0; x < W; x += 4) R(x, y - 1 - Math.round(Math.sin(x * 0.12 + t * 0.7 + i * 2) + 1), 4, 3, c);
    });
    for (let i = 0; i < 4; i++) {                           // 從水面斜射下來的光
      const x = W * (0.1 + i * 0.26) + Math.sin(t * 0.3 + i) * 8;
      for (let y = 0; y < H * 0.7; y += 2) R(x - y * 0.35, y, 12 + i * 3, 2, `rgba(190,240,235,${0.13 * (1 - y / (H * 0.7))})`);
    }
    for (let x = 0; x < W; x += 3) R(x, 1 + Math.round(Math.sin(x * 0.2 + t * 2)), 3, 1, 'rgba(220,250,245,.8)');
    const sand = H - 14;                                    // 底砂、石頭、水草
    for (let x = 0; x < W; x += 2) { const y = sand + Math.round(Math.sin(x * 0.05) * 2); R(x, y, 2, H - y, '#d9b777'); R(x, y, 2, 1, '#f4dda6'); if ((x * 7) % 26 === 0) R(x, y + 5, 2, 1, '#b58f55'); }
    for (const [key, fx, dy] of [['ent.rock2', 0.16, 26], ['ent.rock1', 0.66, 58], ['ent.rock3', 0.5, 25]]) { const im = assets?.image(key); if (im) g.drawImage(im, Math.round(W * fx), H - dy); }
    PLANTS.forEach(([fx, len], i) => {
      for (let k = 0; k < 3; k++) for (let y = 0; y < len - k * 6; y += 2) {
        const x = W * fx + k * 4 + Math.sin(t * 1.1 + i + k + y * 0.09) * (y / len) * 5;
        R(x, sand + 2 - y, 3, 2, '#1d5c4a'); R(x, sand + 2 - y, 2, 2, (i + k) % 2 ? '#4a9a4e' : '#6ab04c');
      }
    });

    for (const f of swimmers) {
      const speed = f.happy ? 0.11 : 0.045;                                                // 吃飽的魚游得快
      f.x += f.dir * speed * dt;
      if (f.x > 0.92) { f.x = 0.92; f.dir = -1; } else if (f.x < 0.08) { f.x = 0.08; f.dir = 1; }
      const X = Math.round(f.x * W), Y = Math.round((f.y + Math.sin(t * (f.happy ? 1.6 : 0.8) + f.phase) * 0.03) * H * 0.8 + H * 0.02);
      const img = assets?.image(assets.has(`fish.${f.id}`) ? `fish.${f.id}` : `item.${f.id}`);
      g.save(); g.translate(X, Y); g.scale(f.dir, 1);
      if (img) g.drawImage(img, Math.round(-img.width / 2), Math.round(-img.height / 2));
      else { g.fillStyle = f.color; g.fillRect(-12, -5, 20, 10); g.fillRect(-18, -7, 6, 14); }
      g.restore();
      if (f.happy) for (let b = 0; b < 3; b++) { const k = (t * 0.45 + f.phase + b * 0.33) % 1, s2 = k > 0.5 ? 3 : 2; R(X + f.dir * 18 + Math.sin(k * 9) * 2, Y - k * 40, s2, s2, `rgba(225,250,250,${0.8 * (1 - k)})`); }   // 泡泡
    }
  }

  sync();
  const p = ui.panel({ title: '魚缸', scene: 'tank', cls: 'wide', board: true, body: h('div', { class: 'tank' }, cv, info, bar),
    onClose: () => { alive = false; if (raf !== null) cancelAnimationFrame(raf); } });
  raf = requestAnimationFrame(frame);
  return p.closed;
}
