import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Account, newAccount, note, runDue, sampleAccount, scramble, upgrade } from './account';
import { Action, apply, MOVES, Outcome } from './actions';
import { api, Bad, Info, keepToken, loadToken, Mine, Proof } from './api';
import { Cur } from './format';
import { Lang, setLang } from './lang';
import { real, RealData, setReal } from './real';

const KEY = 'easystocks.v1', DATA = 'easystocks.real';
const LOCK_AFTER = 3 * 60_000; // with a PIN on, the app locks after 3 quiet minutes
/** demo = pretend account kept on this phone. mine = last copy of the test account kept on the server. */
type Saved = { account: Account | null; mine: Account | null; online: boolean; cur: Cur; hidden: boolean; lang: Lang; pic: string | null; myPic: { v: number; uri: string } | null };
type Done = { ok: true; recovery?: string } | { ok: false; why: string };
const INFO: Info = { google: null, apple: null, joining: true, trading: true, phone: '', email: '' };
type Store = Omit<Saved, 'mine' | 'pic' | 'myPic'> & {
  /** Changes when real prices arrive, so charts redraw. */
  dataAt: number; wide: boolean; setWide: (v: boolean) => void; info: Info; setInfo: (i: Partial<Info>) => void; me: Mine | null; photo: string | null; setPhoto: (base64: string | null) => Promise<string | void>;
  social: (p: Proof, join?: { invite: string; agree: boolean }) => Promise<Done & { kind?: string }>;
  ready: boolean; now: number; resume: string | null; kicked: number; problem: string; admin: boolean; unread: number; locked: boolean;
  act: (x: Action, pin?: string) => Promise<Outcome & { kind?: string }>;
  startDemo: (kind?: 'sample' | 'empty') => void; resumeMine: () => Promise<Done>;
  signUp: (b: Parameters<typeof api.signUp>[0]) => Promise<Done>; logIn: (login: string, pass: string) => Promise<Done>;
  recover: (login: string, code: string, pass: string) => Promise<Done>; logOut: () => void; remove: (pass: string | Proof) => Promise<Done>;
  checkPin: (pin: string) => Promise<string | void>; setPin: (pin: string | null, old?: string) => Promise<string | void>;
  /** Runs a server call and signs out when the server says so. */
  ask: <R extends { ok: true }>(p: Promise<R | Bad>) => Promise<R | Bad>; refresh: () => Promise<void>; unlock: () => void; touch: () => void;
  setCur: (c: Cur) => void; setHidden: (v: boolean) => void; setLanguage: (l: Lang) => void;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;
/** The signed-in account. Screens behind the login can rely on it. */
export const useAccount = () => useStore().account ?? newAccount('');

const pickMine = ({ photo, id, joined, login, ways }: Mine): Mine => ({ photo, id, joined, login, ways });
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, set] = useState<Saved>({ account: null, mine: null, online: false, cur: 'USD', hidden: false, lang: 'en', pic: null, myPic: null });
  const [wide, setWide] = useState(false), [info, setAll] = useState(INFO), [me, setMe] = useState<Mine | null>(null), [dataAt, setDataAt] = useState(0);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [token, setToken] = useState(false);
  const [kicked, setKicked] = useState(0);
  const [problem, setProblem] = useState('');
  const [role, setRole] = useState({ admin: false, unread: 0 });
  const [locked, setLocked] = useState(false);
  const last = useRef(Date.now()), inside = useRef(false);
  const ref = useRef(s), tries = useRef(0), waiting = useRef(0);
  ref.current = s;

  const update = useCallback((patch: Partial<Saved>) => {
    ref.current = { ...ref.current, ...patch };
    set(ref.current);
    AsyncStorage.setItem(KEY, JSON.stringify(ref.current)).catch(() => {});
  }, []);
  const say = useCallback((why: string) => { setProblem(why); setTimeout(() => setProblem((p) => (p === why ? '' : p)), 5000); }, []);
  /** Signed out by the server, or by too many wrong PINs. */
  const kick = useCallback((why?: string) => {
    inside.current = false; setLocked(false); setRole({ admin: false, unread: 0 });
    if (ref.current.online) { void keepToken(null); setToken(false); update({ online: false, mine: null, myPic: null }); setMe(null); }
    if (why) say(why);
    setKicked((k) => k + 1);
  }, [say, update]);
  /** Real prices and the exchange rate. The last copy is kept on the phone, so this works offline too. */
  const loadReal = useCallback(async () => {
    const [d, i] = await Promise.all([Date.now() - real.at > 12 * 3600_000 ? api.data() : null, api.info()]);
    if (i.ok) setAll(i);
    if (d?.ok && d.at) { const x: RealData = { at: d.at, series: d.series, rate: d.rate }; setReal(x); setDataAt(x.at); AsyncStorage.setItem(DATA, JSON.stringify(x)).catch(() => {}); }
  }, []);
  /** Keeps details about the signed-in person, and fetches their photo when it changed. */
  const learn = useCallback((r: Mine) => {
    setMe((o) => (JSON.stringify(o) === JSON.stringify(pickMine(r)) ? o : pickMine(r)));
    if (r.photo === (ref.current.myPic?.v ?? null)) return;
    if (r.photo === null) { update({ myPic: null }); return; }
    void api.photo().then((p) => { if (p.ok) update({ myPic: p.photo && p.image ? { v: p.photo, uri: `data:image/jpeg;base64,${p.image}` } : null }); });
  }, [update]);
  const refresh = useCallback(async () => {
    if (!ref.current.online || waiting.current) return;
    const r = await api.me();
    if (waiting.current || !ref.current.online) return;
    if (r.ok) { update({ mine: upgrade(r.account) }); learn(r); setRole((o) => (o.admin === r.admin && o.unread === r.unread ? o : { admin: r.admin, unread: r.unread })); } else if (r.kind === 'auth') kick(r.why);
  }, [kick, learn, update]);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(KEY).catch(() => null), loadToken(), AsyncStorage.getItem(DATA).catch(() => null)]).then(([v, t, d]) => {
      try { if (d) { setReal(JSON.parse(d)); setDataAt(real.at); } } catch { /* the built-in copy is used */ }
      try { if (v) { const p = JSON.parse(v); ref.current = { ...ref.current, ...p, account: upgrade(p.account), mine: t ? upgrade(p.mine) : null, online: false }; set(ref.current); setLang(ref.current.lang); } } catch { /* start fresh */ }
      setToken(!!t);
    }).finally(() => { setReady(true); void loadReal(); });
    let n = 0;
    const id = setInterval(() => {
      const t = Date.now(), { account, mine, online } = ref.current;
      setNow(t);
      if (inside.current && (online ? mine : account)?.pin && t - last.current > LOCK_AFTER) setLocked(true);
      if (online) { if (++n % 18 === 0 || mine?.plans.some((p) => p.on && p.next <= t && p.next > t - 5000)) void refresh(); return; }
      if (account) { const b = runDue(account, t); if (b !== account) update({ account: b }); }
    }, 2500);
    const sub = AppState.addEventListener('change', (x) => { if (x === 'active') { void refresh(); void loadReal(); } });
    return () => { clearInterval(id); sub.remove(); };
  }, [refresh, update, loadReal]);

  const value = useMemo<Store>(() => {
    const enter = async (r: Awaited<ReturnType<typeof api.logIn>>): Promise<Done> => {
      if (!r.ok) return r;
      await keepToken(r.token); setToken(true); update({ mine: upgrade(r.account), online: true });
      inside.current = true; last.current = Date.now(); void refresh();
      return { ok: true, recovery: r.recovery };
    };
    const lost = (r: Bad) => { if (r.kind === 'auth') kick(r.why); return r; };
    return {
      cur: s.cur, hidden: s.hidden, lang: s.lang, online: s.online, account: s.online ? s.mine : s.account, resume: token && s.mine ? s.mine.name : null,
      dataAt, wide, setWide, info, setInfo: (i) => setAll((o) => ({ ...o, ...i })), me: s.online ? me : null, photo: s.online ? s.myPic?.uri ?? null : s.pic, ready, now, kicked, problem, locked, ...role, refresh,
      ask: async (p) => { const r = await p; return r.ok ? r : lost(r); },
      unlock: () => { last.current = Date.now(); setLocked(false); }, touch: () => { last.current = Date.now(); },
      act: async (x, pin) => {
        const { online, mine, account } = ref.current, t = Date.now();
        if (!online) {
          if (!account) return { ok: false, why: 'Log in first.' };
          const r = apply(account, x, t);
          if (r.ok) { update({ account: r.account }); setNow(t); }
          return r;
        }
        // Small changes show at once. Money waits for the server's answer.
        const early = !MOVES.includes(x.type) && mine ? apply(mine, x, t) : null;
        if (early?.ok) update({ mine: early.account });
        waiting.current += 1;
        const r = await api.act(x, pin);
        waiting.current -= 1;
        if (r.ok) { if (!waiting.current) update({ mine: upgrade(r.account) }); setNow(Date.now()); return { ok: true, account: r.account, tx: r.tx ?? undefined }; }
        if (early?.ok && ref.current.online) { if (mine) update({ mine }); if (r.kind !== 'auth') say(r.kind === 'net' ? "No connection, so that change wasn't saved." : r.why); }
        return lost(r);
      },
      startDemo: (kind) => {
        tries.current = 0;
        const fresh = kind === 'empty' ? note(newAccount('Friend'), Date.now(), 'Welcome to EasyStocks', 'An empty demo account. The money here is virtual, so try anything.') : sampleAccount(Date.now());
        inside.current = true; last.current = Date.now(); setLocked(!kind && !!ref.current.account?.pin);
        update({ online: false, ...(kind || !ref.current.account ? { account: fresh, pic: null } : {}) });
      },
      resumeMine: async () => {
        const r = await api.me();
        if (r.ok) { update({ mine: upgrade(r.account), online: true }); learn(r); setRole({ admin: r.admin, unread: r.unread }); inside.current = true; last.current = Date.now(); setLocked(!!r.account.pin); return { ok: true }; }
        if (r.kind === 'auth') { await keepToken(null); setToken(false); update({ mine: null }); }
        return r;
      },
      signUp: async (b) => enter(await api.signUp(b)), logIn: async (l, p) => enter(await api.logIn(l, p)), recover: async (l, c, p) => enter(await api.recover(l, c, p)),
      social: async (p, join) => { const r = await api.social({ ...p, ...join }); return r.ok ? enter(r) : r; },
      setPhoto: async (b) => {
        if (!ref.current.online) { update({ pic: b ? `data:image/jpeg;base64,${b}` : null }); return; }
        const r = await api.setPhoto(b);
        if (!r.ok) return lost(r).why;
        update({ myPic: b && r.photo ? { v: r.photo, uri: `data:image/jpeg;base64,${b}` } : null }); setMe((o) => o && { ...o, photo: r.photo });
      },
      logOut: () => { if (ref.current.online) { void api.logOut(); } kick(); },
      remove: async (p) => { const r = await api.remove(p); if (r.ok) { kick('Your test account was deleted.'); return { ok: true }; } return lost(r); },
      checkPin: async (pin) => {
        if (ref.current.online) { const r = await api.checkPin(pin); return r.ok ? undefined : lost(r).why; }
        if (scramble(pin) === ref.current.account?.pin) { tries.current = 0; return; }
        tries.current += 1;
        if (tries.current >= 5) { tries.current = 0; kick('Too many wrong PINs.'); return 'Too many wrong PINs.'; }
        return `Wrong PIN. ${5 - tries.current} ${tries.current === 4 ? 'try' : 'tries'} left`;
      },
      setPin: async (pin, old) => {
        if (ref.current.online) { const r = await api.setPin(pin, old); if (!r.ok) return lost(r).why; if (ref.current.mine) update({ mine: { ...ref.current.mine, pin: pin ? 'server' : null } }); return; }
        if (ref.current.account) update({ account: { ...ref.current.account, pin: pin ? scramble(pin) : null } });
      },
      setCur: (cur) => update({ cur }), setHidden: (hidden) => update({ hidden }), setLanguage: (lang) => { setLang(lang); update({ lang }); },
    };
  }, [s, token, ready, now, kicked, problem, locked, role, refresh, update, kick, say, learn, me, info, dataAt, wide]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
