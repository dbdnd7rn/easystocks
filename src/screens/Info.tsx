import { RouteProp, useRoute } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { INFO } from '../info';
import { Routes, useNav } from '../nav';
import { C } from '../theme';
import { IconBtn, T, useBottom, useTop } from '../ui';

export default function Info() {
  const { id } = useRoute<RouteProp<Routes, 'Info'>>().params;
  const nav = useNav(), top = useTop(), bottom = useBottom(), x = INFO[id];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.white }} contentContainerStyle={{ paddingBottom: bottom + 24 }}>
      <StatusBar style="light" />
      <View style={{ backgroundColor: C.black, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingTop: top + 8, paddingHorizontal: 20, paddingBottom: 28 }}>
        <IconBtn dark name="back" label="Back" onPress={() => nav.goBack()} />
        <T size={34} w="m" color={C.white} accessibilityRole="header" style={{ marginTop: 40 }}>{x.title}</T>
        {x.time && <T size={15} color={C.muteOnBlack} style={{ marginTop: 6 }}>{x.time} read</T>}
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 26, gap: 24 }}>
        {x.body.map(([h, p]) => <View key={h} style={{ gap: 6 }}><T size={19} w="s">{h}</T><T size={17} color="#3B3835" style={{ lineHeight: 26 }}>{p}</T></View>)}
      </View>
    </ScrollView>
  );
}
