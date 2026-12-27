import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { gainAt, holdingCents, netAdded, sharesCents } from '../account';
import { day, money, pct, shares, usd } from '../format';
import { DAY, dayChange, priceAt, sample, stock } from '../market';
import { INFO, LESSONS } from '../info';
import { Tab, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { tr } from '../lang';
import { Bar, Chev, Demo, Engraved, Icon, IconBtn, IconName, Line, Mark, MorphButton, move, Section, T, tap, Tile, useCount, useFrame, useTop } from '../ui';

const QUICK: [IconName, string, string][] = [['repeat', 'Auto-buy', 'Plans'], ['target', 'Goals', 'Goals'], ['pie', 'Insights', 'Insights'], ['book', 'Learn', 'Learn']];

export default function Home({ intro, go }: { intro: boolean; go: (t: Tab, search?: boolean) => void }) {
  const nav = useNav(), top = useTop(), { w, h } = useFrame();
  const { now, cur, setCur, hidden, unread, admin } = useStore();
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
  const todo: [string, boolean, () => void][] = [
    ['Verify your identity', a.verified, () => nav.navigate('Verify')],
    ['Add money', a.txs.some((x) => x.kind === 'add'), () => nav.navigate('Amount', { mode: 'add' })],
    ['Buy your first share', a.txs.some((x) => x.kind === 'buy'), () => go('Market')],
  ];
  const plan = a.plans.filter((p) => p.on).sort((p, q) => p.next - q.next)[0], goal = a.goals[0], lesson = LESSONS.find((x) => !a.lessons.includes(x));
  const cw = w - 40, ch = Math.max(206, Math.round(cw * 0.56));

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: h / 2, backgroundColor: C.black }} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: C.white, flexGrow: 1 }}>
          <View style={[st.head, { paddingTop: top + 12 }]}>
            <Animated.View style={[st.row, rise(0, 10)]}>
              <T size={22} w="m" color={C.white} numberOfLines={1} style={{ flex: 1 }}>{tr('Hello {x}', a.name)}</T>
              <IconBtn dark name="search" label="Search shares" onPress={() => go('Market', true)} />
              <View><IconBtn dark name="bell" label={a.notes.some((n) => !n.read) ? 'Notifications, new' : 'Notifications'} onPress={() => nav.navigate('Notes')} />
                {a.notes.some((n) => !n.read) && <View pointerEvents="none" style={st.new} />}</View>
              <IconBtn dark name="plus" label="Add money" onPress={() => nav.navigate('Amount', { mode: 'add' })} />
            </Animated.View>
            <Animated.View style={[{ marginTop: 14 }, rise(1, 14)]}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Total ${money(total, cur)}. Tap to switch currency.`} onPress={() => { tap(); setCur(cur === 'USD' ? 'MWK' : 'USD'); }}>
                <T size={14} color={C.muteOnBlack}>Demo balance</T>
                <T size={38} w="m" color={C.white} numberOfLines={1} adjustsFontSizeToFit>{mask(money(shown, cur))}</T>
                <T size={14} color={C.muteOnBlack}>{hidden ? '••••' : tr('{x}, tap to switch', money(total, cur === 'USD' ? 'MWK' : 'USD'))}</T>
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
            <Pressable accessibilityRole="button" onPress={() => { tap(); nav.navigate('Ask', {}); }} style={({ pressed }) => [st.ask, pressed && { opacity: 0.6 }]}>
              <View style={st.askDot}><Icon name="calc" size={19} color={C.white} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><T w="m">Ask EasyStocks</T><T size={13.5} color={C.mute} numberOfLines={1}>What if I had invested 5 years ago?</T></View>{Chev}
            </Pressable>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 26 }}>
              {QUICK.map(([icon, label, to]) => (
                <Pressable key={label} accessibilityRole="button" accessibilityLabel={tr(label)} onPress={() => { tap(); nav.navigate(to as 'Goals'); }} style={({ pressed }) => ({ alignItems: 'center', width: '24%', opacity: pressed ? 0.55 : 1 })}>
                  <View style={st.quick}><Icon name={icon} size={23} /></View><T size={13.5} w="m" style={{ marginTop: 6, textAlign: 'center' }}>{label}</T>
                </Pressable>))}
            </View>
            {todo.some(([, ok]) => !ok) && (
              <View style={st.todo}><T size={18} w="s" style={{ marginBottom: 10 }}>Finish setting up</T><Bar v={todo.filter(([, ok]) => ok).length / 3} h={6} />
                <View style={{ marginTop: 8 }}>{todo.map(([label, ok, f]) => (
                  <Pressable key={label} accessibilityRole="button" disabled={ok} onPress={() => { tap(); f(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
                    <View style={[st.check, ok && { backgroundColor: C.black }]}>{ok && <Icon name="check" size={14} color={C.white} sw={2.6} />}</View>
                    <T w="m" color={ok ? C.mute : C.ink} style={{ flex: 1 }}>{label}</T>{!ok && Chev}
                  </Pressable>))}</View></View>)}
            {!!unread && <Pressable accessibilityRole="button" onPress={() => { tap(); if (admin) nav.navigate('Admin'); else nav.navigate('Support', {}); }} style={[st.todo, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}><T w="m" style={{ flex: 1 }}>{admin ? `${unread} new ${unread === 1 ? 'message' : 'messages'} from customers` : 'You have a reply from EasyStocks'}</T>{Chev}</Pressable>}
            {held.length ? (
              <>
                <Section title="Your shares" action="Find more" onAction={() => go('Market')} />
                {held.map(({ sym, x, v: worth }, i) => {
                  const d = dayChange(sym, now);
                  return <Line key={sym} left={<Tile sym={sym} />} title={stock(sym).name} sub={tr('{x} shares', shares(x.shares))} right={mask(money(worth, cur))}
                    rsub={tr('{x} today', pct(d))} rsubColor={d < 0 ? C.down : C.up} last={i === held.length - 1} onPress={() => nav.navigate('Stock', { sym })} />;
                })}
              </>
            ) : todo.some(([, ok]) => !ok) ? null : (
              <View style={{ gap: 8 }}>
                <T size={22} w="m">{a.cash ? 'Pick your first share' : 'Add money to begin'}</T>
                <T color={C.mute} style={{ marginBottom: 12 }}>{a.cash ? `You have ${usd(a.cash)} ready. A slice of Apple or a fund of 500 companies starts at $1.` : 'Put in as little as $1. In this demo the money is virtual, so try anything.'}</T>
                <MorphButton label={a.cash ? 'See the market' : 'Add money'} onPress={() => (a.cash ? go('Market') : nav.navigate('Amount', { mode: 'add' }))} />
              </View>
            )}
            {(plan || goal || lesson) && <View style={{ marginTop: 30 }}><Section title="Coming up" />
              {plan && <Line title={`Buy ${usd(plan.cents)} of ${stock(plan.sym).name}`} sub={`Automatic, ${day(plan.next, now)}`} mid={Chev} onPress={() => nav.navigate('Plans', {})} />}
              {goal && <Line title={goal.name} sub={hidden ? 'Your goal' : `${Math.min(100, Math.floor((total / goal.cents) * 100))}% of ${money(goal.cents, cur)}`} mid={Chev} onPress={() => nav.navigate('Goals')} />}
              {lesson && <Line title={INFO[lesson].title} sub={`Lesson, ${INFO[lesson].time}`} mid={Chev} last onPress={() => nav.navigate('Info', { id: lesson })} />}</View>}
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
  new: { position: 'absolute', right: 1, top: 1, width: 12, height: 12, borderRadius: 6, backgroundColor: C.downOnBlack, borderWidth: 2, borderColor: C.black },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 32, borderWidth: 1.5, borderColor: C.black, paddingVertical: 9, paddingLeft: 9, paddingRight: 18, marginBottom: 24 },
  askDot: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' },
  quick: { width: 58, height: 58, borderRadius: 20, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  todo: { backgroundColor: C.paper, borderRadius: 20, padding: 18, marginBottom: 26 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: C.black, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 20, padding: 20, overflow: 'hidden' },
});
