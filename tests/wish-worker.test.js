/* 共用許願樹：網頁這邊（wishBoard.js）直接接上真正的 Worker 程式，資料庫用 Node 內建的 SQLite 代替 D1 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWishBoard, cleanWish, hasLink, wishUrl } from '../js/systems/wishBoard.js';

const sqlite = await import('node:sqlite').catch(() => null);
const SITE = 'https://saltenfish.github.io', URL_ = 'https://w.x.workers.dev';
let n = 0;
async function server(vars = {}) {
  const { default: worker } = await import(`../cloudflare/wish-board/src/index.js?${++n}`);      // 每次一份新的，不共用建表狀態
  const raw = new sqlite.DatabaseSync(':memory:');
  const DB = {
    prepare(sql) {
      const st = raw.prepare(sql); let args = [];
      const api = { bind(...a) { args = a; return api; }, first: async () => st.get(...args) ?? null, all: async () => ({ results: st.all(...args) }), run: async () => ({ meta: { changes: st.run(...args).changes } }) };
      return api;
    },
    // 真的 D1 會先建表再準備下一句；這裡依序執行即可
    batch: async (list) => { for (const s of list) await s.run(); },
  };
  // 建表前 SQLite 不能先 prepare 用到那張表的句子，改成執行時才準備
  const lazy = { batch: DB.batch, prepare(sql) { let args = []; const go = () => DB.prepare(sql).bind(...args); const api = { bind(...a) { args = a; return api; }, first: () => go().first(), all: () => go().all(), run: () => go().run() }; return api; } };
  const env = { DB: lazy, ORIGINS: SITE, PER_DAY: '20', ...vars };
  const call = (path, o = {}, { origin = SITE, ip = '1.1.1.1' } = {}) => worker.fetch(new Request(URL_ + path, { ...o, headers: { ...(o.headers || {}), Origin: origin, 'CF-Connecting-IP': ip } }), env);
  const post = (body, who) => call('/wishes', { method: 'POST', body: JSON.stringify(body) }, who);
  return { raw, env, call, post, fetch: (u, o) => call(u.slice(URL_.length), o) };
}
const mkSave = () => ({ data: { myWishes: {} }, commit() {} });
const on = sqlite ? {} : { skip: '需要 Node 22.5 以上（內建 SQLite）' };

test('共用願望：沒填網址就停用；只接受網域', () => {
  assert.equal(createWishBoard({ config: { url: '' }, save: mkSave() }).enabled, false);
  assert.equal(wishUrl(`${URL_}/`), URL_); assert.ok(wishUrl('http://localhost:8787'));
  for (const bad of ['http://a.workers.dev', 'https://a.b/path', 'javascript:alert(1)', '', null]) assert.equal(wishUrl(bad), null);
  assert.equal([...cleanWish('字'.repeat(150))].length, 100); assert.ok(!hasLink('我想去看海。好嗎')); assert.ok(hasLink('看 a.com'));
});
test('共用願望：掛上後別人看得到，只有自己能取下；次數、斷線都擋得住', on, async () => {
  const s = await server(); let down = false;
  const mk = (save) => createWishBoard({ config: { url: URL_, max: 1 }, save, fetch: (...a) => { if (down) throw new Error('offline'); return s.fetch(...a); } });
  const a = mk(mkSave()), b = mk(mkSave());
  const r = await a.add('  世界\n和平  '); assert.ok(r.ok);
  assert.equal((await b.load())[0].text, '世界 和平');
  assert.ok(a.isMine(r.id)); assert.ok(!b.isMine(r.id)); assert.equal((await b.remove(r.id)).reason, 'notmine');
  assert.equal((await a.add('看 https://x.y')).reason, 'link'); assert.equal((await a.add('   ')).reason, 'empty');
  assert.equal((await a.add('第二張')).reason, 'have'); assert.equal(a.list()[0].id, r.id);
  assert.ok((await a.remove(r.id)).ok); assert.equal(a.left(), 1); assert.deepEqual(await b.load(true), []);
  assert.ok((await a.add('二')).ok); assert.equal((await a.add('三')).reason, 'have');
  down = true; assert.equal((await b.add('四')).reason, 'net'); await assert.rejects(b.load(true));
});
test('後台：來源、長度、網址、鑰匙、每日張數', on, async () => {
  const s = await server({ PER_DAY: '3' }), st = async (r) => (await r).status;
  assert.equal(await st(s.post({ t: '嗨' }, { origin: 'https://evil.com' })), 403);
  assert.equal(await st(s.post({ t: '' })), 400); assert.equal(await st(s.post({ t: '去 www.x' })), 400); assert.equal(await st(s.post({ t: 5 })), 400);
  assert.equal(await st(s.post(null)), 400); assert.equal(await st(s.post({ t: 'x'.repeat(2500) })), 413);
  const w = await (await s.post({ t: '字'.repeat(130), c: 9, id: 'zzzzzzzzzzzzzzzz', at: 1 })).json();
  const [row] = await (await s.call('/wishes')).json();
  assert.equal([...row.t].length, 100); assert.equal(row.c, 1); assert.equal(row.id, w.id); assert.notEqual(row.at, 1);
  assert.deepEqual(Object.keys(row).sort(), ['at', 'c', 'id', 't'], '讀取時不能洩漏鑰匙的雜湊');
  assert.ok(!JSON.stringify(s.raw.prepare('SELECT * FROM wishes').all()).includes(w.key)); assert.ok(!JSON.stringify(s.raw.prepare('SELECT * FROM visits').all()).includes('1.1.1.1'));
  const del = (id, key) => s.call(`/wishes/${id}`, { method: 'DELETE', body: JSON.stringify({ key }) });
  assert.equal(await st(del(w.id, '猜的')), 403); assert.equal(await st(del(w.id)), 403); assert.equal(await st(del(w.id, w.key)), 200); assert.equal(await st(del(w.id, w.key)), 200);
  assert.equal(await st(s.post({ t: '二' })), 201); assert.equal(await st(s.post({ t: '三' })), 201); assert.equal(await st(s.post({ t: '四' })), 429); assert.equal(await st(s.post({ t: '別人' }, { ip: '2.2.2.2' })), 201);
  assert.equal(await st(s.call('/wishes', { method: 'OPTIONS' })), 204); assert.equal(await st(s.call('/other')), 404); assert.equal(await st(s.call('/wishes', { method: 'PUT', body: '{}' })), 405);
  s.env.ORIGINS = 'off'; assert.equal(await st(s.post({ t: '暫停' }, { ip: '3.3.3.3' })), 403); assert.equal(await st(s.call('/wishes')), 200);
});
