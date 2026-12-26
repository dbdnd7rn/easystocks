import { RouteProp, useRoute } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api, Msg } from '../api';
import { clock, day } from '../format';
import { Routes, useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { Empty, Field, Link, MorphButton, Page, T } from '../ui';

/** One conversation. Customers see their own; an admin opens someone else's by passing user. */
export default function Support() {
  const { user, name } = useRoute<RouteProp<Routes, 'Support'>>().params ?? {}, nav = useNav(), { ask, now, refresh } = useStore();
  const [list, setList] = useState<Msg[] | null>(null), [text, setText] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const load = useCallback(async () => { const r = await ask(api.messages(user)); if (r.ok) { setList(r.messages); setErr(''); } else setErr(r.why); }, [ask, user]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load().then(refresh); const id = setInterval(load, 20_000); return () => clearInterval(id); }, []);
  const send = async () => {
    setBusy(true);
    const r = await ask(api.send(text, user));
    setBusy(false);
    if (r.ok) { setText(''); void load(); } else setErr(r.why);
  };
  return (
    <Page title={user ? name ?? 'Conversation' : 'Messages'} sub={user ? 'Your replies show as EasyStocks' : 'Questions, problems or complaints'} onBack={() => nav.goBack()}>
      <View style={{ marginTop: -14 }}><Field soft multiline label={user ? 'Your reply' : 'Your message'} value={text} onChangeText={setText} maxLength={1000} placeholder={user ? 'Write a reply' : 'Tell us what happened'} tall /></View>
      {!user && <T size={13.5} color={C.mute} style={{ marginTop: 8 }}>Never send your PIN, password or recovery code.</T>}
      {!!err && <T size={14} color={C.down} style={{ marginTop: 8 }} accessibilityLiveRegion="polite">{err}</T>}
      <MorphButton label="Send" busy={busy} disabled={!text.trim()} onPress={() => void send()} style={{ marginTop: 14, marginBottom: 22 }} />
      {!list && !err && <T color={C.mute}>Loading</T>}
      {!list && !!err && <Link label="Try again" onPress={() => void load()} />}
      {list && !list.length && <Empty title="No messages yet" body={user ? 'This person has not written.' : 'What you send, and our replies, show up here.'} />}
      {list?.map((m) => { const mine = user ? m.staff : !m.staff; return (
        <View key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%', marginBottom: 14 }}>
          <View style={{ backgroundColor: mine ? C.black : C.paper, borderRadius: 18, padding: 14 }}><T color={mine ? C.white : C.ink} selectable>{m.body}</T></View>
          <T size={13} color={C.mute} style={{ marginTop: 4, textAlign: mine ? 'right' : 'left' }}>{`${mine ? 'You' : user ? name ?? 'Customer' : 'EasyStocks'}, ${day(m.t, now)} ${clock(m.t)}`}</T>
        </View>); })}
    </Page>
  );
}
