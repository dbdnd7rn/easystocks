/**
 * Simulated market. Prices are SAMPLES, not live data.
 * Each price is a pure function of time, so charts, today's change and the
 * live ticks always agree with each other and survive a restart.
 * To go live, replace priceAt() and history() with your broker's market data.
 */
/** base = sample price in dollars, vol = how much it swings in a year, home = head office, or the manager for a fund. */
export type Stock = { sym: string; name: string; sector: string; base: number; vol: number; about: string; home: string; since: number; country: string };
type Row = [string, string, string, number, number, string, string, number, string];
const ROWS: Row[] = [
  ['AAPL', 'Apple', 'Tech', 345.67, 0.27, 'Makes the iPhone, Mac and Apple Watch, and runs the App Store and iCloud.', 'Cupertino, California', 1976, 'US'],
  ['NVDA', 'Nvidia', 'Tech', 141.83, 0.48, 'Designs the chips behind most AI systems and many gaming computers.', 'Santa Clara, California', 1993, 'US'],
  ['MSFT', 'Microsoft', 'Tech', 466.63, 0.24, 'Makes Windows, Office and Xbox, and rents out computing power through Azure.', 'Redmond, Washington', 1975, 'US'],
  ['GOOGL', 'Alphabet', 'Tech', 289.2, 0.3, 'Owns Google Search, YouTube and Android. Most of its money comes from ads.', 'Mountain View, California', 1998, 'US'],
  ['AMZN', 'Amazon', 'Tech', 231, 0.32, 'The biggest online shop in the US, and a major provider of cloud computing.', 'Seattle, Washington', 1994, 'US'],
  ['META', 'Meta', 'Tech', 736.89, 0.36, 'Owns Facebook, Instagram and WhatsApp, and earns mostly from ads.', 'Menlo Park, California', 2004, 'US'],
  ['AMD', 'AMD', 'Tech', 214, 0.5, 'Designs processors and graphics chips for computers, consoles and data centres.', 'Santa Clara, California', 1969, 'US'],
  ['INTC', 'Intel', 'Tech', 37, 0.46, "Makes the processors inside many of the world's laptops and servers.", 'Santa Clara, California', 1968, 'US'],
  ['ADBE', 'Adobe', 'Tech', 209.3, 0.33, 'Makes Photoshop, Premiere and Acrobat, sold as monthly subscriptions.', 'San Jose, California', 1982, 'US'],
  ['CRM', 'Salesforce', 'Tech', 156.67, 0.32, 'Sells software that companies use to keep track of their customers.', 'San Francisco, California', 1999, 'US'],
  ['TSLA', 'Tesla', 'Cars', 393.52, 0.58, 'Builds electric cars, batteries and solar products.', 'Austin, Texas', 2003, 'US'],
  ['F', 'Ford', 'Cars', 13.2, 0.34, 'Has built cars and trucks since 1903, including the Ranger pickup.', 'Dearborn, Michigan', 1903, 'US'],
  ['GM', 'General Motors', 'Cars', 79, 0.35, 'Builds Chevrolet, GMC, Buick and Cadillac cars and trucks.', 'Detroit, Michigan', 1908, 'US'],
  ['TM', 'Toyota', 'Cars', 213, 0.24, 'Builds the Hilux, Corolla and Land Cruiser, and owns Lexus.', 'Toyota City, Japan', 1937, 'Japan'],
  ['KO', 'Coca-Cola', 'Food and drink', 71, 0.15, 'Sells Coca-Cola, Fanta, Sprite and other drinks almost everywhere in the world.', 'Atlanta, Georgia', 1892, 'US'],
  ['PEP', 'PepsiCo', 'Food and drink', 146, 0.17, "Sells Pepsi, Lay's, Doritos and Quaker foods.", 'Purchase, New York', 1965, 'US'],
  ['MCD', "McDonald's", 'Food and drink', 306, 0.17, 'Runs one of the largest fast-food chains in the world, mostly through franchises.', 'Chicago, Illinois', 1955, 'US'],
  ['SBUX', 'Starbucks', 'Food and drink', 87, 0.31, 'Buys, roasts and sells coffee through its own and licensed cafes.', 'Seattle, Washington', 1971, 'US'],
  ['NKE', 'Nike', 'Everyday', 66, 0.33, 'Sells sports shoes and clothes, including the Jordan and Converse brands.', 'Beaverton, Oregon', 1964, 'US'],
  ['WMT', 'Walmart', 'Everyday', 113, 0.2, 'Runs the largest chain of supermarkets and discount stores in the world.', 'Bentonville, Arkansas', 1962, 'US'],
  ['COST', 'Costco', 'Everyday', 884, 0.22, 'Runs warehouse shops where members pay a yearly fee to buy in bulk.', 'Issaquah, Washington', 1983, 'US'],
  ['PG', 'Procter & Gamble', 'Everyday', 145, 0.16, 'Makes household brands such as Pampers, Gillette, Ariel and Oral-B.', 'Cincinnati, Ohio', 1837, 'US'],
  ['UL', 'Unilever', 'Everyday', 64, 0.18, 'Makes everyday brands such as Vaseline, Dove, Sunlight and Knorr.', 'London, UK', 1929, 'UK'],
  ['DIS', 'Disney', 'Fun', 112, 0.28, 'Makes films and TV, runs theme parks and owns the Disney+ streaming service.', 'Burbank, California', 1923, 'US'],
  ['NFLX', 'Netflix', 'Fun', 65.59, 0.35, 'Streams films and series to paying members around the world.', 'Los Gatos, California', 1997, 'US'],
  ['SPOT', 'Spotify', 'Fun', 584, 0.42, 'Streams music and podcasts, paid for by members and by ads.', 'Stockholm, Sweden', 2006, 'Sweden'],
  ['SONY', 'Sony', 'Fun', 28, 0.27, 'Makes PlayStation, cameras and TVs, and owns music and film studios.', 'Tokyo, Japan', 1946, 'Japan'],
  ['ABNB', 'Airbnb', 'Travel', 136, 0.36, 'Runs the website where people rent out homes and rooms to travellers.', 'San Francisco, California', 2008, 'US'],
  ['UBER', 'Uber', 'Travel', 61.67, 0.38, 'Connects riders with drivers, and delivers food through Uber Eats.', 'San Francisco, California', 2009, 'US'],
  ['BA', 'Boeing', 'Travel', 214, 0.36, 'Builds passenger jets such as the 737 and 787, and military aircraft.', 'Arlington, Virginia', 1916, 'US'],
  ['V', 'Visa', 'Money', 344, 0.19, 'Runs the network that moves card payments between shops and banks.', 'San Francisco, California', 1958, 'US'],
  ['MA', 'Mastercard', 'Money', 561, 0.2, 'Runs a global card payment network, much like Visa.', 'Purchase, New York', 1966, 'US'],
  ['JPM', 'JPMorgan Chase', 'Money', 318, 0.23, 'The largest bank in the US, serving families, companies and investors.', 'New York, New York', 1799, 'US'],
  ['PYPL', 'PayPal', 'Money', 61, 0.38, 'Runs online payments, including PayPal and Venmo.', 'San Jose, California', 1998, 'US'],
  ['BRK.B', 'Berkshire Hathaway', 'Money', 502, 0.17, 'Owns insurers, a railway and energy firms, plus large stakes in other companies.', 'Omaha, Nebraska', 1839, 'US'],
  ['JNJ', 'Johnson & Johnson', 'Health', 206, 0.16, 'Makes prescription medicines and equipment used in surgery.', 'New Brunswick, New Jersey', 1886, 'US'],
  ['PFE', 'Pfizer', 'Health', 25, 0.25, 'Develops and sells medicines and vaccines.', 'New York, New York', 1849, 'US'],
  ['LLY', 'Eli Lilly', 'Health', 1040, 0.35, 'Makes medicines, best known today for diabetes and weight loss.', 'Indianapolis, Indiana', 1876, 'US'],
  ['NVO', 'Novo Nordisk', 'Health', 51, 0.42, 'Makes insulin and other medicines for diabetes and weight loss.', 'Bagsvaerd, Denmark', 1923, 'Denmark'],
  ['XOM', 'ExxonMobil', 'Energy and industry', 117, 0.24, 'Finds, refines and sells oil and gas around the world.', 'Spring, Texas', 1882, 'US'],
  ['CVX', 'Chevron', 'Energy and industry', 150, 0.23, 'Produces oil and gas, and sells fuel under the Chevron, Texaco and Caltex names.', 'Houston, Texas', 1879, 'US'],
  ['SHEL', 'Shell', 'Energy and industry', 73, 0.23, 'Produces oil and gas, and runs fuel stations in many countries.', 'London, UK', 1907, 'UK'],
  ['CAT', 'Caterpillar', 'Energy and industry', 583, 0.3, 'Builds the yellow diggers, bulldozers and engines used in mining and construction.', 'Irving, Texas', 1925, 'US'],
  ['BABA', 'Alibaba', 'Tech', 152, 0.45, "Runs some of China's biggest online shops and a cloud computing business.", 'Hangzhou, China', 1999, 'China'],
  ['VOO', 'S&P 500 fund', 'Funds', 628, 0.15, 'Holds about 500 of the largest US companies in one share.', 'Vanguard', 2010, 'US'],
  ['VTI', 'Whole US market fund', 'Funds', 336, 0.155, 'Holds thousands of US companies, from the largest to the small ones.', 'Vanguard', 2001, 'US'],
  ['QQQ', 'Nasdaq 100 fund', 'Funds', 611, 0.2, 'Holds 100 of the largest companies on the Nasdaq exchange, leaning heavily to tech.', 'Invesco', 1999, 'US'],
  ['VT', 'Whole world fund', 'Funds', 141, 0.145, 'Holds thousands of companies from the US and dozens of other countries.', 'Vanguard', 2008, 'World'],
  ['EZA', 'South Africa fund', 'Funds', 66, 0.25, 'Holds large companies listed in South Africa.', 'iShares', 2003, 'South Africa'],
  ['GLD', 'Gold fund', 'Funds', 392, 0.17, 'Follows the price of gold, backed by gold bars held in vaults.', 'State Street', 2004, 'US'],
];
export const STOCKS: Stock[] = ROWS.map(([sym, name, sector, base, vol, about, home, since, country]) => ({ sym, name, sector, base, vol, about, home, since, country }));
export const SECTORS = ['All', 'Watching', 'Funds', 'Tech', 'Food and drink', 'Everyday', 'Fun', 'Cars', 'Money', 'Health', 'Energy and industry', 'Travel', 'Outside the US'];
export const inSector = (s: Stock, sector: string, watch: string[]) =>
  sector === 'All' || (sector === 'Watching' ? watch.includes(s.sym) : sector === 'Outside the US' ? s.country !== 'US' : s.sector === sector);
export const swings = (s: Stock) => (s.vol < 0.2 ? 'Calmer than most' : s.vol < 0.35 ? 'Average' : 'Big swings');
const bySym: Record<string, Stock> = Object.fromEntries(STOCKS.map((s) => [s.sym, s]));
export const stock = (sym: string) => bySym[sym];

export const DAY = 86_400_000;
/** The ten companies in REAL_SYMS start from their real closing price on 24 December 2026. After that every practice price moves by itself. */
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

/** The main New York session, 9:30 to 16:00, turned into Malawi time (UTC+2). Holidays are not included. */
/** Days the New York Stock Exchange is shut. Add the next year each December. */
const CLOSED = ['2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24'];
export function usMarket(now: number) {
  const nth = (y: number, m: number, n: number) => { const d = new Date(Date.UTC(y, m, 1)).getUTCDay(); return Date.UTC(y, m, 1 + ((7 - d) % 7) + (n - 1) * 7, 7); };
  const y = new Date(now).getUTCFullYear();
  const summer = now >= nth(y, 2, 2) && now < nth(y, 10, 1) - 3_600_000;
  const off = summer ? 4 : 5;
  const ny = new Date(now - off * 3_600_000), mins = ny.getUTCHours() * 60 + ny.getUTCMinutes(), wd = ny.getUTCDay();
  const works = (d: Date) => d.getUTCDay() > 0 && d.getUTCDay() < 6 && !CLOSED.includes(d.toISOString().slice(0, 10));
  const work = works(ny), open = work && mins >= 570 && mins < 960;
  const opens = summer ? '15:30' : '16:30', closes = summer ? '22:00' : '23:00';
  let next = wd;
  if (!(work && mins < 570)) for (let k = 1; k < 7; k++) { const d = new Date(ny.getTime() + k * DAY); if (works(d)) { next = d.getUTCDay(); break; } }
  const name = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][next];
  return { open, opens, closes, day: name, today: work && mins < 570 };
}

/** Sample yearly dividends, as a share of the price. Only US companies and US-listed funds, so one tax rate fits all. */
const YIELD: Record<string, number> = {
  AAPL: 0.004, MSFT: 0.007, GOOGL: 0.003, META: 0.003, CRM: 0.006, F: 0.045, GM: 0.007, KO: 0.029, PEP: 0.039, MCD: 0.024, SBUX: 0.028, NKE: 0.024, WMT: 0.008, COST: 0.006, PG: 0.029,
  DIS: 0.009, V: 0.008, MA: 0.005, JPM: 0.019, JNJ: 0.025, PFE: 0.068, LLY: 0.006, XOM: 0.034, CVX: 0.045, CAT: 0.01, VOO: 0.012, VTI: 0.012, QQQ: 0.005, VT: 0.018, EZA: 0.03,
};
export const yieldOf = (sym: string) => YIELD[sym] ?? 0;
const QUARTER = 91 * DAY;
/** The sample payment days of a share after `from`, up to and including `to`. Four a year, on a different day for each share. */
export function payDays(sym: string, from: number, to: number) {
  if (!yieldOf(sym)) return [];
  const shift = (Math.abs(seedOf(sym)) % 91) * DAY + 14 * 3_600_000, out: number[] = [];
  for (let t = Math.ceil((from + 1 - shift) / QUARTER) * QUARTER + shift; t <= to && out.length < 60; t += QUARTER) out.push(t);
  return out;
}
