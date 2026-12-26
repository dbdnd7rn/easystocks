import React, { useState } from 'react';
import { View } from 'react-native';
import { grow } from '../account';
import { money } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { Bar, Choose, Page, T } from '../ui';

const CASES: [string, number][] = [['Loses 3% a year', -0.03], ['Stays flat', 0], ['Grows 4% a year', 0.04], ['Grows 8% a year', 0.08]];

export default function Grow() {
  const nav = useNav(), { cur } = useStore();
  const [m, setM] = useState(1000), [y, setY] = useState(10);
  const put = m * 12 * y, out = CASES.map(([l, r]) => [l, grow(0, m, y, r)] as const), top = Math.max(...out.map((x) => x[1]));
  return (
    <Page title="How saving could grow" sub="Examples, not a promise" onBack={() => nav.goBack()}>
      <Choose label="Every month" options={[100, 500, 1000, 2000, 5000].map((c) => [c, money(c, cur).replace('.00', '')] as [number, string])} value={m} onChange={setM} />
      <Choose label="For" options={[1, 5, 10, 20].map((n) => [n, n === 1 ? '1 year' : `${n} years`] as [number, string])} value={y} onChange={setY} />
      <T size={15} color={C.mute} style={{ marginTop: 28 }}>You put in</T>
      <T size={36} w="m">{money(put, cur)}</T>
      <View style={{ gap: 18, marginTop: 20 }}>
        {out.map(([l, v]) => <View key={l} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><T>{l}</T><T w="s" color={v < put ? C.down : v > put ? C.up : C.ink}>{money(v, cur)}</T></View>
          <Bar v={v / top} color={v < put ? C.down : v > put ? C.up : C.black} />
        </View>)}
      </View>
      <T size={14} color={C.mute} style={{ marginTop: 24 }}>These rates are examples we picked. Real returns jump around from year to year and can be worse than the lowest one here. Fees, tax and exchange rate changes are not included.</T>
    </Page>
  );
}
