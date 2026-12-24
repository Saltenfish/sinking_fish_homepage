/* 沉魚的小鎮：大家共用的許願樹。Cloudflare Worker，資料放在 D1（綁定名稱 DB）。
   GET    /wishes        最新 200 張 [{id, t, c, at}]
   POST   /wishes        {t, c} 掛一張，回傳 {id, key, at}。key 是取下用的鑰匙，只給這一次
   DELETE /wishes/<id>   {key} 取下自己的那張
   表格第一次使用時自動建立，不用另外設定。資料庫只存鑰匙和網路位址的雜湊，看不到原本的內容。 */
const MAX = 100, LIST = 200, DAY = 86400000;
const clean = (t) => [...String(t ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]+/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, MAX).join('').trim();
const hasLink = (t) => /https?:|www\.|\.(com|net|org|io|tw|cn)\b/i.test(t);
const random = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => (b % 36).toString(36)).join('');
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

let ready = null;      // 同一個執行個體只建一次表
async function setup(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS wishes (id TEXT PRIMARY KEY, t TEXT NOT NULL, c INTEGER NOT NULL, at INTEGER NOT NULL, k TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS visits (day INTEGER NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, who))'),
    db.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
    db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('salt', ?)").bind(random(32)),
  ]);
  return (await db.prepare("SELECT v FROM meta WHERE k = 'salt'").first()).v;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = String(env.ORIGINS || '').split(',').map((s) => s.trim()).includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': allowed ? origin : '*', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' };
    const reply = (body, status = 200, more = {}) => new Response(JSON.stringify(body), { status, headers: { ...headers, ...more } });
    const path = new URL(req.url).pathname.replace(/\/+$/, '');

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
    try {
      if (req.method === 'GET' && path === '') return reply({ ok: true, name: '沉魚的小鎮：許願樹' });
      const one = /^\/wishes\/([0-9a-z]{16})$/.exec(path);
      if (path !== '/wishes' && !one) return reply({ error: 'notfound' }, 404);
      ready ||= setup(env.DB).catch((e) => { ready = null; throw e; });
      const salt = await ready;

      if (req.method === 'GET' && !one) {
        const { results } = await env.DB.prepare('SELECT id, t, c, at FROM wishes ORDER BY id DESC LIMIT ?').bind(LIST).all();
        return reply(results, 200, { 'Cache-Control': 'no-store' });
      }
      if (!allowed) return reply({ error: 'origin' }, 403);
      const raw = await req.text();
      if (raw.length > 2000) return reply({ error: 'size' }, 413);
      let body; try { body = JSON.parse(raw); } catch { body = null; }
      if (!body || typeof body !== 'object') return reply({ error: 'json' }, 400);

      if (req.method === 'POST' && !one) {
        const t = typeof body.t === 'string' ? clean(body.t) : '';
        if (!t) return reply({ error: 'empty' }, 400);
        if (hasLink(t)) return reply({ error: 'link' }, 400);
        const at = Date.now(), day = Math.floor(at / DAY), who = await hash(`${salt}|${day}|${req.headers.get('CF-Connecting-IP') || ''}`);
        const row = await env.DB.prepare('INSERT INTO visits (day, who, n) VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET n = n + 1 RETURNING n').bind(day, who).first();
        if (row.n > (Number(env.PER_DAY) || 20)) return reply({ error: 'limit' }, 429);
        const id = at.toString(36).padStart(9, '0') + random(7), key = random(32), c = Number.isInteger(body.c) ? body.c & 3 : 0;      // 編號以時間開頭，照編號排就是照時間排
        await env.DB.batch([
          env.DB.prepare('INSERT INTO wishes (id, t, c, at, k) VALUES (?, ?, ?, ?, ?)').bind(id, t, c, at, await hash(key)),
          env.DB.prepare('DELETE FROM visits WHERE day < ?').bind(day),
        ]);
        return reply({ id, key, at }, 201);
      }
      if (req.method === 'DELETE' && one) {
        const r = await env.DB.prepare('DELETE FROM wishes WHERE id = ? AND k = ?').bind(one[1], await hash(String(body.key ?? ''))).run();
        if (r.meta.changes) return reply({ ok: true });
        const still = await env.DB.prepare('SELECT 1 FROM wishes WHERE id = ?').bind(one[1]).first();
        return still ? reply({ error: 'notmine' }, 403) : reply({ ok: true });      // 站主已經刪掉的，當成取下成功
      }
      return reply({ error: 'method' }, 405);
    } catch (e) { console.error(e); return reply({ error: 'server' }, 500); }
  },
};
