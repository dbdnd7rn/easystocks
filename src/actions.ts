/**
 * Every change to an account goes through apply(). The app uses it for the demo account,
 * and the server uses the same function for real accounts, so both follow one set of rules.
 * Nothing in an action is trusted: the server gets these from the internet.
 */
import { Account, add, buy, MAX_ALERTS, Me, MAX_ORDERS, Order, nextDate, note, Plan, runDue, sell, Tx, uid, withdraw } from './account';
import { PAY_METHODS } from './config';
import { LESSONS } from './info';
import { priceAt, STOCKS } from './market';

export type Action =
  | { type: 'buy'; sym: string; cents: number }
  | { type: 'sell'; sym: string; cents: number; all: boolean }
  | { type: 'add' | 'withdraw'; cents: number; method: string }
  | { type: 'plan'; sym: string; cents: number; every: Plan['every']; soon: boolean }
  | { type: 'planOn'; id: string; on: boolean }
  | { type: 'planDrop' | 'alertDrop' | 'goalDrop' | 'orderDrop'; id: string }
  | { type: 'order'; sym: string; kind: Order['kind']; cents: number; all: boolean; price: number; days: number }
  | { type: 'alert'; sym: string; price: number }
  | { type: 'goal'; name: string; cents: number; by: number }
  | { type: 'watch'; sym: string }
  | { type: 'lesson'; id: string }
  | { type: 'name'; name: string }
  | { type: 'me'; me: Me }
  | { type: 'read' }
  | { type: 'verify' };
export type Outcome = { ok: true; account: Account; tx?: Tx } | { ok: false; why: string };
/** These ask for the PIN when one is set. */
export const MOVES = ['buy', 'sell', 'add', 'withdraw', 'plan', 'order'];

const MAX = 10_000_000; // $100,000
const no = (why: string): Outcome => ({ ok: false, why });
const yes = (account: Account): Outcome => ({ ok: true, account });
const amount = (c: unknown): c is number => typeof c === 'number' && Number.isSafeInteger(c) && c > 0 && c <= MAX;
const SYMS = new Set(STOCKS.map((s) => s.sym));
const known = (s: unknown): s is string => typeof s === 'string' && SYMS.has(s);
const cleanText = (s: unknown, max: number) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');
export const cleanName = (s: unknown) => cleanText(s, 40);
export const DISTRICTS = ['Balaka', 'Blantyre', 'Chikwawa', 'Chiradzulu', 'Chitipa', 'Dedza', 'Dowa', 'Karonga', 'Kasungu', 'Likoma', 'Lilongwe', 'Machinga', 'Mangochi', 'Mchinji', 'Mulanje', 'Mwanza', 'Mzimba', 'Neno', 'Nkhata Bay', 'Nkhotakota', 'Nsanje', 'Ntcheu', 'Ntchisi', 'Phalombe', 'Rumphi', 'Salima', 'Thyolo', 'Zomba', 'Outside Malawi'];

export function apply(a: Account, x: Action, t: number): Outcome {
  switch (x?.type) {
    case 'buy': return known(x.sym) && amount(x.cents) ? buy(a, x.sym, x.cents, t) : no('Check the amount and try again.');
    case 'sell': return known(x.sym) && (x.all === true || amount(x.cents)) ? sell(a, x.sym, x.all === true ? 0 : x.cents, x.all === true, t) : no('Check the amount and try again.');
    case 'add':
    case 'withdraw': {
      if (!amount(x.cents) || !PAY_METHODS.includes(x.method)) return no('Check the amount and try again.');
      if (x.type === 'add') return a.cash + x.cents > MAX ? no('The demo limit is $100,000 in cash.') : add(a, x.cents, x.method, t);
      return a.verified ? withdraw(a, x.cents, x.method, t) : no('Verify your identity first.');
    }
    case 'plan': {
      if (!known(x.sym) || !amount(x.cents) || x.cents < 100 || x.cents > 1_000_000 || !['week', 'month'].includes(x.every)) return no('Check the amount and try again.');
      if (a.plans.length >= 20) return no('You can have up to 20 automatic buys.');
      return yes(runDue({ ...a, plans: [...a.plans, { id: uid(), sym: x.sym, cents: x.cents, every: x.every, next: x.soon ? t : nextDate(t, x.every), on: true }] }, t));
    }
    case 'order': {
      if (!known(x.sym) || !['low', 'high', 'stop'].includes(x.kind) || ![7, 30, 90].includes(x.days) || typeof x.price !== 'number' || !(x.price > 0 && x.price < 1e6)) return no('Check the order and try again.');
      const all = x.all === true && x.kind !== 'low', price = Math.round(x.price * 100) / 100, v = priceAt(x.sym, t);
      if (!all && (!amount(x.cents) || x.cents < 100)) return no('The smallest order is $1.');
      if (x.kind !== 'low' && !a.holdings[x.sym]) return no("You don't own this share.");
      if (x.kind === 'high' ? price <= v : price >= v) return no(x.kind === 'high' ? 'Pick a price above the one now.' : 'Pick a price below the one now.');
      if (a.orders.length >= MAX_ORDERS) return no(`You can have up to ${MAX_ORDERS} waiting orders.`);
      return yes({ ...a, orders: [...a.orders, { id: uid(), sym: x.sym, kind: x.kind, cents: all ? 0 : x.cents, all, price, until: t + x.days * 86_400_000 }] });
    }
    case 'orderDrop': return yes({ ...a, orders: a.orders.filter((p) => p.id !== x.id) });
    case 'planOn': return yes({ ...a, plans: a.plans.map((p) => (p.id === x.id ? { ...p, on: x.on === true, next: p.next < t ? nextDate(t, p.every) : p.next } : p)) });
    case 'planDrop': return yes({ ...a, plans: a.plans.filter((p) => p.id !== x.id) });
    case 'alert': {
      if (!known(x.sym) || typeof x.price !== 'number' || !(x.price > 0 && x.price < 1e6)) return no('Enter a price.');
      if (a.alerts.length >= MAX_ALERTS) return no(`You can have up to ${MAX_ALERTS} alerts.`);
      const price = Math.round(x.price * 100) / 100, now = priceAt(x.sym, t);
      if (price === now) return no('Choose a price that is different from the one now.');
      return yes({ ...a, alerts: [...a.alerts, { id: uid(), sym: x.sym, dir: price > now ? 'above' : 'below', price }] });
    }
    case 'alertDrop': return yes({ ...a, alerts: a.alerts.filter((p) => p.id !== x.id) });
    case 'goal': {
      const name = cleanName(x.name);
      if (!name || typeof x.cents !== 'number' || !Number.isSafeInteger(x.cents) || x.cents < 100 || x.cents > 1e12 || typeof x.by !== 'number' || !(x.by > t && x.by < t + 40 * 366 * 86_400_000)) return no('Check the goal and try again.');
      if (a.goals.length >= 20) return no('You can have up to 20 goals.');
      return yes({ ...a, goals: [...a.goals, { id: uid(), name, cents: x.cents, by: x.by }] });
    }
    case 'goalDrop': return yes({ ...a, goals: a.goals.filter((p) => p.id !== x.id) });
    case 'watch': return known(x.sym) ? yes({ ...a, watch: a.watch.includes(x.sym) ? a.watch.filter((s) => s !== x.sym) : [...a.watch, x.sym] }) : no('Unknown share.');
    case 'lesson': return LESSONS.includes(x.id) ? yes(a.lessons.includes(x.id) ? a : { ...a, lessons: [...a.lessons, x.id] }) : no('Unknown lesson.');
    case 'name': { const name = cleanName(x.name); return name ? yes({ ...a, name }) : no('Enter a name.'); }
    case 'me': {
      const m = (x.me ?? {}) as Partial<Record<keyof Me, unknown>>, email = cleanText(m.email, 120).toLowerCase(), phone = cleanText(m.phone, 20), district = cleanText(m.district, 30);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return no("That email doesn't look right.");
      if (phone && (!/^[+\d\s()-]+$/.test(phone) || phone.replace(/\D/g, '').length < 9)) return no("That phone number doesn't look right.");
      if (district && !DISTRICTS.includes(district)) return no('Pick a district from the list.');
      return yes({ ...a, me: { full: cleanText(m.full, 60), phone, email, district, work: cleanText(m.work, 60) } });
    }
    case 'read': return yes({ ...a, notes: a.notes.map((n) => (n.read ? n : { ...n, read: true })) });
    case 'verify': return yes(a.verified ? a : note({ ...a, verified: true }, t, 'Identity verified', 'You can now withdraw money. This was a demo check, so no ID was collected.'));
    default: return no('Unknown action.');
  }
}
