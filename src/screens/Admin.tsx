import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, Overview, Person } from '../api';
import { day, usd } from '../format';
import { stock } from '../market';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { Bar, Empty, Fact, Line, Link, Page, Pill, Section, T } from '../ui';

const low = (s: string) => (/^(Today|Yesterday)$/.test(s) ? s.toLowerCase() : s);

/** For the person running the test. The server refuses everyone else. */
export default function Admin() {
  const nav = useNav(), { ask, now, refresh } = useStore();
  const [o, setO] = useState<Overview | null>(null), [people, setPeople] = useState<Person[]>([]), [err, setErr] = useState(''), [show, setShow] = useState<'all' | 'new'>('all'), [sure, setSure] = useState('');
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([ask(api.overview()), ask(api.people())]);
    if (a.ok) setO(a); if (b.ok) setPeople(b.people);
    setErr(!a.ok ? a.why : !b.ok ? b.why : '');
  }, [ask]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { void load().then(refresh); }, []));
  useEffect(() => { const id = setInterval(load, 60_000); return () => clearInterval(id); }, [load]);
  const top = o ? Math.max(1, ...o.days.map((d) => d.n)) : 1, waiting = people.filter((p) => p.unread), list = show === 'new' ? waiting : people;
  const pause = async (p: Person) => { if (sure !== p.id) { setSure(p.id); return; } setSure(''); const r = await ask(api.pause(p.id, !p.blocked)); if (r.ok) void load(); else setErr(r.why); };
  return (
    <Page title="Admin" sub="Test accounts only. Virtual money" onBack={() => nav.goBack()}>
      {!!err && <View style={{ marginBottom: 16, gap: 6 }}><T color={C.down}>{err}</T><Link label="Try again" onPress={() => void load()} /></View>}
      {!o && !err && <T color={C.mute}>Loading</T>}
      {o && <>
        <T size={44} w="m">{String(o.people.total)}</T>
        <T color={C.mute}>{`${o.people.total === 1 ? 'person' : 'people'}, ${o.people.active} active this week, ${o.people.new} new`}</T>
        <View style={{ marginTop: 26 }}><Section title="Buys and sells, last 14 days" />
          <View accessibilityLabel={`${o.days.reduce((s, d) => s + d.n, 0)} trades in 14 days`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 96, marginTop: 8 }}>{o.days.map((d) => <View key={d.day} style={{ flex: 1, height: Math.max(3, (d.n / top) * 96), borderRadius: 4, backgroundColor: d.n ? C.black : C.line }} />)}</View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}><T size={13} color={C.mute}>2 weeks ago</T><T size={13} color={C.mute}>{`Busiest day: ${o.days.reduce((s, d) => Math.max(s, d.n), 0)}`}</T><T size={13} color={C.mute}>Today</T></View></View>
        <View style={{ marginTop: 26 }}><Section title="Virtual money" />
          <Fact k="Added" v={usd(o.money.added)} /><Fact k="Withdrawn" v={usd(o.money.withdrawn)} /><Fact k="Shares bought" v={usd(o.money.bought)} /><Fact k="Shares sold" v={usd(o.money.sold)} /><Fact k="Fees EasyStocks would earn" v={usd(o.money.fees)} /><Fact k="Buys and sells" v={String(o.money.trades)} last /></View>
        {!!o.top.length && <View style={{ marginTop: 26 }}><Section title="Bought most often" />{o.top.map((x) => <View key={x.sym} style={{ paddingVertical: 8, gap: 5 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T>{stock(x.sym)?.name ?? x.sym}</T><T w="m">{String(x.n)}</T></View><Bar v={x.n / o.top[0].n} h={7} /></View>)}</View>}
        <View style={{ marginTop: 28 }}><Section title="People" />
          <View style={{ flexDirection: 'row', gap: 8, marginVertical: 8 }}><Pill label="Everyone" on={show === 'all'} onPress={() => setShow('all')} /><Pill label={`New messages (${waiting.length})`} on={show === 'new'} onPress={() => setShow('new')} /></View>
          {!list.length && <Empty title="Nothing here" body={show === 'new' ? 'Every message has been read.' : 'Nobody has joined yet.'} />}
          {list.map((p) => <View key={p.id} style={{ borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 10 }}>
            <Line last title={`${p.name}${p.admin ? ' (admin)' : ''}`} sub={`${p.login}, joined ${low(day(p.joined, now))}`} right={p.unread ? `${p.unread} new` : p.blocked ? 'Paused' : `${p.trades} trades`} rcolor={p.unread ? C.up : p.blocked ? C.down : C.ink} rsub={p.seen ? `Seen ${low(day(p.seen, now))}` : 'Not seen'} />
            <View style={{ flexDirection: 'row', gap: 22 }}><Link label={p.messages ? 'Open messages' : 'Write a message'} onPress={() => nav.navigate('Support', { user: p.id, name: p.name })} />{!p.admin && <Link color={C.mute} label={sure === p.id ? `Tap again to ${p.blocked ? 'let them back in' : 'pause and log out'}` : p.blocked ? 'Let back in' : 'Pause account'} onPress={() => void pause(p)} />}</View>
          </View>)}
          <T size={13.5} color={C.mute} style={{ marginTop: 14 }}>Contact details are partly hidden, and you can't see what anyone owns.</T></View>
      </>}
    </Page>
  );
}
