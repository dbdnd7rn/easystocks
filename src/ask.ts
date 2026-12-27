/**
 * "Ask EasyStocks": reads a typed question and answers it with real history.
 * It runs inside the app. No outside AI is used, nothing typed is sent anywhere, and every number is worked out here.
 */
import { FEE, RATE } from './config';
import { Cur, group } from './format';
import { GLOSSARY } from './info';
import { STOCKS } from './market';
import { at, CPI_LAST, dearer, final, first, kwacha, KWACHA_FROM, mi, monthName, monthTime, real, REAL_SYMS, Series } from './real';

export type Query = { assets: string[]; amount: number; cur: Cur; monthly: boolean; mode: 'past' | 'future'; start: number; end: number; years: number };
export type LineData = { name: string; tone: 'main' | 'put' | 'alt' | 'alt2' | 'low' | 'high'; v: number[] };
export type Answer =
  | { kind: 'sum'; q: Query; title: string; big: string; up: boolean | null; sub: string; from: number; lines: LineData[]; bars: { name: string; v: number; main?: boolean }[]; barTitle: string; facts: [string, string][]; notes: string[]; chips: string[] }
  | { kind: 'text'; title: string; body: string; chips: string[]; sym?: string };

export const EXAMPLES = ['MK 50,000 in Apple 5 years ago', 'MK 20,000 a month in the S&P 500', 'Compare Tesla and Nvidia since 2020', 'If I save $10 a month for the next 10 years', '$100 in gold in 2015'];

/* ---------- names ---------- */
const NAME: Record<string, string> = { SP500: 'the S&P 500', GOLD: 'gold', ...Object.fromEntries(STOCKS.map((s) => [s.sym, s.name])) };
export const nameOf = (k: string) => NAME[k] ?? k;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const ALIAS: [RegExp, string][] = [
  [/\bs\s*(?:&|and|n)\s*p\b(?:\s*500)?|\bsp\s*500\b|\bvoo\b|\bvti\b|\b(?:us|american|whole|stock) (?:stock )?(?:market|companies|shares)\b|\b500 (?:biggest|largest )?(?:us )?companies\b|\bindex(?: fund)?\b/, 'SP500'],
  [/\bgold\b|\bgld\b/, 'GOLD'], [/\bgoogle\b|\byoutube\b|\bandroid\b/, 'GOOGL'], [/\bfacebook\b|\binstagram\b|\bwhatsapp\b/, 'META'], [/\bcoke\b|\bcoca[ -]?cola\b/, 'KO'],
  [/\bmcdonald'?s?\b/, 'MCD'], [/\biphone\b/, 'AAPL'], [/\bmercadolibre\b/, ''], [/\bj\.?p\.? ?morgan\b/, 'JPM'], [/\bexxon\b/, 'XOM'], [/\bberkshire\b|\bbuffett\b/, 'BRK.B'], [/\bpepsi\b/, 'PEP'], [/\bnasdaq\b/, 'QQQ'], [/\blilly\b/, 'LLY'], [/\bnovo\b/, 'NVO'],
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function assetsIn(raw: string) {
  const low = raw.toLowerCase(), hit: [number, string][] = [];
  const add = (i: number, k: string) => { if (k && i >= 0 && !hit.some(([, x]) => x === k)) hit.push([i, k]); };
  for (const [r, k] of ALIAS) add(low.search(r), k);
  for (const s of STOCKS) {
    if (!['Funds'].includes(s.sector)) add(low.search(new RegExp(`\\b${esc(s.name.toLowerCase())}(?:'s)?(?!\\w)`)), s.sym);
    if (s.sym.length >= 3 ? new RegExp(`\\b${esc(s.sym)}\\b`, 'i').test(raw) : new RegExp(`(?:^|\\s)${s.sym}(?=$|[\\s,.?!])`).test(raw)) if (!['CAT', 'META'].includes(s.sym) || raw.includes(s.sym)) add(s.sym === 'VOO' || s.sym === 'VTI' || s.sym === 'GLD' ? -1 : low.indexOf(s.sym.toLowerCase()), s.sym);
  }
  return hit.sort((a, b) => a[0] - b[0]).map(([, k]) => k).slice(0, 3);
}

/* ---------- numbers and time ---------- */
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
const N = `(?:\\d+(?:\\.\\d+)?|${Object.keys(WORDS).join('|')})`;
const num = (s: string) => WORDS[s] ?? Number(s);
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function moneyIn(low: string): { amount: number; cur: Cur | null } | null {
  const text = low.replace(/\bhalf a (thousand|million|billion)\b/g, '0.5 $1').replace(/\ba (hundred|thousand|million)\b/g, '1 $1').replace(/\b(one|two|three|four|five|ten|twenty|fifty) (hundred|thousand|million)\b/g, (_, a, b) => `${({ fifty: 50 } as Record<string, number>)[a] ?? WORDS[a]} ${b}`);
  const re = /(mwk|mk|usd|us\$|\$|k(?=\s?\d))?\s*(\d{1,3}(?:[, ]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(k\b|thousand\b|hundred\b|m\b|mil\b|million\b|billion\b|bn\b)?\s*(mwk\b|mk\b|kwachas?\b|usd\b|dollars?\b|bucks\b|\$)?/g;
  const found: { amount: number; cur: Cur | null; sure: number }[] = [];
  for (const m of text.matchAll(re)) {
    const [all, pre, n, mult, post] = m, after = text.slice(m.index + all.length), v = Number(n.replace(/[, ]/g, ''));
    if (!pre && !post && !mult && /^\s*(?:st|nd|rd|th|%|percent|years?|yrs?|y\b|months?|mos?\b|weeks?|days?|biggest|largest|companies)/.test(after)) continue;
    if (!pre && !post && !mult && /^\d{4}$/.test(n) && v >= 1900 && v <= 2100) continue;
    if (!pre && !post && /s\s*(?:&|and|n)?\s*p\s*$/.test(text.slice(0, m.index + (all.length - all.trimStart().length)))) continue;
    const x = v * (/^k$|thousand/.test(mult ?? '') ? 1e3 : mult === 'hundred' ? 100 : /^m$|mil/.test(mult ?? '') ? 1e6 : /b/.test(mult ?? '') ? 1e9 : 1);
    const c: Cur | null = /mk|mwk|kwacha/.test(`${pre ?? ''}${post ?? ''}`) || pre === 'k' ? 'MWK' : /\$|usd|dollar|buck/.test(`${pre ?? ''}${post ?? ''}`) ? 'USD' : null;
    if (x > 0) found.push({ amount: x, cur: c, sure: (c ? 2 : 0) + (mult ? 1 : 0) });
  }
  if (!found.length) return null;
  const best = found.reduce((a, b) => (b.sure > a.sure ? b : a));
  return { amount: best.amount, cur: best.cur ?? (/kwacha|\bmk\b|mwk/.test(low) ? 'MWK' : /dollar|usd|\$/.test(low) ? 'USD' : null) };
}
/** "march 2019", "2019" or nothing. */
function datesIn(low: string) {
  const out: number[] = [];
  for (const m of low.matchAll(/\b(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:of\s+)?)?((?:19[5-9]|20[0-4])\d)\b(?!\s*(?:kwacha|dollars?|mk|mwk|usd|years?|months?))/g)) {
    if (/(?:mk|mwk|\$|usd)\s*$/.test(low.slice(0, m.index))) continue;
    out.push(Number(m[2]) * 12 + (m[1] ? MONTHS.indexOf(m[1]) : 0));
  }
  return out;
}
function spanIn(low: string) {
  const m = new RegExp(`\\b(${N})(?:\\s+and\\s+a\\s+half)?\\s*-?\\s*(years?|yrs?|months?|mos?)\\b`).exec(low.replace(/\b(?:every|each|per|a) month\b(?! ago)/g, ' '));
  if (!m) return /\blast year\b/.test(low) ? { months: 12, ago: true } : /\bdecade\b/.test(low) ? { months: 120, ago: /ago|last|past/.test(low) } : null;
  const half = / and a half/.test(m[0]) ? 0.5 : 0, unit = m[2].startsWith('m') ? 1 : 12;
  return { months: Math.round((num(m[1]) + half) * unit), ago: /\b(?:ago|back|earlier)\b/.test(low.slice(m.index)) || /\b(?:last|past)\s+$/.test(low.slice(0, m.index)) };
}

/* ---------- words for amounts ---------- */
export function say(v: number, cur: Cur) {
  const a = Math.abs(v), s = v < 0 ? '-' : '';
  if (cur === 'MWK') return `${s}MK\u00a0${group(String(Math.round(a)))}`;
  return `${s}$${a >= 1000 || Number.isInteger(a) ? group(String(Math.round(a))) : a.toFixed(2)}`;
}
const pc = (x: number) => `${x > 0 ? '+' : ''}${Math.abs(x) >= 10 ? group(String(Math.round(x * 100))).replace('-,', '-') : (x * 100).toFixed(Math.abs(x) < 0.1 ? 1 : 0)}%`;
const span = (m: number) => (m < 12 || m % 12 ? (m < 24 ? `${m} ${m === 1 ? 'month' : 'months'}` : `${(m / 12).toFixed(1)} years`) : `${m / 12} ${m === 12 ? 'year' : 'years'}`);

/* ---------- the sums ---------- */
/** What the money was worth each month, in the currency asked for. */
export function run(s: Series, q: Pick<Query, 'amount' | 'cur' | 'monthly' | 'start' | 'end'>, fx: (m: number) => number) {
  const v: number[] = [], put: number[] = [];
  let units = 0, paid = 0;
  for (let m = q.start; m <= q.end; m++) {
    if (m === q.start || (q.monthly && m < q.end)) { units += q.amount / (q.cur === 'MWK' ? fx(m) : 1) / at(s, m); paid += q.amount; }
    v.push(units * at(s, m) * (q.cur === 'MWK' ? fx(m) : 1)); put.push(paid);
  }
  return { v, put };
}
export function worstFall(s: Series, start: number, end: number) {
  let peak = at(s, start), pm = start, worst = 0, a = start, b = start;
  for (let m = start; m <= end; m++) { const x = at(s, m); if (x > peak) { peak = x; pm = m; } if (x / peak - 1 < worst) { worst = x / peak - 1; a = pm; b = m; } }
  return { worst, from: a, to: b };
}
/** Every period of this length since 1957, so the range is what really happened, not a guess. */
export function ranges(months: number, monthly: boolean) {
  const s = real.series.SP500, n = s.v.length - months;
  const at10: number[] = [], at50: number[] = [], at90: number[] = [];
  const cols: number[][] = Array.from({ length: months + 1 }, () => []);
  for (let a = 0; a < n; a++) {
    let units = 0;
    for (let h = 0; h <= months; h++) { if (h === 0 || (monthly && h < months)) units += 1 / s.v[a + h]; cols[h].push(units * s.v[a + h]); }
  }
  for (const c of cols) { c.sort((x, y) => x - y); const p = (f: number) => c[Math.min(c.length - 1, Math.round(f * (c.length - 1)))]; at10.push(p(0.1)); at50.push(p(0.5)); at90.push(p(0.9)); }
  const paid = monthly ? months : 1, last = cols[months];
  return { low: at10, mid: at50, high: at90, worst: last[0], best: last[last.length - 1], lost: last.filter((x) => x < paid).length / last.length, count: last.length };
}

const text = (title: string, body: string, chips: string[] = EXAMPLES.slice(0, 3), sym?: string): Answer => ({ kind: 'text', title, body, chips, sym });

/* ---------- reading the question ---------- */
export function ask(raw: string, ctx: { cur: Cur; prev?: Query | null }): Answer {
  const said = raw.trim().slice(0, 300), low = said.toLowerCase().replace(/[’‘]/g, "'"), prev = ctx.prev ?? null;
  const today = RATE, sp = real.series.SP500, now = final(sp);
  if (!said) return text('Ask me a "what if"', 'Tell me how much, in what, and when.', EXAMPLES);

  const money = moneyIn(low), assets = assetsIn(said), dates = datesIn(low), time = spanIn(low);
  const monthly = /\b(?:every|each|per)\s+month\b|\bmonthly\b|\ba month\b(?! ago)|\/\s?month/.test(low), weekly = /\b(?:every|each|per)\s+week\b|\bweekly\b|\ba week\b(?! ago)/.test(low);
  const slots = (money ? 1 : 0) + (assets.length ? 1 : 0) + (dates.length || time ? 1 : 0);

  // Questions that are not sums.
  if (/\b(?:exchange rate|rate today|dollar rate|how much is (?:a|one|1) dollar)\b/.test(low) || (money && !dates.length && !time && !assets.length && /\b(?:in|to|into)\s+(?:kwacha|mk|mwk|dollars?|usd)\b/.test(low))) {
    const when = real.rate ? `on ${new Date(real.rate.at).getUTCDate()} ${monthName(new Date(real.rate.at).getUTCFullYear() * 12 + new Date(real.rate.at).getUTCMonth())}` : 'in our last saved copy';
    const toK = /\b(?:in|to|into)\s+(?:kwacha|mk|mwk)\b/.test(low), amt = money?.amount ?? 1, from: Cur = toK ? 'USD' : money?.cur ?? 'USD';
    return text(from === 'USD' ? `${say(amt, 'USD')} is about ${say(amt * today, 'MWK')}` : `${say(amt, 'MWK')} is about ${say(amt / today, 'USD')}`, `The middle rate was $1 = MK ${group(today.toFixed(2))} ${when}. A bank or authorised dealer will give you a different rate, and adds its own charge.`, ['MK 50,000 in the S&P 500 5 years ago', '$100 in gold in 2015']);
  }
  const define = /\b(?:what(?:'s| is| are| does)|explain|meaning of|define)\b/.test(low) && !money ? GLOSSARY.find(([w]) => new RegExp(`\\b${esc(w.toLowerCase())}s?\\b`).test(low)) : null;
  if (define) return text(define[0], define[1]);
  if (/\bshould i\b|\bwhich (?:one|share|stock|company)\b|\bwhat (?:should|to) (?:i )?(?:buy|invest)|\bbest (?:share|stock|company|investment)|\bgood (?:buy|investment|idea)\b|\bworth buying\b/.test(low) && !(money && (dates.length || time)))
    return text("I can't tell you what to buy", `I don't know your situation, and nobody knows which share will do well next. What I can do is show you how something really did in the past, including its worst fall.`, assets.length ? [`$100 in ${nameOf(assets[0])} 5 years ago`, `Compare ${nameOf(assets[0])} and the S&P 500 since 2018`] : EXAMPLES.slice(0, 3));
  if (/\b(?:will|going to|gonna)\b.*\b(?:go up|rise|increase|grow|crash|fall|drop|go down|double)\b|\bpredict|\bforecast|\btomorrow\b|\bnext week\b/.test(low) && !(money && time))
    return text('Nobody can know that', "Prices move on news that hasn't happened yet. I can show you what really happened over similar stretches of time, good and bad.", ['If I save $10 a month for the next 10 years', assets.length ? `$100 in ${nameOf(assets[0])} 5 years ago` : '$100 in the S&P 500 5 years ago']);
  if (/^(?:hi|hello|hey|moni|muli bwanji|help|what can you do)\b/.test(low) && !slots) return text('Hello! Ask me a "what if"', 'Tell me how much, in what, and when. I use real past prices and show you how the money would have moved.', EXAMPLES);

  const missing = /\b(?:in|into|on|of|buy|bought|about|and)\s+([A-Z][A-Za-z]{2,})/.exec(said)?.[1], known = missing && (assetsIn(missing).length || MONTHS.includes(missing.slice(0, 3).toLowerCase()) || /^(?:Malawi|Kwacha|Dollars?|January|The|Shares?|Stocks?|August|MWK|USD|Compare|America)$/i.test(missing));
  const crypto = /\b(?:bitcoin|btc|crypto|ethereum)\b/.exec(low)?.[0];
  if (!assets.length && (crypto || (missing && !known))) return text(`I don't have prices for ${crypto ? cap(crypto) : missing}`, 'I only answer with real prices I have on record. Try one of these instead.', ['$100 in Apple 5 years ago', '$100 in the S&P 500 5 years ago', '$100 in gold 5 years ago']);
  if (!slots && !prev) return text("I didn't catch that", 'Tell me how much, in what, and when. Like this:', EXAMPLES);
  if (!slots && !monthly && !/\b(?:kwacha|dollars?|usd|mk)\b/.test(low)) return text("I didn't catch that", 'Tell me how much, in what, and when. Like this:', EXAMPLES);

  // Fill the gaps from the last question, then from sensible defaults.
  const notes: string[] = [], guess: string[] = [];
  let keys = assets.length ? assets : prev?.assets ?? ['SP500'];
  // "compare with Nvidia" adds to the last question, "compare Tesla and Nvidia" starts a new one
  if (assets.length && prev && (/\b(?:with|against|versus|vs)\b/.test(low) || (assets.length === 1 && /\bcompare\b/.test(low)))) keys = [...new Set([...prev.assets, ...assets])].slice(0, 3);
  let cur: Cur = money?.cur ?? (/\bkwacha\b|\bmk\b|\bmwk\b/.test(low) ? 'MWK' : /\bdollars?\b|\busd\b/.test(low) ? 'USD' : prev?.cur ?? ctx.cur);
  let amount = money?.amount ?? (prev ? (prev.cur === cur ? prev.amount : cur === 'MWK' ? prev.amount * today : prev.amount / today) : cur === 'MWK' ? 50000 : 100);
  if (!money && !prev) guess.push(say(amount, cur));
  if (!assets.length && !prev) guess.push('the S&P 500, the 500 biggest US companies together');
  if (money && !money.cur && !prev) guess.push(cur === 'MWK' ? 'kwacha' : 'dollars');
  let every = monthly || weekly || (!money && !!prev?.monthly && !/\bonce\b|\blump\b/.test(low));
  if (weekly && money) { amount = (amount * 52) / 12; notes.push(`I turned the weekly amount into ${say(amount, cur)} a month.`); }
  if (amount > (cur === 'MWK' ? 1e13 : 1e10)) return text('That number is too big for me', 'Try a smaller amount.');

  const pastWord = /\b(?:ago|since|had|invested|would (?:i|it|have)|bought|back in|put in|made|have made|last|past)\b/.test(low), futureWord = /\b(?:next|from now|will|future|in the coming|if i (?:invest|save|put|start|keep)|start(?:ing)? (?:now|today)|save|saving)\b/.test(low);
  const isTime = dates.length > 0 || !!time;
  let mode: Query['mode'] = dates.some((d) => d > now) ? 'future' : dates.length || time?.ago ? 'past' : /\bnext\b|\bfrom now\b|\bwill\b|\bfuture\b/.test(low) ? 'future' : /\bin (?:the )?\S+ (?:years?|months?)\b/.test(low) && !/\b(?:made|had|invested|bought|earned|did)\b/.test(low) ? 'future' : prev?.mode === 'future' && !!time && !assets.length ? 'future' : pastWord ? 'past' : futureWord ? 'future' : isTime ? 'past' : prev?.mode ?? 'past';

  /* ----- the future ----- */
  if (mode === 'future') {
    const months = Math.min(360, Math.max(1, time?.months ?? (dates.find((d) => d > now) ? dates.find((d) => d > now)! - now : prev?.mode === 'future' ? prev.years * 12 : 120)));
    if ((time?.months ?? 0) > 360) notes.push('I went up to 30 years, the longest I can check fairly.');
    if (!time && !dates.length && prev?.mode !== 'future') guess.push('10 years');
    const r = ranges(months, every), k = amount, paid = every ? amount * months : amount;
    const other = keys.filter((x) => x !== 'SP500');
    if (assets.length && other.length) notes.push(`One company's past can't tell you its future, so I used the S&P 500 instead of ${other.map(nameOf).join(' and ')}. A single company can do far better or far worse, and can go to zero.`);
    if (cur === 'MWK') notes.push('This assumes the kwacha stays at today\'s rate. If it weakens, the kwacha amounts would be higher, but so would prices in the shops.');
    const q: Query = { assets: ['SP500'], amount, cur, monthly: every, mode, start: now, end: now + months, years: months / 12 };
    return {
      kind: 'sum', q, up: null, from: now, title: `${say(amount, cur)}${every ? ' every month' : ''} for the next ${span(months)}`, big: `${say(r.low[months] * k, cur)} to ${say(r.high[months] * k, cur)}`,
      sub: `Nobody knows the future. This is the range from every ${months % 12 ? `${months}-month` : `${months / 12}-year`} stretch of the S&P 500 since 1957, leaving out the best and worst tenth.${guess.length ? ` I assumed ${guess.join(guess.length > 2 ? '; ' : ' and ')}.` : ''}`,
      lines: [{ name: 'Good times', tone: 'high', v: r.high.map((x) => x * k) }, { name: 'Middle', tone: 'main', v: r.mid.map((x) => x * k) }, { name: 'Bad times', tone: 'low', v: r.low.map((x) => x * k) }, { name: 'You put in', tone: 'put', v: Array.from({ length: months + 1 }, (_, h) => (every ? amount * Math.max(1, Math.min(h + 1, months)) : amount)) }],
      barTitle: `After ${span(months)}`, bars: [{ name: 'Best ever', v: r.best * k }, { name: 'Good times', v: r.high[months] * k }, { name: 'Middle', v: r.mid[months] * k, main: true }, { name: 'Bad times', v: r.low[months] * k }, { name: 'Worst ever', v: r.worst * k }, { name: 'You put in', v: paid }],
      facts: [['You would put in', say(paid, cur)], ['Middle result', say(r.mid[months] * k, cur)], ['Times it ended below what was put in', r.lost === 0 ? 'Never' : r.lost < 0.01 ? 'Under 1 in 100' : `${Math.round(r.lost * 100)} in 100`], ['Stretches checked', group(String(r.count))]],
      notes: [...notes, 'Dividends, fees and tax are not included.'], chips: [every ? `${say(amount, cur)} once for the next ${span(months)}` : `${say(amount, cur)} every month for the next ${span(months)}`, months === 240 ? 'For the next 5 years' : 'For the next 20 years', `${say(amount, cur)} in the S&P 500 10 years ago`],
    };
  }

  /* ----- the past ----- */
  const have = keys.filter((k) => real.series[k]), lack = keys.filter((k) => !real.series[k]);
  if (!have.length) {
    const list = Object.keys(REAL_SYMS).filter((k) => real.series[k]).map(nameOf), n = nameOf(lack[0]);
    return text(`I don't have real past prices for ${n} yet`, `I won't guess with made-up numbers. ${list.length ? `I do have ${list.join(', ')}, the S&P 500 and gold.` : 'I do have the S&P 500 and gold. The company prices load when you are online.'}`, [`${say(amount, cur)} in the S&P 500 5 years ago`, `${say(amount, cur)} in gold 5 years ago`, ...(list.length ? [`${say(amount, cur)} in ${list[0]} 5 years ago`] : [])], lack[0]);
  }
  if (lack.length) notes.push(`I don't have real past prices for ${lack.map(nameOf).join(' or ')}, so I left ${lack.length > 1 ? 'them' : 'it'} out.`);
  const newest = Math.min(...have.map((k) => final(real.series[k])));
  const back = time && (time.ago || !dates.length) ? time.months : null;
  let end = newest, start: number;
  if (dates.length >= 2) { start = Math.min(...dates); end = Math.max(...dates); if (end % 12 === 0 && !/\b(?:jan)/.test(low) && end + 11 <= newest && /\bend of\b/.test(low)) end += 11; } else if (dates.length === 1) { start = dates[0]; if (time && !time.ago) end = start + time.months; } else if (back) start = newest - back; else if (prev?.mode === 'past') { start = prev.start; end = Math.min(prev.end, newest); } else { start = newest - 60; guess.push('5 years'); }
  if (end > newest) end = newest;
  const oldest = Math.max(...have.map((k) => first(real.series[k])), cur === 'MWK' ? KWACHA_FROM : 0);
  if (start < oldest) {
    const late = have.find((k) => first(real.series[k]) === oldest);
    notes.push(late && late !== 'SP500' && late !== 'GOLD' ? `Our prices for ${nameOf(late)} start in ${monthName(oldest)}, so I started there.` : `Our records for this start in ${monthName(oldest)}, so I started there.`);
    start = oldest;
  }
  if (end - start < 1) { if (start >= newest) return text('That is too recent', `My prices go up to ${monthName(newest)}. Pick an earlier date.`); end = start + 1; }
  const q: Query = { assets: have, amount, cur, monthly: every, mode: 'past', start, end, years: (end - start) / 12 };
  const fx = (m: number) => kwacha(m, now, today), len = end - start, main = have[0], s = real.series[main];
  const res = have.map((k) => ({ k, ...run(real.series[k], q, fx) })), a = res[0], got = a.v[len], paid = a.put[len], gain = got - paid;
  const fall = worstFall(s, start, end), rate = every ? null : Math.pow(at(s, end) / at(s, start), 12 / len) - 1;

  const bars: { name: string; v: number; main?: boolean }[] = res.map((r) => ({ name: cap(nameOf(r.k)), v: r.v[len], main: r.k === main }));
  for (const k of ['SP500', 'GOLD']) if (!have.includes(k) && bars.length < 4 && first(real.series[k]) <= start) { const e = Math.min(end, final(real.series[k])); bars.push({ name: cap(nameOf(k)), v: run(real.series[k], { ...q, end: e }, fx).v[e - start] }); }
  if (cur === 'MWK') { let u = 0; for (let m = start; m <= end; m++) if (m === start || (every && m < end)) u += amount / fx(m); bars.push({ name: 'Kept as dollars', v: u * fx(end) }); }
  bars.push({ name: cur === 'MWK' ? 'Kept as kwacha' : 'Kept as cash', v: paid });

  const facts: [string, string][] = [['You put in', every ? `${say(paid, cur)} (${say(amount, cur)} a month)` : say(paid, cur)]];
  if (res.length > 1) {
    for (const r of res) facts.push([cap(nameOf(r.k)), `${say(r.v[len], cur)} (${pc(r.v[len] / paid - 1)})`]);
    for (const r of res) { const f = worstFall(real.series[r.k], start, end); if (f.worst < -0.02) facts.push([`${cap(nameOf(r.k))}, worst fall`, `${pc(f.worst)}, ${monthName(f.from)} to ${monthName(f.to)}`]); }
  } else {
  facts.push([gain >= 0 ? 'Gain' : 'Loss', `${say(gain, cur)} (${pc(gain / paid)})`]);
  if (rate !== null && len >= 12) facts.push([cur === 'MWK' ? 'Price growth in dollars' : 'Growth', `${pc(rate)} a year`]);
  if (fall.worst < -0.02) facts.push(['Worst fall on the way', `${pc(fall.worst)}, ${monthName(fall.from)} to ${monthName(fall.to)}`]);
  facts.push([`After a ${FEE * 100}% fee to buy and to sell`, say(got * (1 - FEE) * (1 - FEE), cur)]);
  }
  if (cur === 'MWK') {
    if (!every) facts.push(['$1 then and at the end', `MK ${group(String(Math.round(fx(start))))}, MK ${group(String(Math.round(fx(end))))}`]);
    const y0 = Math.floor(start / 12), y1 = Math.min(Math.floor(end / 12), CPI_LAST);
    if (!every && y1 > y0) { const need = amount * (dearer(y0) / dearer(y1)); facts.push([`To buy the same in Malawi in ${y1}`, say(need, cur)]); }
    notes.push('Kwacha amounts use about what the dollar cost at the time, worked out from yearly averages, so treat them as close, not exact.');
  }
  notes.push(`Real prices, one per month, up to ${s.last ? new Date(s.last.d).getUTCDate() + ' ' : ''}${monthName(newest)}. Dividends and tax are not included. What happened before may not happen again.`);

  const other = have.length > 1 ? null : main === 'SP500' ? 'Apple' : 'the S&P 500', when = monthName(start);
  const best = res.length > 1 ? res.reduce((x, y) => (y.v[len] > x.v[len] ? y : x)) : null;
  return {
    kind: 'sum', q, up: gain >= 0, from: start,
    title: best ? `${say(amount, cur)}${every ? ' a month' : ''} in ${have.map(nameOf).join(', ').replace(/, ([^,]*)$/, ' or $1')}` : `${say(amount, cur)}${every ? ' a month' : ''} in ${nameOf(main)}`,
    big: say(best ? best.v[len] : got, cur),
    sub: `${best ? `${cap(nameOf(best.k))} came out ahead. ` : ''}${every ? 'Starting' : 'Put in'} ${when} and held until ${end === newest ? 'now' : monthName(end)}, ${span(len)}.${guess.length ? ` I assumed ${guess.join(guess.length > 2 ? '; ' : ' and ')}.` : ''}`,
    lines: [...res.map((r, i) => ({ name: cap(nameOf(r.k)), tone: (['main', 'alt', 'alt2'] as const)[i], v: r.v })), { name: 'You put in', tone: 'put', v: a.put }],
    barTitle: end === newest ? 'What each choice would be worth now' : `What each choice was worth in ${monthName(end)}`, bars, facts, notes,
    chips: [...(other ? [`Compare with ${other}`] : []), every ? `${say(amount, cur)} once` : `${say(amount, cur)} every month`, len >= 118 && len <= 122 ? '5 years ago' : '10 years ago', cur === 'MWK' ? 'In dollars' : 'In kwacha'].slice(0, 4),
  };
}
