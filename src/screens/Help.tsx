import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { FAQ } from '../info';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { Empty, Field, Icon, Link, MorphButton, Page, Section, T, tap } from '../ui';

export default function Help() {
  const { online, info } = useStore();
  const nav = useNav(), [q, setQ] = useState(''), [open, setOpen] = useState(''), k = q.trim().toLowerCase();
  const list = FAQ.map(([h, xs]) => [h, xs.filter(([a, b]) => `${a} ${b}`.toLowerCase().includes(k))] as const).filter(([, xs]) => xs.length);
  return (
    <Page title="Help centre" onBack={() => nav.goBack()}>
      <View style={{ marginTop: -14 }}><Field soft label="What do you need help with?" value={q} onChangeText={setQ} placeholder="Withdraw, PIN, tax" /></View>
      {list.map(([h, xs]) => <View key={h} style={{ marginTop: 26 }}><Section title={h} />
        {xs.map(([a, b]) => { const on = open === a; return <View key={a} style={{ borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => { tap(); setOpen(on ? '' : a); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 }}><T w="m" style={{ flex: 1 }}>{a}</T><Icon name={on ? 'minus' : 'plus'} size={18} color={C.mute} /></Pressable>
          {on && <T color="#3B3835" style={{ paddingBottom: 16, paddingRight: 24 }}>{b}</T>}
        </View>; })}</View>)}
      {!list.length && <Empty title={`Nothing about "${q.trim()}"`} body="Try one word, like fee or PIN." />}
      <View style={{ backgroundColor: C.paper, borderRadius: 16, padding: 16, marginTop: 28 }}><T w="m">Talk to a person</T><T size={15} color={C.mute}>{online ? 'Send us a message. We read every one, but this is a small test, so a reply can take a day or two.' : 'Messages work with a test account. The demo has no support team.'}</T>
        {!!info.phone && <View style={{ marginTop: 8 }}><Link label={`Call ${info.phone}`} onPress={() => void Linking.openURL(`tel:${info.phone.replace(/[^+\d]/g, '')}`)} /></View>}
        {!!info.email && <Link label={`Email ${info.email}`} onPress={() => void Linking.openURL(`mailto:${info.email}`)} />}
        {online && <MorphButton label="Message us" style={{ marginTop: 14 }} onPress={() => nav.navigate('Support', {})} />}</View>
    </Page>
  );
}
