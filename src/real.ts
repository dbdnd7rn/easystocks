/**
 * Real history, used by "Ask EasyStocks" and the real price charts. Nothing in here is made up.
 *   S&P 500: Robert Shiller's data, monthly averages.  Gold: World Bank, dollars per ounce.  (both public domain)
 *   Malawi inflation: World Bank.  Kwacha: yearly average closing rates.
 *   Companies: end-of-day prices adjusted for share splits, sent by the server. Dividends are not included.
 * BEFORE LAUNCH: get a licensed price feed. The free company data here is for testing only.
 */
import { setRate } from './config';
import data from './realdata.json';

/** One value per month, starting at from. last is the newest daily price, when there is one. */
export type Series = { from: string; v: number[]; last?: { d: string; c: number; prev: number }; pe?: number };
export type RealData = { at: number; series: Record<string, Series>; rate: { v: number; at: number } | null };
export const KEYS = { SP500: 'S&P 500', GOLD: 'Gold' } as const;
/** Companies we have real history for. The keys are our tickers, the values are the names used by the data source. */
export const REAL_SYMS: Record<string, string> = { AAPL: 'AAPL', NVDA: 'NVDA', MSFT: 'MSFT', GOOGL: 'GOOG', META: 'META', TSLA: 'TSLA', NFLX: 'NFLX', ADBE: 'ADBE', CRM: 'CRM', UBER: 'UBER' };

const base: Record<string, Series> = { SP500: data.sp, GOLD: data.gold };
export let real: RealData = { at: 0, series: base, rate: null };
const ok = (s: unknown): s is Series => !!s && typeof s === 'object' && /^\d{4}-\d{2}$/.test((s as Series).from) && Array.isArray((s as Series).v) && (s as Series).v.length > 1 && (s as Series).v.every((x) => typeof x === 'number' && x > 0);
export function setReal(r: RealData | null | undefined) {
  if (!r || typeof r !== 'object') return;
  const series = { ...base };
  for (const [k, s] of Object.entries(r.series ?? {})) if (ok(s) && (!base[k] || s.v.length >= base[k].v.length)) series[k] = s;
  const rate = r.rate && r.rate.v > 100 && r.rate.v < 100000 ? r.rate : null;
  real = { at: r.at || 0, series, rate };
  if (rate) setRate(rate.v);
}

/* months are counted from year 0, so they can be added and compared */
export const mi = (ym: string) => { const [y, m] = ym.split('-').map(Number); return y * 12 + m - 1; };
export const first = (s: Series) => mi(s.from);
export const final = (s: Series) => first(s) + s.v.length - 1;
export const at = (s: Series, m: number) => s.v[m - first(s)];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (m: number) => `${MON[m % 12]} ${Math.floor(m / 12)}`;
export const monthTime = (m: number) => Date.UTC(Math.floor(m / 12), m % 12, 15);

/** Yearly averages sit in the middle of their year. The three sudden devaluations get their own points, because a straight line would miss them. */
const K: [number, number][] = [
  ...Object.entries(data.kwacha).filter(([y]) => !['2012', '2022', '2023'].includes(y)).map(([y, v]) => [Number(y) * 12 + 6, v] as [number, number]),
  [mi('2012-04'), 167], [mi('2012-05'), 255], [mi('2012-12'), 334], [mi('2022-04'), 815], [mi('2022-06'), 1021], [mi('2023-01'), 1025], [mi('2023-10'), 1165], [mi('2023-11'), 1685],
].sort((a, b) => (a as number[])[0] - (b as number[])[0]) as [number, number][];
export const KWACHA_FROM = K[0][0];
/** About how many kwacha a dollar cost in a month. */
export function kwacha(m: number, now: number, today: number) {
  const pts: [number, number][] = [...K.filter(([x]) => x < now), [now, today]];
  if (m <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (m <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + ((y - x) * (m - a)) / (b - a); }
  return today;
}
const CPI = Object.entries(data.inflation).map(([y, r]) => [Number(y), r as number] as const);
export const CPI_LAST = CPI[CPI.length - 1][0];
/** How many times more things in Malawi cost at the end of our records than in the given year. */
export const dearer = (year: number) => CPI.filter(([y]) => y > year).reduce((s, [, r]) => s * (1 + r / 100), 1);
