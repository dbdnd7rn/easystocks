import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { usd } from '../format';
import { INFO, LESSONS } from '../info';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Icon, Line, MorphButton, Section, T, useTop } from '../ui';

const Toggle = ({ label, v, set, last }: { label: string; v: boolean; set: (b: boolean) => void; last?: boolean }) => (
  <View style={[st.row, last && { borderBottomWidth: 0 }]}><T style={{ flex: 1 }}>{label}</T>
    <Switch accessibilityLabel={label} value={v} onValueChange={set} trackColor={{ true: C.black, false: '#CFCBC5' }} thumbColor={C.white} {...({ activeThumbColor: C.white } as object)} /></View>
);
const Chev = <Icon name="next" size={18} color={C.mute} />;

export default function Profile() {
  const nav = useNav(), top = useTop(), a = useAccount();
  const { cur, setCur, hidden, setHidden, reset } = useStore();
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState('');
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: top + 12, paddingBottom: 130 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={st.face}><T size={24} w="m" color={C.white}>{(a.name[0] ?? 'E').toUpperCase()}</T></View>
        <View style={{ flex: 1 }}><T size={24} w="m" numberOfLines={1} accessibilityRole="header">{a.name}</T><T size={14} color={C.mute}>Demo account</T></View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
        <MorphButton label="Add money" style={{ flex: 1 }} onPress={() => nav.navigate('Amount', { mode: 'add' })} />
        <MorphButton label="Withdraw" disabled={a.cash < 100} style={{ flex: 1 }} onPress={() => nav.navigate('Amount', { mode: 'withdraw' })} />
      </View>
      <T size={14} color={C.mute} style={{ marginTop: 10 }}>{hidden ? 'Cash hidden' : `${usd(a.cash)} cash available`}</T>

      <View style={{ marginTop: 30 }}><Section title="Learn the basics" />
        {LESSONS.map((id, i) => <Line key={id} title={INFO[id].title} sub={INFO[id].time} mid={Chev} last={i === LESSONS.length - 1} onPress={() => nav.navigate('Info', { id })} />)}</View>
      <View style={{ marginTop: 26 }}><Section title="Settings" />
        <Toggle label="Show balances in kwacha" v={cur === 'MWK'} set={(b) => setCur(b ? 'MWK' : 'USD')} />
        <Toggle label="Hide balances" v={hidden} set={setHidden} />
        <Line title="Fees and safety" mid={Chev} onPress={() => nav.navigate('Info', { id: 'safety' })} />
        <Line title={sure ? 'Tap again to replace this account' : 'Load the sample account'} sub={note || 'Clears what you did and starts the demo over'}
          onPress={() => { if (!sure) { setSure(true); setNote(''); } else { reset(); setSure(false); setNote('Sample account loaded'); } }} />
        <Line title="Log out" last onPress={() => nav.reset({ index: 0, routes: [{ name: 'Auth' }] })} /></View>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  face: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1, borderBottomColor: C.line },
});
