/* 大家共用的願望：跟 Firebase Realtime Database 的 REST 介面說話（不需要任何 SDK）。
   ・資料：wishes/<id> = {t: 文字, at: 時間, c: 顏色 0～3}（公開可讀）；keys/<id> = 取下用的鑰匙（只能寫不能讀）
   ・掛上時同時寫入願望和鑰匙；鑰匙存在掛的人自己的存檔裡，所以只有本人能取下
   ・規則在 docs/wishes.rules.json；站主可以在 Firebase 的網頁直接刪掉任何一張
   fetch、時間、亂數都由外部傳入，才能測試 */
import { isObj } from '../core/util.js';

export const WISH_MAX = 30, DAY = 86400000;
const HOST = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/i;
export const wishUrl = (u) => { const s = typeof u === 'string' ? u.trim().replace(/\/+$/, '') : ''; return HOST.test(s) ? s : null; };
/* 整理一張願望的文字：去掉換行與控制字元、頭尾空白，最多 30 字 */
export const cleanWish = (t) => [...String(t ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]+/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, WISH_MAX).join('').trim();
export const hasLink = (t) => /https?:|www\.|\.(com|net|org|io|tw|cn)\b/i.test(t);

export function createWishBoard({ config, save, fetch, now = Date.now, rng = Math.random, timeoutMs = 8000 }) {
  const base = wishUrl(config?.url), perDay = config?.perDay > 0 ? config.perDay : 5;
  let cache = [], loadedAt = -Infinity;
  const pick = (n) => Array.from({ length: n }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[Math.floor(rng() * 36) % 36]).join('');
  async function call(path, opt = {}) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : 0;
    try {
      const r = await fetch(base + path, { ...opt, signal: ctl?.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  const patch = (body) => call('/.json?print=silent', { method: 'PATCH', body: JSON.stringify(body) }).catch((e) => { if (e instanceof SyntaxError) return null; throw e; });   // print=silent 回傳空內容
  const mine = () => save.data.myWishes;

  const api = {
    enabled: base !== null,
    list: () => cache.slice(),
    isMine: (id) => Object.hasOwn(mine(), id),
    leftToday: () => Math.max(0, perDay - Object.values(mine()).filter((w) => now() - w.at < DAY).length),
    /* 讀最新的願望（新的在前）。30 秒內重複開啟不重讀 */
    async load(force = false) {
      if (!base || (!force && now() - loadedAt < 30000)) return api.list();
      const d = await call('/wishes.json?orderBy=%22%24key%22&limitToLast=200');
      cache = Object.entries(isObj(d) ? d : {}).filter(([id, w]) => isObj(w) && typeof w.t === 'string' && cleanWish(w.t) && /^[0-9a-z]{12,24}$/.test(id))
        .map(([id, w]) => ({ id, text: cleanWish(w.t), at: Number.isFinite(w.at) ? w.at : 0, color: Number.isInteger(w.c) ? w.c & 3 : 0 })).sort((a, b) => (a.id < b.id ? 1 : -1));
      loadedAt = now();
      return api.list();
    },
    /* 回傳 {ok} 或 {ok: false, reason: 'empty' | 'link' | 'limit' | 'net'} */
    async add(raw) {
      const text = cleanWish(raw);
      if (!text) return { ok: false, reason: 'empty' };
      if (hasLink(text)) return { ok: false, reason: 'link' };
      if (api.leftToday() <= 0) return { ok: false, reason: 'limit' };
      const id = now().toString(36).padStart(9, '0') + pick(7), key = pick(24), color = Math.floor(rng() * 4) % 4;   // 編號以時間開頭，照編號排就是照時間排
      try { await patch({ [`wishes/${id}`]: { t: text, at: { '.sv': 'timestamp' }, c: color }, [`keys/${id}`]: key }); }
      catch (e) { console.warn('[許願樹] 掛不上去：', e.message); return { ok: false, reason: 'net' }; }
      mine()[id] = { key, at: now() }; save.commit();
      cache.unshift({ id, text, at: now(), color });
      return { ok: true, id };
    },
    async remove(id) {
      const w = mine()[id];
      if (!w) return { ok: false, reason: 'notmine' };
      try { await patch({ [`wishes/${id}`]: null, [`del/${id}`]: w.key }); }
      catch (e) { console.warn('[許願樹] 取不下來：', e.message); return { ok: false, reason: 'net' }; }
      w.key = ''; cache = cache.filter((q) => q.id !== id); save.commit();      // 留著時間：取下不會讓今天的次數回來
      return { ok: true };
    },
  };
  return api;
}
