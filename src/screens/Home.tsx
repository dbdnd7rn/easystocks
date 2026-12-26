import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { gainAt, holdingCents, netAdded, sharesCents } from '../account';
import { money, pct, shares, usd } from '../format';
import { DAY, dayChange, priceAt, sample, stock } from '../market';
import { Tab, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Demo, Engraved, IconBtn, Line, Mark, MorphButton, move, Section, T, tap, Tile, useCount, useFrame, useTop } from '../ui';

export default function Home({ intro, go }: { intro: boolean; go: (t: Tab, search?: boolean) => void }) {
  const nav = useNav(), top = useTop(), { w, h } = useFrame();
  const { now, cur, setCur, hidden } = useStore();
  const a = useAccount();
  const total = a.cash + sharesCents(a, now);
  const gain = total - netAdded(a);
  const shown = useCount(total, intro);
  const mask = (s: string) => (hidden ? '••••' : s);
  const held = Object.entries(a.holdings).map(([sym, x]) => ({ sym, x, v: holdingCents(x, priceAt(sym, now)) })).sort((p, q) => q.v - p.v);
  const started = a.txs.length ? Math.min(...a.txs.map((t) => t.t)) : now;
  const span = Math.min(30, Math.max(1, (now - started) / DAY));
  const minute = Math.floor(now / 60000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pts = useMemo(() => sample((t) => gainAt(a, t), now, span, 60), [a.txs, minute, span > 29]);

  const v = useRef([0, 1, 2, 3].map(() => new Animated.Value(intro ? 0 : 1))).current; // header, balance, card, list
  useEffect(() => {
    if (intro) Animated.parallel([move(v[0], 1, 450), move(v[1], 1, 450, 180), move(v[2], 1, 700, 320, Easing.out(Easing.back(1.1))), move(v[3], 1, 700, 420)]).start();
  }, [intro, v]);
  const rise = (i: number, d: number) => ({ opacity: v[i], transform: [{ translateY: v[i].interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }] });
  const cw = w - 40, ch = Math.max(206, Math.round(cw * 0.56));

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h / 2, backgroundColor: C.black }} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: C.white, flexGrow: 1 }}>
          <View style={[st.head, { paddingTop: top + 12 }]}>
            <Animated.View style={[st.row, rise(0, 10)]}>
              <T size={22} w="m" color={C.white} numberOfLines={1} style={{ flex: 1 }}>Hello {a.name}</T>
              <IconBtn dark name="search" label="Search shares" onPress={() => go('Market', true)} />
              <IconBtn dark name="plus" label="Add money" onPress={() => nav.navigate('Amount', { mode: 'add' })} />
            </Animated.View>
            <Animated.View style={[{ marginTop: 14 }, rise(1, 14)]}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Total ${money(total, cur)}. Tap to switch currency.`} onPress={() => { tap(); setCur(cur === 'USD' ? 'MWK' : 'USD'); }}>
                <T size={14} color={C.muteOnBlack}>Demo balance</T>
                <T size={38} w="m" color={C.white} numberOfLines={1} adjustsFontSizeToFit>{mask(money(shown, cur))}</T>
                <T size={14} color={C.muteOnBlack}>{mask(money(total, cur === 'USD' ? 'MWK' : 'USD'))}{hidden ? '' : ', tap to switch'}</T>
              </Pressable>
            </Animated.View>
            <Animated.View style={[{ marginTop: 18 }, rise(2, 60)]}>
              <LinearGradient colors={['#B9B4AC', '#9D9890', '#C6C1B9', '#8F8A82']} locations={[0, 0.38, 0.62, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.card, { height: ch }]}>
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  {Array.from({ length: Math.ceil(ch / 4) }, (_, i) => <View key={i} style={{ height: 1, marginBottom: 3, backgroundColor: i % 3 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)' }} />)}
                </View>
                <View style={[st.row, { justifyContent: 'space-between' }]}>
                  <T size={14} w="m" color="#22201E">{span > 29 ? 'Growth, last 30 days' : 'Growth so far'}</T>
                  <Mark size={20} color="#22201E" />
                </View>
                <View style={{ flex: 1, justifyContent: 'center' }}><Engraved pts={pts} w={cw - 40} h={ch * 0.36} /></View>
                <View style={[st.row, { justifyContent: 'space-between', alignItems: 'flex-end' }]}>
                  <View><T size={13} color="#22201E">Gain or loss</T><T size={20} w="s" color="#111">{mask(money(gain, cur, true))}</T></View>
                  <View style={{ alignItems: 'flex-end' }}><T size={13} color="#22201E">Cash to invest</T><T size={20} w="s" color="#111">{mask(money(a.cash, cur))}</T></View>
                </View>
              </LinearGradient>
            </Animated.View>
          </View>

          <Animated.View style={[{ paddingHorizontal: 20, paddingTop: 22, paddingBottom: 130 }, rise(3, 40)]}>
            {held.length ? (
              <>
                <Section title="Your shares" action="Find more" onAction={() => go('Market')} />
                {held.map(({ sym, x, v: worth }, i) => {
                  const d = dayChange(sym, now);
                  return <Line key={sym} left={<Tile sym={sym} />} title={stock(sym).name} sub={`${shares(x.shares)} shares`} right={mask(money(worth, cur))}
                    rsub={`${pct(d)} today`} rsubColor={d < 0 ? C.down : C.up} last={i === held.length - 1} onPress={() => nav.navigate('Stock', { sym })} />;
                })}
              </>
            ) : (
              <View style={{ gap: 8 }}>
                <T size={22} w="m">{a.cash ? 'Pick your first share' : 'Add money to begin'}</T>
                <T color={C.mute} style={{ marginBottom: 12 }}>{a.cash ? `You have ${usd(a.cash)} ready. A slice of Apple or a fund of 500 companies starts at $1.` : 'Put in as little as $1. In this demo the money is virtual, so try anything.'}</T>
                <MorphButton label={a.cash ? 'See the market' : 'Add money'} onPress={() => (a.cash ? go('Market') : nav.navigate('Amount', { mode: 'add' }))} />
              </View>
            )}
            <View style={{ marginTop: 22, alignItems: 'center' }}><Demo /></View>
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
}
const st = StyleSheet.create({
  head: { backgroundColor: C.black, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { borderRadius: 20, padding: 20, overflow: 'hidden' },
});
