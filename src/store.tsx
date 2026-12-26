import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Account, newAccount, Result, sampleAccount } from './account';
import { Cur } from './format';

const KEY = 'easystocks.v1';
type Saved = { account: Account | null; cur: Cur; hidden: boolean };
type Store = Saved & {
  ready: boolean; now: number;
  signIn: () => void; signUp: (name: string) => void; reset: () => void;
  run: (f: (a: Account, t: number) => Result) => Result;
  toggleWatch: (sym: string) => void; setCur: (c: Cur) => void; setHidden: (v: boolean) => void;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;
/** The signed-in account. Screens behind the login can rely on it. */
export const useAccount = () => useStore().account ?? newAccount('');

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, set] = useState<Saved>({ account: null, cur: 'USD', hidden: false });
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(Date.now());
  const ref = useRef(s);
  ref.current = s;

  const update = useCallback((patch: Partial<Saved>) => {
    ref.current = { ...ref.current, ...patch };
    set(ref.current);
    AsyncStorage.setItem(KEY, JSON.stringify(ref.current)).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => { if (v) { const p = JSON.parse(v); ref.current = { ...ref.current, ...p }; set(ref.current); } })
      .catch(() => {})
      .finally(() => setReady(true));
    const id = setInterval(() => setNow(Date.now()), 2500);
    return () => clearInterval(id);
  }, []);

  const value = useMemo<Store>(() => ({
    ...s, ready, now,
    signIn: () => { if (!ref.current.account) update({ account: sampleAccount(Date.now()) }); },
    signUp: (name) => update({ account: newAccount(name) }),
    reset: () => update({ account: sampleAccount(Date.now()) }),
    run: (f) => {
      const a = ref.current.account;
      if (!a) return { ok: false, why: 'Log in first.' };
      const r = f(a, Date.now());
      if (r.ok) { update({ account: r.account }); setNow(r.tx.t); }
      return r;
    },
    toggleWatch: (sym) => {
      const a = ref.current.account;
      if (a) update({ account: { ...a, watch: a.watch.includes(sym) ? a.watch.filter((x) => x !== sym) : [...a.watch, sym] } });
    },
    setCur: (cur) => update({ cur }),
    setHidden: (hidden) => update({ hidden }),
  }), [s, ready, now, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
