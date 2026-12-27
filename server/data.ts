/** Real numbers from outside: exchange rate, S&P 500, gold and company prices. Fetched at most twice a day and kept in the database. */
import { Pool } from 'pg';
import { setRate } from '../src/config';
import { KEYS, REAL_SYMS, RealData, Series } from '../src/real';

/** Only changed when testing on a computer that can't reach the usual addresses. */
const COMPANY = process.env.COMPANY_URL ?? 'https://pubmarks.github.io/datasets/stocks/{sym}/ohlcv.csv';
const FX = process.env.FX_URL ?? 'https://open.er-api.com/v6/latest/USD';
const RAW = 'https://raw.githubusercontent.com/datasets';
const MAX_AGE = 12 * 3600_000;

export type Source = { name: string; ok: boolean; at: number; upTo: string; why?: string };
let data: RealData = { at: 0, series: {}, rate: null }, sources: Source[] = [], tried = 0, running: Promise<void> | null = null;

async function get(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(40_000), headers: { 'user-agent': 'EasyStocks test server' } });
  if (!r.ok) throw new Error(`answered ${r.status}`);
  const s = await r.text();
  if (s.length > 8_000_000) throw new Error('too big');
  return s;
}
const rows = (csv: string) => { const [h, ...l] = csv.trim().split(/\r?\n/), head = h.split(',').map((x) => x.trim().toLowerCase()); return { head, body: l.map((x) => x.split(',')) }; };
/** Monthly rows, checked for gaps. */
function monthly(csv: string, col: string, from: string): Series {
  const { head, body } = rows(csv), c = head.indexOf(col), out: [string, number][] = [];
  if (c < 0) throw new Error('unexpected columns');
  for (const r of body) { const d = r[0].slice(0, 7), v = Number(r[c]); if (d >= from && v > 0) out.push([d, Math.round(v * 100) / 100]); }
  return build(out);
}
function build(out: [string, number][]): Series {
  if (out.length < 2) throw new Error('no rows');
  let [y, m] = out[0][0].split('-').map(Number);
  for (const [d] of out) { if (d !== `${y}-${String(m).padStart(2, '0')}`) throw new Error(`gap at ${d}`); if (++m > 12) { m = 1; y++; } }
  return { from: out[0][0], v: out.map(([, v]) => v) };
}
/** Daily rows become one closing price per month, plus the newest day. */
function daily(csv: string): Series {
  const { head, body } = rows(csv), c = head.indexOf('close'), by = new Map<string, number>(), good: [string, number][] = [];
  if (c < 0) throw new Error('unexpected columns');
  for (const r of body) { const v = Number(r[c]); if (/^\d{4}-\d{2}-\d{2}$/.test(r[0]) && v > 0) good.push([r[0], v]); }
  good.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (good.length < 30) throw new Error('no rows');
  for (const [d, v] of good) by.set(d.slice(0, 7), v);
  const [d, last] = good[good.length - 1];
  if (Date.now() - Date.parse(d) > 45 * 86400_000) throw new Error(`stopped updating on ${d}`);
  return { ...build([...by]), last: { d, c: last, prev: good[good.length - 2][1] } };
}
const plainWhy = (e: unknown) => (e instanceof Error ? (e.name === 'TimeoutError' ? 'took too long' : e.message) : 'failed').slice(0, 80);

async function pull(db: Pool) {
  const next: RealData = { at: Date.now(), series: { ...data.series }, rate: data.rate }, seen: Source[] = [];
  const one = async (name: string, key: string, f: () => Promise<string>) => {
    try { seen.push({ name, ok: true, at: Date.now(), upTo: await f() }); } catch (e) { seen.push({ name, ok: false, at: Date.now(), upTo: sources.find((s) => s.name === name)?.upTo ?? '', why: plainWhy(e) }); console.error('data', key, plainWhy(e)); }
  };
  await one('Exchange rate', 'fx', async () => {
    const j = JSON.parse(await get(FX)), v = j.rates?.MWK, at = Number(j.time_last_update_unix) * 1000;
    if (typeof v !== 'number' || v < 100 || v > 100_000 || !(at > 0)) throw new Error('no kwacha rate in the answer');
    next.rate = { v: Math.round(v * 100) / 100, at }; setRate(v);
    return new Date(at).toISOString().slice(0, 10);
  });
  const months = (s: Series) => { const [y, m] = s.from.split('-').map(Number), k = y * 12 + m - 1 + s.v.length - 1; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`; };
  await one(KEYS.SP500, 'sp', async () => { const s = monthly(await get(`${RAW}/s-and-p-500/main/data/data.csv`), 'sp500', '1957-01'); next.series.SP500 = s; return months(s); });
  await one(KEYS.GOLD, 'gold', async () => { const s = monthly(await get(`${RAW}/gold-prices/main/data/monthly.csv`), 'price', '1968-01'); next.series.GOLD = s; return months(s); });
  for (const [sym, file] of Object.entries(REAL_SYMS)) await one(sym, sym, async () => { const s = daily(await get(COMPANY.replace('{sym}', file))); next.series[sym] = s; return s.last!.d; });
  data = next; sources = seen;
  await db.query("insert into cache(key,value) values('real',$1) on conflict (key) do update set value=excluded.value", [JSON.stringify({ data, sources })]);
}
/** Refreshes when old. After a failure it waits an hour before trying again. */
export function refreshData(db: Pool, force = false) {
  if (running) return running;
  const old = Date.now() - data.at > MAX_AGE || sources.some((s) => !s.ok);
  if (!force && (!old || Date.now() - tried < 3600_000)) return Promise.resolve();
  tried = Date.now();
  return (running = pull(db).catch((e) => console.error('data', plainWhy(e))).finally(() => { running = null; }));
}
export async function loadData(db: Pool) {
  const r = (await db.query<{ value: { data: RealData; sources: Source[] } }>("select value from cache where key='real'")).rows[0]?.value;
  if (r) { data = r.data; sources = r.sources; if (data.rate) setRate(data.rate.v); tried = data.at; }
}
export const realData = () => data;
export const dataSources = () => sources;
