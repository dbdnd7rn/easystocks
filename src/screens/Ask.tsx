import { RouteProp, useRoute } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Answer, ask, EXAMPLES, Query, say } from '../ask';
import { tr } from '../lang';
import { STOCKS } from '../market';
import { Routes, useNav } from '../nav';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Trend } from '../trend';
import { Bar, cheer, Fact, Icon, IconBtn, Line, Chev, Pill, T, tap, useBottom, useFrame, useTop } from '../ui';

type Turn = { id: number; q: string; a: Answer | null };
let kept: Turn[] = [], n = 0; // stays while the app is open, and is never saved or sent

const Chips = ({ list, onPick }: { list: string[]; onPick: (q: string) => void }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>{list.map((c) => <Pill key={c} label={c} onPress={() => onPick(c)} />)}</View>
);

function Sum({ a, w, onPick }: { a: Extract<Answer, { kind: 'sum' }>; w: number; onPick: (q: string) => void }) {
  const [more, setMore] = useState(false), top = Math.max(...a.bars.map((b) => b.v));
  return (
    <View>
      <T color={C.mute} w="m">{a.title}</T>
      <T size={a.big.length > 24 ? 27 : 38} w="m" color={a.up === null ? C.ink : a.up ? C.up : C.down}>{a.big}</T>
      <T size={15} color="#3B3835" style={{ marginTop: 4, marginBottom: 18 }}>{a.sub}</T>
      <Trend a={a} w={w} />
      <T size={18} w="s" style={{ marginTop: 28, marginBottom: 6 }}>{a.barTitle}</T>
      {a.bars.map((b) => <View key={b.name} style={{ paddingVertical: 7, gap: 5 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><T w={b.main ? 's' : 'r'}>{b.name}</T><T w="s">{say(b.v, a.q.cur)}</T></View><Bar v={b.v / top} h={8} color={b.main ? C.black : '#B9B4AC'} /></View>)}
      <View style={{ marginTop: 16 }}>{a.facts.map(([k, v], i) => <Fact key={k} k={k} v={v} last={i === a.facts.length - 1} color={k === 'Loss' ? C.down : k === 'Gain' ? C.up : undefined} />)}</View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => { tap(); setMore(!more); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}><T size={14} color={C.mute} w="m">How I worked this out</T><Icon name={more ? 'minus' : 'plus'} size={15} color={C.mute} /></Pressable>
      {more && <View style={{ gap: 8 }}>{a.notes.map((x) => <T key={x} size={14} color={C.mute}>{x}</T>)}<T size={14} color={C.mute}>S&P 500 from Robert Shiller, gold and inflation from the World Bank, company closing prices adjusted for share splits.</T></View>}
      {!more && <T size={13.5} color={C.mute}>{a.q.mode === 'past' ? 'What happened before may not happen again.' : 'This is not a promise. You can lose money.'}</T>}
      <Chips list={a.chips} onPick={onPick} />
    </View>
  );
}

/** Answers "what if" questions with real history. Everything is worked out inside the app. */
export default function Ask() {
  const first = useRoute<RouteProp<Routes, 'Ask'>>().params?.q, nav = useNav(), top = useTop(), bottom = useBottom(), { w } = useFrame();
  const { cur, dataAt } = useStore();
  const [turns, setTurns] = useState(kept), [text, setText] = useState(''), list = useRef<React.ComponentRef<typeof ScrollView>>(null), alive = useRef(true), spots = useRef<Record<number, number>>({}), want = useRef(0);
  kept = turns;
  useEffect(() => { alive.current = true; return () => { alive.current = false; kept = kept.filter((t) => t.a); }; }, []);
  const send = useCallback((raw: string) => {
    const q = raw.trim();
    if (!q) return;
    const id = ++n, prev = [...kept].reverse().find((t) => t.a?.kind === 'sum')?.a as { q: Query } | undefined;
    want.current = id; setText('');
    setTurns((l) => [...l.slice(-11), { id, q, a: null }]);
    setTimeout(() => { if (!alive.current) return; const a = ask(q, { cur, prev: prev?.q }); if (a.kind === 'sum') cheer(); setTurns((l) => l.map((t) => (t.id === id ? { ...t, a } : t))); }, 420);
  }, [cur]);
  const asked = useRef(false);
  useEffect(() => { if (first && !asked.current) { asked.current = true; send(first); } }, [first, send]);
  const sym = (s?: string) => (s ? STOCKS.find((x) => x.sym === s) : undefined);
  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: top + 8, paddingHorizontal: 20, paddingBottom: 10 }}>
          <IconBtn name="back" label="Back" onPress={() => nav.goBack()} />
          <T size={20} w="m" accessibilityRole="header" style={{ flex: 1 }}>Ask EasyStocks</T>
          {!!turns.length && <IconBtn name="trash" label="Clear the questions" onPress={() => setTurns([])} />}
        </View>
        <ScrollView ref={list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30, flexGrow: 1 }}>
          {!turns.length && <View style={{ paddingTop: 18 }}>
            <T size={32} w="m" style={{ lineHeight: 38 }}>What if you had invested?</T>
            <T color={C.mute} style={{ marginTop: 10, marginBottom: 14 }}>Say how much, in what, and when. I answer with real past prices, good years and bad.</T>
            {EXAMPLES.map((e, i) => <Line key={e} title={e} mid={Chev} last={i === EXAMPLES.length - 1} onPress={() => send(e)} />)}
          </View>}
          {turns.map((t, i) => (
            <View key={t.id} onLayout={(e) => { spots.current[t.id] = e.nativeEvent.layout.y; if (want.current === t.id) list.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 6), animated: true }); }} style={[{ paddingTop: 14, paddingBottom: 22 }, i < turns.length - 1 && { borderBottomWidth: 1, borderBottomColor: C.line }, i === turns.length - 1 && { minHeight: 420 }]}>
              <View style={st.said}><T color={C.white}>{t.q}</T></View>
              <View accessibilityLiveRegion="polite" style={{ marginTop: 16 }}>
                {!t.a ? <T color={C.mute}>Checking real prices</T> : t.a.kind === 'sum' ? <Sum key={dataAt} a={t.a} w={w - 40} onPick={send} />
                  : <View><T size={24} w="m">{t.a.title}</T><T color="#3B3835" style={{ marginTop: 6 }}>{t.a.body}</T>
                    {!!sym(t.a.sym) && <View style={{ marginTop: 8 }}><Line title={tr('Open {x}', sym(t.a.sym)!.name)} mid={Chev} last onPress={() => nav.navigate('Stock', { sym: (t.a as { sym: string }).sym })} /></View>}<Chips list={t.a.chips} onPick={send} /></View>}
              </View>
            </View>))}
        </ScrollView>
        <View style={[st.foot, { paddingBottom: bottom }]}>
          <View style={st.box}>
            <TextInput accessibilityLabel={tr('Your question')} value={text} onChangeText={setText} placeholder={turns.length ? 'Ask, or change it: "in dollars"' : 'MK 50,000 in Apple 5 years ago'} placeholderTextColor={C.mute} maxLength={200} returnKeyType="send" onSubmitEditing={() => send(text)} submitBehavior="submit"
              style={[st.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Ask')} disabled={!text.trim()} onPress={() => { tap(); send(text); }} style={[st.go, !text.trim() && { opacity: 0.3 }]}><Icon name="next" color={C.white} size={20} sw={2.2} /></Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
const st = StyleSheet.create({
  said: { alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: C.black, borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 11 },
  foot: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.white },
  box: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.paper, borderRadius: 28, paddingLeft: 20, paddingRight: 6, minHeight: 56 },
  input: { flex: 1, fontFamily: F.r, fontSize: 16, color: C.ink, paddingVertical: 14, minWidth: 0 },
  go: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' },
});
