/**
 * Simulated market. Prices are SAMPLES, not live data.
 * Each price is a pure function of time, so charts, today's change and the
 * live ticks always agree with each other and survive a restart.
 * To go live, replace priceAt() and history() with your broker's market data.
 */
export type Stock = { sym: string; name: string; sector: string; base: number; vol: number; about: string };

export const STOCKS: Stock[] = [
  { sym: 'AAPL', name: 'Apple', sector: 'Tech', base: 268, vol: 0.27, about: 'Makes the iPhone, Mac and Apple Watch, and runs the App Store and iCloud.' },
  { sym: 'NVDA', name: 'Nvidia', sector: 'Tech', base: 186, vol: 0.48, about: 'Designs the chips behind most AI systems and many gaming computers.' },
  { sym: 'MSFT', name: 'Microsoft', sector: 'Tech', base: 492, vol: 0.24, about: 'Makes Windows, Office and Xbox, and rents out computing power through Azure.' },
  { sym: 'GOOGL', name: 'Alphabet', sector: 'Tech', base: 291, vol: 0.3, about: 'Owns Google Search, YouTube and Android. Most of its money comes from ads.' },
  { sym: 'AMZN', name: 'Amazon', sector: 'Tech', base: 231, vol: 0.32, about: 'The biggest online shop in the US, and a major provider of cloud computing.' },
  { sym: 'META', name: 'Meta', sector: 'Tech', base: 648, vol: 0.36, about: 'Owns Facebook, Instagram and WhatsApp, and earns mostly from ads.' },
  { sym: 'TSLA', name: 'Tesla', sector: 'Cars', base: 432, vol: 0.58, about: 'Builds electric cars, batteries and solar products.' },
  { sym: 'F', name: 'Ford', sector: 'Cars', base: 13.2, vol: 0.34, about: 'Has built cars and trucks since 1903, including the Ranger pickup.' },
  { sym: 'KO', name: 'Coca-Cola', sector: 'Food and drink', base: 71, vol: 0.15, about: 'Sells Coca-Cola, Fanta, Sprite and other drinks almost everywhere in the world.' },
  { sym: 'MCD', name: "McDonald's", sector: 'Food and drink', base: 306, vol: 0.17, about: 'Runs one of the largest fast-food chains in the world, mostly through franchises.' },
  { sym: 'SBUX', name: 'Starbucks', sector: 'Food and drink', base: 87, vol: 0.31, about: 'Buys, roasts and sells coffee through its own and licensed cafes.' },
  { sym: 'NKE', name: 'Nike', sector: 'Everyday', base: 66, vol: 0.33, about: 'Sells sports shoes and clothes, including the Jordan and Converse brands.' },
  { sym: 'DIS', name: 'Disney', sector: 'Everyday', base: 112, vol: 0.28, about: 'Makes films and TV, runs theme parks and owns the Disney+ streaming service.' },
  { sym: 'NFLX', name: 'Netflix', sector: 'Everyday', base: 104, vol: 0.35, about: 'Streams films and series to paying members around the world.' },
  { sym: 'V', name: 'Visa', sector: 'Money', base: 344, vol: 0.19, about: 'Runs the network that moves card payments between shops and banks.' },
  { sym: 'MA', name: 'Mastercard', sector: 'Money', base: 561, vol: 0.2, about: 'Runs a global card payment network, much like Visa.' },
  { sym: 'VOO', name: 'S&P 500 fund', sector: 'Funds', base: 628, vol: 0.15, about: 'A Vanguard fund that holds about 500 of the largest US companies in one share.' },
  { sym: 'QQQ', name: 'Nasdaq 100 fund', sector: 'Funds', base: 611, vol: 0.2, about: 'An Invesco fund that holds 100 of the largest companies on the Nasdaq exchange.' },
];
export const SECTORS = ['All', 'Tech', 'Funds', 'Food and drink', 'Everyday', 'Cars', 'Money'];
const bySym: Record<string, Stock> = Object.fromEntries(STOCKS.map((s) => [s.sym, s]));
export const stock = (sym: string) => bySym[sym];

export const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 26);
const WAVES = [160, 61, 23, 8.3, 3.1, 1.1, 0.37, 0.12, 0.041, 0.013, 0.004, 0.0011]; // days

function hash(seed: number, i: number) {
  let h = Math.imul(seed ^ (i | 0), 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}
const seedOf = (sym: string) => [...sym].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) + 7, 11);

function noise(s: Stock, t: number) {
  const days = (t - T0) / DAY;
  const seed = seedOf(s.sym);
  let sum = 0;
  WAVES.forEach((p, k) => {
    const x = days / p + 1000 + k * 0.37;
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    sum += (hash(seed + k * 7919, i) * (1 - u) + hash(seed + k * 7919, i + 1) * u) * Math.sqrt(p / 365) * 0.8;
  });
  return sum * s.vol;
}

export function priceAt(sym: string, t: number) {
  const s = stock(sym);
  const p = s.base * Math.exp(0.07 * ((t - T0) / DAY / 365) + noise(s, t) - noise(s, T0));
  return Math.round(p * 100) / 100;
}
export const dayChange = (sym: string, t: number) => priceAt(sym, t) / priceAt(sym, t - DAY) - 1;

export const RANGES = { '1D': 1, '1W': 7, '1M': 30, '6M': 182, '1Y': 365 } as const;
export type Range = keyof typeof RANGES;
export type Point = { t: number; v: number };

export function sample(f: (t: number) => number, now: number, days: number, n = 80): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const t = now - days * DAY * (1 - i / (n - 1));
    return { t, v: f(t) };
  });
}
export const history = (sym: string, r: Range, now: number, n?: number) => sample((t) => priceAt(sym, t), now, RANGES[r], n);
