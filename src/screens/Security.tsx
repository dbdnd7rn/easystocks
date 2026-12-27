import * as Clipboard from 'expo-clipboard';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api, Phone, Proof } from '../api';
import { Social } from '../bits';
import { clock, day } from '../format';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { cheer, Field, Link, MorphButton, Page, Section, T, useFrame } from '../ui';

export default function Security() {
  const nav = useNav(), { ask, admin, refresh, me, info, now } = useStore(), { w } = useFrame();
  const [list, setList] = useState<Phone[] | null>(null), [linking, setLinking] = useState('');
  const load = useCallback(async () => { const r = await ask(api.phones()); if (r.ok) setList(r.sessions); }, [ask]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, []);
  const own = me?.ways.password !== false;
  const [old, setOld] = useState(''), [pw, setPw] = useState(''), [pass, setPass] = useState(''), [code, setCode] = useState(''), [adm, setAdm] = useState('');
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState<{ at: string; text: string; bad?: boolean }>({ at: '', text: '' });
  const [taps, setTaps] = useState(0);
  const run = async (at: string, f: () => Promise<string>) => { setBusy(at); setMsg({ at, text: '' }); try { setMsg({ at, text: await f() }); cheer(); } catch (e) { setMsg({ at, text: (e as Error).message, bad: true }); } setBusy(''); };
  const must = async <R extends { ok: true }>(p: Promise<R | { ok: false; why: string; kind: string }>) => { const r = await ask(p); if (!r.ok) throw new Error(r.why); return r; };
  const Said = ({ at }: { at: string }) => (msg.at === at && msg.text ? <T size={14} color={msg.bad ? C.down : C.up} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">{msg.text}</T> : null);
  return (
    <Page title="Password and phones" onBack={() => nav.goBack()}>
      <Section title={own ? 'Change your password' : 'Set a password'} />
      {!own && <T color={C.mute}>You sign in with Google or Apple. A password gives you a second way in.</T>}
      {own && <Field soft secure label="Password now" value={old} onChangeText={setOld} autoCapitalize="none" autoComplete="current-password" />}
      <Field soft secure label="New password" value={pw} onChangeText={setPw} autoCapitalize="none" autoComplete="new-password" placeholder="At least 8 characters" />
      <Said at="pw" />
      {!own && pw.length >= 8 && <View style={{ marginTop: 14 }}><Social info={info} w={w - 40} only={me?.ways} onProof={(p: Proof) => void run('pw', async () => { await must(api.password(p, pw)); setPw(''); await refresh(); return 'Password saved. You can now log in with it too.'; })} /></View>}
      {own && <MorphButton label="Change password" busy={busy === 'pw'} disabled={!old || pw.length < 8} style={{ marginTop: 14 }} onPress={() => void run('pw', async () => { await must(api.password(old, pw)); setOld(''); setPw(''); void load(); return 'Password changed. Other phones were logged out.'; })} />}

      {own && !!((info.google && !me?.ways.google) || (info.apple && !me?.ways.apple)) && <View style={{ marginTop: 36 }}><Section title="Google or Apple" />
        <T color={C.mute}>Connect one to log in without your password.</T>
        <Field soft secure label="Your password first" value={linking} onChangeText={setLinking} autoCapitalize="none" /><Said at="ln" />
        {linking.length >= 8 && <View style={{ marginTop: 14 }}><Social info={info} w={w - 40} only={{ google: !me?.ways.google, apple: !me?.ways.apple }} onProof={(p: Proof) => void run('ln', async () => { await must(api.connect(p, linking)); setLinking(''); await refresh(); return 'Connected. You can use it to log in.'; })} /></View>}</View>}

      {own && <View style={{ marginTop: 36 }}><Section title="Recovery code" />
        <T color={C.mute}>Lost it? Get a new one. The old code stops working.</T>
        {code ? <View style={{ backgroundColor: C.paper, borderRadius: 16, padding: 18, marginTop: 14, gap: 10 }}><T size={23} w="s" selectable>{code}</T><Link label="Copy the code" onPress={() => { Clipboard.setStringAsync(code).then(() => setMsg({ at: 'rc', text: 'Copied. Keep it somewhere safe.' })).catch(() => {}); }} /></View>
          : <Field soft secure label="Your password" value={pass} onChangeText={setPass} autoCapitalize="none" />}
        <Said at="rc" />
        {!code && <MorphButton label="Get a new code" busy={busy === 'rc'} disabled={!pass} style={{ marginTop: 14 }} onPress={() => void run('rc', async () => { const r = await must(api.recovery(pass)); setCode(r.recovery); setPass(''); return "Save it now. We can't show it again."; })} />}</View>}

      <View style={{ marginTop: 36 }}><Section title="Where you are logged in" />
        {!list && <T color={C.mute}>Loading</T>}
        {list?.map((x) => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <View style={{ flex: 1 }}><T w="m">{x.device || 'Unknown device'}</T><T size={13.5} color={C.mute}>{x.here ? 'This one, in use now' : `Last used ${day(x.seen, now)}, ${clock(x.seen)}`}</T></View>
          {!x.here && <Link label="Log out" onPress={() => void ask(api.endPhone(x.id)).then(load)} />}</View>)}
        <Said at="ot" />
        {!!list && list.length > 1 && <MorphButton label="Log out everywhere else" busy={busy === 'ot'} style={{ marginTop: 14 }} onPress={() => void run('ot', async () => { const { ended } = await must(api.others()); void load(); return ended ? `Logged out ${ended} other ${ended === 1 ? 'phone' : 'phones'}.` : 'No other phones were logged in.'; })} />}</View>

      {!admin && <View style={{ marginTop: 40 }}>
        {taps < 1 ? <Link label="I run EasyStocks" color={C.mute} onPress={() => setTaps(1)} /> : <>
          <Section title="Admin code" /><Field soft secure label="Code" value={adm} onChangeText={setAdm} autoCapitalize="characters" /><Said at="ad" />
          <MorphButton label="Turn on admin" busy={busy === 'ad'} disabled={!adm.trim()} style={{ marginTop: 14 }} onPress={() => void run('ad', async () => { await must(api.claim(adm)); setAdm(''); await refresh(); return 'Admin is on. Find it in Profile.'; })} /></>}</View>}
      {admin && msg.at === 'ad' && <Said at="ad" />}
    </Page>
  );
}
