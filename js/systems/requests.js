/* 每日委託：依日期固定挑出當天的委託（不用存題目，只存「今天哪幾張完成了」）。資料在 data/requests.js */
import { REWARD_BASE, REWARD_RATE, PER_DAY, ALL_DONE_REWARD } from '../data/requests.js';

export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function seeded(text) {                                    // 同樣的文字永遠得到同樣的亂數序列
  let a = 2166136261;
  for (const ch of text) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function pickRequests(pool, day, count = PER_DAY) {
  const rng = seeded(`sfh-${day}`), rest = pool.slice(), out = [];
  while (out.length < count && rest.length) {
    const q = rest.splice(Math.floor(rng() * rest.length), 1)[0];
    if (out.some((o) => o.item === q.item || o.who === q.who)) continue;      // 同一天不重複同一個人或同一種東西
    out.push({ ...q, n: q.n[0] + Math.floor(rng() * (q.n[1] - q.n[0] + 1)) });
  }
  return out;
}

export function createRequests({ save, reg, inv, wallet, progress, bus, now = Date.now }) {
  const state = () => {
    const day = dayKey(now());
    if (save.data.requests.day !== day) save.data.requests = { day, done: [] };       // 換日
    return save.data.requests;
  };
  const api = {
    list() {
      const s = state();
      return pickRequests(reg.requests, s.day).map((q) => {
        const item = reg.itemById.get(q.item);
        return { ...q, item, text: q.text.replace('{n}', String(q.n)), have: inv.count(item.id), done: s.done.includes(q.id), coins: Math.ceil((item.sell || 5) * q.n * REWARD_RATE) + REWARD_BASE };
      });
    },
    left: () => api.list().filter((q) => !q.done).length,
    deliver(id) {
      const q = api.list().find((e) => e.id === id);
      if (!q) return { ok: false, reason: 'unknown' };
      if (q.done) return { ok: false, reason: 'done' };
      if (q.have < q.n) return { ok: false, reason: 'short' };
      inv.remove(q.item.id, q.n);
      state().done.push(id); save.commit();
      wallet.add(q.coins, 'request');
      progress.inc('requests');
      const all = api.left() === 0;
      if (all) for (const k of Object.keys(ALL_DONE_REWARD)) inv.add(k, ALL_DONE_REWARD[k]);
      bus.emit('request:done', { id, all });
      return { ok: true, coins: q.coins, all };
    },
  };
  return api;
}
