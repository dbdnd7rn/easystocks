/** Talks to the EasyStocks test server. The session token lives in the phone's secure storage. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Account, Tx } from './account';
import { Action } from './actions';
import { API_URL } from './config';
import { NATIVE } from './theme';

const KEY = 'easystocks.session';
let token: string | null = null;
export const loadToken = async () => { token = await (NATIVE ? SecureStore.getItemAsync(KEY) : AsyncStorage.getItem(KEY)).catch(() => null); return token; };
export const keepToken = async (t: string | null) => {
  token = t;
  try {
    if (NATIVE) await (t ? SecureStore.setItemAsync(KEY, t) : SecureStore.deleteItemAsync(KEY));
    else await (t ? AsyncStorage.setItem(KEY, t) : AsyncStorage.removeItem(KEY));
  } catch { /* stays signed in until the app closes */ }
};

/** kind: 'auth' = signed out, 'pin' = wrong or missing PIN, 'net' = could not reach the server. */
export type Bad = { ok: false; why: string; kind: string };
export type Good<T> = { ok: true } & T;
async function call<T>(method: 'GET' | 'POST', path: string, body?: object, wait = 70_000): Promise<Good<T> | Bad> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), wait);
  try {
    const r = await fetch(API_URL + path, { method, signal: stop.signal, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json();
    return r.ok ? { ...j, ok: true } : { ok: false, why: j.why ?? 'Something went wrong. Try again.', kind: j.kind ?? '' };
  } catch {
    return { ok: false, why: "Can't reach the server. Check your internet and try again.", kind: 'net' };
  } finally { clearTimeout(timer); }
}
const uuid = () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('-');

export type Msg = { id: string; staff: boolean; body: string; t: number };
export type Person = { id: string; name: string; login: string; admin: boolean; blocked: boolean; verified: boolean; joined: number; seen: number | null; trades: number; unread: number; messages: number };
export type Overview = { people: { total: number; new: number; active: number; verified: number; paused: number }; money: { added: number; withdrawn: number; bought: number; sold: number; fees: number; trades: number }; top: { sym: string; n: number }[]; days: { day: string; n: number }[] };
type In = { token: string; account: Account; recovery?: string };
export const api = {
  /** The free server sleeps when nobody uses it. This starts it early. */
  wake: () => call<object>('GET', '/health'),
  signUp: (b: { name: string; login: string; password: string; invite: string; agree: boolean }) => call<In>('POST', '/signup', b),
  logIn: (login: string, password: string) => call<In>('POST', '/login', { login, password }),
  recover: (login: string, code: string, password: string) => call<In>('POST', '/recover', { login, code, password }),
  logOut: () => call<object>('POST', '/logout', {}, 8000),
  me: () => call<{ account: Account; admin: boolean; unread: number }>('GET', '/me'),
  checkPin: (pin: string) => call<object>('POST', '/pin/check', { pin }),
  setPin: (pin: string | null, old?: string) => call<{ on: boolean }>('POST', '/pin', { pin, old }),
  password: (old: string, password: string) => call<object>('POST', '/password', { old, password }),
  recovery: (password: string) => call<{ recovery: string }>('POST', '/recovery', { password }),
  others: () => call<{ ended: number }>('POST', '/others', {}),
  messages: (user?: string) => (user ? call<{ messages: Msg[] }>('POST', '/admin/thread', { user }) : call<{ messages: Msg[] }>('GET', '/messages')),
  send: (text: string, user?: string) => (user ? call<object>('POST', '/admin/reply', { user, text }) : call<object>('POST', '/message', { text })),
  claim: (code: string) => call<object>('POST', '/admin/claim', { code }),
  overview: () => call<Overview>('GET', '/admin/overview'),
  people: () => call<{ people: Person[] }>('GET', '/admin/people'),
  pause: (user: string, on: boolean) => call<object>('POST', '/admin/pause', { user, on }),
  remove: (password: string) => call<object>('POST', '/delete', { password }),
  /** A dropped connection is retried with the same key, so an order can never go through twice. */
  act: async (action: Action, pin?: string) => {
    const b = { action, pin, key: uuid() }, r = await call<{ account: Account; tx: Tx | null }>('POST', '/act', b);
    return !r.ok && r.kind === 'net' ? call<{ account: Account; tx: Tx | null }>('POST', '/act', b) : r;
  },
};
