import React, { useState } from 'react';
import { View } from 'react-native';
import { sharesCents, toCents, uid } from '../account';
import { group, money } from '../format';
import { DAY } from '../market';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Bar, cheer, Choose, Empty, Field, IconBtn, Line, MorphButton, Page, T, Chev } from '../ui';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const when = (t: number) => `${MON[new Date(t).getMonth()]} ${new Date(t).getFullYear()}`;

export default function Goals() {
  const nav = useNav(), a = useAccount(), { edit, now, cur, hidden } = useStore();
  const [making, setMaking] = useState(false);
  const [name, setName] = useState('');
  const [amt, setAmt] = useState('');
  const [months, setMonths] = useState(12);
  const total = a.cash + sharesCents(a, now), k = Number(amt.replace(/\D/g, '')), cents = toCents(k), ok = !!name.trim() && cents >= 100 && k <= 1e10;
  const save = () => {
    const by = new Date(); by.setMonth(by.getMonth() + months);
    edit((x) => ({ ...x, goals: [...x.goals, { id: uid(), name: name.trim().slice(0, 40), cents, by: by.getTime() }] }));
    cheer(); setMaking(false); setName(''); setAmt('');
  };
  if (making) return (
    <Page title="New goal" onBack={() => setMaking(false)} foot={<MorphButton label="Save goal" disabled={!ok} onPress={save} />}>
      <Field soft label="What is it for?" value={name} onChangeText={setName} placeholder="School fees" maxLength={40} />
      <Choose options={['School fees', 'A house', 'Business', 'A car', 'Emergency money'].map((x) => [x, x] as [string, string])} value={name} onChange={setName} />
      <Field soft label="How much do you need?" prefix="MK" value={amt} placeholder="500,000" keyboardType="number-pad" onChangeText={(v) => { const d = v.replace(/\D/g, '').slice(0, 11); setAmt(d ? group(String(Number(d))) : ''); }} />
      <Choose label="When do you need it?" options={[[6, '6 months'], [12, '1 year'], [24, '2 years'], [60, '5 years'], [120, '10 years']]} value={months} onChange={setMonths} />
      {ok && <T style={{ marginTop: 22 }}>{`That's about ${money(Math.ceil(Math.max(0, cents - total) / months), 'MWK')} a month, not counting any gains or losses.`}</T>}
      {months < 24 && <T size={14} color={C.mute} style={{ marginTop: 10 }}>Prices can be down when you need the money. For something this soon, many people keep it in savings instead of shares.</T>}
    </Page>
  );
  return (
    <Page title="Goals" sub="Your whole balance counts towards each one" onBack={() => nav.goBack()} foot={<MorphButton label="New goal" onPress={() => setMaking(true)} />}>
      {!a.goals.length && <Empty title="What are you saving for?" body="Give it a name, an amount and a date, and watch how close you are." />}
      {a.goals.map((g) => {
        const v = total / g.cents, left = Math.max(1, Math.round((g.by - now) / DAY / 30.4)), need = Math.max(0, g.cents - total);
        return (
          <View key={g.id} style={{ paddingBottom: 20, marginBottom: 20, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T size={20} w="m">{g.name}</T><T size={14} color={C.mute}>{`${money(g.cents, cur)} by ${when(g.by)}`}</T></View>
              <IconBtn name="trash" label="Remove goal" onPress={() => edit((x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id) }))} /></View>
            <T size={36} w="m" style={{ marginTop: 8, marginBottom: 8 }}>{hidden ? '••' : `${Math.min(100, Math.floor(v * 100))}%`}</T>
            <Bar v={v} />
            <T size={15} color={C.mute} style={{ marginTop: 10 }}>{hidden ? 'Balance hidden' : need === 0 ? 'You reached this goal' : g.by < now ? `The date has passed. ${money(need, cur)} to go` : `${money(need, cur)} to go, about ${money(Math.ceil(need / left), cur)} a month`}</T>
          </View>
        );
      })}
      <Line title="See how saving could grow" sub="Try different amounts and years" mid={Chev} last onPress={() => nav.navigate('Grow')} />
    </Page>
  );
}
