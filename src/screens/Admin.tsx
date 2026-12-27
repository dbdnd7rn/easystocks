import { useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import { api, Bad, Check, Good, Invite, News, Overview, Person } from '../api';
import { APP_NAME } from '../config';
import { clock, day, group, usd } from '../format';
import { stock } from '../market';
import { useNav } from '../nav';
import { mi, monthName, REAL_SYMS } from '../real';
import { useStore } from '../store';
import { C } from '../theme';
import { Bar, cheer, Chev, Choose, Empty, Fact, Field, Icon, IconBtn, IconName, Line, Link, MorphButton, Pill, Section, T, tap, useBottom, useFrame, useTop } from '../ui';

type TabName = 'Overview' | 'People' | 'Messages' | 'Invites' | 'Control';
const TABS: [TabName, IconName][] = [['Overview', 'pie'], ['People', 'person'], ['Messages', 'chat'], ['Invites', 'ticket'], ['Control', 'sliders']];
const low = (s: string) => (/^(Today|Yesterday)$/.test(s) ? s.toLowerCase() : s);
const many = (n: number, one: string, more: string) => `${group(String(n))} ${n === 1 ? one : more}`;
const upTo = (d: string) => (d.length === 7 ? monthName(mi(d)) : d ? day(Date.parse(`${d}T12:00:00Z`)) : '');
const pretty = (c: string) => c.replace(/^(EASY)(\w{4})(\w+)$/, '$1-$2-$3');
const SITE = Platform.OS === 'web' ? window.location.origin : 'https://easystocks-iye9.onrender.com';
type Run = <R extends { ok: true }>(p: Promise<R | Bad>) => Promise<R | null>;

/* ---------- overview ---------- */
const CHARTS = { n: 'Trades', joined: 'New people', added: 'Money added' } as const;
function Home({ o, people, check, wide, go }: { o: Overview; people: Person[]; check: Check | null; wide: boolean; go: (t: TabName) => void }) {
  const [k, setK] = useState<keyof typeof CHARTS>('n'), [i, setI] = useState<number | null>(null);
  const top = Math.max(1, ...o.days.map((d) => d[k])), sum = o.days.reduce((s, d) => s + d[k], 0), show = (v: number) => (k === 'added' ? usd(v) : String(v));
  const waiting = people.filter((p) => p.unread).length, bad = check?.sources.filter((s) => !s.ok).length ?? 0;
  const todo: [string, string, TabName][] = [];
  if (waiting) todo.push([many(waiting, 'person is', 'people are') + ' waiting for a reply', 'Open messages', 'Messages']);
  if (check?.wrong.length) todo.push([many(check.wrong.length, "account doesn't", "accounts don't") + ' add up', 'Look at the money check', 'Control']);
  if (bad) todo.push([many(bad, "price source didn't", "price sources didn't") + ' update', 'The last good copy is in use', 'Control']);
  const d = i === null ? null : o.days[i];
  return (
    <View style={wide && { flexDirection: 'row', gap: 44 }}>
      <View style={wide && { flex: 1.25 }}>
        <T size={52} w="m" style={{ lineHeight: 58 }}>{group(String(o.people.total))}</T>
        <T color={C.mute}>{`${o.people.total === 1 ? 'person' : 'people'}, ${o.people.active} here this week, ${o.people.new} new`}</T>
        {todo.map(([a, b, t]) => <Pressable key={a} accessibilityRole="button" onPress={() => { tap(); go(t); }} style={({ pressed }) => [st.todo, pressed && { opacity: 0.6 }]}><View style={{ flex: 1 }}><T w="m">{a}</T><T size={14} color={C.mute}>{b}</T></View>{Chev}</Pressable>)}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 28 }}>{(Object.keys(CHARTS) as (keyof typeof CHARTS)[]).map((x) => <Pill key={x} label={CHARTS[x]} on={x === k} onPress={() => { setK(x); setI(null); }} />)}</View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 16 }}><T size={26} w="m">{show(d ? d[k] : sum)}</T><T color={C.mute}>{d ? low(day(Date.parse(`${d.day}T12:00:00Z`))) : 'in 14 days'}</T></View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 130, marginTop: 10 }}>{o.days.map((x, j) => (
          <Pressable key={x.day} accessibilityRole="button" accessibilityLabel={`${x.day}: ${show(x[k])}`} onPress={() => { tap(); setI(i === j ? null : j); }} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
            <View style={{ height: Math.max(3, (x[k] / top) * 126), borderRadius: 5, backgroundColor: !x[k] ? C.line : i === null || i === j ? C.black : '#C9C5BE' }} /></Pressable>))}</View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}><T size={13} color={C.mute}>2 weeks ago</T><T size={13} color={C.mute}>Today</T></View>
      </View>
      <View style={[{ marginTop: 30 }, wide && { flex: 1, marginTop: 6 }]}>
        <Section title="Virtual money" />
        <Fact k="Added" v={usd(o.money.added)} /><Fact k="Withdrawn" v={usd(o.money.withdrawn)} /><Fact k="Shares bought" v={usd(o.money.bought)} /><Fact k="Shares sold" v={usd(o.money.sold)} /><Fact k="Fees we would earn" v={usd(o.money.fees)} /><Fact k="Buys and sells" v={group(String(o.money.trades))} last />
        {!!o.top.length && <View style={{ marginTop: 28 }}><Section title="Bought most often" />{o.top.map((x) => <View key={x.sym} style={{ paddingVertical: 8, gap: 5 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T>{stock(x.sym)?.name ?? x.sym}</T><T w="m">{String(x.n)}</T></View><Bar v={x.n / o.top[0].n} h={7} /></View>)}</View>}
        <View style={{ marginTop: 28 }}><Section title="Accounts" /><Fact k="Identity check done" v={`${o.people.verified} of ${o.people.total}`} /><Fact k="Paused" v={String(o.people.paused)} last /></View>
      </View>
    </View>
  );
}

/* ---------- people and messages ---------- */
function People({ people, mail }: { people: Person[]; mail?: boolean }) {
  const nav = useNav(), { now } = useStore(), [q, setQ] = useState(''), [f, setF] = useState('All');
  const k = q.trim().toLowerCase(), week = now - 7 * 86400_000;
  const base = mail ? people.filter((p) => p.messages) : people;
  const by: Record<string, (p: Person) => boolean> = mail ? { All: () => true, Unread: (p) => !!p.unread } : { All: () => true, 'This week': (p) => (p.seen ?? 0) > week, New: (p) => p.joined > week, 'Never traded': (p) => !p.trades, Paused: (p) => p.blocked };
  const list = base.filter((p) => by[f](p) && `${p.name} ${p.login}`.toLowerCase().includes(k));
  return (
    <View>
      {!mail && <View style={{ marginTop: -16 }}><Field soft label="Find someone" value={q} onChangeText={setQ} placeholder="Name, or the end of a phone number" autoCapitalize="none" /></View>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginTop: mail ? 0 : 14 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{Object.keys(by).map((x) => <Pill key={x} label={`${x} ${base.filter(by[x]).length}`} on={x === f} onPress={() => setF(x)} />)}</ScrollView>
      <View style={{ marginTop: 10 }}>
        {!list.length && <Empty title={mail ? 'No messages here' : 'Nobody here'} body={k ? 'Try part of the name.' : mail ? (f === 'Unread' ? 'Every message has been read.' : 'When customers write, they show up here. To write first, open someone under People.') : 'Share an invite code to bring people in.'} />}
        {list.map((p, i) => <Line key={p.id} last={i === list.length - 1} title={`${p.name}${p.admin ? ' (admin)' : ''}`} left={<View style={st.dot}><T w="m">{(p.name[0] ?? '?').toUpperCase()}</T></View>}
          sub={mail ? many(p.messages, 'message', 'messages') : `${p.login}, joined ${low(day(p.joined, now))}`} right={p.unread ? `${p.unread} new` : p.blocked ? 'Paused' : mail ? undefined : many(p.trades, 'trade', 'trades')} rcolor={p.unread ? C.up : p.blocked ? C.down : C.ink} rsub={mail ? undefined : p.seen ? low(day(p.seen, now)) : 'Not seen'} mid={mail && !p.unread ? Chev : undefined}
          onPress={() => (mail ? nav.navigate('Support', { user: p.id, name: p.name }) : nav.navigate('Person', { user: p.id, name: p.name }))} />)}
        {people.length >= 300 && <T size={13.5} color={C.mute}>Showing the newest 300 people.</T>}
      </View>
    </View>
  );
}

/* ---------- invites ---------- */
function Invites({ run, wide }: { run: Run; wide: boolean }) {
  const { now } = useStore(), [d, setD] = useState<{ invites: Invite[]; main: number } | null>(null), [label, setLabel] = useState(''), [max, setMax] = useState(5), [busy, setBusy] = useState(false), [said, setSaid] = useState<{ code: string; t: string } | null>(null);
  const load = useCallback(async () => { const r = await run(api.invites()); if (r) setD(r); }, [run]);
  useEffect(() => { void load(); }, [load]);
  const send = async (c: string) => {
    const text = `Join the ${APP_NAME} test: ${SITE}\nInvite code: ${pretty(c)}\nThe money in it is virtual.`;
    try { if (Platform.OS !== 'web') { await Share.share({ message: text }); return; } if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
    try { await Clipboard.setStringAsync(text); setSaid({ code: c, t: 'Copied' }); } catch { setSaid({ code: c, t: pretty(c) }); }
  };
  return (
    <View style={wide && { flexDirection: 'row', gap: 44 }}>
      <View style={wide && { flex: 1 }}>
        <Section title="Make an invite code" />
        <Field soft label="Who is it for?" value={label} onChangeText={setLabel} placeholder="Church group, Aunt Grace" maxLength={40} />
        <Choose label="How many people can use it?" options={[1, 5, 20, 100].map((n) => [n, String(n)] as [number, string])} value={max} onChange={setMax} />
        <MorphButton label="Make the code" busy={busy} disabled={!label.trim()} style={{ marginTop: 20 }} onPress={() => { setBusy(true); void run(api.invite(label, max)).then((r) => { setBusy(false); if (r) { cheer(); setLabel(''); setSaid({ code: r.code, t: 'New' }); void load(); } }); }} />
      </View>
      <View style={[{ marginTop: 34 }, wide && { flex: 1.25, marginTop: 0 }]}>
        <Section title="Your codes" />
        {!d && <T color={C.mute}>Loading</T>}
        {d && !d.invites.length && <T color={C.mute}>None yet. The first code you were given still works and has no limit.</T>}
        {d?.invites.map((x) => { const full = x.used >= x.max; return (
          <View key={x.code} style={{ borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><T w="m" style={{ flex: 1 }} numberOfLines={1}>{x.label}</T><T w="m" color={x.off || full ? C.mute : C.up}>{x.off ? 'Off' : full ? 'Used up' : said?.code === x.code ? said.t : 'On'}</T></View>
            <T size={19} w="s" selectable color={x.off || full ? C.mute : C.ink} style={{ marginTop: 2 }}>{pretty(x.code)}</T>
            <View style={{ marginTop: 8, marginBottom: 4 }}><Bar v={x.used / x.max} h={6} /></View>
            <T size={13.5} color={C.mute}>{`${x.used} of ${x.max} used, made ${low(day(x.made, now))}`}</T>
            <View style={{ flexDirection: 'row', gap: 22 }}>{!x.off && !full && <Link label="Share" onPress={() => void send(x.code)} />}<Link color={C.mute} label={x.off ? 'Turn on' : 'Turn off'} onPress={() => void run(api.inviteOff(x.code, !x.off)).then((r) => { if (r) void load(); })} /></View>
          </View>); })}
        {!!d && <T size={14} color={C.mute} style={{ marginTop: 14 }}>{`${many(d.main, 'person', 'people')} joined with the first code.`}</T>}
      </View>
    </View>
  );
}

/* ---------- control ---------- */
const Toggle = ({ label, sub, v, set }: { label: string; sub: string; v: boolean; set: (b: boolean) => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, borderBottomWidth: 1, borderBottomColor: C.line }}><View style={{ flex: 1 }}><T w="m">{label}</T><T size={13.5} color={C.mute}>{sub}</T></View>
    <Switch accessibilityLabel={label} value={v} onValueChange={set} trackColor={{ true: C.black, false: '#CFCBC5' }} thumbColor={C.white} {...({ activeThumbColor: C.white } as object)} /></View>
);
const KIND: Record<string, string> = { add: 'Money added', withdraw: 'Withdrawn', buy: 'Bought', sell: 'Sold', dividend: 'Dividends' };
function Control({ run, check, setCheck, wide }: { run: Run; check: Check | null; setCheck: (c: Check) => void; wide: boolean }) {
  const { now, info, setInfo } = useStore(), [news, setNews] = useState<News[] | null>(null), [log, setLog] = useState<{ id: string; admin: string; what: string; t: number }[] | null>(null);
  const [title, setTitle] = useState(''), [body, setBody] = useState(''), [sure, setSure] = useState(''), [busy, setBusy] = useState(''), [said, setSaid] = useState<[string, string]>(['', '']), [all, setAll] = useState(false);
  const [phone, setPhone] = useState(info.phone), [email, setEmail] = useState(info.email);
  const load = useCallback(async () => { const [a, b, c] = await Promise.all([run(api.news()), run(api.log()), run(api.check())]); if (a) setNews(a.news); if (b) setLog(b.log); if (c) setCheck(c); }, [run, setCheck]);
  useEffect(() => { void load(); }, [load]);
  const set = async (b: Parameters<typeof api.settings>[0], at = '') => { setBusy(at); const r = await run(api.settings(b)); setBusy(''); setSure(''); if (r) { setInfo({ joining: r.joining, trading: r.trading, phone: r.phone, email: r.email }); if (at) { setSaid([at, 'Saved']); cheer(); } void load(); } };
  const Said = ({ at }: { at: string }) => (said[0] === at ? <T size={14} color={C.up} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">{said[1]}</T> : null);
  const hours = check ? (check.up < 3600 ? `${Math.max(1, Math.round(check.up / 60))} min` : check.up < 172800 ? `${Math.round(check.up / 3600)} hours` : `${Math.round(check.up / 86400)} days`) : '';
  return (
    <View style={wide && { flexDirection: 'row', gap: 44 }}>
      <View style={wide && { flex: 1 }}>
        <Section title="Switches" />
        <Toggle label="New accounts" sub={info.joining ? 'People with a code can join' : 'Nobody new can join'} v={info.joining} set={(b) => void set({ joining: b })} />
        <Toggle label="Buying and selling" sub={sure === 'trade' ? 'Flip it again to stop everyone trading' : info.trading ? 'Open for everyone' : 'Paused for everyone'} v={info.trading} set={(b) => { if (!b && sure !== 'trade') setSure('trade'); else void set({ trading: b }); }} />

        <View style={{ marginTop: 32 }}><Section title="Tell everyone something" />
          <Field soft label="Title" value={title} onChangeText={(v) => { setTitle(v); setSure(''); }} maxLength={80} placeholder="Closed on Friday" />
          <Field soft multiline tall label="Message" value={body} onChangeText={(v) => { setBody(v); setSure(''); }} maxLength={500} placeholder="It lands in everyone's notifications" /><Said at="news" />
          <MorphButton label={sure === 'news' ? 'Tap again to send to everyone' : 'Send'} busy={busy === 'news'} disabled={!title.trim() || !body.trim()} style={{ marginTop: 14 }} onPress={() => { if (sure !== 'news') { setSure('news'); return; } setBusy('news'); setSure(''); void run(api.sendNews(title, body)).then((r) => { setBusy(''); if (r) { cheer(); setTitle(''); setBody(''); setSaid(['news', `Sent to ${many(r.reached, 'person', 'people')}`]); void load(); } }); }} />
          {news?.slice(0, 5).map((x) => <View key={x.id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}><T w="m">{x.title}</T><T size={14.5} color="#3B3835">{x.body}</T><T size={13} color={C.mute} style={{ marginTop: 2 }}>{`${day(x.t, now)}, reached ${many(x.reached, 'person', 'people')}`}</T></View>)}</View>

        <View style={{ marginTop: 32 }}><Section title="Help contacts" />
          <T size={14.5} color={C.mute}>Shown in the Help centre to everyone, even before they log in.</T>
          <Field soft label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+265 999 123 456" maxLength={25} /><Field soft label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="help@example.com" maxLength={120} /><Said at="help" />
          <MorphButton label="Save contacts" busy={busy === 'help'} disabled={phone.trim() === info.phone && email.trim() === info.email} style={{ marginTop: 14 }} onPress={() => void set({ phone, email }, 'help')} /></View>
      </View>
      <View style={[{ marginTop: 34 }, wide && { flex: 1, marginTop: 0 }]}>
        <Section title="Money check" />
        {!check ? <T color={C.mute}>Loading</T> : <>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 6, marginBottom: 6 }}><View style={[st.ok, { backgroundColor: check.wrong.length ? C.down : C.up }]}><Icon name={check.wrong.length ? 'close' : 'check'} size={16} color={C.white} sw={2.6} /></View>
            <T w="m" style={{ flex: 1 }}>{check.wrong.length ? `${many(check.wrong.length, 'account does', 'accounts do')} not match the records` : `All ${many(check.accounts, 'account matches its', 'accounts match their')} records`}</T></View>
          {check.wrong.map((x) => <Fact key={x.id} k={x.name} v={`Off by ${usd(x.off, true)}`} color={C.down} />)}
          <Fact k="Cash in all accounts" v={usd(check.cash)} />
          {check.kinds.map((x) => <Fact key={x.kind} k={`${KIND[x.kind] ?? x.kind}, ${group(String(x.n))}`} v={usd(x.cents)} />)}
          <View style={{ marginTop: 32 }}><Section title="Real prices" action={busy === 'data' ? 'Updating' : 'Update now'} onAction={() => { if (busy) return; setBusy('data'); void run(api.refreshData()).then((r) => { setBusy(''); if (r) setCheck({ ...check, sources: r.sources, at: r.at }); }); }} />
            <T size={14.5} color={C.mute}>{check.at ? `Checked ${low(day(check.at, now))}, ${clock(check.at)}. Updates twice a day by itself.` : 'Not fetched yet.'}</T>
            {check.sources.map((x) => <Fact key={x.name} k={x.name in REAL_SYMS ? stock(x.name).name : x.name} v={x.ok ? upTo(x.upTo) : `Failed: ${x.why ?? ''}`} color={x.ok ? undefined : C.down} />)}</View>
          <View style={{ marginTop: 32 }}><Section title="Server" /><Fact k="Running for" v={hours} /><Fact k="Database size" v={`${(check.size / 1e6).toFixed(1)} MB of 1,000`} last /></View></>}
        <View style={{ marginTop: 32 }}><Section title="What admins did" />
          {log && !log.length && <T color={C.mute}>Nothing yet.</T>}
          {log?.slice(0, all ? 100 : 6).map((x) => <View key={x.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }}><T>{x.what}</T><T size={13} color={C.mute}>{`${x.admin}, ${low(day(x.t, now))} ${clock(x.t)}`}</T></View>)}
          {!!log && log.length > 6 && <Link label={all ? 'Show fewer' : 'Show more'} onPress={() => setAll(!all)} />}</View>
      </View>
    </View>
  );
}

/** For the people running EasyStocks. The server refuses everyone else, whatever the app shows. */
export default function Admin() {
  const nav = useNav(), top = useTop(), bottom = useBottom(), { w } = useFrame(), { ask, refresh, setWide } = useStore();
  const [tab, setTab] = useState<TabName>('Overview'), [o, setO] = useState<Overview | null>(null), [people, setPeople] = useState<Person[] | null>(null), [check, setCheck] = useState<Check | null>(null), [err, setErr] = useState('');
  const run = useCallback<Run>(async (p) => { const r = await ask(p as Promise<Good<object> | Bad>); if (!r.ok) { setErr((r as Bad).why); return null; } setErr(''); return r as never; }, [ask]);
  const load = useCallback(async () => { const [a, b] = await Promise.all([run(api.overview()), run(api.people())]); if (a) setO(a); if (b) setPeople(b.people); }, [run]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { void load().then(refresh); }, []));
  useEffect(() => { setWide(true); void run(api.check()).then((c) => { if (c) setCheck(c); }); const id = setInterval(load, 60_000); return () => { clearInterval(id); setWide(false); }; }, [load, run, setWide]);
  const big = w >= 820, waiting = people?.filter((p) => p.unread).length ?? 0;
  const item = ([t, i]: [TabName, IconName]) => (
    <Pressable key={t} accessibilityRole="tab" accessibilityLabel={t === 'Messages' && waiting ? `Messages, ${waiting} waiting` : t} accessibilityState={{ selected: tab === t }} onPress={() => { tap(); setErr(''); setTab(t); }} style={[big ? st.side : st.cell, tab === t && { backgroundColor: C.white }]}>
      <Icon name={i} size={21} color={tab === t ? C.black : C.white} />{big && <T w="m" color={tab === t ? C.black : C.white} style={{ flex: 1 }}>{t}</T>}
      {t === 'Messages' && !!waiting && <View style={[st.new, big && { position: 'relative', right: 0, top: 0 }]} />}
    </Pressable>);
  return (
    <View style={{ flex: 1, flexDirection: big ? 'row' : 'column', backgroundColor: C.white }}>
      <StatusBar style="light" />
      {big && <View style={{ width: 230, backgroundColor: C.black, padding: 18, paddingTop: 26, gap: 4 }}>
        <T size={22} w="m" color={C.white} style={{ marginLeft: 14 }}>{APP_NAME}</T><T size={14} color={C.muteOnBlack} style={{ marginLeft: 14, marginBottom: 22 }}>Admin</T>
        <View accessibilityRole="tablist" style={{ gap: 4 }}>{TABS.map(item)}</View>
        <View style={{ flex: 1 }} /><Pressable accessibilityRole="button" onPress={() => { tap(); nav.goBack(); }} style={st.side}><Icon name="back" size={20} color={C.white} /><T w="m" color={C.white}>Back to the app</T></Pressable></View>}
      <View style={{ flex: 1 }}>
        {!big && <View style={{ backgroundColor: C.black, paddingTop: top + 10, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconBtn dark name="back" label="Back" onPress={() => nav.goBack()} /><View style={{ flex: 1 }}><T size={22} w="m" color={C.white} accessibilityRole="header">{tab}</T><T size={13.5} color={C.muteOnBlack}>Admin, test accounts only</T></View></View>}
        <ScrollView key={tab} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: big ? 40 : 20, paddingTop: big ? 34 : 24, paddingBottom: big ? 60 : 130 }}>
          {big && <T size={30} w="m" accessibilityRole="header" style={{ marginBottom: 22 }}>{tab}</T>}
          {!!err && <View style={{ marginBottom: 16, gap: 4 }}><T color={C.down} accessibilityLiveRegion="polite">{err}</T><Link label="Try again" onPress={() => void load()} /></View>}
          {tab === 'Invites' ? <Invites run={run} wide={big} /> : tab === 'Control' ? <Control run={run} check={check} setCheck={setCheck} wide={big} />
            : !o || !people ? !err && <T color={C.mute}>Loading</T>
              : tab === 'Overview' ? <Home o={o} people={people} check={check} wide={big} go={setTab} /> : <People key={tab} people={people} mail={tab === 'Messages'} />}
        </ScrollView>
        {!big && <View accessibilityRole="tablist" style={[st.bar, { bottom }]}>{TABS.map(item)}</View>}
      </View>
    </View>
  );
}
const st = StyleSheet.create({
  bar: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', backgroundColor: C.black, borderRadius: 32, padding: 6, boxShadow: '0 8px 24px rgba(0,0,0,0.22)' },
  cell: { width: 57, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  side: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 50, borderRadius: 25, paddingHorizontal: 16 },
  new: { position: 'absolute', right: 13, top: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: C.downOnBlack },
  dot: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  ok: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  todo: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.paper, borderRadius: 18, padding: 16, marginTop: 14 },
});
