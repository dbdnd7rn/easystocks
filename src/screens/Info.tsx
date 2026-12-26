import { RouteProp, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { INFO, LESSONS } from '../info';
import { Routes, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { cheer, Icon, MorphButton, Page, T, tap } from '../ui';

export default function Info() {
  const { id } = useRoute<RouteProp<Routes, 'Info'>>().params, nav = useNav(), x = INFO[id];
  const { edit, account } = useStore(), { lessons } = useAccount();
  const [pick, setPick] = useState<number | null>(null);
  const next = LESSONS[LESSONS.indexOf(id) + 1], right = pick === x.quiz?.right;
  const choose = (i: number) => { tap(); setPick(i); if (i === x.quiz!.right) { cheer(); if (account && !lessons.includes(id)) edit((a) => ({ ...a, lessons: [...a.lessons, id] })); } };
  return (
    <Page title={x.title} sub={x.time ? `${x.time} read` : x.draft ? 'Draft. A lawyer still needs to check this' : undefined} onBack={() => nav.goBack()}
      foot={x.quiz && right ? <MorphButton label={next ? 'Next lesson' : 'Back to lessons'} onPress={() => (next ? nav.replace('Info', { id: next }) : nav.goBack())} /> : undefined}>
      <View style={{ gap: 24 }}>{x.body.map(([h, p]) => <View key={h} style={{ gap: 6 }}><T size={19} w="s">{h}</T><T size={17} color="#3B3835" style={{ lineHeight: 26 }}>{p}</T></View>)}</View>
      {x.quiz && <View style={{ backgroundColor: C.paper, borderRadius: 20, padding: 18, marginTop: 32 }}>
        <T size={18} w="s" style={{ marginBottom: 12 }}>{x.quiz.q}</T>
        <View style={{ gap: 8 }}>{x.quiz.options.map((o, i) => { const on = pick === i, col = !on ? C.white : right ? C.up : C.down; return (
          <Pressable key={o} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => choose(i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: col }}>
            <T w="m" color={on ? C.white : C.ink} style={{ flex: 1 }}>{o}</T>{on && <Icon name={right ? 'check' : 'close'} size={18} color={C.white} />}
          </Pressable>); })}</View>
        {pick !== null && <T style={{ marginTop: 14 }} accessibilityLiveRegion="polite">{right ? x.quiz.why : 'Not quite. Try another answer.'}</T>}
      </View>}
    </Page>
  );
}
