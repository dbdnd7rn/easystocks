import React, { useEffect, useState } from 'react';
import { clock, day } from '../format';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Chev, Circ, Empty, Line, Page, T, Tile } from '../ui';
import { View } from 'react-native';

export default function Notes() {
  const nav = useNav(), { notes } = useAccount(), { act, now } = useStore();
  const [fresh] = useState(() => new Set(notes.filter((n) => !n.read).map((n) => n.id)));
  useEffect(() => { if (fresh.size) void act({ type: 'read' }); /* once, on opening */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Page title="Notifications" onBack={() => nav.goBack()}>
      {!notes.length && <Empty title="Nothing here yet" body="Automatic buys, price alerts and account news show up here." />}
      {notes.map((n, i) => (
        <View key={n.id} style={{ paddingVertical: 14, borderBottomWidth: i === notes.length - 1 ? 0 : 1, borderBottomColor: C.line, flexDirection: 'row', gap: 12 }}>
          {n.sym ? <Tile sym={n.sym} /> : <Circ name="bell" />}
          <View style={{ flex: 1 }}><T w={fresh.has(n.id) ? 's' : 'm'}>{n.title}</T><T size={15} color={C.mute}>{n.body}</T><T size={13.5} color={C.mute} style={{ marginTop: 3 }}>{`${day(n.t, now)}, ${clock(n.t)}`}</T></View>
          {fresh.has(n.id) && <View accessibilityLabel="New" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.black, marginTop: 6 }} />}
        </View>
      ))}
      <View style={{ marginTop: 18 }}><Line title="Price alerts" mid={Chev} last onPress={() => nav.navigate('Alerts', {})} /></View>
    </Page>
  );
}
