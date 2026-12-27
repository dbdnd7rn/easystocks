import React, { useState } from 'react';
import { View } from 'react-native';
import { Me } from '../account';
import { DISTRICTS } from '../actions';
import { choosePhoto, Face } from '../bits';
import { day } from '../format';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { cheer, Fact, Field, Link, MorphButton, Page, Pill, Section, T } from '../ui';

export default function Details() {
  const nav = useNav(), a = useAccount(), { online, me, photo, setPhoto, act, now } = useStore();
  const [name, setName] = useState(a.name), [f, setF] = useState<Me>(a.me), [open, setOpen] = useState(false), [msg, setMsg] = useState<{ t: string; bad?: boolean }>({ t: '' }), [busy, setBusy] = useState(''), [pic, setPic] = useState('');
  const put = (k: keyof Me) => (v: string) => { setF({ ...f, [k]: v }); setMsg({ t: '' }); };
  const same = name.trim() === a.name && (Object.keys(f) as (keyof Me)[]).every((k) => f[k].trim() === a.me[k]);
  const pick = async () => {
    setPic(''); setBusy('pic');
    const r = await choosePhoto();
    if (r && 'why' in r) setPic(r.why); else if (r) { const why = await setPhoto(r.base64); if (why) setPic(why); else cheer(); }
    setBusy('');
  };
  const save = async () => {
    setBusy('save');
    const r = await act({ type: 'me', me: f }), n = r.ok && name.trim() !== a.name ? await act({ type: 'name', name }) : r;
    setBusy('');
    if (r.ok && n.ok) { cheer(); setF(r.account.me); setMsg({ t: 'Saved' }); } else setMsg({ t: !r.ok ? r.why : !n.ok ? n.why : '', bad: true });
  };
  return (
    <Page title="My details" onBack={() => nav.goBack()} foot={<MorphButton label={msg.t === 'Saved' && same ? 'Saved' : 'Save changes'} busy={busy === 'save'} disabled={same || !name.trim()} onPress={() => void save()} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <Face name={a.name} uri={photo} size={88} onPress={() => void pick()} />
        <View style={{ flex: 1, gap: 2, alignItems: 'flex-start' }}>
          <Link label={busy === 'pic' ? 'One moment' : photo ? 'Change photo' : 'Add a photo'} onPress={() => void pick()} />
          {!!photo && <Link label="Remove photo" color={C.mute} onPress={() => { void setPhoto(null).then((w) => setPic(w ?? '')); }} />}
          <T size={13.5} color={C.mute}>Only you can see it.</T></View>
      </View>
      {!!pic && <T size={14} color={C.down} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">{pic}</T>}

      <View style={{ marginTop: 28 }}><Section title="Account" />
        <Fact k="Account number" v={online ? me?.id ?? '' : 'Demo'} />
        <Fact k={online ? 'Member since' : 'Demo started'} v={day(online ? me?.joined ?? a.made : a.made, now)} />
        {online && <Fact k="Log in with" v={/^(google|apple):/.test(me?.login ?? '') ? 'Apple or Google' : me?.login ?? ''} />}
        <Fact k="Identity check" v={a.verified ? 'Done (test check)' : 'Not done'} />
        <Fact k="PIN" v={a.pin ? 'On' : 'Off'} last /></View>

      <View style={{ marginTop: 28 }}><Section title="About you" />
        <Field soft label="What should we call you?" value={name} onChangeText={(v) => { setName(v); setMsg({ t: '' }); }} maxLength={40} autoComplete="given-name" />
        <Field soft label="Full name" value={f.full} onChangeText={put('full')} maxLength={60} placeholder="As on your national ID" autoComplete="name" />
        <Field soft label="Phone" value={f.phone} onChangeText={put('phone')} maxLength={20} placeholder="0999 123 456" keyboardType="phone-pad" autoComplete="tel" />
        <Field soft label="Email" value={f.email} onChangeText={put('email')} maxLength={120} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field soft label="Work" value={f.work} onChangeText={put('work')} maxLength={60} placeholder="Teacher, trader, student" />
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, minHeight: 44 }}><T w="m" style={{ flex: 1 }}>{f.district ? `District: ${f.district}` : 'District'}</T><Link label={open ? 'Close' : f.district ? 'Change' : 'Choose'} onPress={() => setOpen(!open)} /></View>
        {open && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>{DISTRICTS.map((d) => <Pill key={d} label={d} on={d === f.district} onPress={() => { put('district')(d === f.district ? '' : d); setOpen(false); }} />)}</View>}
      </View>
      {!!msg.t && msg.bad && <T size={14} color={C.down} style={{ marginTop: 14 }} accessibilityLiveRegion="polite">{msg.t}</T>}
      <T size={13.5} color={C.mute} style={{ marginTop: 18 }}>{online ? 'All of this is optional in the test. Changing the phone or email here does not change how you log in.' : 'Kept on this phone only.'}</T>
    </Page>
  );
}
