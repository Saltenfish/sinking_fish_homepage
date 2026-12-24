import test from 'node:test';
import assert from 'node:assert/strict';
import { items } from '../js/data/items.js';
import { recipes } from '../js/data/recipes.js';
import { requests } from '../js/data/requests.js';
import { loot, fish } from '../js/data/loot.js';
import { assets } from '../js/data/assets.js';
import { achievements } from '../js/data/achievements.js';
import { town } from '../js/data/maps/town.js';
import { HUT, HUT_TALL } from '../js/data/rooms.js';
import { buildRegistry } from '../js/core/registry.js';
import { normalize, blankSave } from '../js/core/save.js';
import { createBus } from '../js/core/events.js';
import { createProgress } from '../js/systems/progress.js';
import { createInventory } from '../js/systems/inventory.js';
import { createWallet } from '../js/systems/wallet.js';
import { createFishing } from '../js/systems/fishing.js';
import { createCooking } from '../js/systems/cooking.js';
import { createRequests, pickRequests, dayKey } from '../js/systems/requests.js';
import { createEntity, songStep, SONG } from '../js/world/types.js';
import { createTilemap } from '../js/engine/tilemap.js';

const reg = buildRegistry({ characters: [], sites: [], items, crops: [], fish, loot, achievements, recipes, requests });
function kit(t = new Date(2026, 11, 24, 12).getTime()) {
  let time = t;
  const save = { data: blankSave(t), commit() {} }, bus = createBus(), now = () => time;
  const progress = createProgress({ save, bus, now }), inv = createInventory({ save, reg, bus, cap: 999 }), wallet = createWallet({ save, bus, progress, cap: 999999 });
  return { save, bus, progress, inv, wallet, now, pass: (ms) => { time += ms; } };
}

test('南邊的資料都合格；每樣東西都有圖', () => {
  assert.deepEqual(reg.errors, []);
  for (const it of items) assert.ok(assets[`item.${it.id}`], `缺少 item.${it.id}`);
  for (const it of items.filter((e) => e.cat === 'fish')) assert.ok(assets[`fish.${it.id}`], `缺少 fish.${it.id}`);
  for (const o of town.objects) if (o.type === 'pickup') { assert.ok(loot[o.table], o.id); assert.ok(assets[`ent.${o.table}.${o.kind}`], o.id); }
});
test('成就小屋的書架放得下所有成就和收藏', () => {
  const things = items.filter((it) => HUT.collectCats.includes(it.cat)).length;
  for (const L of [HUT, HUT_TALL]) { assert.ok(L.cases[0].shelves.length * L.cases[0].perShelf >= achievements.length); assert.ok(L.cases[1].shelves.length * L.cases[1].perShelf >= things); }
});
test('料理：材料夠才能煮、任一種魚先用最便宜的、吃了會有一段時間的效果', () => {
  const k = kit(), c = createCooking({ reg, ...k, mealMs: 1000 });
  assert.equal(c.cook('r_fish').reason, 'short');
  k.inv.add('fish_koi', 1); k.inv.add('fish_small', 1);
  assert.equal(c.cook('r_fish').dish.id, 'dish_fish');
  assert.equal(k.inv.count('fish_small'), 0); assert.equal(k.inv.count('fish_koi'), 1);
  assert.equal(c.eat('fish_koi').reason, 'not-food'); assert.equal(c.mealLeft(), 0);
  assert.ok(c.eat('dish_fish').ok); assert.ok(c.mealLeft() > 0); k.pass(1001); assert.equal(c.mealLeft(), 0);
  assert.equal(c.eat('dish_fish').reason, 'none');
});
test('委託：同一天固定三張、不重複；交貨拿錢、不能重複領；隔天換新', () => {
  for (let d = 1; d <= 31; d++) { const l = pickRequests(reg.requests, `2026-12-${d}`); assert.equal(l.length, 3); assert.equal(new Set(l.map((q) => q.item)).size, 3); }
  assert.deepEqual(pickRequests(reg.requests, 'a'), pickRequests(reg.requests, 'a'));
  const k = kit(), r = createRequests({ reg, ...k }), before = k.wallet.coins();
  const [q] = r.list(); assert.equal(r.deliver(q.id).reason, 'short');
  for (const e of r.list()) k.inv.add(e.item.id, e.n);
  const got = r.deliver(q.id); assert.ok(got.ok); assert.equal(k.wallet.coins() - before, q.coins); assert.equal(r.deliver(q.id).reason, 'done');
  const rest = r.list().filter((e) => !e.done); assert.equal(rest.length, 2);
  r.deliver(rest[0].id); assert.equal(r.deliver(rest[1].id).all, true); assert.equal(k.inv.count('growth_tonic'), 1);
  k.pass(86400000); assert.equal(r.left(), 3);
  assert.equal(dayKey(new Date(2026, 0, 5).getTime()), '2026-01-05');
  assert.deepEqual(normalize({ v: 1, requests: { day: '2026-01-05', done: ['a', 3] } }, 1).requests, { day: '2026-01-05', done: ['a'] });
});
test('釣魚：海邊和溪邊釣到的東西不同', () => {
  const k = kit(), sea = new Set(loot.sea.map((e) => e.item)), stream = new Set(fish.map((e) => e.item));
  for (const [place, set] of [['sea', sea], ['stream', stream]]) for (let i = 0; i < 40; i++) {
    const f = createFishing({ reg, ...k, clock: { phase: () => 'night' }, rng: () => (i + 0.5) / 40, waitMs: [1, 1], biteMs: 100 });
    f.start(0, place); const r = f.pull(2); assert.ok(r.state === 'caught' && set.has(r.item.id), `${place} ${r.item?.id}`);
  }
});
test('音符石：照順序踩完才算，踩錯從頭', () => {
  let s = []; for (const n of SONG) s = songStep(s, n); assert.deepEqual(s, [...SONG]);
  assert.deepEqual(songStep([0, 2], 1), []); assert.deepEqual(songStep([0, 2], 0), [0]); assert.deepEqual(songStep([...SONG], 0), [0]);
});
test('小動物：走很久也不會離開活動範圍；鴨子只在水裡、貓不會走進障礙物', () => {
  const map = createTilemap(town); let seed = 7; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const solids = town.objects.filter((o) => o.solid).map((o) => ({ x: o.x, y: o.y, w: o.w || 1, h: o.h || 1 }));
  const game = { rng, clock: { phase: () => 'day' }, world: { map, solids, entities: [], player: { x: 0, y: 0 } } };
  const es = town.objects.filter((o) => o.type === 'critter').map((o) => createEntity(o, game)); game.world.entities = es;
  const start = es.map((e) => e.x);
  for (let i = 0; i < 6000; i++) {
    if (i === 3000) game.world.player = { x: 29.6, y: 46 };        // 人走到河口
    for (const e of es) {
      e.update(0.05);
      if (e.id === 'cat') { assert.ok(e.x >= 19 && e.x <= 29 && e.y >= 35 && e.y <= 42); assert.equal(map.solid(Math.floor(e.x + 0.5), Math.floor(e.y + 0.7)), false); }
      else assert.equal(map.solid(Math.floor(e.x + 0.5), Math.floor(e.y + 0.5)), true, `${e.id} 上岸了`);
    }
  }
  assert.ok(es.some((e, i) => Math.abs(e.x - start[i]) > 0.3));
  assert.ok(Math.abs(es.find((e) => e.id === 'duck1').x - 29.6) < 1.6, '鴨子會游到人旁邊');
});
