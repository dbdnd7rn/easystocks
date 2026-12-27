import { RouteProp, useRoute } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { View } from 'react-native';
import { APP_NAME, RATE } from '../config';
import { clock, day, group, mwk, price, shares, usd } from '../format';
import { stock } from '../market';
import { Routes, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Chev, Fact, Line, MorphButton, Page, T, Tile } from '../ui';

export default function Receipt() {
  const { id } = useRoute<RouteProp<Routes, 'Receipt'>>().params, nav = useNav(), { now } = useStore();
  const x = useAccount().txs.find((t) => t.id === id);
  const [note, setNote] = useState('');
  if (!x) return <Page title="Receipt" onBack={() => nav.goBack()}><T>This record is no longer in the account.</T></Page>;
  const s = x.sym ? stock(x.sym) : null, title = { buy: `Bought ${s?.name}`, sell: `Sold ${s?.name}`, add: 'Added money', withdraw: 'Withdrew money', dividend: `${s?.name} dividend` }[x.kind];
  const rows: [string, string][] = [
    ['Date', `${day(x.t, now)}, ${clock(x.t)}`],
    ...(x.kind === 'dividend' ? ([['Dividend', usd(x.cents)], ['US tax, 30%', usd(x.tax ?? 0)], ['Went to your cash', usd(x.cents - (x.tax ?? 0))]] as [string, string][]) : s ? ([['Shares', shares(x.shares!)], ['Price per share', price(x.price!)], [x.kind === 'buy' ? 'Total paid' : 'Sold for', usd(x.cents)], ['Fee', usd(x.fee)], [x.kind === 'buy' ? 'Went into shares' : 'Went to your cash', usd(x.cents - x.fee)], ['How', x.auto ? 'Automatic' : 'By you']] as [string, string][])
      : ([['Amount', usd(x.cents)], ['In kwacha', x.rate ? `MK ${group(String(Math.round((x.cents / 100) * x.rate)))}` : mwk(x.cents)], ['Rate that day', `$1 = MK ${group((x.rate ?? RATE).toFixed(2))}`], [x.kind === 'add' ? 'From' : 'To', x.method!], ['Fee', 'Free']] as [string, string][])),
    ['Status', 'Done'], ['Reference', `DEMO-${x.id.slice(-8).toUpperCase()}`],
  ];
  const copy = async () => { try { setNote((await Clipboard.setStringAsync([`${APP_NAME} DEMO receipt, no real money`, title, ...rows.map(([k, v]) => `${k}: ${v}`)].join('\n'))) === false ? "Couldn't copy on this phone" : 'Copied'); } catch { setNote("Couldn't copy on this phone"); } };
  return (
    <Page title={title} sub="Demo receipt, no real money" onBack={() => nav.goBack()} foot={<MorphButton label={note || 'Copy receipt'} onPress={copy} />}>
      <T size={40} w="m" style={{ marginBottom: 8 }}>{usd(x.cents)}</T>
      {rows.map(([k, v], i) => <Fact key={k} k={k} v={v} last={i === rows.length - 1} />)}
      {s && <View style={{ marginTop: 16 }}><Line left={<Tile sym={s.sym} />} title={`Open ${s.name}`} mid={Chev} last onPress={() => nav.navigate('Stock', { sym: s.sym })} /></View>}
      <T size={14} color={C.mute} style={{ marginTop: 10 }}>Keep your receipts. In the live app they help if something needs checking.</T>
    </Page>
  );
}
