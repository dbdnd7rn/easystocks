import React, { useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { Tx } from '../account';
import { clock, day, money, price, shares } from '../format';
import { tr } from '../lang';
import { stock } from '../market';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Icon, IconName, Line, Link, Pill, T, useTop } from '../ui';

const LOOK: Record<Tx['kind'], [IconName, string]> = { buy: ['up', 'Bought'], sell: ['down', 'Sold'], add: ['plus', 'Added money'], withdraw: ['minus', 'Withdrew'], dividend: ['plus', 'Dividend'] };
const SHOW = ['All', 'Shares', 'Money'] as const;

export default function Activity() {
  const top = useTop(), nav = useNav(), { cur, now, hidden } = useStore(), { txs } = useAccount();
  const [f, setF] = useState<(typeof SHOW)[number]>('All');
  const list = txs.filter((x) => f === 'All' || (f === 'Shares') === !!x.sym);
  const groups: { title: string; data: Tx[] }[] = [];
  for (const x of list) { const d = day(x.t, now), g = groups[groups.length - 1]; if (g?.title === d) g.data.push(x); else groups.push({ title: d, data: [x] }); }
  return (
    <SectionList sections={groups} keyExtractor={(x) => x.id} stickySectionHeadersEnabled={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: top + 12, paddingBottom: 120 }}
      ListHeaderComponent={<>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T size={30} w="m" accessibilityRole="header">Activity</T><Link label="Statements" color={C.mute} onPress={() => nav.navigate('Statement')} /></View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>{SHOW.map((x) => <Pill key={x} label={x} on={x === f} onPress={() => setF(x)} />)}</View>
      </>}
      renderSectionHeader={({ section }) => <T size={14} w="m" color={C.mute} style={{ marginTop: 22 }}>{section.title}</T>}
      renderItem={({ item: x, index, section }) => {
        const [icon, word] = LOOK[x.kind], plus = x.kind !== 'buy' && x.kind !== 'withdraw', v = plus ? x.cents - x.fee - (x.tax ?? 0) : x.cents;
        return <Line left={<View style={st.dot}><Icon name={icon} size={19} /></View>} title={x.kind === 'dividend' ? `${stock(x.sym!).name} dividend` : x.sym ? tr(`${word} {x}`, stock(x.sym).name) : word}
          sub={x.kind === 'dividend' ? 'After US tax' : x.sym ? `${x.auto ? 'Automatic, ' : ''}${shares(x.shares!)} at ${price(x.price!)}` : `${x.method}, ${clock(x.t)}`} right={hidden ? '••••' : money(plus ? v : -v, cur, true)} rcolor={plus ? C.up : C.ink} rsub={x.sym ? clock(x.t) : undefined}
          last={index === section.data.length - 1} onPress={() => nav.navigate('Receipt', { id: x.id })} />;
      }}
      ListEmptyComponent={<View style={{ paddingVertical: 32, gap: 6 }}><T size={18} w="m">Nothing here yet</T><T color={C.mute}>Money you add and shares you buy will show up here.</T></View>} />
  );
}
const st = StyleSheet.create({ dot: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' } });
