import React, { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { pct, price } from '../format';
import { tr } from '../lang';
import { dayChange, history, inSector, priceAt, SECTORS, STOCKS, usMarket } from '../market';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C, F } from '../theme';
import { Icon, Line, Link, Pill, Spark, T, tap, Tile, useTop } from '../ui';

const SORTS = ['Popular', 'Rising', 'Falling', 'A to Z'];

export default function Market({ focus }: { focus: boolean }) {
  const nav = useNav(), top = useTop(), { now } = useStore(), { watch } = useAccount();
  const [q, setQ] = useState('');
  const [sector, setSector] = useState('All');
  const [sort, setSort] = useState(0);
  const minute = Math.floor(now / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sparks = useMemo(() => Object.fromEntries(STOCKS.map((s) => [s.sym, history(s.sym, '1D', now, 24)])), [minute]);
  const k = q.trim().toLowerCase();
  const list = STOCKS.filter((s) => (k ? `${s.name} ${s.sym} ${s.sector}`.toLowerCase().includes(k) : inSector(s, sector, watch)));
  const moves = useMemo(() => Object.fromEntries(STOCKS.map((s) => [s.sym, dayChange(s.sym, now)])), [now]);
  if (sort) list.sort((p, q) => (sort === 3 ? p.name.localeCompare(q.name) : (moves[q.sym] - moves[p.sym]) * (sort === 1 ? 1 : -1)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const movers = useMemo(() => [...STOCKS].sort((p, q) => Math.abs(moves[q.sym]) - Math.abs(moves[p.sym])).slice(0, 8), [minute]);
  const us = usMarket(now);
  return (
    <View style={{ flex: 1, paddingTop: top + 12 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <T size={30} w="m" accessibilityRole="header">Market</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: us.open ? C.up : '#B5B0A9' }} />
          <T size={14} color={C.mute}>{us.open ? `Main US session is open until ${us.closes}` : `Main US session opens ${us.today ? 'today' : us.day} at ${us.opens}`}</T></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 14, backgroundColor: C.paper, paddingLeft: 14, marginTop: 14 }}>
          <Icon name="search" size={20} color={C.mute} />
          <TextInput value={q} onChangeText={setQ} autoFocus={focus} placeholder="Search Apple, Nike, funds" placeholderTextColor={C.mute} accessibilityLabel="Search shares" autoCorrect={false}
            style={{ flex: 1, minWidth: 0, height: '100%', paddingHorizontal: 10, fontFamily: F.r, fontSize: 16, color: C.ink, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) }} />
          {!!q && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQ('')} style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={18} color={C.mute} /></Pressable>}
        </View>
      </View>
      {!k && <View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 14 }}>
        {SECTORS.map((s) => <Pill key={s} label={s} on={s === sector} onPress={() => setSector(s)} />)}
      </ScrollView></View>}
      <FlatList data={list} keyExtractor={(s) => s.sym} extraData={now} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, paddingTop: k ? 10 : 0 }}
        ListHeaderComponent={k ? undefined : <>
          {sector === 'All' && <View style={{ marginBottom: 18 }}><T size={18} w="s" style={{ marginBottom: 10 }}>Biggest moves today</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>
              {movers.map((s) => { const d = moves[s.sym], col = d < 0 ? C.down : C.up; return (
                <Pressable key={s.sym} accessibilityRole="button" onPress={() => { tap(); nav.navigate('Stock', { sym: s.sym }); }} style={({ pressed }) => ({ width: 132, borderRadius: 18, backgroundColor: C.paper, padding: 14, gap: 8, opacity: pressed ? 0.6 : 1 })}>
                  <T w="m" numberOfLines={1}>{s.name}</T><Spark pts={sparks[s.sym]} color={col} w={104} h={30} /><T size={17} w="s" color={col}>{pct(d)}</T>
                </Pressable>); })}
            </ScrollView></View>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36 }}><T size={18} w="s">{sector === 'All' ? 'All shares' : sector}</T><Link label={`Sort: ${tr(SORTS[sort])}`} onPress={() => setSort((sort + 1) % SORTS.length)} /></View>
        </>}
        renderItem={({ item: s, index }) => {
          const d = moves[s.sym], col = d < 0 ? C.down : C.up;
          return <Line left={<Tile sym={s.sym} />} title={s.name} sub={s.country === 'US' || s.country === 'World' ? s.sector : s.country} mid={<Spark pts={sparks[s.sym]} color={col} />} right={price(priceAt(s.sym, now))} rsub={pct(d)} rsubColor={col}
            last={index === list.length - 1} onPress={() => nav.navigate('Stock', { sym: s.sym })} />;
        }}
        ListEmptyComponent={<View style={{ paddingVertical: 32, gap: 6 }}><T size={18} w="m">{k ? `Nothing found for "${q.trim()}"` : 'Nothing here yet'}</T>
          <T color={C.mute}>{k ? 'Try a company name like Tesla, or a short code like KO.' : 'Open a share and tap the star to keep an eye on it.'}</T></View>}
        ListFooterComponent={<T size={13} color={C.mute} style={{ textAlign: 'center', marginTop: 16 }}>Sample prices, not live</T>} />
    </View>
  );
}
