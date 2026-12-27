/** Account maths. Cash is always whole US cents, so nothing is lost to rounding. */
import { FEE, MIN_CENTS, RATE, DEMO_NAME } from './config';
import { price as fmt, usd } from './format';
import { DAY, payDays, priceAt, stock, yieldOf } from './market';

export type Tx = {
  id: string; t: number; kind: 'buy' | 'sell' | 'add' | 'withdraw' | 'dividend';
  cents: number; fee: number; sym?: string; shares?: number; price?: number; method?: string; auto?: boolean; tax?: number;
  /** Kwacha per dollar when money was added or withdrawn. */
  rate?: number;
};
/** What people tell us about themselves. All of it is optional. */
export type Me = { full: string; phone: string; email: string; district: string; work: string };
export const NO_ME: Me = { full: '', phone: '', email: '', district: '', work: '' };
export type Holding = { shares: number; cost: number };
export type Plan = { id: string; sym: string; cents: number; every: 'week' | 'month'; next: number; on: boolean };
export type Alert = { id: string; sym: string; dir: 'above' | 'below'; price: number };
/** Waits for a price. low = buy when it drops to the price, high = sell when it rises to it, stop = sell when it falls to it. */
export type Order = { id: string; sym: string; kind: 'low' | 'high' | 'stop'; cents: number; all: boolean; price: number; until: number };
export type Goal = { id: string; name: string; cents: number; by: number };
export type Note = { id: string; t: number; title: string; body: string; sym?: string; read: boolean };
export type Account = {
  name: string; cash: number; holdings: Record<string, Holding>; txs: Tx[]; watch: string[];
  plans: Plan[]; orders: Order[]; divAt: number; alerts: Alert[]; goals: Goal[]; notes: Note[]; lessons: string[]; verified: boolean; pin: string | null; me: Me; made: number;
};
export type Result = { ok: true; account: Account; tx: Tx } | { ok: false; why: string };

const SHARE_UNIT = 1e6; // shares are kept to 6 decimals
export const feeFor = (cents: number) => Math.max(1, Math.round(cents * FEE));
export const toCents = (mwk: number) => Math.floor((mwk / RATE) * 100 + 1e-9);
export const toMwk = (cents: number) => Math.round((cents / 100) * RATE);
export const newAccount = (name: string): Account => ({
  name, cash: 0, holdings: {}, txs: [], watch: ['VOO'], plans: [], orders: [], divAt: Date.now(), alerts: [], goals: [], notes: [], lessons: [], verified: false, pin: null, me: NO_ME, made: Date.now(),
});
/** Accounts saved by an older version of the app get the new fields. */
export const upgrade = (a: Partial<Account> | null): Account | null =>
  a ? { ...newAccount(a.name ?? ''), verified: (a.txs?.length ?? 0) > 0 && a.verified === undefined, made: a.txs?.length ? a.txs[a.txs.length - 1].t : Date.now(), ...a } : null;

export const holdingCents = (h: Holding, price: number) => Math.round(h.shares * price * 100);

let n = 0;
const make = (t: number, x: Omit<Tx, 'id' | 't'>): Tx => ({ id: `${uid()}`, t, ...x });
export const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const push = (a: Account, tx: Tx, patch: Partial<Account>): Result =>
  ({ ok: true, tx, account: { ...a, ...patch, txs: [tx, ...a.txs].sort((p, q) => q.t - p.t) } });

export function quoteBuy(cents: number, price: number) {
  const fee = feeFor(cents);
  return { fee, shares: Math.floor(((cents - fee) / 100 / price) * SHARE_UNIT) / SHARE_UNIT };
}

export function buy(a: Account, sym: string, cents: number, t: number): Result {
  if (cents < MIN_CENTS) return { ok: false, why: 'The smallest order is $1.' };
  if (cents > a.cash) return { ok: false, why: 'You need more cash for this order.' };
  const price = priceAt(sym, t);
  const { fee, shares } = quoteBuy(cents, price);
  const h = a.holdings[sym] ?? { shares: 0, cost: 0 };
  const next = { shares: Math.round((h.shares + shares) * SHARE_UNIT) / SHARE_UNIT, cost: h.cost + cents };
  return push(a, make(t, { kind: 'buy', cents, fee, sym, shares, price }), { cash: a.cash - cents, holdings: { ...a.holdings, [sym]: next } });
}

export function sell(a: Account, sym: string, cents: number, all: boolean, t: number): Result {
  const h = a.holdings[sym];
  if (!h) return { ok: false, why: "You don't own this share." };
  const price = priceAt(sym, t);
  const worth = holdingCents(h, price);
  const everything = all || cents >= worth;
  if (!everything && cents < MIN_CENTS) return { ok: false, why: 'The smallest order is $1.' };
  const gross = everything ? worth : cents;
  const shares = everything ? h.shares : Math.min(h.shares, Math.round((cents / 100 / price) * SHARE_UNIT) / SHARE_UNIT);
  const fee = Math.min(gross, feeFor(gross));
  const holdings = { ...a.holdings };
  const left = Math.round((h.shares - shares) * SHARE_UNIT) / SHARE_UNIT;
  if (left <= 0) delete holdings[sym];
  else holdings[sym] = { shares: left, cost: Math.round(h.cost * (left / h.shares)) };
  return push(a, make(t, { kind: 'sell', cents: gross, fee, sym, shares, price }), { cash: a.cash + gross - fee, holdings });
}

export function add(a: Account, cents: number, method: string, t: number): Result {
  if (cents < MIN_CENTS) return { ok: false, why: 'Add at least $1.' };
  return push(a, make(t, { kind: 'add', cents, fee: 0, method, rate: RATE }), { cash: a.cash + cents });
}
export function withdraw(a: Account, cents: number, method: string, t: number): Result {
  if (cents < MIN_CENTS) return { ok: false, why: 'Withdraw at least $1.' };
  if (cents > a.cash) return { ok: false, why: "That's more than your cash." };
  return push(a, make(t, { kind: 'withdraw', cents, fee: 0, method, rate: RATE }), { cash: a.cash - cents });
}

export const sharesCents = (a: Account, t: number) =>
  Object.entries(a.holdings).reduce((s, [sym, h]) => s + holdingCents(h, priceAt(sym, t)), 0);
export const netAdded = (a: Account) => a.txs.reduce((s, x) => s + (x.kind === 'add' ? x.cents : x.kind === 'withdraw' ? -x.cents : 0), 0);

/** Cash, shares and money added at any past moment, replayed from the transactions. */
export function stateAt(a: Account, t: number) {
  let cash = 0, added = 0;
  const own: Record<string, number> = {};
  for (const x of a.txs) {
    if (x.t > t) continue;
    if (x.kind === 'add') { cash += x.cents; added += x.cents; }
    if (x.kind === 'withdraw') { cash -= x.cents; added -= x.cents; }
    if (x.kind === 'dividend') cash += x.cents - (x.tax ?? 0);
    if (x.kind === 'buy') { cash -= x.cents; own[x.sym!] = (own[x.sym!] ?? 0) + x.shares!; }
    if (x.kind === 'sell') { cash += x.cents - x.fee; own[x.sym!] = (own[x.sym!] ?? 0) - x.shares!; }
  }
  const held = Object.entries(own).reduce((s, [sym, q]) => s + Math.round(q * priceAt(sym, t) * 100), 0);
  return { cash, held, added, own, total: cash + held };
}
/** Deposits don't count as growth. */
export const gainAt = (a: Account, t: number) => { const s = stateAt(a, t); return s.total - s.added; };

/* ---------- things that happen by themselves ---------- */
export const note = (a: Account, t: number, title: string, body: string, sym?: string): Account =>
  ({ ...a, notes: [{ id: uid(), t, title, body, sym, read: false }, ...a.notes].sort((p, q) => q.t - p.t).slice(0, 60) });

export function nextDate(t: number, every: Plan['every']) {
  if (every === 'week') return t + 7 * DAY;
  const d = new Date(t), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + 1);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d.getTime();
}
/** Runs every automatic buy and price alert that is due. Returns the same object when nothing happened. */
export function runDue(a: Account, now: number): Account {
  let acc = a;
  for (const p of a.plans) {
    if (!p.on) continue;
    let next = p.next;
    for (let i = 0; next <= now && i < 60; i++) {
      const r = buy(acc, p.sym, p.cents, next), name = stock(p.sym).name;
      if (r.ok) {
        r.tx.auto = true;
        acc = note(r.account, next, `Bought ${usd(p.cents)} of ${name}`, 'Your automatic buy went through.', p.sym);
      } else acc = note(acc, next, `Automatic buy of ${name} skipped`, 'There was not enough cash. Add money before the next one.', p.sym);
      next = nextDate(next, p.every);
    }
    if (next !== p.next) acc = { ...acc, plans: acc.plans.map((x) => (x.id === p.id ? { ...x, next } : x)) };
  }
  // Dividends: paid on the shares owned that day, after US tax.
  const syms = [...new Set(acc.txs.map((x) => x.sym).filter((s): s is string => !!s))];
  const paid = syms.flatMap((sym) => payDays(sym, a.divAt, now).map((t) => ({ sym, t }))).sort((p, q) => p.t - q.t);
  for (const { sym, t } of paid) {
    const cents = Math.round((stateAt(acc, t).own[sym] ?? 0) * priceAt(sym, t) * (yieldOf(sym) / 4) * 100);
    if (cents < 1) continue;
    const tax = Math.round(cents * US_TAX), name = stock(sym).name;
    const r = push(acc, make(t, { kind: 'dividend', cents, fee: 0, tax, sym }), { cash: acc.cash + cents - tax, divAt: t });
    if (r.ok) acc = note(r.account, t, `${name} paid you ${usd(cents - tax)}`, `A dividend of ${usd(cents)}, less ${usd(tax)} US tax.`, sym);
  }
  for (const o of a.orders) {
    const v = priceAt(o.sym, now), name = stock(o.sym).name, drop = () => { acc = { ...acc, orders: acc.orders.filter((y) => y.id !== o.id) }; };
    if (now > o.until) { drop(); acc = note(acc, now, `Your ${name} order ended`, `The price never reached ${fmt(o.price)}.`, o.sym); continue; }
    if (o.kind === 'high' ? v < o.price : v > o.price) continue;
    drop();
    const r = o.kind === 'low' ? buy(acc, o.sym, o.cents, now) : sell(acc, o.sym, o.cents, o.all, now);
    if (r.ok) { r.tx.auto = true; acc = note(r.account, now, `${o.kind === 'low' ? 'Bought' : 'Sold'} ${usd(r.tx.cents)} of ${name}`, `Your order went through at ${fmt(v)}.`, o.sym); }
    else acc = note(acc, now, `Your ${name} order didn't go through`, r.why, o.sym);
  }
  for (const x of a.alerts) {
    const v = priceAt(x.sym, now);
    if (x.dir === 'above' ? v >= x.price : v <= x.price) {
      acc = note(acc, now, `${stock(x.sym).name} is ${x.dir} ${fmt(x.price)}`, `The price is now ${fmt(v)}.`, x.sym);
      acc = { ...acc, alerts: acc.alerts.filter((y) => y.id !== x.id) };
    }
  }
  return acc;
}
export const MAX_ALERTS = 20;
export const MAX_ORDERS = 20;
export const US_TAX = 0.3;

/** Lightly scrambled so the PIN isn't stored in plain sight. The live app must keep it in the phone's secure storage. */
export const scramble = (pin: string) => { let h = 5381; for (const c of `es:${pin}`) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

/** Totals for one calendar month. */
export function statement(a: Account, year: number, month: number, now: number) {
  const from = new Date(year, month, 1).getTime(), to = Math.min(new Date(year, month + 1, 1).getTime() - 1, now);
  const txs = a.txs.filter((x) => x.t >= from && x.t <= to);
  const sum = (k: Tx['kind']) => txs.filter((x) => x.kind === k).reduce((s, x) => s + x.cents, 0);
  const open = stateAt(a, from - 1), close = stateAt(a, to);
  const added = sum('add'), withdrawn = sum('withdraw');
  return { from, to, txs, added, withdrawn, bought: sum('buy'), sold: sum('sell'), dividends: txs.reduce((s, x) => s + (x.kind === 'dividend' ? x.cents - (x.tax ?? 0) : 0), 0), fees: txs.reduce((s, x) => s + x.fee, 0), open, close, change: close.total - open.total - added + withdrawn };
}
export function insights(a: Account, t: number) {
  const held = Object.entries(a.holdings).map(([sym, h]) => { const worth = holdingCents(h, priceAt(sym, t)); return { sym, worth, gain: worth - h.cost, pct: h.cost ? worth / h.cost - 1 : 0 }; }).sort((p, q) => q.worth - p.worth);
  const total = held.reduce((s, x) => s + x.worth, 0);
  const by: Record<string, number> = {};
  for (const x of held) { const k = stock(x.sym).sector; by[k] = (by[k] ?? 0) + x.worth; }
  const sectors = Object.entries(by).map(([name, worth]) => ({ name, worth, share: total ? worth / total : 0 })).sort((p, q) => q.worth - p.worth);
  const ranked = [...held].sort((p, q) => q.pct - p.pct);
  return { held, total, sectors, best: ranked[0], worst: ranked[ranked.length - 1], fees: a.txs.reduce((s, x) => s + x.fee, 0), trades: a.txs.filter((x) => x.kind === 'buy' || x.kind === 'sell').length, dividends: a.txs.reduce((s, x) => s + (x.kind === 'dividend' ? x.cents - (x.tax ?? 0) : 0), 0) };
}
/** What regular saving could become at a yearly rate. An example, never a promise. */
export function grow(startCents: number, monthly: number, years: number, rate: number) {
  const m = Math.pow(1 + rate, 1 / 12) - 1;
  let v = startCents;
  for (let i = 0; i < years * 12; i++) v = v * (1 + m) + monthly;
  return Math.round(v);
}

/** A lived-in sample account for showing the app. */
export function sampleAccount(now: number): Account {
  let a: Account = { ...newAccount(DEMO_NAME), divAt: now - 110 * DAY, made: now - 102 * DAY, me: { full: 'Chisomo Banda', phone: '', email: '', district: 'Lilongwe', work: 'Teacher' } };
  const go = (r: Result) => { if (r.ok) a = r.account; };
  const at = (d: number) => now - d * DAY;
  go(add(a, 1000, 'Airtel Money', at(102)));
  go(buy(a, 'KO', 800, at(100.4)));
  go(add(a, 5000, 'Airtel Money', at(44)));
  go(buy(a, 'AAPL', 1500, at(43.8)));
  go(buy(a, 'NVDA', 1500, at(37.2)));
  go(add(a, 3000, 'TNM Mpamba', at(16.1)));
  go(buy(a, 'TSLA', 1000, at(15.9)));
  go(buy(a, 'VOO', 2000, at(9.4)));
  go(buy(a, 'NKE', 500, at(4.3)));
  go(sell(a, 'AAPL', 400, false, at(1.2)));
  a = { ...a, watch: ['VOO', 'MSFT', 'TM'], verified: true, lessons: ['share'] };
  a = { ...a, plans: [{ id: uid(), sym: 'VOO', cents: 500, every: 'month', next: nextDate(at(9.4), 'month'), on: true }] };
  const by = new Date(now); by.setMonth(by.getMonth() + 9);
  a = { ...a, goals: [{ id: uid(), name: 'School fees', cents: 25000, by: by.getTime() }] };
  a = note(a, at(102), 'Welcome to EasyStocks', 'This is a sample account with virtual money. Try anything you like.');
  a = { ...a, orders: [{ id: uid(), sym: 'NVDA', kind: 'low', cents: 500, all: false, price: Math.round(priceAt('NVDA', now) * 90) / 100, until: now + 60 * DAY }] };
  return note(runDue(a, now), at(1.2), 'Sold $4.00 of Apple', 'The money is in your cash, ready to use.', 'AAPL');
}
