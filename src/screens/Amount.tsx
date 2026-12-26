/** One flow for buying, selling, adding and withdrawing: type an amount, check it, confirm, done. */
import { RouteProp, useRoute } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { add, buy, feeFor, holdingCents, quoteBuy, Result, scramble, sell, toCents, toMwk, Tx, withdraw } from '../account';
import { FEE, MIN_CENTS, PAY_METHODS, RATE } from '../config';
import { Cur, group, money, mwk, price, shares, usd } from '../format';
import { tr } from '../lang';
import { priceAt, stock } from '../market';
import { Routes, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C, ms } from '../theme';
import { cheer, Cover, CURVE, Fact, Icon, IconBtn, Link, MorphButton, move, Page, Pill, PinPad, T, tap, useBottom, useFrame, useTop } from '../ui';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'x'];

export default function Amount() {
  const { mode, sym } = useRoute<RouteProp<Routes, 'Amount'>>().params;
  const nav = useNav(), { w, h } = useFrame(), top = useTop(), bottom = useBottom();
  const { now, run } = useStore();
  const a = useAccount();
  const cashMode = mode === 'add' || mode === 'withdraw';
  const [cur, setCur] = useState<Cur>(cashMode ? 'MWK' : 'USD');
  const [raw, setRaw] = useState('');
  const [exact, setExact] = useState<number | null>(null); // cents, when a shortcut set the amount
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [step, setStep] = useState<'type' | 'check' | 'done'>('type');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tx, setTx] = useState<Tx | null>(null);
  const [ask, setAsk] = useState(false);
  const tries = useRef(0);

  const s = sym ? stock(sym) : null;
  const p = sym ? priceAt(sym, now) : 0;
  const worth = sym && a.holdings[sym] ? holdingCents(a.holdings[sym], p) : 0;
  const max = mode === 'buy' || mode === 'withdraw' ? a.cash : mode === 'sell' ? worth : 10_000_000;
  const [all, setAll] = useState(false);
  const typed = exact ?? (cur === 'USD' ? Math.round(Number(raw || 0) * 100) : toCents(Number(raw || 0)));
  const cents = all && mode === 'sell' ? worth : typed;
  const fee = cashMode ? 0 : feeFor(cents);

  const title = mode === 'buy' ? tr('Buy {x}', s!.name) : mode === 'sell' ? tr('Sell {x}', s!.name) : mode === 'add' ? 'Add money' : 'Withdraw';
  const have = mode === 'buy' ? `${money(a.cash, cur)} cash` : mode === 'sell' ? `${money(worth, cur)} owned` : mode === 'withdraw' ? `${money(a.cash, cur)} cash` : `$1 is ${mwk(100)}`;
  const problem = !cents ? '' : cents > max ? (mode === 'buy' ? 'Not enough cash for this' : mode === 'add' ? 'The demo limit is $100,000' : mode === 'sell' ? "That's more than you own" : "That's more than your cash")
    : cents < MIN_CENTS && !all ? `The smallest amount is $1 (${mwk(100)})` : '';
  const hint = problem || (cents ? (mode === 'buy' ? `You get about ${shares(quoteBuy(cents, p).shares)} shares` : mode === 'sell' ? `You get ${usd(cents - fee)} after the fee` : `${money(cents, cur === 'USD' ? 'MWK' : 'USD')}`) : have);

  const chips: [string, () => void][] = mode === 'buy' || mode === 'add'
    ? (cur === 'USD' ? [1, 5, 10, 50] : mode === 'add' ? [5000, 10000, 50000] : [1750, 5000, 10000]).map((n) => [cur === 'USD' ? `$${n}` : `MK ${group(String(n))}`, () => put(String(n))])
    : [['25%', 0.25], ['50%', 0.5], ['All', 1]].map(([l, f]) => [l as string, () => {
      const c = Math.floor(max * (f as number));
      setExact(c); setAll(f === 1); setRaw(cur === 'USD' ? (c / 100).toFixed(2) : String(toMwk(c)));
    }]);
  function put(v: string) { setExact(null); setAll(false); setRaw(v); }
  const key = (k: string) => {
    tap();
    const base = exact !== null ? '' : raw;
    if (k === 'x') return put(base.slice(0, -1));
    if (k === '.') return cur === 'USD' && !base.includes('.') ? put((base || '0') + '.') : undefined;
    const next = base === '0' ? k : base + k;
    if (/\.\d{3}/.test(next) || next.replace('.', '').length > 9) return;
    put(next);
  };
  const flip = () => {
    tap();
    const c: Cur = cur === 'USD' ? 'MWK' : 'USD';
    setCur(c);
    if (cents) { setExact(cents); setRaw(c === 'USD' ? (cents / 100).toFixed(2) : String(toMwk(cents))); }
  };
  const [whole, dec] = raw.split('.');
  const label = `${cur === 'USD' ? '$' : 'MK '}${group(whole || '0')}${dec !== undefined ? `.${dec}` : ''}`;

  /* motion: sheet for the check step, curve for the finish */
  const sheet = useRef(new Animated.Value(0)).current;
  const hidden = -w * CURVE - 20;
  const y = useRef(new Animated.Value(hidden)).current;
  const done = useRef(new Animated.Value(0)).current;
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const check = () => { setErr(''); setStep('check'); move(sheet, 1, 380).start(); };
  const unCheck = () => { if (!busy) move(sheet, 0, 240).start(() => setStep('type')); };
  const confirm = () => {
    setBusy(true); setErr('');
    setTimeout(() => {
      if (!alive.current) return;
      const r: Result = run((acc, t) => mode === 'buy' ? buy(acc, sym!, cents, t) : mode === 'sell' ? sell(acc, sym!, cents, all, t) : mode === 'add' ? add(acc, cents, method, t) : withdraw(acc, cents, method, t));
      if (!r.ok) { setBusy(false); setErr(r.why); return; }
      setTx(r.tx);
      move(y, h, 760, 0, Easing.inOut(Easing.cubic)).start(() => { cheer(); setStep('done'); move(done, 1, 450).start(); });
    }, ms(1200));
  };
  // Show exactly what they typed: MK 10,000 stays MK 10,000.
  const paid = mode === 'add' && cur === 'MWK' && exact === null ? label : mwk(cents);
  const verb = mode === 'buy' ? 'Buy' : mode === 'sell' ? 'Sell' : mode === 'add' ? 'Add' : 'Withdraw';
  const small = h < 700;

  if (mode === 'withdraw' && !a.verified) return (
    <Page title="Verify your identity first" onBack={() => nav.goBack()} foot={<MorphButton label="Verify now" onPress={() => nav.replace('Verify')} />}>
      <T>Before money leaves an account, we have to know it is going to its owner. It takes about a minute, and the demo does not collect any ID.</T>
    </Page>
  );
  if (ask) return (
    <View style={{ flex: 1, backgroundColor: C.black, paddingTop: top + 8, paddingBottom: bottom, paddingHorizontal: 20 }}>
      <StatusBar style="light" /><IconBtn dark name="close" label="Close" onPress={() => setAsk(false)} />
      <PinPad title="Enter your PIN" sub={`${title}, ${usd(cents)}`} onFull={(v) => {
        if (scramble(v) === a.pin) { setAsk(false); confirm(); return; }
        tries.current += 1;
        if (tries.current >= 5) { nav.reset({ index: 0, routes: [{ name: 'Auth' }] }); return; }
        return `Wrong PIN. ${5 - tries.current} ${tries.current === 4 ? 'try' : 'tries'} left`;
      }} />
    </View>
  );
  if (step === 'done' && tx) {
    const own = sym ? a.holdings[sym]?.shares : 0;
    return (
      <View style={{ flex: 1, backgroundColor: C.black, paddingTop: top, paddingBottom: bottom, paddingHorizontal: 24 }}>
        <StatusBar style="light" />
        <Animated.View style={{ flex: 1, justifyContent: 'center', opacity: done, transform: [{ translateY: done.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
          <View style={st.tick}><Icon name="check" size={34} color={C.black} sw={2.4} /></View>
          <T size={36} w="m" color={C.white} style={{ marginTop: 24 }}>
            {mode === 'buy' ? tr('You own a slice of {x}', s!.name) : mode === 'sell' ? `Sold ${usd(tx.cents)} of ${s!.name}` : mode === 'add' ? `${usd(tx.cents)} added` : `${usd(tx.cents)} on its way`}
          </T>
          <T color={C.muteOnBlack} style={{ marginTop: 10 }}>
            {mode === 'buy' ? `${shares(tx.shares!)} shares at ${price(tx.price!)}. You now have ${shares(own ?? 0)} in total.` : mode === 'sell' ? `${usd(tx.cents - tx.fee)} went to your cash after the ${usd(tx.fee)} fee.`
              : mode === 'add' ? `From ${tx.method}. Your cash is now ${usd(a.cash)}.` : `To ${tx.method}. Your cash is now ${usd(a.cash)}.`}
          </T>
          <T size={13} color={C.muteOnBlack} style={{ marginTop: 18 }}>Virtual money. Nothing real was moved.</T>
        </Animated.View>
        <View style={{ alignItems: 'center', marginBottom: 20 }}><Link label="See receipt" color={C.white} onPress={() => nav.replace('Receipt', { id: tx.id })} /></View>
        <MorphButton light label="Done" onPress={() => nav.popToTop()} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.black }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, paddingTop: top + 8, paddingBottom: bottom, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconBtn dark name="close" label="Close" onPress={() => nav.goBack()} />
          <T w="m" color={C.white} numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{title}</T>
          <IconBtn dark name="swap" label={cur === 'USD' ? 'Type in kwacha' : 'Type in dollars'} onPress={flip} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', minHeight: 100 }}>
          <T size={small ? 46 : 58} w="m" color={raw ? C.white : '#6F6C68'} numberOfLines={1} adjustsFontSizeToFit style={{ letterSpacing: -1.5, maxWidth: '100%', fontSize: label.length > 11 ? 38 : small ? 46 : 58 }}>{label}</T>
          <T size={15} color={problem ? C.downOnBlack : C.muteOnBlack} style={{ marginTop: 6, textAlign: 'center' }} accessibilityLiveRegion="polite">{hint}</T>
          {mode === 'buy' && cents > a.cash && <View style={{ marginTop: 12 }}><Pill dark label="Add money" onPress={() => nav.replace('Amount', { mode: 'add' })} /></View>}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 }}>{chips.map(([l, f]) => <Pill key={l} dark label={l} onPress={f} />)}</View>
        <View style={st.pad}>
          {KEYS.map((k) => {
            const off = k === '.' && cur === 'MWK';
            return <Pressable key={k} disabled={off} accessibilityRole="button" accessibilityLabel={k === 'x' ? 'Delete' : k === '.' ? 'Decimal point' : k} onPress={() => key(k)}
              style={({ pressed }) => [st.key, { height: small ? 50 : 62, opacity: off ? 0 : 1, backgroundColor: pressed ? C.raised : 'transparent' }]}>
              {k === 'x' ? <Icon name="erase" size={26} color={C.white} /> : <T size={26} color={C.white}>{k}</T>}
            </Pressable>;
          })}
        </View>
        <MorphButton light label="Continue" disabled={!cents || !!problem} onPress={check} style={{ marginTop: 6 }} />
      </View>

      {step === 'check' && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)', opacity: sheet }]}><Pressable accessibilityLabel="Go back" style={{ flex: 1 }} onPress={unCheck} /></Animated.View>}
      {step === 'check' && (
        <Animated.View style={[st.sheet, { maxHeight: h * 0.88, transform: [{ translateY: sheet.interpolate({ inputRange: [0, 1], outputRange: [h * 0.8, 0] }) }] }]}>
          <ScrollView bounces={false} contentContainerStyle={{ padding: 24, paddingBottom: bottom + 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <T size={24} w="m">Check the details</T><Link label="Edit" color={C.mute} onPress={unCheck} />
            </View>
            {cashMode ? <>
              <T size={14} color={C.mute} style={{ marginBottom: 10 }}>{mode === 'add' ? 'Pay with' : 'Send to'}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>{PAY_METHODS.map((m) => <Pill key={m} label={m} on={m === method} onPress={() => setMethod(m)} />)}</View>
              <Fact k={mode === 'add' ? 'You pay' : 'You receive'} v={paid} />
              <Fact k="Exchange rate" v={`$1 = MK ${group(String(RATE))}`} />
              <Fact k={mode === 'add' ? 'You get' : 'Leaves your cash'} v={usd(cents)} last />
            </> : <>
              <Fact k={mode === 'buy' ? 'You pay' : 'You sell'} v={`${usd(cents)} (${mwk(cents)})`} />
              <Fact k={`Fee, ${FEE * 100}%`} v={usd(fee)} />
              <Fact k="Price per share" v={price(p)} />
              <Fact k="You get" v={mode === 'buy' ? `${shares(quoteBuy(cents, p).shares)} shares` : usd(cents - fee)} last />
            </>}
            <T size={13} color={err ? C.down : C.mute} style={{ marginTop: 6, marginBottom: 16 }}>
              {err || (cashMode ? 'Virtual money. No real payment is made, and the rate is a sample.' : 'Virtual money. Shares can fall as well as rise, and the price may move slightly before you confirm.')}
            </T>
            <MorphButton label={tr(`${verb} {x}`, usd(cents))} busy={busy} onPress={() => (a.pin ? setAsk(true) : confirm())} />
          </ScrollView>
        </Animated.View>
      )}
      <Cover y={y} />
    </View>
  );
}
const st = StyleSheet.create({
  pad: { flexDirection: 'row', flexWrap: 'wrap' },
  key: { width: '33.333%', borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  tick: { width: 68, height: 68, borderRadius: 34, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
});
