/**
 * EasyStocks test server: accounts, sign-in and pretend trading. No real money, no broker.
 * Needs DATABASE_URL, INVITE_CODE and ORIGINS (comma-separated web addresses allowed to call it).
 */
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { gzipSync } from 'node:zlib';
import { Pool, PoolClient } from 'pg';
import { Account, newAccount, note, runDue, upgrade } from '../src/account';
import { apply, cleanName, MOVES } from '../src/actions';
import { dataSources, loadData, realData, refreshData } from './data';
import { checkToken, newNonce, Provider, providers } from './social';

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
);
alter table users add column if not exists google text unique;
alter table users add column if not exists apple text unique;
alter table users add column if not exists has_pass boolean not null default true;
alter table users add column if not exists invite text;
alter table sessions add column if not exists device text not null default '';
alter table sessions add column if not exists made_at timestamptz not null default now();
alter table sessions add column if not exists seen_at timestamptz not null default now();
create table if not exists photos (user_id bigint primary key references users(id) on delete cascade, body bytea not null, v bigint not null);
create table if not exists invites (code text primary key, label text not null default '', max_uses int not null, used int not null default 0, off boolean not null default false, made_at timestamptz not null default now());
create table if not exists news (id bigint generated always as identity primary key, title text not null, body text not null, reached int not null default 0, at timestamptz not null default now());
create table if not exists audit (id bigint generated always as identity primary key, admin text not null, what text not null, at timestamptz not null default now());
create table if not exists settings (key text primary key, value jsonb not null);
create table if not exists cache (key text primary key, value jsonb not null);`;

/* ---------- switches the admin controls ---------- */
type Settings = { joining: boolean; trading: boolean; phone: string; email: string };
let settings: Settings = { joining: true, trading: true, phone: '', email: '' };
async function loadSettings() { for (const { key, value } of (await db.query<{ key: string; value: never }>('select key,value from settings')).rows) if (key in settings) settings = { ...settings, [key]: value }; }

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
type Row = { id: string; login: string; pass: string; recovery: string; pin: string | null; bad: number; locked_until: Date | null; pin_bad: number; data: Account; created_at: Date; admin: boolean; blocked: boolean; google: string | null; apple: string | null; has_pass: boolean };
/** What the app sees. The PIN itself never leaves the server. */
const view = (r: Row, data: Account) => ({ ...data, pin: r.pin ? 'server' : null });

async function save(c: PoolClient, id: string, before: Account, after: Account) {
  if (after === before) return;
  const had = new Set(before.txs.map((x) => x.id));
  for (const x of after.txs) if (!had.has(x.id)) await c.query('insert into ledger(tx_id,user_id,at,kind,cents,fee,detail) values($1,$2,to_timestamp($3/1000.0),$4,$5,$6,$7)', [x.id, id, x.t, x.kind, x.cents, x.fee, JSON.stringify({ sym: x.sym, shares: x.shares, price: x.price, method: x.method, auto: x.auto, tax: x.tax, rate: x.rate })]);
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
/** "Chrome on an Android phone". Worked out from what the browser says about itself; nothing else is kept. */
function deviceOf(req: IncomingMessage) {
  const u = String(req.headers['user-agent'] ?? '');
  const what = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? (/Mobile/.test(u) ? 'Android phone' : 'Android device') : /Windows/.test(u) ? 'Windows computer' : /Mac OS X|Macintosh/.test(u) ? 'Mac' : /CrOS/.test(u) ? 'Chromebook' : /Linux/.test(u) ? 'Linux computer' : 'Unknown device';
  const app = /okhttp|CFNetwork|Expo/.test(u) ? 'EasyStocks app' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /OPR|Opera/.test(u) ? 'Opera' : /Edg/.test(u) ? 'Edge' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : '';
  return app ? `${what}, ${app}` : what;
}
async function session(req: IncomingMessage, id: string, c: { query: PoolClient['query'] } = db as never) {
  const token = randomBytes(32).toString('base64url');
  await c.query("insert into sessions(token,user_id,expires_at,device) values($1,$2,now()+interval '30 days',$3)", [sha(token), id, deviceOf(req)]);
  return token;
}
async function who(req: IncomingMessage) {
  const token = /^Bearer ([\w-]{20,100})$/.exec(req.headers.authorization ?? '')?.[1];
  const r = token && (await db.query<{ user_id: string }>('select s.user_id from sessions s join users u on u.id=s.user_id where s.token=$1 and s.expires_at>now() and not u.blocked', [sha(token)])).rows[0];
  if (!r) throw new Fail(401, 'Log in again.', 'auth');
  limit(`u:${r.user_id}`, 240, 1);
  void db.query("update sessions set seen_at=now() where token=$1 and seen_at<now()-interval '5 minutes'", [sha(token as string)]).catch(() => {});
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
/** Accounts made with Google or Apple have no password, so they sign in there again instead. */
async function confirm(id: string, pass: unknown, b: Body = {}) {
  limit(`pw:${id}`, 8, 60);
  const r = (await db.query<Row>('select * from users where id=$1', [id])).rows[0];
  if (r && (b.provider === 'google' || b.provider === 'apple')) {
    const x = await checkToken(b.provider, b.token);
    if (!x || x.sub !== r[b.provider]) throw new Fail(403, `That isn't the ${title(b.provider)} account you use here.`);
    return r;
  }
  if (!r || !(await opens(typeof pass === 'string' ? pass.slice(0, 200) : '', r.pass))) throw new Fail(403, "That password isn't right.");
  return r;
}
async function boss(req: IncomingMessage) {
  const { id } = await who(req);
  if (!(await db.query<{ admin: boolean }>('select admin from users where id=$1', [id])).rows[0]?.admin) throw new Fail(404, 'Not found.');
  return id;
}
const title = (p: Provider) => (p === 'google' ? 'Google' : 'Apple');
/** Every change an admin makes is written down with their name. */
async function log(id: string, what: string) { await db.query("insert into audit(admin,what) select coalesce(data->>'name','Admin'),$2 from users where id=$1", [id, what.slice(0, 300)]); }
const personName = async (id: string) => (await db.query<{ name: string }>("select data->>'name' as name from users where id=$1", [id])).rows[0]?.name ?? 'someone';
/** Uses up one place on the invite. The first code in the server settings has no limit. */
async function useInvite(c: PoolClient, v: unknown) {
  const code = plainCode(v);
  if (!code) throw new Fail(403, "That invite code isn't right.");
  if (same(code, plainCode(INVITE_CODE))) return 'main';
  if ((await c.query('update invites set used=used+1 where code=$1 and not off and used<max_uses', [code])).rowCount) return code;
  const old = (await c.query('select 1 from invites where code=$1', [code])).rowCount;
  throw new Fail(403, old ? 'That invite code has been used up or turned off.' : "That invite code isn't right.");
}
const numId = (v: unknown) => { const s = String(v ?? ''); if (!/^\d{1,18}$/.test(s)) throw new Fail(400, 'Unknown account.'); return s; };
function cleanText(v: unknown) {
  const s = (typeof v === 'string' ? v : '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
  if (!s) throw new Fail(400, 'Write a message first.');
  if (s.length > 1000) throw new Fail(400, 'Keep it under 1,000 characters.');
  return s;
}
const hello = (name: string, login: string) => {
  const a = newAccount(name), me = { ...a.me, ...(login.includes('@') ? { email: login } : login ? { phone: login } : {}) };
  return note({ ...a, me }, Date.now(), 'Welcome to EasyStocks', 'Your test account is ready. The money here is virtual, so try anything.');
};
const mask = (l: string) => (/^(google|apple):/.test(l) ? `${title(l.split(':')[0] as Provider)} sign-in` : l.includes('@') ? `${l.slice(0, 2)}***${l.slice(l.indexOf('@'))}` : `${l.slice(0, 4)} *** ${l.slice(-3)}`);

type Body = Record<string, unknown>;
type Handler = (b: Body, req: IncomingMessage, ip: string) => Promise<unknown>;
const routes: Record<string, Handler> = {
  'GET /health': async () => { await db.query('select 1'); return { ok: true }; },

  'POST /signup': async (b, q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    if (!settings.joining) throw new Fail(403, 'New accounts are closed for now.');
    if (b.agree !== true) throw new Fail(400, 'Agree to the terms before you continue.');
    const name = cleanName(b.name), login = cleanLogin(b.login), word = cleanPass(b.password), code = recoveryCode();
    if (!name) throw new Fail(400, 'Enter your name.');
    return inTx(async (c) => {
      const invite = await useInvite(c, b.invite), pass = await seal(word), a = hello(name, login);
      const r = (await c.query<Row>('insert into users(login,pass,recovery,data,invite,last_seen) values($1,$2,$3,$4,$5,now()) on conflict (login) do nothing returning *', [login, pass, sha(plainCode(code)), JSON.stringify(a), invite])).rows[0];
      if (!r) throw new Fail(409, 'That email or phone number already has an account.');
      return { token: await session(q, r.id, c), account: view(r, a), recovery: code };
    });
  },
  /** Which sign-in buttons to show, and what the admin has switched on. */
  'GET /info': async () => ({ ...providers(), ...settings }),
  'GET /data': async () => { void refreshData(db); return realData(); },
  'GET /nonce': async (_b, _q, ip) => { limit(`non:${ip}`, 60, 15); return { nonce: newNonce() }; },
  /** Google or Apple. A new person still needs an invite and has to agree to the terms. */
  'POST /social': async (b, q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    const p = b.provider === 'google' || b.provider === 'apple' ? b.provider : null, x = p && (await checkToken(p, b.token));
    if (!p || !x) throw new Fail(401, "That sign-in didn't work. Try again.");
    const r = (await db.query<Row>(`select * from users where ${p}=$1`, [x.sub])).rows[0];
    if (r) {
      if (r.blocked) throw new Fail(403, 'This account is paused. Contact the person who invited you.');
      await db.query('update users set last_seen=now(), pin_bad=0 where id=$1', [r.id]);
      const { row, after } = await change(r.id, async (_c, _r, a) => ({ after: a, out: null }));
      return { token: await session(q, r.id), account: view(row, after) };
    }
    if (!settings.joining) throw new Fail(403, 'New accounts are closed for now.');
    if (!b.invite || b.agree !== true) throw new Fail(409, `There is no account for that ${title(p)} sign-in yet. Create one with your invite code.`, 'new');
    // Never joined to an existing account by email alone: typed emails aren't checked, so that could hand over someone's account.
    const login = x.email ?? `${p}:${x.sub}`, name = cleanName(b.name) || cleanName(x.name.split(' ')[0]) || 'Friend', code = recoveryCode();
    return inTx(async (c) => {
      const invite = await useInvite(c, b.invite), a = hello(name, x.email ?? '');
      const n = (await c.query<Row>(`insert into users(login,pass,recovery,data,invite,has_pass,${p},last_seen) values($1,$2,$3,$4,$5,false,$6,now()) on conflict (login) do nothing returning *`, [login, DUMMY, sha(plainCode(code)), JSON.stringify(a), invite, x.sub])).rows[0];
      if (!n) throw new Fail(409, `That email already has an account. Log in with your password, then connect ${title(p)} under Password and phones.`);
      return { token: await session(q, n.id, c), account: view(n, a), recovery: code };
    });
  },
  'POST /connect': async (b, q) => {
    const { id } = await who(q), p = b.provider === 'google' || b.provider === 'apple' ? b.provider : null;
    await confirm(id, b.password);
    const x = p && (await checkToken(p, b.token));
    if (!p || !x) throw new Fail(400, "That sign-in didn't work. Try again.");
    if ((await db.query(`select 1 from users where ${p}=$1 and id<>$2`, [x.sub, id])).rowCount) throw new Fail(409, `That ${title(p)} account is already used by someone else here.`);
    await db.query(`update users set ${p}=$2 where id=$1`, [id, x.sub]);
    return { ok: true };
  },
  'POST /login': async (b, q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    const login = cleanLogin(b.login), pass = typeof b.password === 'string' ? b.password.slice(0, 200) : '';
    const r = (await db.query<Row>('select * from users where login=$1', [login])).rows[0];
    const wrong = new Fail(401, "The login details don't match.");
    if (!r) { await opens(pass, DUMMY); throw wrong; }
    if (r.locked_until && r.locked_until.getTime() > Date.now()) throw new Fail(429, 'Too many tries. Wait 15 minutes and try again.');
    if (!r.has_pass || !(await opens(pass, r.pass))) {
      await db.query("update users set bad=case when bad>=7 then 0 else bad+1 end, locked_until=case when bad>=7 then now()+interval '15 minutes' else null end where id=$1", [r.id]);
      throw wrong;
    }
    if (r.blocked) throw new Fail(403, 'This account is paused. Contact the person who invited you.');
    await db.query('update users set bad=0, locked_until=null, pin_bad=0, last_seen=now() where id=$1', [r.id]);
    const { row, after } = await change(r.id, async (_c, _r, a) => ({ after: a, out: null }));
    return { token: await session(q, r.id), account: view(row, after) };
  },
  /** A lost password is replaced with the recovery code shown at sign-up. Every other phone is logged out. */
  'POST /recover': async (b, q, ip) => {
    limit(`ip:${ip}`, 20, 15);
    const login = cleanLogin(b.login), word = cleanPass(b.password), next = recoveryCode();
    limit(`rec:${login}`, 6, 60);
    return inTx(async (c) => {
      const r = (await c.query<Row>('select * from users where login=$1 for update', [login])).rows[0];
      if (!same(sha(plainCode(b.code)), r?.recovery ?? 'none')) throw new Fail(401, "The recovery code doesn't match.");
      if (r.blocked) throw new Fail(403, 'This account is paused. Contact the person who invited you.');
      const pass = await seal(word);
      await c.query('update users set pass=$2, has_pass=true, recovery=$3, bad=0, locked_until=null, pin=null, pin_bad=0 where id=$1', [r.id, pass, sha(plainCode(next))]);
      await c.query('delete from sessions where user_id=$1', [r.id]);
      return { token: await session(q, r.id, c), account: { ...upgrade(r.data)!, pin: null }, recovery: next };
    });
  },
  'POST /logout': async (_b, q) => { const { token } = await who(q); await db.query('delete from sessions where token=$1', [token]); return { ok: true }; },
  'GET /me': async (_b, q) => {
    const { id } = await who(q), { row, after } = await change(id, async (_c, _r, a) => ({ after: a, out: null }));
    await db.query("update users set last_seen=now() where id=$1 and (last_seen is null or last_seen<now()-interval '5 minutes')", [id]);
    const unread = (await db.query<{ n: number }>(`select count(*)::int as n from messages where not seen and ${row.admin ? 'not staff' : 'staff and user_id=$1'}`, row.admin ? [] : [id])).rows[0].n;
    const extra = (await db.query<{ photo: number | null }>('select (select v::float8 from photos where user_id=$1) as photo', [id])).rows[0];
    return { account: view(row, after), admin: row.admin, unread, photo: extra.photo, id: `ES-${String(id).padStart(6, '0')}`, joined: row.created_at.getTime(), login: row.login, ways: { password: row.has_pass, google: !!row.google, apple: !!row.apple } };
  },

  'POST /act': async (b, q) => {
    const { id } = await who(q), x = b.action as Body | undefined, key = typeof b.key === 'string' && /^[\w-]{8,64}$/.test(b.key) ? b.key : null;
    if (!x || typeof x !== 'object') throw new Fail(400, 'Unknown action.');
    if (!settings.trading && MOVES.includes(String(x.type))) throw new Fail(422, 'Buying, selling and moving money are paused for now.');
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
    const { id, token } = await who(q), r = await confirm(id, b.old, b), pass = await seal(cleanPass(b.password));
    await db.query('update users set pass=$2, has_pass=true where id=$1', [r.id, pass]);
    await db.query('delete from sessions where user_id=$1 and token<>$2', [id, token]);
    return { ok: true };
  },
  'POST /recovery': async (b, q) => {
    const { id } = await who(q), code = recoveryCode();
    await confirm(id, b.password, b);
    await db.query('update users set recovery=$2 where id=$1', [id, sha(plainCode(code))]);
    return { recovery: code };
  },
  'POST /others': async (_b, q) => { const { id, token } = await who(q); return { ended: (await db.query('delete from sessions where user_id=$1 and token<>$2', [id, token])).rowCount }; },

  'GET /sessions': async (_b, q) => {
    const { id, token } = await who(q);
    return { sessions: (await db.query('select left(token,16) as id, device, (extract(epoch from made_at)*1000)::float8 as made, (extract(epoch from seen_at)*1000)::float8 as seen, token=$2 as here from sessions where user_id=$1 and expires_at>now() order by here desc, seen_at desc limit 20', [id, token])).rows };
  },
  'POST /session/end': async (b, q) => {
    const { id, token } = await who(q);
    await db.query('delete from sessions where user_id=$1 and left(token,16)=$2 and token<>$3', [id, String(b.id ?? ''), token]);
    return { ok: true };
  },
  /** Small square JPEGs only. The app shrinks the picture and drops its location data before sending. */
  'POST /photo': async (b, q) => {
    const { id } = await who(q);
    limit(`pic:${id}`, 20, 60);
    if (b.image === null) { await db.query('delete from photos where user_id=$1', [id]); return { photo: null }; }
    const pic = Buffer.from(typeof b.image === 'string' ? b.image : '', 'base64');
    if (pic.length < 200 || pic.length > 150_000 || pic.readUIntBE(0, 3) !== 0xffd8ff || pic.readUInt16BE(pic.length - 2) !== 0xffd9) throw new Fail(400, "That photo can't be used. Try another one.");
    const v = Date.now();
    await db.query('insert into photos(user_id,body,v) values($1,$2,$3) on conflict (user_id) do update set body=excluded.body, v=excluded.v', [id, pic, v]);
    return { photo: v };
  },
  'GET /photo': async (_b, q) => {
    const { id } = await who(q), r = (await db.query<{ body: Buffer; v: number }>('select body, v::float8 as v from photos where user_id=$1', [id])).rows[0];
    return r ? { photo: r.v, image: r.body.toString('base64') } : { photo: null, image: null };
  },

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
    await log(id, 'Turned on admin with the code');
    return { ok: true };
  },
  'GET /admin/overview': async (_b, q) => {
    await boss(q);
    const one = async (sql: string) => (await db.query(sql)).rows[0];
    return {
      people: await one("select count(*)::int as total, count(*) filter (where created_at>now()-interval '7 days')::int as new, count(*) filter (where last_seen>now()-interval '7 days')::int as active, count(*) filter (where (data->>'verified')::boolean)::int as verified, count(*) filter (where blocked)::int as paused from users"),
      money: await one("select coalesce(sum(cents) filter (where kind='add'),0)::float8 as added, coalesce(sum(cents) filter (where kind='withdraw'),0)::float8 as withdrawn, coalesce(sum(cents) filter (where kind='buy'),0)::float8 as bought, coalesce(sum(cents) filter (where kind='sell'),0)::float8 as sold, coalesce(sum(fee),0)::float8 as fees, count(*) filter (where kind in ('buy','sell'))::int as trades from ledger"),
      top: (await db.query("select detail->>'sym' as sym, count(*)::int as n from ledger where kind='buy' group by 1 order by 2 desc, 1 limit 5")).rows,
      days: (await db.query("select to_char(d,'YYYY-MM-DD') as day, (select count(*)::int from ledger where kind in ('buy','sell') and at>=d and at<d+interval '1 day') as n, (select count(*)::int from users where created_at>=d and created_at<d+interval '1 day') as joined, (select coalesce(sum(cents),0)::float8 from ledger where kind='add' and at>=d and at<d+interval '1 day') as added from generate_series(date_trunc('day',now())-interval '13 days', date_trunc('day',now()), interval '1 day') d")).rows,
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
    const me = await boss(q);
    if (!(await db.query('insert into messages(user_id,staff,body) select id,true,$2 from users where id=$1', [numId(b.user), cleanText(b.text)])).rowCount) throw new Fail(404, 'That account no longer exists.');
    await log(me, `Wrote to ${await personName(numId(b.user))}`);
    return { ok: true };
  },
  'POST /admin/pause': async (b, q) => {
    const me = await boss(q), id = numId(b.user);
    if (id === me) throw new Fail(400, "You can't pause your own account.");
    const r = await db.query('update users set blocked=$2 where id=$1 and not admin', [id, b.on === true]);
    if (!r.rowCount) throw new Fail(400, "Admin accounts can't be paused.");
    if (b.on === true) await db.query('delete from sessions where user_id=$1', [id]);
    await log(me, `${b.on === true ? 'Paused' : 'Let back in'} ${await personName(id)}`);
    return { ok: true };
  },
  /** One person. Still no holdings, no full contact details and no photo. */
  'POST /admin/person': async (b, q) => {
    await boss(q);
    const id = numId(b.user), r = (await db.query<Row & { invite: string | null; last_seen: Date | null }>('select * from users where id=$1', [id])).rows[0];
    if (!r) throw new Fail(404, 'That account no longer exists.');
    const a = upgrade(r.data)!, sums = (await db.query("select count(*) filter (where kind in ('buy','sell'))::int as trades, coalesce(sum(cents) filter (where kind='add'),0)::float8 as added, coalesce(sum(cents) filter (where kind='withdraw'),0)::float8 as withdrawn, coalesce(sum(fee),0)::float8 as fees, (extract(epoch from max(at))*1000)::float8 as last from ledger where user_id=$1", [id])).rows[0];
    const more = (await db.query("select (select count(*)::int from sessions where user_id=$1 and expires_at>now()) as phones, (select count(*)::int from messages where user_id=$1) as messages, (select label from invites where code=$2) as label", [id, r.invite])).rows[0];
    const weeks = (await db.query("select to_char(d,'YYYY-MM-DD') as day, (select count(*)::int from ledger where user_id=$1 and kind in ('buy','sell') and at>=d and at<d+interval '7 days') as n from generate_series(date_trunc('week',now())-interval '7 weeks', date_trunc('week',now()), interval '7 days') d", [id])).rows;
    return { person: { id, name: a.name, login: mask(r.login), number: `ES-${String(id).padStart(6, '0')}`, admin: r.admin, blocked: r.blocked, verified: a.verified, joined: r.created_at.getTime(), seen: r.last_seen?.getTime() ?? null, district: a.me.district, invite: r.invite === 'main' || !r.invite ? 'Main code' : more.label || r.invite, pin: !!r.pin, plans: a.plans.filter((p) => p.on).length, ways: [r.has_pass && 'Password', r.google && 'Google', r.apple && 'Apple'].filter(Boolean).join(', '), locked: !!r.locked_until && r.locked_until.getTime() > Date.now(), ...sums, phones: more.phones, messages: more.messages, weeks } };
  },
  /** For someone who lost a phone or got locked out. Neither shows the admin anything secret. */
  'POST /admin/logout': async (b, q) => { const me = await boss(q), id = numId(b.user); const n = (await db.query('delete from sessions where user_id=$1', [id])).rowCount; await log(me, `Logged ${await personName(id)} out everywhere`); return { ended: n }; },
  'POST /admin/unlock': async (b, q) => { const me = await boss(q), id = numId(b.user); await db.query('update users set bad=0, locked_until=null, pin_bad=0 where id=$1', [id]); await log(me, `Cleared the password lock for ${await personName(id)}`); return { ok: true }; },

  'GET /admin/invites': async (_b, q) => { await boss(q); return { invites: (await db.query('select code, label, max_uses as max, used, off, (extract(epoch from made_at)*1000)::float8 as made from invites order by made_at desc limit 200')).rows, main: (await db.query<{ n: number }>("select count(*)::int as n from users where invite='main' or invite is null")).rows[0].n }; },
  'POST /admin/invite': async (b, q) => {
    const me = await boss(q), label = cleanName(b.label), max = Number(b.max);
    if (!label) throw new Fail(400, 'Say who the code is for.');
    if (!Number.isInteger(max) || max < 1 || max > 1000) throw new Fail(400, 'Pick between 1 and 1,000 people.');
    const raw = `EASY${Array.from({ length: 8 }, () => ABC[randomInt(ABC.length)]).join('')}`;
    await db.query('insert into invites(code,label,max_uses) values($1,$2,$3)', [raw, label, max]);
    await log(me, `Made an invite code for ${label} (${max})`);
    return { code: raw };
  },
  'POST /admin/invite/off': async (b, q) => {
    const me = await boss(q), r = (await db.query<{ label: string }>('update invites set off=$2 where code=$1 returning label', [plainCode(b.code), b.off === true])).rows[0];
    if (!r) throw new Fail(404, 'That code no longer exists.');
    await log(me, `Turned ${b.off === true ? 'off' : 'on'} the invite code for ${r.label}`);
    return { ok: true };
  },
  /** Goes to everyone's notifications. */
  'POST /admin/news': async (b, q) => {
    const me = await boss(q), head = cleanText(b.title).slice(0, 80), body = cleanText(b.body).slice(0, 500);
    limit('news', 6, 60);
    const n = (await db.query<{ id: string }>('insert into news(title,body) values($1,$2) returning id', [head, body])).rows[0].id;
    let reached = 0;
    for (const { id } of (await db.query<{ id: string }>('select id from users where not blocked')).rows) { try { await change(id, async (_c, _r, a, t) => ({ after: note(a, t, head, body), out: null })); reached++; } catch { /* deleted meanwhile */ } }
    await db.query('update news set reached=$2 where id=$1', [n, reached]);
    await log(me, `Sent "${head}" to ${reached} ${reached === 1 ? 'person' : 'people'}`);
    return { reached };
  },
  'GET /admin/news': async (_b, q) => { await boss(q); return { news: (await db.query('select id::text, title, body, reached, (extract(epoch from at)*1000)::float8 as t from news order by id desc limit 30')).rows }; },
  'GET /admin/log': async (_b, q) => { await boss(q); return { log: (await db.query('select id::text, admin, what, (extract(epoch from at)*1000)::float8 as t from audit order by id desc limit 100')).rows }; },
  'POST /admin/settings': async (b, q) => {
    const me = await boss(q), next: Partial<Settings> = {};
    if (typeof b.joining === 'boolean') next.joining = b.joining;
    if (typeof b.trading === 'boolean') next.trading = b.trading;
    if (typeof b.phone === 'string') { const v = b.phone.trim().slice(0, 25); if (v && !/^[+\d\s()-]{9,}$/.test(v)) throw new Fail(400, "That phone number doesn't look right."); next.phone = v; }
    if (typeof b.email === 'string') { const v = b.email.trim().slice(0, 120); if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Fail(400, "That email doesn't look right."); next.email = v; }
    for (const [k, v] of Object.entries(next)) await db.query('insert into settings(key,value) values($1,$2) on conflict (key) do update set value=excluded.value', [k, JSON.stringify(v)]);
    settings = { ...settings, ...next };
    const said = [next.joining !== undefined && `${next.joining ? 'opened' : 'closed'} new accounts`, next.trading !== undefined && `${next.trading ? 'opened' : 'paused'} buying and selling`, (next.phone !== undefined || next.email !== undefined) && 'changed the help contacts'].filter(Boolean).join(', ');
    if (said) await log(me, said[0].toUpperCase() + said.slice(1));
    return { ...settings };
  },
  /** Adds up every movement ever recorded and compares it with the cash in each account. */
  'GET /admin/check': async (_b, q) => {
    await boss(q);
    const rows = (await db.query<{ id: string; name: string; cash: number; sum: number }>("select u.id::text, u.data->>'name' as name, (u.data->>'cash')::float8 as cash, coalesce((select sum(case kind when 'add' then cents when 'withdraw' then -cents when 'buy' then -cents when 'sell' then cents-fee when 'dividend' then cents-coalesce((detail->>'tax')::bigint,0) else 0 end) from ledger l where l.user_id=u.id),0)::float8 as sum from users u")).rows;
    const wrong = rows.filter((r) => Math.round(r.cash) !== Math.round(r.sum));
    const kinds = (await db.query("select kind, count(*)::int as n, coalesce(sum(cents),0)::float8 as cents from ledger group by 1 order by 1")).rows;
    const size = (await db.query<{ n: number }>('select pg_database_size(current_database())::float8 as n')).rows[0].n;
    return { accounts: rows.length, cash: rows.reduce((s, r) => s + r.cash, 0), wrong: wrong.map((r) => ({ id: r.id, name: r.name, off: r.cash - r.sum })), kinds, size, up: Math.round(process.uptime()), sources: dataSources(), at: realData().at };
  },
  'POST /admin/refresh': async (_b, q) => { const me = await boss(q); limit('ref', 4, 60); await refreshData(db, true); await log(me, 'Updated the real prices'); return { sources: dataSources(), at: realData().at }; },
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
    await confirm(id, b.password, b);
    await db.query('delete from users where id=$1', [id]);
    return { ok: true };
  },
};

/* ---------- http ---------- */
function read(req: IncomingMessage, max = 10_000) {
  return new Promise<Body>((ok, no) => {
    let s = '', size = 0;
    req.setEncoding('utf8');
    req.on('data', (d: string) => { size += d.length; if (size > max) { no(new Fail(413, 'Too much data.')); req.destroy(); } else s += d; });
    req.on('end', () => { try { const v = s ? JSON.parse(s) : {}; if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0; ok(v); } catch { no(new Fail(400, 'Bad request.')); } });
    req.on('error', no);
  });
}
const server = createServer(async (req, res: ServerResponse) => {
  const origin = req.headers.origin ?? '';
  const send = (code: number, body: unknown) => {
    if (res.headersSent) return;
    const s = JSON.stringify(body), head = { 'content-type': 'application/json; charset=utf-8' };
    if (s.length > 5000 && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) { res.writeHead(code, { ...head, 'content-encoding': 'gzip' }); res.end(gzipSync(s)); } else { res.writeHead(code, head); res.end(s); }
  };
  res.setHeader('cache-control', 'no-store'); res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('vary', 'Origin');
  if (origins.has(origin)) { res.setHeader('access-control-allow-origin', origin); res.setHeader('access-control-allow-headers', 'authorization, content-type'); res.setHeader('access-control-allow-methods', 'GET, POST'); res.setHeader('access-control-max-age', '600'); }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  try {
    const path = (req.url ?? '').split('?')[0], name = `${req.method} ${path}`, h = Object.hasOwn(routes, name) ? routes[name] : undefined;
    if (!h) throw new Fail(404, 'Not found.');
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0].trim();
    send(200, await h(req.method === 'POST' ? await read(req, path === '/photo' ? 210_000 : undefined) : {}, req, ip));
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
db.query(SCHEMA).then(() => Promise.all([loadSettings(), loadData(db)])).then(() => {
  server.listen(Number(PORT), '0.0.0.0', () => console.log(`EasyStocks server on ${PORT}`));
  setInterval(sweep, 60_000); void sweep();
  setInterval(() => void refreshData(db), 30 * 60_000); void refreshData(db);
}).catch((e) => { console.error('start', e.message); process.exit(1); });
process.on('SIGTERM', () => server.close(() => db.end().then(() => process.exit(0))));
