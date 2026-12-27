import { RouteProp, useRoute } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, Full } from '../api';
import { clock, day, usd } from '../format';
import { Routes, useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { cheer, Chev, Fact, Line, Link, MorphButton, Page, Section, T } from '../ui';

/** One customer, as the admin sees them. The server leaves out what they own and their full contact details. */
export default function Person() {
  const { user, name } = useRoute<RouteProp<Routes, 'Person'>>().params, nav = useNav(), { ask, now } = useStore();
  const [p, setP] = useState<Full | null>(null), [err, setErr] = useState(''), [sure, setSure] = useState(''), [said, setSaid] = useState('');
  const load = useCallback(async () => { const r = await ask(api.person(user)); if (r.ok) { setP(r.person); setErr(''); } else setErr(r.why); }, [ask, user]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { void load(); }, []));
  const twice = (k: string, f: () => Promise<string>) => async () => { if (sure !== k) { setSure(k); setSaid(''); return; } setSure(''); setSaid(await f()); cheer(); void load(); };
  const top = p ? Math.max(1, ...p.weeks.map((x) => x.n)) : 1;
  return (
    <Page title={p?.name ?? name} sub={p ? `${p.number}, ${p.login}` : undefined} onBack={() => nav.goBack()} foot={<MorphButton label={p?.messages ? 'Open messages' : 'Write a message'} onPress={() => nav.navigate('Support', { user, name: p?.name ?? name })} />}>
      {!!err && <View style={{ gap: 6 }}><T color={C.down}>{err}</T><Link label="Try again" onPress={() => void load()} /></View>}
      {!p && !err && <T color={C.mute}>Loading</T>}
      {p && <>
        {p.blocked && <View style={{ backgroundColor: C.paper, borderRadius: 16, padding: 16, marginBottom: 18 }}><T w="m" color={C.down}>This account is paused</T><T size={15} color={C.mute}>They can't log in until you let them back in.</T></View>}
        <Section title="Trades, last 8 weeks" />
        <View accessibilityLabel={`${p.weeks.reduce((s, x) => s + x.n, 0)} trades in 8 weeks`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 74, marginTop: 8, marginBottom: 22 }}>{p.weeks.map((x) => <View key={x.day} style={{ flex: 1, height: Math.max(3, (x.n / top) * 74), borderRadius: 4, backgroundColor: x.n ? C.black : C.line }} />)}</View>
        <Fact k="Joined" v={day(p.joined, now)} /><Fact k="Invited with" v={p.invite} /><Fact k="Last here" v={p.seen ? `${day(p.seen, now)}, ${clock(p.seen)}` : 'Never'} /><Fact k="District" v={p.district || 'Not given'} />
        <Fact k="Logs in with" v={p.ways} /><Fact k="Logged in on" v={`${p.phones} ${p.phones === 1 ? 'phone' : 'phones'}`} /><Fact k="Identity check" v={p.verified ? 'Done (test)' : 'Not done'} /><Fact k="PIN" v={p.pin ? 'On' : 'Off'} last />
        <View style={{ marginTop: 26 }}><Section title="Virtual money" />
          <Fact k="Added" v={usd(p.added)} /><Fact k="Withdrawn" v={usd(p.withdrawn)} /><Fact k="Fees paid" v={usd(p.fees)} /><Fact k="Buys and sells" v={String(p.trades)} /><Fact k="Auto-buys running" v={String(p.plans)} /><Fact k="Last movement" v={p.last ? day(p.last, now) : 'None'} last /></View>
        <View style={{ marginTop: 26 }}><Section title="Help them" />
          {!!said && <T color={C.up} style={{ marginBottom: 6 }} accessibilityLiveRegion="polite">{said}</T>}
          <Line title={sure === 'out' ? 'Tap again to log them out' : 'Log out everywhere'} sub="For a lost or stolen phone" onPress={() => void twice('out', async () => { const r = await ask(api.kickOut(user)); return r.ok ? 'Logged out of every phone' : r.why; })()} />
          <Line title={sure === 'lock' ? 'Tap again to clear it' : 'Clear a password lock'} sub={p.locked ? 'Locked now after wrong passwords' : 'Not locked now'} mid={p.locked ? Chev : undefined} last={p.admin} onPress={() => void twice('lock', async () => { const r = await ask(api.clearLock(user)); return r.ok ? 'They can try their password again' : r.why; })()} />
          {!p.admin && <Line title={sure === 'pause' ? `Tap again to ${p.blocked ? 'let them back in' : 'pause and log out'}` : p.blocked ? 'Let them back in' : 'Pause this account'} sub={p.blocked ? 'They can log in again' : 'Stops them logging in'} last onPress={() => void twice('pause', async () => { const r = await ask(api.pause(user, !p.blocked)); return r.ok ? (p.blocked ? 'They can log in again' : 'Paused') : r.why; })()} />}</View>
        <T size={13.5} color={C.mute} style={{ marginTop: 14 }}>You can't see what they own, their photo or their full contact details.</T>
      </>}
    </Page>
  );
}
