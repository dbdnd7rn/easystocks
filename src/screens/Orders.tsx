import { RouteProp, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { holdingCents, Order } from '../account';
import { day, mwk, pct, price, usd } from '../format';
import { priceAt, stock } from '../market';
import { Routes, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { cheer, Choose, Empty, Fact, Field, IconBtn, MorphButton, Page, Section, T, Tile } from '../ui';
import { AskPin } from './AskPin';

export const orderText = (o: Order) => `${o.kind === 'low' ? `Buy ${usd(o.cents)}` : `Sell ${o.all ? 'all' : usd(o.cents)}`} if it ${o.kind === 'high' ? 'rises' : 'falls'} to ${price(o.price)}`;
const START = { low: 95, high: 110, stop: 90 };

export default function Orders() {
  const sym = useRoute<RouteProp<Routes, 'Orders'>>().params?.sym, nav = useNav(), a = useAccount(), { act, now, online } = useStore();
  const p = sym ? priceAt(sym, now) : 0, owned = sym ? a.holdings[sym] : undefined, worth = owned ? holdingCents(owned, p) : 0;
  const at = (k: Order['kind']) => (Math.round(p * START[k]) / 100).toFixed(2);
  const [kind, setKind] = useState<Order['kind']>('low');
  const [val, setVal] = useState(sym ? at('low') : '');
  const [amt, setAmt] = useState('5');
  const [all, setAll] = useState(false);
  const [days, setDays] = useState(30);
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const target = Number(val), cents = Math.round(Number(amt || 0) * 100), whole = all && kind !== 'low';
  const side = kind === 'high' ? target > p : target < p && target > 0;
  const ok = side && (whole || cents >= 100) && /^\d+(\.\d{0,2})?$/.test(val);
  const pick = (k: Order['kind']) => { setKind(k); setVal(at(k)); setErr(''); };
  const save = async (pin?: string) => {
    setAsk(false); setBusy(true); setErr('');
    const r = await act({ type: 'order', sym: sym!, kind, cents: whole ? 0 : cents, all: whole, price: target, days }, pin);
    setBusy(false);
    if (r.ok) cheer(); else setErr(r.why);
  };
  if (ask) return <AskPin sub="To place this order" onOk={(v) => void save(v)} onClose={() => setAsk(false)} />;
  return (
    <Page title={sym ? 'Wait for a price' : 'Waiting orders'} sub={sym ? `${stock(sym).name} is ${price(p)} now` : 'They go through when the price is reached'} onBack={() => nav.goBack()}
      foot={sym ? <MorphButton label={!side ? (kind === 'high' ? 'Pick a price above the one now' : 'Pick a price below the one now') : 'Place order'} disabled={!ok} busy={busy} onPress={() => (a.pin ? setAsk(true) : void save())} /> : undefined}>
      {sym && <>
        <Choose label="What should happen?" options={([['low', 'Buy if it falls'], ...(owned ? [['high', 'Sell if it rises'], ['stop', 'Sell if it falls']] : [])] as [Order['kind'], string][])} value={kind} onChange={pick} />
        <T size={14} color={C.mute} style={{ marginTop: 10 }}>{kind === 'low' ? 'For when you like the company but want a lower price.' : kind === 'high' ? 'For taking your gain at a price you choose.' : 'For limiting a loss. If the price jumps down fast, you can get less than the price you set.'}</T>
        <Field soft label="Price in dollars" prefix="$" value={val} keyboardType="decimal-pad" onChangeText={(v) => setVal(v.replace(/[^\d.]/g, ''))} />
        {target > 0 && <T size={14} color={C.mute} style={{ marginTop: 8 }}>{`That's ${pct(target / p - 1)} from the price now.`}</T>}
        <Choose label="How much" options={([...['1', '5', '10', '20'].map((n) => [n, `$${n}`]), ...(kind !== 'low' ? [['all', 'All of it']] : [])] as [string, string][])} value={whole ? 'all' : amt} onChange={(v) => { setAll(v === 'all'); if (v !== 'all') setAmt(v); }} />
        {!whole && <Field soft label="Or type an amount" prefix="$" value={amt} keyboardType="decimal-pad" onChangeText={(v) => { setAll(false); setAmt(v.replace(/[^\d.]/g, '')); }} />}
        <Choose label="Keep waiting for" options={[[7, '1 week'], [30, '1 month'], [90, '3 months']]} value={days} onChange={setDays} />
        <View style={{ marginTop: 12 }}><Fact k={kind === 'low' ? 'Cash you have now' : 'Your shares are worth'} v={kind === 'low' ? `${usd(a.cash)} (${mwk(a.cash)})` : usd(worth)} last /></View>
        {!!err && <T color={C.down} style={{ marginTop: 4 }}>{err}</T>}
        <T size={14} color={C.mute} style={{ marginTop: 6, marginBottom: 28 }}>{kind === 'low' ? "The cash is not set aside. If there isn't enough when the price is reached, the order is cancelled and we tell you. The normal fee applies." : 'You can still sell these shares yourself before then. If you own less than the order when the price is reached, it sells what you have. The normal fee applies.'}</T>
      </>}
      <Section title="Waiting" />
      {!a.orders.length && <Empty title="No waiting orders" body={sym ? 'Place one above and it shows up here.' : 'Open a share and choose "Wait for a price".'} />}
      {a.orders.map((o) => (
        <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 84, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 10 }}>
          <Tile sym={o.sym} />
          <View style={{ flex: 1 }}><T w="m" numberOfLines={1}>{stock(o.sym).name}</T><T size={14} color={C.mute}>{orderText(o)}</T><T size={13.5} color={C.mute}>{`Now ${price(priceAt(o.sym, now))}, ends ${day(o.until, now)}`}</T></View>
          <IconBtn name="trash" label="Cancel order" onPress={() => void act({ type: 'orderDrop', id: o.id })} />
        </View>
      ))}
      <T size={14} color={C.mute} style={{ marginTop: 16 }}>{online ? 'The test server checks prices every minute while it is awake.' : 'In the demo, prices are checked while the app is open.'}</T>
    </Page>
  );
}
