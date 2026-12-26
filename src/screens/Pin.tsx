import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { cheer, IconBtn, PinPad, useBottom, useTop } from '../ui';

/** Turns the PIN on, or off when there already is one. */
export default function Pin() {
  const nav = useNav(), top = useTop(), bottom = useBottom(), { setPin, checkPin } = useStore(), had = useAccount().pin;
  const [mode] = useState<'on' | 'off'>(had ? 'off' : 'on');
  const [first, setFirst] = useState('');
  const full = async (v: string) => {
    if (mode === 'off') {
      const why = (await checkPin(v)) || (await setPin(null, v));
      if (!why) nav.goBack();
      return why;
    }
    if (!first) {
      if (/^(\d)\1{3}$/.test(v) || '0123456789 9876543210'.includes(v)) return 'Too easy to guess. Try another one';
      setFirst(v); return;
    }
    if (v !== first) { setFirst(''); return "They didn't match. Start again"; }
    const why = await setPin(v);
    if (why) { setFirst(''); return why; }
    cheer(); nav.goBack();
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.black, paddingTop: top + 8, paddingBottom: bottom, paddingHorizontal: 20 }}>
      <StatusBar style="light" />
      <IconBtn dark name="close" label="Close" onPress={() => nav.goBack()} />
      <PinPad title={mode === 'off' ? 'Enter your PIN to turn it off' : first ? 'Type it once more' : 'Choose a 4-digit PIN'} sub={mode === 'on' && !first ? "Don't reuse your bank or mobile money PIN" : undefined} onFull={full} />
    </View>
  );
}
