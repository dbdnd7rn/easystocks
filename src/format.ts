import { toMwk } from './account';
export type Cur = 'USD' | 'MWK';
const group = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function usd(cents: number, sign = false) {
  const a = Math.abs(cents);
  const s = `$${group(String(Math.floor(a / 100)))}.${String(a % 100).padStart(2, '0')}`;
  return (cents < 0 ? '-' : sign && cents > 0 ? '+' : '') + s;
}
export function mwk(cents: number, sign = false) {
  const k = toMwk(cents);
  return (k < 0 ? '-' : sign && k > 0 ? '+' : '') + `MK ${group(String(Math.abs(k)))}`;
}
export const money = (cents: number, cur: Cur, sign = false) => (cur === 'USD' ? usd(cents, sign) : mwk(cents, sign));
export const price = (p: number) => usd(Math.round(p * 100));
export function pct(x: number) {
  const v = (x * 100).toFixed(2);
  return `${x > 0 && v !== '0.00' ? '+' : ''}${v === '-0.00' ? '0.00' : v}%`;
}
export const shares = (n: number) => (n >= 1 ? n.toFixed(4) : n.toFixed(6)).replace(/0+$/, '').replace(/\.$/, '');
export { group };

const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const clock = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export function day(t: number, now = Date.now()) {
  const d = new Date(t), n = new Date(now), y = new Date(now); y.setDate(n.getDate() - 1);
  if (d.toDateString() === n.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return `${d.getDate()} ${M[d.getMonth()]}${d.getFullYear() === n.getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}
