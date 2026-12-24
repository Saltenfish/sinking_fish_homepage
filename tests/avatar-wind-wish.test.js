import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avatarParts, avatarColors, defaultLook } from '../js/data/avatar.js';
import { normalizeLook, renderFrame, VIEWS } from '../js/systems/avatarArt.js';
import { createFx, BURSTS } from '../js/engine/fx.js';
import { windAt } from '../js/engine/nature.js';
import { ACT } from '../js/world/types.js';
import { roomMode, roomScale } from '../js/ui/room.js';
import { CASINO_HALL, SLOT, BLACKJACK, DICE, WHEEL, viewOf } from '../js/data/rooms.js';
import { createWishBoard, cleanWish, hasLink, wishUrl } from '../js/systems/wishBoard.js';
import { normalize } from '../js/core/save.js';

test('換裝：不合法的外觀會換成預設，合法的保留', () => {
  assert.deepEqual(normalizeLook(null), { ...defaultLook });
  const n = normalizeLook({ bangs: 'spiky', length: '不存在', hairColor: '#ABCDEF', topColor: 'red', evil: 1 });
  assert.equal(n.bangs, 'spiky'); assert.equal(n.length, defaultLook.length); assert.equal(n.hairColor, '#abcdef'); assert.equal(n.topColor, defaultLook.topColor); assert.ok(!('evil' in n));
  assert.equal(normalize({ v: 1, settings: { skin: 'custom', look: { tie: 'twin' } } }, 1).settings.look.tie, 'twin');
});
test('換裝：每個選項、每個方向都畫得出來，而且選了真的不一樣', () => {
  const sum = (look) => VIEWS.map((v) => Buffer.from(renderFrame(normalizeLook(look), v, 1).data).toString('base64')).join();
  for (const k of Object.keys(avatarParts)) {
    const base = k === 'bottom' ? { top: 'tee' } : k === 'tie' ? { length: 'waist' } : {};
    const seen = new Set(avatarParts[k].options.map((o) => sum({ ...base, [k]: o.id })));
    assert.equal(seen.size, avatarParts[k].options.length, k);
  }
  for (const k of Object.keys(avatarColors)) for (const c of avatarColors[k].swatches) assert.match(c, /^#[0-9a-f]{6}$/);
  const f = renderFrame(normalizeLook({}), 'down', 0); assert.equal(f.w, 48); assert.equal(f.h, 56);
});
test('小動畫：粒子會消失、減少動態效果時不噴；ACT 用到的粒子都存在', () => {
  for (const [k, a] of Object.entries(ACT)) if (a.burst) assert.ok(BURSTS[a.burst], k);
  const fx = createFx({ rng: () => 0.5 }); fx.burst('leaves', 1, 1); fx.shake('a', 3); assert.ok(fx.count > 0);
  for (let i = 0; i < 200; i++) fx.update(0.02);
  assert.equal(fx.count, 0); assert.equal(fx.offset('a'), 0); assert.equal(fx.hop(), 0);
  const calm = createFx({ reduced: true }); calm.burst('leaves', 1, 1); assert.equal(calm.count, 0);
});
test('風：永遠在 0～1 之間，而且一陣一陣的', () => {
  let lo = 1, hi = 0;
  for (let t = 0; t < 40; t += 0.1) { const w = windAt(10, t); assert.ok(w >= 0 && w <= 1); lo = Math.min(lo, w); hi = Math.max(hi, w); }
  assert.ok(lo < 0.1 && hi > 0.6);
});
test('賭場：三種畫面各用對排法，所有東西都在房間範圍內', () => {
  assert.equal(roomMode(1280, 800), 'wide'); assert.equal(roomMode(390, 844), 'tall'); assert.equal(roomMode(844, 390), 'side'); assert.equal(roomMode(820, 1180), 'wide');
  assert.equal(roomScale(960, 540), 2); assert.equal(roomScale(390, 800, { w: 270, h: 310 }), 390 / 270);
  const inside = (v, x, y, w, h, what) => assert.ok(x - v.ox >= 0 && x - v.ox + w <= v.w && y >= 0 && y + h <= v.h, what);
  for (const mode of ['wide', 'side', 'tall']) {
    const hall = CASINO_HALL.views[mode]; for (const s of CASINO_HALL.spots) inside({ ox: 0, ...hall }, ...hall.spots[s.id], s.w, s.h, `${mode} ${s.id}`);
    for (const [name, g] of Object.entries({ SLOT, BLACKJACK, DICE, WHEEL })) { const v = viewOf(g, mode); inside(v, v.tray.x, v.tray.y, v.tray.w, v.tray.h, `${mode} ${name} 出幣口`); }
    const d = viewOf(DICE, mode); for (const k of Object.keys(d.zones)) inside(d, ...d.zones[k], `${mode} ${k}`);
    const b = viewOf(BLACKJACK, mode); for (const r of [b.dealerRow, b.playerRow]) inside(b, r.cx - r.maxW / 2, r.y, r.maxW, b.card.h, `${mode} 牌列`);
    const s = viewOf(SLOT, mode); inside(s, s.lever.x, s.lever.y, s.lever.w, s.lever.h, `${mode} 拉桿`);
  }
});

/* 假的資料庫：照 PATCH 的內容改 db */
function fakeDb() {
  const db = { wishes: {}, keys: {}, del: {} }; let down = false;
  const fetch = async (url, o = {}) => {
    if (down) throw new Error('offline');
    if (o.method === 'PATCH') { for (const [k, v] of Object.entries(JSON.parse(o.body))) { const [a, b] = k.split('/'); if (v === null) delete db[a][b]; else db[a][b] = a === 'wishes' ? { ...v, at: 5 } : v; } return { ok: true, json: async () => { throw new SyntaxError('empty'); } }; }
    return { ok: true, json: async () => structuredClone(db.wishes) };
  };
  return { db, fetch, off: () => { down = true; } };
}
const mkSave = () => ({ data: { myWishes: {} }, commit() {} });
test('共用願望：沒填網址就停用；只接受 Firebase 的網址', () => {
  assert.equal(createWishBoard({ config: { url: '' }, save: mkSave() }).enabled, false);
  assert.equal(wishUrl('https://a-default-rtdb.firebaseio.com/'), 'https://a-default-rtdb.firebaseio.com');
  assert.ok(wishUrl('https://a-default-rtdb.asia-southeast1.firebasedatabase.app'));
  for (const bad of ['http://a.firebaseio.com', 'https://evil.com', 'https://evil.com/.firebaseio.com', null]) assert.equal(wishUrl(bad), null);
});
test('共用願望：掛上後別人看得到，只有自己能取下；網址、次數、斷線都擋得住', async () => {
  const f = fakeDb(), url = 'https://a-default-rtdb.firebaseio.com', mk = (save) => createWishBoard({ config: { url, perDay: 2 }, save, fetch: f.fetch, now: () => 1.8e12 });
  const a = mk(mkSave()), b = mk(mkSave());
  const r = await a.add('  世界\n和平  '); assert.ok(r.ok);
  assert.equal((await b.load())[0].text, '世界 和平');
  assert.ok(a.isMine(r.id)); assert.ok(!b.isMine(r.id)); assert.equal((await b.remove(r.id)).reason, 'notmine');
  assert.equal((await a.add('看 https://x.y')).reason, 'link'); assert.equal((await a.add('   ')).reason, 'empty');
  assert.ok((await a.remove(r.id)).ok); assert.deepEqual(await b.load(true), []);
  assert.ok((await a.add('二')).ok); assert.equal((await a.add('三')).reason, 'limit');
  f.off(); assert.equal((await b.add('四')).reason, 'net'); assert.equal(b.list().length, 0);
  assert.equal([...cleanWish('字'.repeat(50))].length, 30); assert.ok(!hasLink('我想去看海。好嗎'));
});
test('共用願望：資料庫規則檔是合法的 JSON，預設全部禁止', () => {
  const r = JSON.parse(readFileSync(new URL('../docs/wishes.rules.json', import.meta.url), 'utf8')).rules;
  assert.equal(r['.read'], false); assert.equal(r['.write'], false); assert.equal(r.wishes['.read'], true); assert.ok(!('.read' in r.keys));
});
