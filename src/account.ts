/** Account maths. Cash is always whole US cents, so nothing is lost to rounding. */
import { FEE, MIN_CENTS, RATE, DEMO_NAME } from './config';
import { DAY, priceAt } from './market';

export type Tx = {
  id: string; t: number; kind: 'buy' | 'sell' | 'add' | 'withdraw';
  cents: number; fee: number; sym?: string; shares?: number; price?: number; method?: string;
};
export type Holding = { shares: number; cost: number };
export type Account = { name: string; cash: number; holdings: Record<string, Holding>; txs: Tx[]; watch: string[] };
export type Result = { ok: true; account: Account; tx: Tx } | { ok: false; why: string };

const SHARE_UNIT = 1e6; // shares are kept to 6 decimals
export const feeFor = (cents: number) => Math.max(1, Math.round(cents * FEE));
export const toCents = (mwk: number) => Math.floor((mwk / RATE) * 100 + 1e-9);
export const toMwk = (cents: number) => Math.round((cents / 100) * RATE);
export const newAccount = (name: string): Account => ({ name, cash: 0, holdings: {}, txs: [], watch: ['VOO'] });

export const holdingCents = (h: Holding, price: number) => Math.round(h.shares * price * 100);

let n = 0;
const make = (t: number, x: Omit<Tx, 'id' | 't'>): Tx => ({ id: `${t}-${n++}`, t, ...x });
const push = (a: Account, tx: Tx, patch: Partial<Account>): Result =>
  ({ ok: true, tx, account: { ...a, ...patch, txs: [tx, ...a.txs] } });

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
  return push(a, make(t, { kind: 'add', cents, fee: 0, method }), { cash: a.cash + cents });
}
export function withdraw(a: Account, cents: number, method: string, t: number): Result {
  if (cents < MIN_CENTS) return { ok: false, why: 'Withdraw at least $1.' };
  if (cents > a.cash) return { ok: false, why: "That's more than your cash." };
  return push(a, make(t, { kind: 'withdraw', cents, fee: 0, method }), { cash: a.cash - cents });
}

export const sharesCents = (a: Account, t: number) =>
  Object.entries(a.holdings).reduce((s, [sym, h]) => s + holdingCents(h, priceAt(sym, t)), 0);
export const netAdded = (a: Account) => a.txs.reduce((s, x) => s + (x.kind === 'add' ? x.cents : x.kind === 'withdraw' ? -x.cents : 0), 0);

/** Gain or loss at any past moment, replayed from the transactions. Deposits don't count as growth. */
export function gainAt(a: Account, t: number) {
  let cash = 0, added = 0;
  const own: Record<string, number> = {};
  for (const x of a.txs) {
    if (x.t > t) continue;
    if (x.kind === 'add') { cash += x.cents; added += x.cents; }
    if (x.kind === 'withdraw') { cash -= x.cents; added -= x.cents; }
    if (x.kind === 'buy') { cash -= x.cents; own[x.sym!] = (own[x.sym!] ?? 0) + x.shares!; }
    if (x.kind === 'sell') { cash += x.cents - x.fee; own[x.sym!] = (own[x.sym!] ?? 0) - x.shares!; }
  }
  return cash - added + Object.entries(own).reduce((s, [sym, q]) => s + Math.round(q * priceAt(sym, t) * 100), 0);
}

/** A lived-in sample account for showing the app. */
export function sampleAccount(now: number): Account {
  let a = newAccount(DEMO_NAME);
  const go = (r: Result) => { if (r.ok) a = r.account; };
  const at = (d: number) => now - d * DAY;
  go(add(a, 6000, 'Airtel Money', at(44)));
  go(buy(a, 'AAPL', 1500, at(43.8)));
  go(buy(a, 'NVDA', 1500, at(37.2)));
  go(buy(a, 'KO', 800, at(25.6)));
  go(add(a, 3000, 'TNM Mpamba', at(16.1)));
  go(buy(a, 'TSLA', 1000, at(15.9)));
  go(buy(a, 'VOO', 2000, at(9.4)));
  go(buy(a, 'NKE', 500, at(4.3)));
  go(sell(a, 'AAPL', 400, false, at(1.2)));
  return { ...a, watch: ['VOO', 'MSFT'] };
}
