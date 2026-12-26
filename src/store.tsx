import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Account, newAccount, note, runDue, sampleAccount, scramble, upgrade } from './account';
import { Action, apply, MOVES, Outcome } from './actions';
import { api, Bad, keepToken, loadToken } from './api';
import { Cur } from './format';
import { Lang, setLang } from './lang';

const KEY = 'easystocks.v1';
const LOCK_AFTER = 3 * 60_000; // with a PIN on, the app locks after 3 quiet minutes
/** demo = pretend account kept on this phone. mine = last copy of the test account kept on the server. */
type Saved = { account: Account | null; mine: Account | null; online: boolean; cur: Cur; hidden: boolean; lang: Lang };
type Done = { ok: true; recovery?: string } | { ok: false; why: string };
type Store = Omit<Saved, 'mine'> & {
  ready: boolean; now: number; resume: string | null; kicked: number; problem: string; admin: boolean; unread: number; locked: boolean;
  act: (x: Action, pin?: string) => Promise<Outcome & { kind?: string }>;
  startDemo: (kind?: 'sample' | 'empty') => void; resumeMine: () => Promise<Done>;
  signUp: (b: Parameters<typeof api.signUp>[0]) => Promise<Done>; logIn: (login: string, pass: string) => Promise<Done>;
  recover: (login: string, code: string, pass: string) => Promise<Done>; logOut: () => void; remove: (pass: string) => Promise<Done>;
  checkPin: (pin: string) => Promise<string | void>; setPin: (pin: string | null, old?: string) => Promise<string | void>;
  /** Runs a server call and signs out when the server says so. */
  ask: <R extends { ok: true }>(p: Promise<R | Bad>) => Promise<R | Bad>; refresh: () => Promise<void>; unlock: () => void; touch: () => void;
  setCur: (c: Cur) => void; setHidden: (v: boolean) => void; setLanguage: (l: Lang) => void;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;
/** The signed-in account. Screens behind the login can rely on it. */
export const useAccount = () => useStore().account ?? newAccount('');

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, set] = useState<Saved>({ account: null, mine: null, online: false, cur: 'USD', hidden: false, lang: 'en' });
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
    if (ref.current.online) { void keepToken(null); setToken(false); update({ online: false, mine: null }); }
    if (why) say(why);
    setKicked((k) => k + 1);
  }, [say, update]);
  const refresh = useCallback(async () => {
    if (!ref.current.online || waiting.current) return;
    const r = await api.me();
    if (waiting.current || !ref.current.online) return;
    if (r.ok) { update({ mine: upgrade(r.account) }); setRole((o) => (o.admin === r.admin && o.unread === r.unread ? o : { admin: r.admin, unread: r.unread })); } else if (r.kind === 'auth') kick(r.why);
  }, [kick, update]);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(KEY).catch(() => null), loadToken()]).then(([v, t]) => {
      try { if (v) { const p = JSON.parse(v); ref.current = { ...ref.current, ...p, account: upgrade(p.account), mine: t ? upgrade(p.mine) : null, online: false }; set(ref.current); setLang(ref.current.lang); } } catch { /* start fresh */ }
      setToken(!!t);
    }).finally(() => setReady(true));
    let n = 0;
    const id = setInterval(() => {
      const t = Date.now(), { account, mine, online } = ref.current;
      setNow(t);
      if (inside.current && (online ? mine : account)?.pin && t - last.current > LOCK_AFTER) setLocked(true);
      if (online) { if (++n % 18 === 0 || mine?.plans.some((p) => p.on && p.next <= t && p.next > t - 5000)) void refresh(); return; }
      if (account) { const b = runDue(account, t); if (b !== account) update({ account: b }); }
    }, 2500);
    const sub = AppState.addEventListener('change', (x) => { if (x === 'active') void refresh(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [refresh, update]);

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
      ready, now, kicked, problem, locked, ...role, refresh,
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
        update({ online: false, ...(kind || !ref.current.account ? { account: fresh } : {}) });
      },
      resumeMine: async () => {
        const r = await api.me();
        if (r.ok) { update({ mine: upgrade(r.account), online: true }); setRole({ admin: r.admin, unread: r.unread }); inside.current = true; last.current = Date.now(); setLocked(!!r.account.pin); return { ok: true }; }
        if (r.kind === 'auth') { await keepToken(null); setToken(false); update({ mine: null }); }
        return r;
      },
      signUp: async (b) => enter(await api.signUp(b)), logIn: async (l, p) => enter(await api.logIn(l, p)), recover: async (l, c, p) => enter(await api.recover(l, c, p)),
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
  }, [s, token, ready, now, kicked, problem, locked, role, refresh, update, kick, say]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
