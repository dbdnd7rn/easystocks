/**
 * EasyStocks test server: accounts, sign-in and pretend trading. No real money, no broker.
 * Needs DATABASE_URL, INVITE_CODE and ORIGINS (comma-separated web addresses allowed to call it).
 */
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { Pool, PoolClient } from 'pg';
import { Account, newAccount, note, runDue, upgrade } from '../src/account';
import { apply, cleanName, MOVES } from '../src/actions';

const { DATABASE_URL, INVITE_CODE, ADMIN_CODE, ORIGINS = '', PORT = '10000', PGSSL } = process.env as Record<string, string | undefined>;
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
alter table users add column if not exists admin boolean not null default false;
alter table users add column if not exists blocked boolean not null default false;
alter table users add column if not exists last_seen timestamptz;
create table if not exists messages (
  id bigint generated always as identity primary key,
  user_id bigint not null references users(id) on delete cascade,
  staff boolean not null default false,
  body text not null,
  seen boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists messages_user on messages(user_id, id);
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
type Row = { id: string; login: string; pass: string; recovery: string; pin: string | null; bad: number; locked_until: Date | null; pin_bad: number; data: Account; admin: boolean; blocked: boolean };
/** What the app sees. The PIN itself never leaves the server. */
const view = (r: Row, data: Account) => ({ ...data, pin: r.pin ? 'server' : null });

async function save(c: PoolClient, id: string, before: Account, after: Account) {
  if (after === before) return;
  const had = new Set(before.txs.map((x) => x.id));
  for (const x of after.txs) if (!had.has(x.id)) await c.query('insert into ledger(tx_id,user_id,at,kind,cents,fee,detail) values($1,$2,to_timestamp($3/1000.0),$4,$5,$6,$7)', [x.id, id, x.t, x.kind, x.cents, x.fee, JSON.stringify({ sym: x.sym, shares: x.shares, price: x.price, method: x.method, auto: x.auto, tax: x.tax })]);
  const due = after.plans.filter((p) => p.on).map((p) => p.next);
  await c.query('update users set data=$2, next_due=$3, watching=$4 where id=$1', [id, JSON.stringify({ ...after, pin: null }), due.length ? Math.min(...due) : null, after.alerts.length > 0 || after.orders.length > 0]);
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
  const r = token && (await db.query<{ user_id: string }>('select s.user_id from sessions s join users u on u.id=s.user_id where s.token=$1 and s.expires_at>now() and not u.blocked', [sha(token)])).rows[0];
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

/** Asks for the password again before something serious. */
async function confirm(id: string, pass: unknown) {
  limit(`pw:${id}`, 8, 60);
  const r = (await db.query<Row>('select * from users where id=$1', [id])).rows[0];
  if (!r || !(await opens(typeof pass === 'string' ? pass.slice(0, 200) : '', r.pass))) throw new Fail(403, "That password isn't right.");
  return r;
}
async function boss(req: IncomingMessage) {
  const { id } = await who(req);
  if (!(await db.query<{ admin: boolean }>('select admin from users where id=$1', [id])).rows[0]?.admin) throw new Fail(404, 'Not found.');
  return id;
}
const numId = (v: unknown) => { const s = String(v ?? ''); if (!/^\d{1,18}$/.test(s)) throw new Fail(400, 'Unknown account.'); return s; };
function cleanText(v: unknown) {
  const s = (typeof v === 'string' ? v : '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
  if (!s) throw new Fail(400, 'Write a message first.');
  if (s.length > 1000) throw new Fail(400, 'Keep it under 1,000 characters.');
  return s;
}
const mask = (l: string) => (l.includes('@') ? `${l.slice(0, 2)}***${l.slice(l.indexOf('@'))}` : `${l.slice(0, 4)} *** ${l.slice(-3)}`);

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
    if (r.blocked) throw new Fail(403, 'This account is paused. Contact the person who invited you.');
    await db.query('update users set bad=0, locked_until=null, pin_bad=0, last_seen=now() where id=$1', [r.id]);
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
      if (r.blocked) throw new Fail(403, 'This account is paused. Contact the person who invited you.');
      const pass = await seal(word);
      await c.query('update users set pass=$2, recovery=$3, bad=0, locked_until=null, pin=null, pin_bad=0 where id=$1', [r.id, pass, sha(plainCode(next))]);
      await c.query('delete from sessions where user_id=$1', [r.id]);
      return { token: await session(r.id, c), account: { ...upgrade(r.data)!, pin: null }, recovery: next };
    });
  },
  'POST /logout': async (_b, q) => { const { token } = await who(q); await db.query('delete from sessions where token=$1', [token]); return { ok: true }; },
  'GET /me': async (_b, q) => {
    const { id } = await who(q), { row, after } = await change(id, async (_c, _r, a) => ({ after: a, out: null }));
    await db.query("update users set last_seen=now() where id=$1 and (last_seen is null or last_seen<now()-interval '5 minutes')", [id]);
    const unread = (await db.query<{ n: number }>(`select count(*)::int as n from messages where not seen and ${row.admin ? 'not staff' : 'staff and user_id=$1'}`, row.admin ? [] : [id])).rows[0].n;
    return { account: view(row, after), admin: row.admin, unread };
  },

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
  /* ---------- account safety ---------- */
  'POST /password': async (b, q) => {
    const { id, token } = await who(q), r = await confirm(id, b.old), pass = await seal(cleanPass(b.password));
    await db.query('update users set pass=$2 where id=$1', [r.id, pass]);
    await db.query('delete from sessions where user_id=$1 and token<>$2', [id, token]);
    return { ok: true };
  },
  'POST /recovery': async (b, q) => {
    const { id } = await who(q), code = recoveryCode();
    await confirm(id, b.password);
    await db.query('update users set recovery=$2 where id=$1', [id, sha(plainCode(code))]);
    return { recovery: code };
  },
  'POST /others': async (_b, q) => { const { id, token } = await who(q); return { ended: (await db.query('delete from sessions where user_id=$1 and token<>$2', [id, token])).rowCount }; },

  /* ---------- messages ---------- */
  'GET /messages': async (_b, q) => {
    const { id } = await who(q);
    await db.query('update messages set seen=true where user_id=$1 and staff and not seen', [id]);
    return { messages: (await db.query("select id, staff, body, (extract(epoch from at)*1000)::float8 as t from messages where user_id=$1 order by id desc limit 100", [id])).rows };
  },
  'POST /message': async (b, q) => {
    const { id } = await who(q);
    limit(`msg:${id}`, 15, 60);
    await db.query('insert into messages(user_id,body) values($1,$2)', [id, cleanText(b.text)]);
    return { ok: true };
  },

  /* ---------- for the person running the test ---------- */
  'POST /admin/claim': async (b, q) => {
    const { id } = await who(q);
    limit(`adm:${id}`, 5, 60);
    if (!ADMIN_CODE || !same(plainCode(b.code), plainCode(ADMIN_CODE))) throw new Fail(403, "That admin code isn't right.");
    await db.query('update users set admin=true where id=$1', [id]);
    return { ok: true };
  },
  'GET /admin/overview': async (_b, q) => {
    await boss(q);
    const one = async (sql: string) => (await db.query(sql)).rows[0];
    return {
      people: await one("select count(*)::int as total, count(*) filter (where created_at>now()-interval '7 days')::int as new, count(*) filter (where last_seen>now()-interval '7 days')::int as active, count(*) filter (where (data->>'verified')::boolean)::int as verified, count(*) filter (where blocked)::int as paused from users"),
      money: await one("select coalesce(sum(cents) filter (where kind='add'),0)::float8 as added, coalesce(sum(cents) filter (where kind='withdraw'),0)::float8 as withdrawn, coalesce(sum(cents) filter (where kind='buy'),0)::float8 as bought, coalesce(sum(cents) filter (where kind='sell'),0)::float8 as sold, coalesce(sum(fee),0)::float8 as fees, count(*) filter (where kind in ('buy','sell'))::int as trades from ledger"),
      top: (await db.query("select detail->>'sym' as sym, count(*)::int as n from ledger where kind='buy' group by 1 order by 2 desc, 1 limit 5")).rows,
      days: (await db.query("select to_char(d,'YYYY-MM-DD') as day, (select count(*)::int from ledger where kind in ('buy','sell') and at>=d and at<d+interval '1 day') as n from generate_series(date_trunc('day',now())-interval '13 days', date_trunc('day',now()), interval '1 day') d")).rows,
    };
  },
  /** Enough to run a test, and no more: contact details are partly hidden and holdings are not shown. */
  'GET /admin/people': async (_b, q) => {
    await boss(q);
    const rows = (await db.query("select u.id::text, u.data->>'name' as name, u.login, u.admin, u.blocked, (u.data->>'verified')::boolean as verified, (extract(epoch from u.created_at)*1000)::float8 as joined, (extract(epoch from u.last_seen)*1000)::float8 as seen, (select count(*)::int from ledger l where l.user_id=u.id and kind in ('buy','sell')) as trades, (select count(*)::int from messages m where m.user_id=u.id and not staff and not seen) as unread, (select count(*)::int from messages m where m.user_id=u.id) as messages from users u order by unread desc, u.created_at desc limit 300")).rows;
    return { people: rows.map((r) => ({ ...r, login: mask(r.login) })) };
  },
  'POST /admin/thread': async (b, q) => {
    await boss(q);
    const id = numId(b.user);
    await db.query('update messages set seen=true where user_id=$1 and not staff and not seen', [id]);
    return { messages: (await db.query("select id, staff, body, (extract(epoch from at)*1000)::float8 as t from messages where user_id=$1 order by id desc limit 100", [id])).rows };
  },
  'POST /admin/reply': async (b, q) => {
    await boss(q);
    if (!(await db.query('insert into messages(user_id,staff,body) select id,true,$2 from users where id=$1', [numId(b.user), cleanText(b.text)])).rowCount) throw new Fail(404, 'That account no longer exists.');
    return { ok: true };
  },
  'POST /admin/pause': async (b, q) => {
    const me = await boss(q), id = numId(b.user);
    if (id === me) throw new Fail(400, "You can't pause your own account.");
    const r = await db.query('update users set blocked=$2 where id=$1 and not admin', [id, b.on === true]);
    if (!r.rowCount) throw new Fail(400, "Admin accounts can't be paused.");
    if (b.on === true) await db.query('delete from sessions where user_id=$1', [id]);
    return { ok: true };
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
    const { id } = await who(q);
    await confirm(id, b.password);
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
