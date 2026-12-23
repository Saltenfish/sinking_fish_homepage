/* ============================================================
   小賭場：走進去是大廳，四種遊戲擺在房間裡，點下去就切到那個遊戲的近景。
   ・畫面分兩塊：房間（像素圖、動畫）和操作區（押注、按鈕、訊息；一般大小，手指好按）。
     電腦、手機直拿、手機橫拿各有自己的排法，位置在 data/rooms.js，切換在 ui/room.js
   ・拉霸機：三個轉輪、旁邊的拉桿（點或往下拖）；中獎有特效，金幣掉進下面的出幣口，點一下拾取
   ・21 點：坐在牌桌前，對面是看不清臉的荷官；押注 → 發牌 → 要牌／停牌
   ・骰子：點下注區放籌碼，再搖骰子　・幸運轉盤：押注後轉
   規則與賠率全部在 systems/casino.js 與 data/casino.js；這裡只負責畫面與動畫。只用遊戲內金幣。
============================================================ */
import { h } from './dom.js';
import { openRoom, coinTray, winBurst } from './room.js';
import { CASINO_HALL, SLOT, BLACKJACK, DICE, WHEEL, viewOf } from '../data/rooms.js';

const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const PICKS = { small: { name: '小', range: '2–6 點', odds: '×2' }, seven: { name: '七', range: '剛好 7 點', odds: '×5' }, big: { name: '大', range: '8–12 點', odds: '×2' } };

export function casinoView(game) {
  const { casino, wallet, ui, assets, shop } = game;
  if (!casino) return ui.say(['小賭場今天沒有營業。']);
  let bet = casino.bets()[0].bet;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (room.alive) fn(); }, ms); timers.add(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
  let keyHandler = null;   // 目前畫面的快捷鍵

  const room = openRoom(game, {
    title: '小賭場', scene: 'casino-room', dock: true,
    onKey: (e) => keyHandler?.(e) === true,
    onClose: () => {
      clearTimers();
      if (casino.handActive) casino.bjStand();          // 21 點打到一半就離開：直接停牌結算
      const got = casino.pickup();                        // 出幣口裡沒收的金幣自動收走
      if (got > 0) ui.toast(`離開前收走了出幣口的 ${got} 金幣`);
    },
  });

  /* ── 操作區：訊息、押注籌碼、動作按鈕 ── */
  const noMoney = () => (wallet.coins() < casino.bets()[0].bet ? '金幣不夠了，去商店賣點東西再來吧。' : '這個押注付不起，選小一點的籌碼。');
  function controls({ message, actions, onBet }) {
    const msg = h('p', { class: 'dock-msg', role: 'status', text: message });
    const chips = casino.bets().map(({ bet: b }, i) => h('button', { class: `chip chip-${i}`, type: 'button', text: String(b), 'aria-label': `押 ${b}`, onclick: () => { bet = b; sync(); onBet?.(); } }));
    let locked = false;
    function sync() { chips.forEach((el, i) => { const b = casino.bets()[i].bet; el.classList.toggle('on', b === bet); el.setAttribute('aria-pressed', String(b === bet)); el.disabled = locked || !wallet.can(b); }); }
    room.dock.replaceChildren(msg, h('div', { class: 'dock-bets' }, h('span', { text: '押注' }), chips), h('div', { class: 'dock-acts' }, actions));
    sync();
    return { say: (t) => { msg.textContent = t; }, sync, lock: (v) => { locked = v; sync(); } };
  }
  const action = (text, fn, cls = 'go') => h('button', { class: `btn big ${cls}`, type: 'button', text, onclick: fn });
  const pressKeys = (fn) => (e) => { if (['KeyF', 'Space', 'Enter'].includes(e.code)) { if (!e.repeat) fn(); return true; } return false; };

  /* ═════════ 大廳 ═════════ */
  function hall() {
    keyHandler = null;
    let els = [];
    room.show({
      views: CASINO_HALL.views,
      build: () => {
        els = CASINO_HALL.spots.map((s) => [s, room.hotspot({ sprite: s.sprite, label: s.name, onClick: () => GAMES[s.id]() })]);
        room.dock.replaceChildren(h('div', { class: 'dock-games' }, CASINO_HALL.spots.map((s) => h('button', { class: 'btn', type: 'button', onclick: () => GAMES[s.id]() }, h('b', { text: s.name }), h('span', { text: s.note })))));
      },
      arrange: (mode) => { const v = viewOf(CASINO_HALL, mode); for (const [s, el] of els) room.move(el, ...v.views[mode].spots[s.id], s.w, s.h); },
    });
  }

  /* ═════════ 拉霸機 ═════════ */
  function slot() {
    const syms = casino.symbols();
    let spinning = false, L = viewOf(SLOT, room.mode), ui2, reels, btns, go, lever, hint, sign, tray;
    const setReel = (r, id) => { const i = Math.max(0, syms.findIndex((s) => s.id === id)); r.strip.style.transform = `translateY(${-i * L.reels.h}px)`; };
    const mark = () => { btns.forEach((el, i) => el.classList.toggle('on', casino.bets()[i].bet === bet)); if (!spinning) sign.textContent = `押注 ${bet}`; };
    function pull() {
      if (spinning) return;
      const r = casino.slot(bet);
      if (!r.ok) { ui2.say(r.reason === 'coins' ? noMoney() : '現在不能玩'); return; }
      spinning = true; hint.hidden = true; ui2.lock(true);
      lever.classList.add('pulled'); later(() => lever.classList.remove('pulled'), 350);
      sign.textContent = '轉動中……'; ui2.say('轉動中……');
      reels.forEach((reel, k) => {
        reel.strip.classList.add('spinning');
        later(() => {
          reel.strip.classList.remove('spinning');
          setReel(reel, r.reels[k]);
          reel.el.classList.add('stopped'); later(() => reel.el.classList.remove('stopped'), 200);
          if (k < 2) return;
          spinning = false; ui2.lock(false); mark();
          if (r.payout > r.bet) { sign.textContent = `中獎 +${r.payout}`; ui2.say(`中獎！拿回 ${r.payout}，點出幣口收下。`); winBurst(room, { ...L.win, text: r.mult >= 15 ? `大獎 ×${r.mult}` : `中獎 ×${r.mult}`, big: r.mult >= 15 }); tray.drop(r.payout, { x: 234, y: 160 }); }
          else if (r.payout > 0) { ui2.say(`兩個一樣，退回 ${r.payout}。`); tray.drop(r.payout, { x: 234, y: 160 }); }
          else ui2.say('沒中，再拉一次？');
        }, 650 + k * 380);
      });
    }
    room.show({
      title: '拉霸機', bg: SLOT.bg, views: SLOT.views, back: hall,
      build: () => {
        ui2 = controls({ message: '拉下拉桿，三個一樣就中獎。', actions: [action('拉下拉桿', pull)], onBet: () => mark() });
        sign = room.add(h('div', { class: 'room-sign marquee' }));
        reels = [0, 1, 2].map(() => {
          const strip = h('div', { class: 'reel-strip' }, [...syms, ...syms].map((s) => h('div', { class: 'reel-cell', 'data-v': s.id })));
          strip.style.setProperty('--loop', `${-syms.length * L.reels.h}px`);   // 轉動時捲過一整輪
          strip.style.setProperty('--cell', `${L.reels.h}px`);
          return { el: room.add(h('div', { class: 'reel-window' }, strip)), strip };
        });
        reels.forEach((r) => setReel(r, syms[0].id));
        // 機台上的按鈕：前三個選押注、第四個也是開始
        btns = casino.bets().map(({ bet: b }) => room.add(h('button', { class: 'machine-btn', type: 'button', text: String(b), onclick: () => { if (!spinning && wallet.can(b)) { bet = b; ui2.sync(); mark(); } } })));
        go = room.add(h('button', { class: 'machine-btn go', type: 'button', text: '轉', onclick: pull }));
        lever = room.add(h('button', { class: 'lever', type: 'button', 'aria-label': '拉桿' },
          h('img', { class: 'lever-up', src: assets.url('room.slot.lever') || '', alt: '' }), h('img', { class: 'lever-down', src: assets.url('room.slot.lever.down') || '', alt: '' })));
        hint = room.add(h('div', { class: 'lever-hint', text: '拉我！' }));
        let dragY = null;                                  // 拉桿：點一下或往下拖
        lever.addEventListener('pointerdown', (e) => { dragY = e.clientY; try { lever.setPointerCapture(e.pointerId); } catch { /* 略 */ } });
        lever.addEventListener('pointerup', () => { if (dragY !== null) { dragY = null; pull(); } });
        lever.addEventListener('pointercancel', () => { dragY = null; });
        tray = coinTray(game, room);
        mark();
        keyHandler = pressKeys(pull);
      },
      arrange: (mode) => {
        L = viewOf(SLOT, mode);
        room.move(sign, L.sign.x, L.sign.y, L.sign.w);
        reels.forEach((r, k) => room.move(r.el, L.reels.x + k * (L.reels.w + L.reels.gap + 4), L.reels.y, L.reels.w, L.reels.h));
        [...btns, go].forEach((el, i) => room.move(el, L.buttons.x + i * L.buttons.step, L.buttons.y, L.buttons.w, L.buttons.h));
        room.move(lever, L.lever.x, L.lever.y, L.lever.w, L.lever.h); room.move(hint, L.lever.x - 4, L.lever.y + 116, 42);
        tray.move(L.tray);
      },
    });
  }

  /* ═════════ 21 點 ═════════ */
  function blackjack() {
    let L = viewOf(BLACKJACK, room.mode), ui2, bubble, tray, dealBtn, hitBtn, standBtn, tags;
    const rows = { dealer: [], player: [] };
    const backUrl = assets.url(`card.back.${shop?.back?.() || 'default'}`) || assets.url('card.back.default');
    const say = (t) => { bubble.textContent = t; };
    /* 一列牌置中；張數多就疊緊 */
    function arrangeRow(name) {
      const R = L[`${name}Row`], n = rows[name].length, step = n > 1 ? Math.min(L.card.step, (R.maxW - L.card.w) / (n - 1)) : 0;
      rows[name].forEach((el, i) => { if (!el.classList.contains('dealing')) room.move(el, Math.round(R.cx - ((n - 1) * step + L.card.w) / 2 + i * step), R.y); });
    }
    function card(c, name, hidden = false) {
      const el = h('div', { class: `pcard${hidden ? ' back' : ''}${c && (c.s === 'H' || c.s === 'D') ? ' red' : ''}` },
        hidden ? null : h('span', { class: 'rank', text: RANK[c.r] }), hidden ? null : h('i', { class: `suit suit-${c.s}` }));
      if (hidden && backUrl) el.style.backgroundImage = `url("${backUrl}")`;
      room.add(el, L.shoe.x, L.shoe.y, L.card.w, L.card.h);
      el.classList.add('dealing');
      rows[name].push(el);
      requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.remove('dealing'); arrangeRow(name); }));
      return el;
    }
    const clear = (name) => rows[name].splice(0).forEach((c) => c.remove());
    const tag = (name, v) => { tags[name].textContent = v === null ? '' : String(v); tags[name].hidden = v === null; };
    const setMode = (playing) => { dealBtn.hidden = playing; hitBtn.hidden = !playing; standBtn.hidden = !playing; ui2.lock(playing); };

    function showEnd(r) {
      clear('dealer');
      r.dealer.forEach((c) => card(c, 'dealer'));
      tag('dealer', r.dealerValue); tag('player', r.playerValue);
      const text = { win: `你 ${r.playerValue} 點，我 ${r.dealerValue} 點。你贏了。`, natural: '一開始就 21 點，漂亮。', push: `${r.playerValue} 點平手，退回押注。`,
        lose: `我 ${r.dealerValue} 點，這局是我的。`, bust: `${r.playerValue} 點，爆了。` }[r.result];
      say(r.dealerValue > 21 && r.result === 'win' ? `我爆牌了，${r.dealerValue} 點。你贏了。` : text);
      ui2.say({ win: `贏了，拿回 ${r.payout}。`, natural: `21 點！拿回 ${r.payout}。`, push: `平手，退回 ${r.payout}。`, lose: '這局輸了，再來一局？', bust: '超過 21 點，再來一局？' }[r.result]);
      const from = { x: L.dealerRow.cx, y: L.dealerRow.y + 40 };
      if (r.payout > r.bet) { winBurst(room, { ...L.win, text: r.result === 'natural' ? '21 點！' : '贏了！' }); tray.drop(r.payout, from); }
      else if (r.payout > 0) tray.drop(r.payout, from);
      setMode(false);
    }
    function deal() {
      const r = casino.bjDeal(bet);
      if (!r.ok) { ui2.say(r.reason === 'coins' ? noMoney() : '等這局結束。'); return; }
      clear('dealer'); clear('player'); tag('dealer', null); tag('player', null);
      r.player.forEach((c) => card(c, 'player'));
      if (r.done) { ui2.lock(true); dealBtn.hidden = true; later(() => showEnd(r), 500); return; }
      card(r.dealerUp, 'dealer'); card(null, 'dealer', true);
      setMode(true);
      tag('player', r.playerValue.total);
      say('要牌，還是停牌？'); ui2.say(`你 ${r.playerValue.total} 點，押了 ${bet}。`);
    }
    function hit() {
      const r = casino.bjHit();
      if (!r.ok) return;
      card(r.player[r.player.length - 1], 'player');
      if (r.done) { hitBtn.hidden = standBtn.hidden = true; later(() => showEnd(r), 450); }
      else { tag('player', r.playerValue.total); say('還要嗎？'); ui2.say(`你 ${r.playerValue.total} 點，押了 ${bet}。`); }
    }
    function stand() { const r = casino.bjStand(); if (r.ok) showEnd(r); }

    room.show({
      title: '21 點', bg: BLACKJACK.bg, views: BLACKJACK.views, back: hall,
      build: () => {
        dealBtn = action('發牌', deal); hitBtn = action('要牌', hit); standBtn = action('停牌', stand, 'no');
        ui2 = controls({ message: '選好籌碼，按「發牌」。', actions: [dealBtn, hitBtn, standBtn] });
        bubble = room.add(h('div', { class: 'speech', text: '要來一局嗎？' }));
        tags = { dealer: room.add(h('div', { class: 'card-sum' })), player: room.add(h('div', { class: 'card-sum mine' })) };
        tray = coinTray(game, room);
        setMode(false); tag('dealer', null); tag('player', null);
        keyHandler = (e) => {
          if (e.repeat) return false;
          if (['KeyF', 'Space', 'Enter'].includes(e.code)) { if (casino.handActive) hit(); else if (!dealBtn.hidden) deal(); return true; }
          if (e.code === 'KeyS' && casino.handActive) { stand(); return true; }
          return false;
        };
        room.onLeave(() => { if (casino.handActive) casino.bjStand(); });
      },
      arrange: (mode) => {
        L = viewOf(BLACKJACK, mode);
        room.move(bubble, L.bubble.x, L.bubble.y, L.bubble.w);
        for (const k of ['dealer', 'player']) { room.move(tags[k], ...L.tags[k]); arrangeRow(k); }
        tray.move(L.tray);
      },
    });
  }

  /* ═════════ 骰子 ═════════ */
  function dice() {
    let L = viewOf(DICE, room.mode), pick = null, busy = false, ui2, zones, marker, diceEls, cup, tray;
    function placeChip() {
      for (const [k, el] of Object.entries(zones)) el.classList.toggle('picked', k === pick);
      if (!pick) return;
      const [x, y, w, hh] = L.zones[pick];
      marker.hidden = false; marker.textContent = String(bet); marker.className = `chip placed chip-${Math.max(0, casino.bets().findIndex((b) => b.bet === bet))}`;
      room.move(marker, x + w / 2 - 13, y + hh - 32, 26, 26);
      if (!busy) ui2.say(`${bet} 押「${PICKS[pick].name}」，中了 ${PICKS[pick].odds}。`);
    }
    function roll() {
      if (busy) return;
      if (!pick) { ui2.say('先點桌上的「小、七、大」放籌碼。'); return; }
      const r = casino.dice(bet, pick);
      if (!r.ok) { ui2.say(r.reason === 'coins' ? noMoney() : '現在不能玩'); return; }
      busy = true; ui2.lock(true);
      diceEls.forEach((d) => { d.hidden = true; });
      cup.classList.remove('lifted'); cup.classList.add('shaking');
      ui2.say('喀啦喀啦……');
      later(() => {
        cup.classList.remove('shaking'); cup.classList.add('lifted');
        diceEls.forEach((d, i) => { d.dataset.v = String(r.dice[i]); d.hidden = false; });
        const sum = r.dice[0] + r.dice[1];
        busy = false; ui2.lock(false);
        if (r.payout > 0) { ui2.say(`${sum} 點，中了！拿回 ${r.payout}。`); winBurst(room, { ...L.win, text: `${sum} 點 中了！`, big: pick === 'seven' }); tray.drop(r.payout, L.win); }
        else ui2.say(`${sum} 點，沒中。再搖一次？`);
      }, 900);
    }
    room.show({
      title: '骰子', bg: DICE.bg, views: DICE.views, back: hall,
      build: () => {
        ui2 = controls({ message: '點桌上的「小、七、大」放籌碼。', actions: [action('搖骰子', roll)], onBet: placeChip });
        zones = Object.fromEntries(Object.keys(PICKS).map((k) => {
          const el = room.hotspot({ cls: 'zone', onClick: () => { if (!busy) { pick = k; placeChip(); } } });
          el.setAttribute('aria-label', `${PICKS[k].name}，${PICKS[k].range}`);
          el.append(h('span', { class: 'zone-text', text: PICKS[k].name }), h('span', { class: 'zone-odds', text: `${PICKS[k].range}　${PICKS[k].odds}` }));
          return [k, el];
        }));
        marker = room.add(h('div', { class: 'chip placed', hidden: true }));
        diceEls = [0, 1].map(() => room.add(h('div', { class: 'die', 'data-v': '1', hidden: true })));
        cup = room.hotspot({ sprite: 'room.dice.cup', label: '', cls: 'cup', onClick: roll }); cup.setAttribute('aria-label', '搖骰子');
        tray = coinTray(game, room);
        keyHandler = pressKeys(roll);
      },
      arrange: (mode) => {
        L = viewOf(DICE, mode);
        for (const k of Object.keys(zones)) room.move(zones[k], ...L.zones[k]);
        L.dice.forEach((d, i) => room.move(diceEls[i], d.x, d.y, 30, 30));
        room.move(cup, L.cup.x, L.cup.y, L.cup.w, L.cup.h);
        tray.move(L.tray); placeChip();
      },
    });
  }

  /* ═════════ 幸運轉盤 ═════════ */
  function wheel() {
    const segs = casino.wheel();
    let L = viewOf(WHEEL, room.mode), angle = 0, busy = false, ui2, disc, pointer, tray;
    function go() {
      if (busy) return;
      const r = casino.spinWheel(bet);
      if (!r.ok) { ui2.say(r.reason === 'coins' ? noMoney() : '現在不能玩'); return; }
      busy = true; ui2.lock(true);
      // 第 i 格的中心在順時針 i × 30 度；轉盤要轉到讓那一格停在正上方的指針下
      const per = 360 / segs.length;
      angle = angle - (angle % 360) + 360 * 5 + 360 - r.index * per + (Math.random() - 0.5) * per * 0.6;
      disc.style.transform = `rotate(${angle}deg)`;
      ui2.say('轉呀轉……');
      later(() => {
        const m = segs[r.index].mult;
        busy = false; ui2.lock(false);
        if (r.payout > r.bet) { ui2.say(`×${m}！拿回 ${r.payout}。`); winBurst(room, { ...L.win, text: `×${m}`, big: m >= 5 }); tray.drop(r.payout, L.win); }
        else if (r.payout > 0) { ui2.say(`×${m}，拿回 ${r.payout}。`); tray.drop(r.payout, L.win); }
        else ui2.say('停在 0，下次一定。');
      }, 3300);
    }
    room.show({
      title: '幸運轉盤', bg: WHEEL.bg, views: WHEEL.views, back: hall,
      build: () => {
        ui2 = controls({ message: '選好籌碼，轉一下試試手氣。', actions: [action('轉！', go)] });
        disc = room.img('room.wheel.disc', 0, 0, 220, 220, 'wheel-disc clickable');
        pointer = room.img('room.wheel.pointer', 0, 0, 30, 34, 'wheel-pointer');
        disc.addEventListener('click', go);
        tray = coinTray(game, room);
        keyHandler = pressKeys(go);
      },
      arrange: (mode) => {
        L = viewOf(WHEEL, mode);
        room.move(disc, L.disc.x, L.disc.y, L.disc.w, L.disc.h); room.move(pointer, L.pointer.x, L.pointer.y, L.pointer.w, L.pointer.h);
        tray.move(L.tray);
      },
    });
  }

  const GAMES = { slot, blackjack, dice, wheel };
  hall();
  return room.closed;
}
