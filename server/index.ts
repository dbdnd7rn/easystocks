/**
 * EasyStocks test server: accounts, sign-in and pretend trading. No real money, no broker.
 * Needs DATABASE_URL, INVITE_CODE and ORIGINS (comma-separated web addresses allowed to call it).
 */
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { Pool, PoolClient } from 'pg';
import { Account, newAccount, note, runDue, upgrade } from '../src/account';
import { apply, cleanName, MOVES } from '../src/actions';

const { DATABASE_URL, INVITE_CODE, ORIGINS = '', PORT = '10000', PGSSL } = process.env as Record<string, string | undefined>;
if (!DATABASE_URL || !INVITE_CODE) { console.error('Set DATABASE_URL and INVITE_CODE'); process.exit(1); }
const origins = new Set(ORIGINS.split(',').map((s) => s.trim()).filter(Boolean));
const db = new Pool({ connectionString: DATABASE_URL, max: 5, connectionTimeoutMillis: 10_000, ssl: PGSSL === 'on' ? { rejectUnauthorized: false } : undefined });
db.on('error', (e) => console.error('db', e.message));

const SCHEMA = `
create table if not exists users (
  id bigint generated always as identity primary key,
  login text not null unique,
  pass text not null,
  recovery text not null,
  pin text,
  bad int not null default 0,
  locked_until timestamptz,
  pin_bad int not null default 0,
  data jsonb not null,
  next_due bigint,
  watching boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token text primary key,
  user_id bigint not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions(user_id);
create table if not exists ledger (
  tx_id text primary key,
  user_id bigint not null references users(id) on delete cascade,
  at timestamptz not null,
  kind text not null,
  cents bigint not null,
  fee bigint not null,
  detail jsonb not null
);
create index if not exists ledger_user on ledger(user_id, at);
create table if not exists done (
  user_id bigint not null references users(id) on delete cascade,
  key text not null,
  tx jsonb,
  at timestamptz not null default now(),
  primary key (user_id, key)
);`;

/* ---------- small helpers ---------- */
class Fail extends Error { constructor(public code: number, public why: string, public kind = '') { super(why); } }
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const slow = (s: string, salt: string) => new Promise<string>((ok, no) => scrypt(s, salt, 32, { N: 16384, r: 8, p: 5, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k.toString('hex')))));
const seal = async (s: string) => { const salt = randomBytes(16).toString('hex'); return `${salt}:${await slow(s, salt)}`; };
const opens = async (s: string, sealed: string) => { const [salt, h] = sealed.split(':'); return same(await slow(s, salt), h); };
const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const recoveryCode = () => Array.from({ length: 3 }, () => Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join('')).join('-');
const plainCode = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** One spelling per person: lower-case email, or +265 phone number. */
function cleanLogin(v: unknown) {
  const s = String(v ?? '').trim();
  if (s.length > 120) throw new Fail(400, 'Enter an email or a phone number.');
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return s.toLowerCase();
  if (!/^[+\d\s()-]+$/.test(s)) throw new Fail(400, 'Enter an email or a phone number.');
  let d = s.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = `265${d.slice(1)}`;
  else if (d.length === 9 && !s.startsWith('+')) d = `265${d}`;
  if (d.length < 10 || d.length > 15) throw new Fail(400, 'Enter an email or a phone number.');
  return `+${d}`;
}
function cleanPass(v: unknown) {
  if (typeof v !== 'string' || v.length < 8) throw new Fail(400, 'The password needs at least 8 characters.');
  if (v.length > 200) throw new Fail(400, 'That password is too long.');
  return v;
}

/** Slows down guessing. Kept in memory, on top of the per-account lock in the database. */
const hits = new Map<string, { n: number; until: number }>();
function limit(key: string, max: number, mins: number) {
  const now = Date.now(), h = hits.get(key);
  if (!h || h.until < now) hits.set(key, { n: 1, until: now + mins * 60_000 });
  else if (++h.n > max) throw new Fail(429, 'Too many tries. Wait a few minutes and try again.');
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (h.until < now) hits.delete(k); }, 60_000).unref();

async function inTx<R>(f: (c: PoolClient) => Promise<R>): Promise<R> {
  const c = await db.connect();
  try { await c.query('begin'); const r = await f(c); await c.query('commit'); return r; } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}

/* ---------- accounts ---------- */
type Row = { id: string; login: string; pass: string; recovery: string; pin: string | null; bad: number; locked_until: Date | null; pin_bad: number; data: Account };
/** What the app sees. The PIN itself never leaves the server. */
const view = (r: Row, data: Account) => ({ ...data, pin: r.pin ? 'server' : null });

async function save(c: PoolClient, id: string, before: Account, after: Account) {
  if (after === before) return;
  const had = new Set(before.txs.map((x) => x.id));
  for (const x of after.txs) if (!had.has(x.id)) await c.query('insert into ledger(tx_id,user_id,at,kind,cents,fee,detail) values($1,$2,to_timestamp($3/1000.0),$4,$5,$6,$7)', [x.id, id, x.t, x.kind, x.cents, x.fee, JSON.stringify({ sym: x.sym, shares: x.shares, price: x.price, method: x.method, auto: x.auto })]);
  const due = after.plans.filter((p) => p.on).map((p) => p.next);
  await c.query('update users set data=$2, next_due=$3, watching=$4 where id=$1', [id, JSON.stringify({ ...after, pin: null }), due.length ? Math.min(...due) : null, after.alerts.length > 0]);
}
/** Locks the account, brings it up to date, then changes it. Two requests can never spend the same cash. */
async function change<R>(id: string, f: (c: PoolClient, r: Row, a: Account, t: number) => Promise<{ after: Account; out: R }>) {
  return inTx(async (c) => {
    const r = (await c.query<Row>('select * from users where id=$1 for update', [id])).rows[0];
    if (!r) throw new Fail(401, 'Log in again.', 'auth');
    const t = Date.now(), before = upgrade(r.data)!, now = runDue(before, t);
    const { after, out } = await f(c, r, now, t);
    await save(c, id, before, after);
    return { row: r, after, out };
  });
}
async function session(id: string, c: { query: PoolClient['query'] } = db as never) {
  const token = randomBytes(32).toString('base64url');
  await c.query("insert into sessions(token,user_id,expires_at) values($1,$2,now()+interval '30 days')", [sha(token), id]);
  return token;
}
async function who(req: IncomingMessage) {
  const token = /^Bearer ([\w-]{20,100})$/.exec(req.headers.authorization ?? '')?.[1];
  const r = token && (await db.query<{ user_id: string }>('select user_id from sessions where token=$1 and expires_at>now()', [sha(token)])).rows[0];
  if (!r) throw new Fail(401, 'Log in again.', 'auth');
  limit(`u:${r.user_id}`, 240, 1);
  return { id: r.user_id, token: sha(token as string) };
}
/** Wrong PINs are counted outside the main change, so the count survives when the change is refused. */
async function checkPin(id: string, pin: unknown) {
  const r = (await db.query<Row>('select * from users where id=$1', [id])).rows[0];
  if (!r?.pin) return;
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) throw new Fail(403, 'Enter your PIN.', 'pin');
  const n = (await db.query<{ pin_bad: number }>('update users set pin_bad=pin_bad+1 where id=$1 returning pin_bad', [id])).rows[0].pin_bad;
  if (n <= 5 && (await opens(pin, r.pin))) { await db.query('update users set pin_bad=0 where id=$1', [id]); return; }
  if (n >= 5) { await db.query('delete from sessions where user_id=$1', [id]); throw new Fail(401, 'Too many wrong PINs. Log in with your password.', 'auth'); }
  throw new Fail(403, `Wrong PIN. ${5 - n} ${n === 4 ? 'try' : 'tries'} left`, 'pin');
}

type Body = Record<string, unknown>;
type Handler = (b: Body, req: IncomingMessage, ip: string) => Promise<unknown>;
const routes: Record<string, Handler> = {
  'GET /health': async () => { await db.query('select 1'); return { ok: true }; },

  'POST /signup': async (b, _q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    if (!same(plainCode(b.invite), plainCode(INVITE_CODE))) throw new Fail(403, "That invite code isn't right.");
    if (b.agree !== true) throw new Fail(400, 'Agree to the terms before you continue.');
    const name = cleanName(b.name), login = cleanLogin(b.login), pass = await seal(cleanPass(b.password)), code = recoveryCode();
    if (!name) throw new Fail(400, 'Enter your name.');
    const a = note(newAccount(name), Date.now(), 'Welcome to EasyStocks', 'Your test account is ready. The money here is virtual, so try anything.');
    const r = (await db.query<Row>('insert into users(login,pass,recovery,data) values($1,$2,$3,$4) on conflict (login) do nothing returning *', [login, pass, sha(plainCode(code)), JSON.stringify(a)])).rows[0];
    if (!r) throw new Fail(409, 'That email or phone number already has an account.');
    return { token: await session(r.id), account: view(r, a), recovery: code };
  },
  'POST /login': async (b, _q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    const login = cleanLogin(b.login), pass = typeof b.password === 'string' ? b.password.slice(0, 200) : '';
    const r = (await db.query<Row>('select * from users where login=$1', [login])).rows[0];
    const wrong = new Fail(401, "The login details don't match.");
    if (!r) { await opens(pass, DUMMY); throw wrong; }
    if (r.locked_until && r.locked_until.getTime() > Date.now()) throw new Fail(429, 'Too many tries. Wait 15 minutes and try again.');
    if (!(await opens(pass, r.pass))) {
      await db.query("update users set bad=case when bad>=7 then 0 else bad+1 end, locked_until=case when bad>=7 then now()+interval '15 minutes' else null end where id=$1", [r.id]);
      throw wrong;
    }
    await db.query('update users set bad=0, locked_until=null, pin_bad=0 where id=$1', [r.id]);
    const { row, after } = await change(r.id, async (_c, _r, a) => ({ after: a, out: null }));
    return { token: await session(r.id), account: view(row, after) };
  },
  /** A lost password is replaced with the recovery code shown at sign-up. Every other phone is logged out. */
  'POST /recover': async (b, _q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    const login = cleanLogin(b.login), word = cleanPass(b.password), next = recoveryCode();
    limit(`rec:${login}`, 6, 60);
    return inTx(async (c) => {
      const r = (await c.query<Row>('select * from users where login=$1 for update', [login])).rows[0];
      if (!same(sha(plainCode(b.code)), r?.recovery ?? 'none')) throw new Fail(401, "The recovery code doesn't match.");
      const pass = await seal(word);
      await c.query('update users set pass=$2, recovery=$3, bad=0, locked_until=null, pin=null, pin_bad=0 where id=$1', [r.id, pass, sha(plainCode(next))]);
      await c.query('delete from sessions where user_id=$1', [r.id]);
      return { token: await session(r.id, c), account: { ...upgrade(r.data)!, pin: null }, recovery: next };
    });
  },
  'POST /logout': async (_b, q) => { const { token } = await who(q); await db.query('delete from sessions where token=$1', [token]); return { ok: true }; },
  'GET /me': async (_b, q) => { const { id } = await who(q); const { row, after } = await change(id, async (_c, _r, a) => ({ after: a, out: null })); return { account: view(row, after) }; },

  'POST /act': async (b, q) => {
    const { id } = await who(q), x = b.action as Body | undefined, key = typeof b.key === 'string' && /^[\w-]{8,64}$/.test(b.key) ? b.key : null;
    if (!x || typeof x !== 'object') throw new Fail(400, 'Unknown action.');
    if (MOVES.includes(String(x.type))) {
      if (!key) throw new Fail(400, 'Missing request key.');
      const old = (await db.query<{ tx: unknown }>('select tx from done where user_id=$1 and key=$2', [id, key])).rows[0];
      if (!old) await checkPin(id, b.pin);
    }
    const { row, after, out } = await change(id, async (c, _r, a, t) => {
      // The same request sent twice (a weak signal, a double tap) only counts once.
      if (key) { const old = (await c.query<{ tx: unknown }>('select tx from done where user_id=$1 and key=$2', [id, key])).rows[0]; if (old) return { after: a, out: old.tx }; }
      const r = apply(a, x as never, t);
      if (!r.ok) throw new Fail(422, r.why);
      if (key) await c.query('insert into done(user_id,key,tx) values($1,$2,$3)', [id, key, r.tx ? JSON.stringify(r.tx) : null]);
      return { after: r.account, out: r.tx ?? null };
    });
    return { account: view(row, after), tx: out };
  },
  'POST /pin/check': async (b, q) => { const { id } = await who(q); await checkPin(id, b.pin); return { ok: true }; },
  'POST /pin': async (b, q) => {
    const { id } = await who(q);
    await checkPin(id, b.old);
    const pin = b.pin === null ? null : String(b.pin);
    if (pin !== null && !/^\d{4}$/.test(pin)) throw new Fail(400, 'The PIN needs 4 digits.');
    await db.query('update users set pin=$2, pin_bad=0 where id=$1', [id, pin === null ? null : await seal(pin)]);
    return { on: pin !== null };
  },
  /** Removes the person, their sessions and their history. */
  'POST /delete': async (b, q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    const { id } = await who(q), r = (await db.query<Row>('select * from users where id=$1', [id])).rows[0];
    limit(`del:${id}`, 6, 60);
    if (!(await opens(typeof b.password === 'string' ? b.password.slice(0, 200) : '', r.pass))) throw new Fail(403, "That password isn't right.");
    await db.query('delete from users where id=$1', [id]);
    return { ok: true };
  },
};

/* ---------- http ---------- */
function read(req: IncomingMessage) {
  return new Promise<Body>((ok, no) => {
    let s = '', size = 0;
    req.setEncoding('utf8');
    req.on('data', (d: string) => { size += d.length; if (size > 10_000) { no(new Fail(413, 'Too much data.')); req.destroy(); } else s += d; });
    req.on('end', () => { try { const v = s ? JSON.parse(s) : {}; if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0; ok(v); } catch { no(new Fail(400, 'Bad request.')); } });
    req.on('error', no);
  });
}
const server = createServer(async (req, res: ServerResponse) => {
  const origin = req.headers.origin ?? '';
  const send = (code: number, body: unknown) => { if (res.headersSent) return; res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
  res.setHeader('cache-control', 'no-store'); res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('vary', 'Origin');
  if (origins.has(origin)) { res.setHeader('access-control-allow-origin', origin); res.setHeader('access-control-allow-headers', 'authorization, content-type'); res.setHeader('access-control-allow-methods', 'GET, POST'); res.setHeader('access-control-max-age', '600'); }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  try {
    const h = routes[`${req.method} ${(req.url ?? '').split('?')[0]}`];
    if (!h) throw new Fail(404, 'Not found.');
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0].trim();
    send(200, await h(req.method === 'POST' ? await read(req) : {}, req, ip));
  } catch (e) {
    if (e instanceof Fail) return send(e.code, { why: e.why, kind: e.kind });
    console.error('error', e instanceof Error ? e.message : 'unknown'); // never the request itself: it can hold personal data
    send(500, { why: 'Something went wrong on our side. Try again.' });
  }
});
server.requestTimeout = 20_000;

/** Runs automatic buys and alerts while people have the app closed. */
let busy = false;
async function sweep() {
  if (busy) return;
  busy = true;
  try {
    const due = (await db.query<{ id: string }>('select id from users where next_due<=$1 or watching limit 500', [Date.now()])).rows;
    for (const { id } of due) await change(id, async (_c, _r, a) => ({ after: a, out: null })).catch((e) => console.error('sweep', e.message));
    await db.query("delete from sessions where expires_at<now()");
    await db.query("delete from done where at<now()-interval '2 days'");
  } catch (e) { console.error('sweep', (e as Error).message); } finally { busy = false; }
}
db.query(SCHEMA).then(() => {
  server.listen(Number(PORT), '0.0.0.0', () => console.log(`EasyStocks server on ${PORT}`));
  setInterval(sweep, 60_000); void sweep();
}).catch((e) => { console.error('start', e.message); process.exit(1); });
process.on('SIGTERM', () => server.close(() => db.end().then(() => process.exit(0))));
