import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { day, usd } from '../format';
import { LESSONS } from '../info';
import { tr } from '../lang';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Chev, Field, IconName, Line, Link, MorphButton, Pill, Section, T, useTop, Icon } from '../ui';

const Toggle = ({ label, icon, v, set }: { label: string; icon: IconName; v: boolean; set: (b: boolean) => void }) => (
  <View style={st.row}><Icon name={icon} size={21} /><T w="m" style={{ flex: 1 }}>{label}</T>
    <Switch accessibilityLabel={tr(label)} value={v} onValueChange={set} trackColor={{ true: C.black, false: '#CFCBC5' }} thumbColor={C.white} {...({ activeThumbColor: C.white } as object)} /></View>
);

export default function Profile() {
  const nav = useNav(), top = useTop(), a = useAccount();
  const { cur, setCur, hidden, setHidden, startDemo, act, online, admin, unread, logOut, remove, lang, setLanguage, now } = useStore();
  const [sure, setSure] = useState('');
  const [note, setNote] = useState('');
  const [pass, setPass] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const on = a.plans.filter((p) => p.on), next = [...on].sort((p, q) => p.next - q.next)[0], done = LESSONS.filter((x) => a.lessons.includes(x)).length;
  const go = (icon: IconName, title: string, sub: string | undefined, f: () => void, last?: boolean) => <Line key={title} left={<Icon name={icon} size={21} />} title={title} sub={sub} mid={Chev} last={last} onPress={f} />;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: top + 12, paddingBottom: 130 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={st.face}><T size={24} w="m" color={C.white}>{(a.name[0] ?? 'E').toUpperCase()}</T></View>
        <View style={{ flex: 1 }}><T size={24} w="m" numberOfLines={1} accessibilityRole="header">{a.name}</T><T size={14} color={C.mute}>{online ? 'Test account, saved online' : 'Demo account, on this phone only'}</T></View>
        <Link label={name === null ? 'Edit' : 'Cancel'} onPress={() => setName(name === null ? a.name : null)} />
      </View>
      {name !== null && <View style={{ marginBottom: 6 }}><Field soft label="Your name" value={name} onChangeText={setName} maxLength={30} /><MorphButton label="Save name" disabled={!name.trim()} style={{ marginTop: 10 }} onPress={() => { void act({ type: 'name', name }); setName(null); }} /></View>}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
        <MorphButton label="Add money" style={{ flex: 1 }} onPress={() => nav.navigate('Amount', { mode: 'add' })} />
        <MorphButton label="Withdraw" disabled={a.cash < 100} style={{ flex: 1 }} onPress={() => nav.navigate('Amount', { mode: 'withdraw' })} />
      </View>
      <T size={14} color={C.mute} style={{ marginTop: 10 }}>{hidden ? 'Cash hidden' : `${usd(a.cash)} cash available`}</T>

      <View style={st.block}><Section title="Account" />
        {go('id', 'Verify your identity', a.verified ? 'Done' : 'Needed before you withdraw', () => nav.navigate('Verify'))}
        {go('lock', 'PIN lock', a.pin ? 'On. Asked to open the app and to move money' : 'Off', () => nav.navigate('Pin'))}
        {online && go('shield', 'Password and phones', 'Change your password or recovery code', () => nav.navigate('Security'))}
        {admin && go('person', 'Admin', unread ? `${unread} new ${unread === 1 ? 'message' : 'messages'}` : 'People, messages and numbers', () => nav.navigate('Admin'))}
        {go('bell', 'Notifications', a.notes.some((n) => !n.read) ? 'You have new ones' : undefined, () => nav.navigate('Notes'), true)}</View>
      <View style={st.block}><Section title="Your money" />
        {go('repeat', 'Auto-buy', next ? `${on.length} running, next ${day(next.next, now)}` : 'Buy every week or month', () => nav.navigate('Plans', {}))}
        {go('target', 'Goals', a.goals.length ? a.goals.map((g) => g.name).join(', ') : 'Save for something', () => nav.navigate('Goals'))}
        {go('target', 'Waiting orders', a.orders.length ? `${a.orders.length} waiting for a price` : 'None', () => nav.navigate('Orders', {}))}
        {go('bell', 'Price alerts', a.alerts.length ? `${a.alerts.length} waiting` : 'None set', () => nav.navigate('Alerts', {}))}
        {go('pie', 'Insights', 'Where your money is', () => nav.navigate('Insights'))}
        {go('file', 'Statements', 'Month by month', () => nav.navigate('Statement'), true)}</View>
      <View style={st.block}><Section title="Settings" />
        <View style={st.row}><T w="m" style={{ flex: 1 }}>Language</T><Pill label="English" on={lang === 'en'} onPress={() => setLanguage('en')} /><Pill label="Chichewa" on={lang === 'ny'} onPress={() => setLanguage('ny')} /></View>
        {lang === 'ny' && <T size={14} color={C.mute} style={{ marginTop: 8 }}>The Chichewa is a first draft. Lessons and rules are still in English.</T>}
        <Toggle icon="swap" label="Show balances in kwacha" v={cur === 'MWK'} set={(b) => setCur(b ? 'MWK' : 'USD')} />
        <Toggle icon="eyeOff" label="Hide balances" v={hidden} set={setHidden} /></View>
      <View style={st.block}><Section title="Help and rules" />
        {go('book', 'Learn', `${done} of ${LESSONS.length} lessons done`, () => nav.navigate('Learn'))}
        {online && !admin && go('help', 'Messages', unread ? `${unread} new ${unread === 1 ? 'reply' : 'replies'}` : 'Talk to us', () => nav.navigate('Support', {}))}
        {go('help', 'Help centre', undefined, () => nav.navigate('Help'))}
        {go('shield', 'Fees and safety', 'Not licensed yet', () => nav.navigate('Info', { id: 'safety' }))}
        {go('down', 'Risks of investing', undefined, () => nav.navigate('Info', { id: 'risk' }))}
        {go('file', 'Terms of use', undefined, () => nav.navigate('Info', { id: 'terms' }))}
        {go('lock', 'Your privacy', undefined, () => nav.navigate('Info', { id: 'privacy' }), true)}</View>
      <View style={st.block}>
        {!online && ([['sample', 'Load the sample account', 'Clears what you did and starts the demo over'], ['empty', 'Start with an empty account', 'See what a new customer sees']] as const).map(([k, title, sub]) => (
          <Line key={k} title={sure === k ? 'Tap again to replace this account' : title} sub={note === k ? 'Done' : sub}
            onPress={() => { if (sure !== k) { setSure(k); setNote(''); } else { startDemo(k); setSure(''); setNote(k); } }} />))}
        {online && <Line title="Delete my account" sub="Removes your details and history from the server" onPress={() => { setPass(pass === null ? '' : null); setNote(''); }} />}
        {online && pass !== null && <View style={{ paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Field soft secure label="Type your password to delete it for good" value={pass} onChangeText={setPass} autoCapitalize="none" />
          {!!note && <T size={14} color={C.down} style={{ marginTop: 8 }}>{note}</T>}
          <MorphButton label="Delete for good" busy={busy} disabled={!pass} style={{ marginTop: 12 }} onPress={async () => { setBusy(true); const r = await remove(pass); setBusy(false); if (!r.ok) setNote(r.why); }} /></View>}
        <Line title="Log out" last onPress={logOut} /></View>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  face: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderBottomWidth: 1, borderBottomColor: C.line },
  block: { marginTop: 30 },
});
