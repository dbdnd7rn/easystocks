import { RouteProp, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Alert, MAX_ALERTS } from '../account';
import { pct, price } from '../format';
import { priceAt, stock } from '../market';
import { Routes, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { cheer, Choose, Empty, Field, IconBtn, MorphButton, Page, Section, T, Tile } from '../ui';

export default function Alerts() {
  const sym = useRoute<RouteProp<Routes, 'Alerts'>>().params?.sym;
  const nav = useNav(), a = useAccount(), { act, now, online } = useStore();
  const p = sym ? priceAt(sym, now) : 0;
  const [val, setVal] = useState(sym ? (Math.round(p * 95) / 100).toFixed(2) : '');
  const [by, setBy] = useState<number | null>(-5);
  const target = Number(val), good = /^\d+(\.\d{0,2})?$/.test(val) && target > 0 && Math.abs(target - p) >= 0.01, full = a.alerts.length >= MAX_ALERTS;
  const dir: Alert['dir'] = target > p ? 'above' : 'below';
  const save = () => { void act({ type: 'alert', sym: sym!, price: target }); cheer(); };
  return (
    <Page title="Price alerts" sub={sym ? `${stock(sym).name} is ${price(p)} now` : 'We tell you when a price is reached'} onBack={() => nav.goBack()}
      foot={sym ? <MorphButton label={full ? `You have ${MAX_ALERTS} alerts, the most allowed` : good ? `Tell me when it's ${dir} ${price(target)}` : 'Enter a different price'} disabled={!good || full} onPress={save} /> : undefined}>
      {sym && <>
        <Choose label="Quick pick" options={[-10, -5, 5, 10].map((n) => [n, `${n > 0 ? '+' : ''}${n}%`] as [number, string])} value={by} onChange={(n) => { setBy(n); setVal((Math.round(p * (100 + n)) / 100).toFixed(2)); }} />
        <Field soft label="Price in dollars" prefix="$" value={val} keyboardType="decimal-pad" onChangeText={(v) => { setBy(null); setVal(v.replace(/[^\d.]/g, '')); }} />
        {good && <T size={14} color={C.mute} style={{ marginTop: 10 }}>{`That's ${pct(target / p - 1)} from the price now.`}</T>}
        <View style={{ height: 30 }} />
      </>}
      <Section title="Waiting" />
      {!a.alerts.length && <Empty title="No alerts yet" body={sym ? 'Set one above and it shows up here.' : 'Open a share and tap the bell to set one.'} />}
      {a.alerts.map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Tile sym={x.sym} />
          <View style={{ flex: 1 }}><T w="m" numberOfLines={1}>{stock(x.sym).name}</T><T size={14} color={C.mute}>{`When ${x.dir} ${price(x.price)}, now ${price(priceAt(x.sym, now))}`}</T></View>
          <IconBtn name="trash" label="Remove" onPress={() => void act({ type: 'alertDrop', id: x.id })} />
        </View>
      ))}
      <T size={14} color={C.mute} style={{ marginTop: 16 }}>{online ? 'The test server checks these every minute while it is awake.' : 'In the demo, alerts are checked while the app is open.'}</T>
    </Page>
  );
}
