import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { tr } from '../lang';
import { Tab } from '../nav';
import { useStore } from '../store';
import { C, ms, NATIVE } from '../theme';
import { Icon, IconName, move, tap, useBottom } from '../ui';
import Activity from './Activity';
import Home from './Home';
import Market from './Market';
import Profile from './Profile';

const TABS: [Tab, IconName][] = [['Home', 'home'], ['Market', 'market'], ['Activity', 'activity'], ['Profile', 'person']];
const CELL = 62;

export default function Main() {
  useStore(); // redraw the menu when the language changes
  const [tab, setTab] = useState<Tab>('Home');
  const [focusSearch, setFocus] = useState(false);
  const first = useRef(true);
  const x = useRef(new Animated.Value(0)).current;
  const show = useRef(new Animated.Value(0)).current;
  const bottom = useBottom();
  useEffect(() => { move(show, 1, 500, 900).start(); }, [show]);
  const go = (t: Tab, search = false) => {
    first.current = false;
    setFocus(search); setTab(t);
    Animated.timing(x, { toValue: TABS.findIndex(([n]) => n === t) * CELL, duration: ms(260), easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <StatusBar style={tab === 'Home' ? 'light' : 'dark'} />
      {tab === 'Home' && <Home intro={first.current} go={go} />}
      {tab === 'Market' && <Market focus={focusSearch} />}
      {tab === 'Activity' && <Activity />}
      {tab === 'Profile' && <Profile />}
      <Animated.View accessibilityRole="tablist" style={[st.bar, { bottom, opacity: show, transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }]}>
        <Animated.View style={[st.dot, { transform: [{ translateX: x }] }]} />
        {TABS.map(([t, i]) => (
          <Pressable key={t} accessibilityRole="tab" accessibilityLabel={tr(t)} accessibilityState={{ selected: tab === t }} onPress={() => { tap(); go(t); }} style={st.cell}>
            <Icon name={i} size={22} color={tab === t ? C.black : C.white} />
          </Pressable>
        ))}
      </Animated.View>
    </View>
  );
}
const st = StyleSheet.create({
  bar: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', backgroundColor: C.black, borderRadius: 32, padding: 6, boxShadow: '0 8px 24px rgba(0,0,0,0.22)' },
  cell: { width: CELL, height: 50, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', left: 6, top: 6, width: CELL, height: 50, borderRadius: 25, backgroundColor: C.white },
});
