import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Face, Social } from '../bits';
import { RATE } from '../config';
import { day, group, usd } from '../format';
import { usMarket } from '../market';
import { real } from '../real';
import { LESSONS } from '../info';
import { tr } from '../lang';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Chev, Field, IconName, Line, Link, MorphButton, Pill, Section, T, useTop, Icon, useFrame, Fact } from '../ui';

const Toggle = ({ label, icon, v, set }: { label: string; icon: IconName; v: boolean; set: (b: boolean) => void }) => (
  <View style={st.row}><Icon name={icon} size={21} /><T w="m" style={{ flex: 1 }}>{label}</T>
    <Switch accessibilityLabel={tr(label)} value={v} onValueChange={set} trackColor={{ true: C.black, false: '#CFCBC5' }} thumbColor={C.white} {...({ activeThumbColor: C.white } as object)} /></View>
);

export default function Profile() {
  const nav = useNav(), top = useTop(), a = useAccount();
  const { cur, setCur, hidden, setHidden, startDemo, act, online, admin, unread, logOut, remove, lang, setLanguage, now, photo, me, info } = useStore(), { w } = useFrame();
  const [sure, setSure] = useState('');
  const [note, setNote] = useState('');
  const [pass, setPass] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const us = usMarket(now), filled = Object.values(a.me).filter(Boolean).length;
  const on = a.plans.filter((p) => p.on), next = [...on].sort((p, q) => p.next - q.next)[0], done = LESSONS.filter((x) => a.lessons.includes(x)).length;
  const go = (icon: IconName, title: string, sub: string | undefined, f: () => void, last?: boolean) => <Line key={title} left={<Icon name={icon} size={21} />} title={title} sub={sub} mid={Chev} last={last} onPress={f} />;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: top + 12, paddingBottom: 130 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Face name={a.name} uri={photo} onPress={() => nav.navigate('Details')} />
        <View style={{ flex: 1 }}><T size={24} w="m" numberOfLines={1} accessibilityRole="header">{a.name}</T><T size={14} color={C.mute}>{online ? (me ? `${me.id}, since ${day(me.joined, now).replace(/^[TY](?=oday|esterday)/, (x) => x.toLowerCase())}` : 'Test account, saved online') : 'Demo account, on this phone only'}</T></View>
        <Link label="Edit" onPress={() => nav.navigate('Details')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
        <MorphButton label="Add money" style={{ flex: 1 }} onPress={() => nav.navigate('Amount', { mode: 'add' })} />
        <MorphButton label="Withdraw" disabled={a.cash < 100} style={{ flex: 1 }} onPress={() => nav.navigate('Amount', { mode: 'withdraw' })} />
      </View>
      <T size={14} color={C.mute} style={{ marginTop: 10 }}>{hidden ? 'Cash hidden' : `${usd(a.cash)} cash available`}</T>

      <View style={st.block}><Section title="Account" />
        {go('person', 'My details', filled === 5 ? [a.me.work, a.me.district].join(', ') : `${filled} of 5 filled in`, () => nav.navigate('Details'))}
        {go('id', 'Verify your identity', a.verified ? 'Done' : 'Needed before you withdraw', () => nav.navigate('Verify'))}
        {go('lock', 'PIN lock', a.pin ? 'On. Asked to open the app and to move money' : 'Off', () => nav.navigate('Pin'))}
        {online && go('shield', 'Password and phones', 'See where you are logged in', () => nav.navigate('Security'))}
        {admin && go('pie', 'Admin', unread ? `${unread} new ${unread === 1 ? 'message' : 'messages'}` : 'People, messages and numbers', () => nav.navigate('Admin'))}
        {go('bell', 'Notifications', a.notes.some((n) => !n.read) ? 'You have new ones' : undefined, () => nav.navigate('Notes'), true)}</View>
      <View style={st.block}><Section title="Real numbers today" />
        <Fact k="Exchange rate" v={`$1 = MK ${group(RATE.toFixed(2))}`} />
        <Fact k="Rate from" v={real.rate ? day(real.rate.at, now) : 'Last saved copy'} />
        <Fact k="US share market" v={us.open ? `Open until ${us.closes}` : `Opens ${us.today ? 'today' : us.day} ${us.opens}`} last />
        <View style={{ alignItems: 'flex-start' }}><Link label="Rates By Exchange Rate API" color={C.mute} onPress={() => void Linking.openURL('https://www.exchangerate-api.com')} /></View></View>
      <View style={st.block}><Section title="Your money" />
        {go('calc', 'Ask EasyStocks', 'What would my money have become?', () => nav.navigate('Ask', {}))}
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
          {me && !me.ways.password ? <><T style={{ marginVertical: 12 }}>Sign in once more to delete it for good.</T><Social info={info} w={w - 40} only={me.ways} onProof={(p) => void remove(p).then((r) => { if (!r.ok) setNote(r.why); })} /></>
            : <Field soft secure label="Type your password to delete it for good" value={pass} onChangeText={setPass} autoCapitalize="none" />}
          {!!note && <T size={14} color={C.down} style={{ marginTop: 8 }}>{note}</T>}
          {!(me && !me.ways.password) && <MorphButton label="Delete for good" busy={busy} disabled={!pass} style={{ marginTop: 12 }} onPress={async () => { setBusy(true); const r = await remove(pass); setBusy(false); if (!r.ok) setNote(r.why); }} />}</View>}
        {!(online && admin) && <Line title="I run EasyStocks" sub="Open the admin section with your code" mid={Chev} onPress={() => nav.navigate('Claim')} />}
        <Line title="Log out" last onPress={logOut} /></View>
    </ScrollView>
  );
}
const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderBottomWidth: 1, borderBottomColor: C.line },
  block: { marginTop: 30 },
});
