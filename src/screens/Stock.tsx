import { RouteProp, useRoute } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { holdingCents } from '../account';
import { clock, day, money, pct, price, shares } from '../format';
import { history, Point, priceAt, Range, RANGES, stock } from '../market';
import { Routes, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Chart, Fact, IconBtn, MorphButton, Pill, Section, T, useBottom, useTop } from '../ui';

const SPOKEN: Record<Range, string> = { '1D': 'today', '1W': 'this week', '1M': 'this month', '6M': 'in 6 months', '1Y': 'in a year' };

export default function StockScreen() {
  const { sym } = useRoute<RouteProp<Routes, 'Stock'>>().params;
  const nav = useNav(), top = useTop(), bottom = useBottom();
  const { now, cur, toggleWatch } = useStore();
  const a = useAccount(), s = stock(sym), h = a.holdings[sym];
  const [r, setR] = useState<Range>('1M');
  const [picked, setPicked] = useState<Point | null>(null);
  const slot = Math.floor(now / (r === '1D' ? 2500 : 60000));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pts = useMemo(() => history(sym, r, now, 90), [sym, r, slot]);
  const p = picked?.v ?? priceAt(sym, now), ch = p / pts[0].v - 1, col = ch < 0 ? C.down : C.up;
  const worth = h ? holdingCents(h, priceAt(sym, now)) : 0, gain = h ? worth - h.cost : 0;
  const year = useMemo(() => history(sym, '1Y', Date.now(), 200).map((x) => x.v), [sym]);
  const watching = a.watch.includes(sym);
  return (
    <View style={{ flex: 1, backgroundColor: C.white, paddingTop: top + 8 }}>
      <StatusBar style="dark" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 }}>
        <IconBtn name="back" label="Back" onPress={() => nav.goBack()} />
        <IconBtn name="star" label={watching ? 'Stop watching' : 'Watch'} fill={watching ? C.ink : 'none'} onPress={() => toggleWatch(sym)} />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 6 }}>
          <T w="m" color={C.mute}>{s.name} ({s.sym})</T>
          <T size={42} w="m">{price(p)}</T>
          <T size={15} w="m" color={col}>{pct(ch)} {picked ? `up to ${day(picked.t, now)}${r === '1D' || r === '1W' ? `, ${clock(picked.t)}` : ''}` : SPOKEN[r]}</T>
        </View>
        <View style={{ marginTop: 10 }}><Chart pts={pts} color={pts[pts.length - 1].v < pts[0].v ? C.down : C.up} onPick={setPicked} /></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 14 }}>
          {(Object.keys(RANGES) as Range[]).map((x) => <Pill key={x} label={x} on={x === r} onPress={() => setR(x)} />)}
        </View>
        <View style={{ paddingHorizontal: 20 }}>
          {h && <View style={{ marginTop: 28 }}>
            <Section title="Your slice" />
            <Fact k="Worth now" v={money(worth, cur)} />
            <Fact k="You own" v={`${shares(h.shares)} shares`} />
            <Fact k="Gain or loss, after fees" v={`${money(gain, cur, true)} (${pct(gain / h.cost)})`} color={gain < 0 ? C.down : gain > 0 ? C.up : C.ink} last />
          </View>}
          <View style={{ marginTop: 28 }}>
            <Section title={s.sector === 'Funds' ? 'About this fund' : 'About the company'} />
            <T color="#3B3835" style={{ marginTop: 4, marginBottom: 6 }}>{s.about}</T>
            <Fact k="Lowest this year" v={price(Math.min(...year))} />
            <Fact k="Highest this year" v={price(Math.max(...year))} />
            <Fact k="Smallest order" v="$1" last />
          </View>
          <T size={13} color={C.mute} style={{ marginTop: 10 }}>Sample prices, not live. Shares can fall as well as rise.</T>
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottom, borderTopWidth: 1, borderTopColor: C.line }}>
        {h && <View style={{ flex: 1, borderRadius: 28, borderWidth: 1.5, borderColor: C.black }}><MorphButton light label="Sell" onPress={() => nav.navigate('Amount', { mode: 'sell', sym })} style={{ margin: -1.5, transform: [{ scale: 0.97 }] }} /></View>}
        <MorphButton label="Buy from $1" onPress={() => nav.navigate('Amount', { mode: 'buy', sym })} style={{ flex: 1.4 }} />
      </View>
    </View>
  );
}
