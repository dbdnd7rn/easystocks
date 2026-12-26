import React, { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { pct, price } from '../format';
import { dayChange, history, priceAt, SECTORS, STOCKS } from '../market';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C, F } from '../theme';
import { Icon, Line, Pill, Spark, T, Tile, useTop } from '../ui';

export default function Market({ focus }: { focus: boolean }) {
  const nav = useNav(), top = useTop(), { now } = useStore(), { watch } = useAccount();
  const [q, setQ] = useState('');
  const [sector, setSector] = useState('All');
  const minute = Math.floor(now / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sparks = useMemo(() => Object.fromEntries(STOCKS.map((s) => [s.sym, history(s.sym, '1D', now, 24)])), [minute]);
  const k = q.trim().toLowerCase();
  const list = STOCKS.filter((s) => (k ? `${s.name} ${s.sym} ${s.sector}`.toLowerCase().includes(k) : sector === 'All' || (sector === 'Watching' ? watch.includes(s.sym) : s.sector === sector)));
  return (
    <View style={{ flex: 1, paddingTop: top + 12 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <T size={30} w="m" accessibilityRole="header">Market</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 14, backgroundColor: C.paper, paddingLeft: 14, marginTop: 14 }}>
          <Icon name="search" size={20} color={C.mute} />
          <TextInput value={q} onChangeText={setQ} autoFocus={focus} placeholder="Search Apple, Nike, funds" placeholderTextColor={C.mute} accessibilityLabel="Search shares" autoCorrect={false}
            style={{ flex: 1, minWidth: 0, height: '100%', paddingHorizontal: 10, fontFamily: F.r, fontSize: 16, color: C.ink, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) }} />
          {!!q && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQ('')} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={18} color={C.mute} /></Pressable>}
        </View>
      </View>
      {!k && <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 14 }}>
        {[SECTORS[0], 'Watching', ...SECTORS.slice(1)].map((s) => <Pill key={s} label={s} on={s === sector} onPress={() => setSector(s)} />)}
      </ScrollView></View>}
      <FlatList data={list} keyExtractor={(s) => s.sym} extraData={now} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: k ? 10 : 0 }}
        renderItem={({ item: s, index }) => {
          const d = dayChange(s.sym, now), col = d < 0 ? C.down : C.up;
          return <Line left={<Tile sym={s.sym} />} title={s.name} sub={s.sector} mid={<Spark pts={sparks[s.sym]} color={col} />} right={price(priceAt(s.sym, now))} rsub={pct(d)} rsubColor={col}
            last={index === list.length - 1} onPress={() => nav.navigate('Stock', { sym: s.sym })} />;
        }}
        ListEmptyComponent={<View style={{ paddingVertical: 32, gap: 6 }}><T size={18} w="m">{k ? `Nothing found for "${q.trim()}"` : 'Nothing here yet'}</T>
          <T color={C.mute}>{k ? 'Try a company name like Tesla, or a short code like KO.' : 'Open a share and tap the star to keep an eye on it.'}</T></View>}
        ListFooterComponent={<T size={13} color={C.mute} style={{ textAlign: 'center', marginTop: 16 }}>Sample prices, not live</T>} />
    </View>
  );
}
