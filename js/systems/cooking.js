/* 營地大鍋：用材料做料理。規則在這裡，畫面在 ui/cookView.js，食譜在 data/recipes.js。
   吃料理會讓腳步變快一段時間（記在冷卻時間 meal，重新整理也還在） */
export function createCooking({ reg, inv, progress, bus, mealMs = 300000 }) {
  const fishes = () => reg.items.filter((it) => it.cat === 'fish').sort((a, b) => (a.sell || 0) - (b.sell || 0));
  const have = (id) => (id === 'any_fish' ? fishes().reduce((s, it) => s + inv.count(it.id), 0) : inv.count(id));
  const api = {
    list() {
      return reg.recipes.map((r) => ({ recipe: r, dish: reg.itemById.get(r.dish), known: inv.seen(r.dish),
        cost: Object.entries(r.cost).map(([id, n]) => ({ id, n, name: id === 'any_fish' ? '任一種魚' : reg.itemById.get(id).name, have: have(id) })),
        can: Object.entries(r.cost).every(([id, n]) => have(id) >= n) }));
    },
    cook(id) {
      const r = reg.recipeById.get(id);
      if (!r) return { ok: false, reason: 'unknown' };
      if (!Object.entries(r.cost).every(([k, n]) => have(k) >= n)) return { ok: false, reason: 'short' };
      if (inv.add(r.dish, 1) !== 1) return { ok: false, reason: 'full' };
      for (const [k, n] of Object.entries(r.cost)) {
        if (k !== 'any_fish') { inv.remove(k, n); continue; }
        for (let i = 0; i < n; i++) inv.remove(fishes().find((it) => inv.count(it.id) > 0).id, 1);
      }
      progress.inc('cooked');
      bus.emit('cook:done', { id, dish: r.dish });
      return { ok: true, dish: reg.itemById.get(r.dish) };
    },
    eat(itemId) {
      if (reg.itemById.get(itemId)?.cat !== 'dish') return { ok: false, reason: 'not-food' };
      if (!inv.remove(itemId, 1)) return { ok: false, reason: 'none' };
      progress.markCooldown('meal'); progress.inc('meals');
      bus.emit('cook:eat', { itemId });
      return { ok: true };
    },
    /* 吃飽的效果還剩多久（毫秒） */
    mealLeft: () => progress.cooldownLeft('meal', mealMs),
  };
  return api;
}
