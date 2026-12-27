import { RouteProp, useRoute } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { holdingCents } from '../account';
import { clock, day, group, money, pct, price, shares } from '../format';
import { tr } from '../lang';
import { dayChange, history, Point, priceAt, Range, RANGES, stock, STOCKS, swings, yieldOf } from '../market';
import { Routes, useNav } from '../nav';
import { at, final, first, monthName, real, REAL_SYMS } from '../real';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Chart, Chev, Fact, IconBtn, Line, MorphButton, Pill, Section, T, Tile, useBottom, useTop } from '../ui';

const SPOKEN: Record<Range, string> = { '1D': 'today', '1W': 'this week', '1M': 'this month', '6M': 'in 6 months', '1Y': 'in a year' };

export default function StockScreen() {
  const { sym } = useRoute<RouteProp<Routes, 'Stock'>>().params;
  const nav = useNav(), top = useTop(), bottom = useBottom();
  const { now, cur, act } = useStore();
  const a = useAccount(), s = stock(sym), h = a.holdings[sym];
  const [r, setR] = useState<Range>('1M');
  const [picked, setPicked] = useState<Point | null>(null);
  const slot = Math.floor(now / (r === '1D' ? 2500 : 60000));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pts = useMemo(() => history(sym, r, now, 90), [sym, r, slot]);
  const p = picked?.v ?? priceAt(sym, now), ch = p / pts[0].v - 1, col = ch < 0 ? C.down : C.up;
  const worth = h ? holdingCents(h, priceAt(sym, now)) : 0, gain = h ? worth - h.cost : 0;
  const year = useMemo(() => history(sym, '1Y', Date.now(), 200).map((x) => x.v), [sym]);
  const fund = s.sector === 'Funds', plans = a.plans.filter((x) => x.sym === sym).length, orders = a.orders.filter((x) => x.sym === sym).length, trades = a.txs.filter((x) => x.sym === sym && x.kind !== 'dividend').slice(0, 4);
  const like = STOCKS.filter((x) => x.sector === s.sector && x.sym !== sym).slice(0, 3);
  const past = real.series[sym === 'VOO' ? 'SP500' : sym === 'GLD' ? 'GOLD' : sym];
  const since = (m: number) => { if (!past || final(past) - m < first(past)) return null; return (past.last?.c ?? past.v[past.v.length - 1]) / at(past, final(past) - m) - 1; };
  const watching = a.watch.includes(sym);
  return (
    <View style={{ flex: 1, backgroundColor: C.white, paddingTop: top + 8 }}>
      <StatusBar style="dark" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 }}>
        <IconBtn name="back" label="Back" onPress={() => nav.goBack()} />
        <View style={{ flexDirection: 'row', gap: 10 }}><IconBtn name="bell" label="Set a price alert" fill={a.alerts.some((x) => x.sym === sym) ? C.ink : 'none'} onPress={() => nav.navigate('Alerts', { sym })} />
        <IconBtn name="star" label={watching ? 'Stop watching' : 'Watch'} fill={watching ? C.ink : 'none'} onPress={() => void act({ type: 'watch', sym })} /></View>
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
            <Fact k="You own" v={tr('{x} shares', shares(h.shares))} />
            <Fact k="Gain or loss, after fees" v={`${money(gain, cur, true)} (${pct(gain / h.cost)})`} color={gain < 0 ? C.down : gain > 0 ? C.up : C.ink} last />
          </View>}
          <View style={{ marginTop: 28 }}>
            <Section title={s.sector === 'Funds' ? 'About this fund' : 'About the company'} />
            <T color="#3B3835" style={{ marginTop: 4, marginBottom: 6 }}>{s.about}</T>
            <Fact k={fund ? 'Run by' : 'Head office'} v={s.home} /><Fact k="Started" v={String(s.since)} />
            <Fact k="Price swings" v={swings(s)} />
            <Fact k="Dividend, sample" v={yieldOf(sym) ? `${(yieldOf(sym) * 100).toFixed(1)}% a year, before tax` : s.country === 'US' || fund ? 'None' : 'Not in the demo'} />
            <Fact k={past?.last ? 'Lowest this year, practice' : 'Lowest this year'} v={price(Math.min(...year))} />
            <Fact k={past?.last ? 'Highest this year, practice' : 'Highest this year'} v={price(Math.max(...year))} />
            <Fact k="Smallest order" v="$1" last />
          </View>
          {past && <View style={{ marginTop: 28 }}><Section title={sym === 'VOO' ? 'Real history: S&P 500' : sym === 'GLD' ? 'Real history: gold' : 'Real history'} />
            {past.last ? <Fact k={`Real closing price, ${day(Date.parse(`${past.last.d}T12:00:00Z`), now)}`} v={price(past.last.c)} /> : <Fact k={`${sym === 'GLD' ? 'Gold, one ounce' : 'Index level'}, ${monthName(final(past))}`} v={sym === 'GLD' ? price(past.v[past.v.length - 1]) : group(String(Math.round(past.v[past.v.length - 1])))} />}
            {([['1 year', 12], ['5 years', 60], ['10 years', 120]] as const).map(([k, m]) => { const x = since(m); return x === null ? null : <Fact key={k} k={`Change in ${k}`} v={pct(x)} color={x < 0 ? C.down : C.up} />; })}
            <Line title="What if I had bought it?" sub="See how your money would have moved" mid={Chev} last onPress={() => nav.navigate('Ask', { q: `${cur === 'MWK' ? 'MK 50,000' : '$100'} in ${sym === 'VOO' ? 'the S&P 500' : sym === 'GLD' ? 'gold' : s.name} ${since(60) === null ? '3' : '5'} years ago` })} /></View>}
          <View style={{ marginTop: 20 }}>
            <Line title="Buy automatically" sub={plans ? `${plans} running` : 'Every week or month'} mid={Chev} onPress={() => nav.navigate('Plans', plans ? {} : { sym })} />
            <Line title="Wait for a price" sub={orders ? `${orders} waiting` : 'Buy or sell when it gets there'} mid={Chev} onPress={() => nav.navigate('Orders', { sym })} />
            <Line title={fund ? 'What is a fund?' : s.country !== 'US' ? 'Dollars and kwacha' : 'Why prices fall'} sub="Short lesson" mid={Chev} last onPress={() => nav.navigate('Info', { id: fund ? 'fund' : s.country !== 'US' ? 'kwacha' : 'fall' })} />
          </View>
          {!!trades.length && <View style={{ marginTop: 28 }}><Section title="Your trades" />
            {trades.map((x, i) => <Line key={x.id} title={x.kind === 'buy' ? 'Bought' : 'Sold'} sub={`${day(x.t, now)}, ${shares(x.shares!)} at ${price(x.price!)}`} right={money(x.cents, cur)} last={i === trades.length - 1} onPress={() => nav.push('Receipt', { id: x.id })} />)}</View>}
          <View style={{ marginTop: 28 }}><Section title="Similar" />
            {like.map((x, i) => { const d = dayChange(x.sym, now); return <Line key={x.sym} left={<Tile sym={x.sym} />} title={x.name} sub={x.sector} right={price(priceAt(x.sym, now))} rsub={pct(d)} rsubColor={d < 0 ? C.down : C.up} last={i === like.length - 1} onPress={() => nav.push('Stock', { sym: x.sym })} />; })}</View>
          <T size={13} color={C.mute} style={{ marginTop: 10 }}>{sym in REAL_SYMS ? 'The big price is for practice. It started from the real closing price and now moves by itself. Shares can fall as well as rise.' : 'Sample prices, not live. Shares can fall as well as rise.'}</T>
        </View>
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottom, borderTopWidth: 1, borderTopColor: C.line }}>
        {h && <View style={{ flex: 1, borderRadius: 28, borderWidth: 1.5, borderColor: C.black }}><MorphButton light label="Sell" onPress={() => nav.navigate('Amount', { mode: 'sell', sym })} style={{ margin: -1.5, transform: [{ scale: 0.97 }] }} /></View>}
        <MorphButton label="Buy from $1" onPress={() => nav.navigate('Amount', { mode: 'buy', sym })} style={{ flex: 1.4 }} />
      </View>
    </View>
  );
}
