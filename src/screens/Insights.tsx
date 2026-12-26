import React, { useMemo } from 'react';
import { View } from 'react-native';
import { gainAt, insights } from '../account';
import { money, pct } from '../format';
import { DAY, sample, stock } from '../market';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Chart, Chev, Empty, Fact, Line, MorphButton, Page, Section, T, Tile } from '../ui';

const TONES = ['#000000', '#4A4743', '#7D7973', '#A8A39C', '#C9C4BD', '#DEDAD4'];

export default function Insights() {
  const nav = useNav(), a = useAccount(), { now, cur, hidden } = useStore();
  const x = insights(a, now), show = (c: number, s = false) => (hidden ? '••••' : money(c, cur, s));
  const first = a.txs.length ? a.txs[a.txs.length - 1].t : now, days = Math.max(1, (now - first) / DAY), minute = Math.floor(now / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pts = useMemo(() => sample((t) => gainAt(a, t), now, days, 70), [a.txs, minute]);
  const gain = gainAt(a, now), big = x.held[0], heavy = big && x.held.length > 0 && big.worth / x.total > 0.4 ? big : null, lean = x.sectors[0] && x.sectors[0].share > 0.5 && x.sectors[0].name !== 'Funds' ? x.sectors[0] : null;
  if (!x.held.length) return (
    <Page title="Insights" onBack={() => nav.goBack()}><Empty title="Nothing to show yet" body="Buy your first share and this page shows where your money is and how it is doing." /><MorphButton label="Add money" onPress={() => nav.navigate('Amount', { mode: 'add' })} /></Page>
  );
  return (
    <Page title="Insights" sub="Where your money is and how it is doing" onBack={() => nav.goBack()}>
      <T size={15} color={C.mute}>Gain or loss since you started</T>
      <T size={36} w="m" color={gain < 0 ? C.down : C.up}>{show(gain, true)}</T>
      <View style={{ marginHorizontal: -20, marginTop: 8 }}><Chart pts={pts} h={150} color={gain < 0 ? C.down : C.up} onPick={() => {}} /></View>
      <View style={{ marginTop: 30 }}>
        <Section title="Where it is" />
        <View style={{ flexDirection: 'row', height: 26, borderRadius: 8, overflow: 'hidden', gap: 2, marginTop: 10, marginBottom: 8 }}>{x.sectors.map((s, i) => <View key={s.name} style={{ flex: Math.max(0.02, s.share), backgroundColor: TONES[Math.min(i, 5)] }} />)}</View>
        {x.sectors.map((s, i) => <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: TONES[Math.min(i, 5)] }} /><T style={{ flex: 1 }}>{s.name}</T><T color={C.mute}>{show(s.worth)}</T><T w="m" style={{ width: 48, textAlign: 'right' }}>{`${Math.round(s.share * 100)}%`}</T></View>)}
        {(heavy || lean) && <View style={{ backgroundColor: C.paper, borderRadius: 16, padding: 16, marginTop: 10 }}>
          <T w="m">{heavy ? `${Math.round((heavy.worth / x.total) * 100)}% of your shares are in ${stock(heavy.sym).name}` : `${Math.round(lean!.share * 100)}% of your shares are in ${lean!.name}`}</T>
          <T size={15} color={C.mute}>{heavy && stock(heavy.sym).sector === 'Funds' ? 'It is a fund, so that money is already spread over many companies.' : 'When one part is this big, its bad days hit your whole balance harder.'}</T></View>}
      </View>
      <View style={{ marginTop: 28 }}>
        <Section title="Doing best and worst" />
        {[x.best, x.worst].filter((v, i, l) => l.indexOf(v) === i).map((v) => <Line key={v.sym} left={<Tile sym={v.sym} />} title={stock(v.sym).name} sub="Since you bought, after fees" right={pct(v.pct)} rcolor={v.pct < 0 ? C.down : C.up} rsub={show(v.gain, true)} onPress={() => nav.navigate('Stock', { sym: v.sym })} />)}
      </View>
      <View style={{ marginTop: 28 }}>
        <Section title="Costs and income" /><Fact k="Dividends, after US tax" v={show(x.dividends)} /><Fact k="Fees paid so far" v={show(x.fees)} /><Fact k="Buys and sells" v={String(x.trades)} />
        <Line title="Monthly statements" mid={Chev} last onPress={() => nav.navigate('Statement')} />
      </View>
    </Page>
  );
}
