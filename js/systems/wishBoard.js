/* 大家共用的願望：跟 Cloudflare Worker（cloudflare/wish-board/src/index.js）說話。
   ・GET /wishes 讀、POST /wishes 掛、DELETE /wishes/<id> 取下
   ・掛上時伺服器給一把鑰匙，存在掛的人自己的存檔裡，所以只有本人能取下
   fetch、時間、亂數都由外部傳入，才能測試 */
import { isObj } from '../core/util.js';

export const WISH_MAX = 30, DAY = 86400000;
/* 只接受網域，不能帶路徑；http 只留給自己電腦上測試用 */
const HOST = /^(https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+|http:\/\/localhost(:\d+)?)$/i;
export const wishUrl = (u) => { const s = typeof u === 'string' ? u.trim().replace(/\/+$/, '') : ''; return HOST.test(s) ? s : null; };
/* 整理一張願望的文字：去掉換行與控制字元、頭尾空白，最多 30 字 */
export const cleanWish = (t) => [...String(t ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]+/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, WISH_MAX).join('').trim();
export const hasLink = (t) => /https?:|www\.|\.(com|net|org|io|tw|cn)\b/i.test(t);

export function createWishBoard({ config, save, fetch, now = Date.now, rng = Math.random, timeoutMs = 8000 }) {
  const base = wishUrl(config?.url), perDay = config?.perDay > 0 ? config.perDay : 5;
  let cache = [], loadedAt = -Infinity;
  async function call(method, path, body) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : 0;
    try {
      const r = await fetch(base + path, { method, signal: ctl?.signal, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
      const d = await r.json();
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { reason: isObj(d) ? d.error : null });
      return d;
    } finally { clearTimeout(t); }
  }
  const failed = (what, e) => { if (['limit', 'link', 'empty'].includes(e.reason)) return { ok: false, reason: e.reason }; console.warn(`[許願樹] ${what}：`, e.message); return { ok: false, reason: 'net' }; };
  const mine = () => save.data.myWishes;

  const api = {
    enabled: base !== null,
    list: () => cache.slice(),
    isMine: (id) => Object.hasOwn(mine(), id),
    leftToday: () => Math.max(0, perDay - Object.values(mine()).filter((w) => now() - w.at < DAY).length),
    /* 讀最新的願望（新的在前）。30 秒內重複開啟不重讀 */
    async load(force = false) {
      if (!base || (!force && now() - loadedAt < 30000)) return api.list();
      const d = await call('GET', '/wishes');
      cache = (Array.isArray(d) ? d : []).filter((w) => isObj(w) && typeof w.t === 'string' && cleanWish(w.t) && /^[0-9a-z]{12,24}$/.test(w.id))
        .map((w) => ({ id: w.id, text: cleanWish(w.t), at: Number.isFinite(w.at) ? w.at : 0, color: Number.isInteger(w.c) ? w.c & 3 : 0 })).sort((a, b) => (a.id < b.id ? 1 : -1));
      loadedAt = now();
      return api.list();
    },
    /* 回傳 {ok} 或 {ok: false, reason: 'empty' | 'link' | 'limit' | 'net'} */
    async add(raw) {
      const text = cleanWish(raw);
      if (!text) return { ok: false, reason: 'empty' };
      if (hasLink(text)) return { ok: false, reason: 'link' };
      if (api.leftToday() <= 0) return { ok: false, reason: 'limit' };
      const color = Math.floor(rng() * 4) % 4;
      let r;
      try { r = await call('POST', '/wishes', { t: text, c: color }); if (typeof r?.id !== 'string' || typeof r.key !== 'string') throw new Error('回應不對'); }
      catch (e) { return failed('掛不上去', e); }
      mine()[r.id] = { key: r.key, at: now() }; save.commit();
      cache.unshift({ id: r.id, text, at: now(), color });
      return { ok: true, id: r.id };
    },
    async remove(id) {
      const w = mine()[id];
      if (!w) return { ok: false, reason: 'notmine' };
      try { await call('DELETE', `/wishes/${id}`, { key: w.key }); } catch (e) { return failed('取不下來', e); }
      w.key = ''; cache = cache.filter((q) => q.id !== id); save.commit();      // 留著時間：取下不會讓今天的次數回來
      return { ok: true };
    },
  };
  return api;
}
