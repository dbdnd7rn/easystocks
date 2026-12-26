import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { View } from 'react-native';
import { useStore } from '../store';
import { C } from '../theme';
import { IconBtn, Link, PinPad, useBottom, useTop } from '../ui';

/** Asks for the PIN. onOk gets it, so the server can check it again. Without onClose it is a lock screen. */
export function AskPin({ title = 'Enter your PIN', sub, onOk, onClose }: { title?: string; sub?: string; onOk: (pin: string) => void; onClose?: () => void }) {
  const top = useTop(), bottom = useBottom(), { checkPin, logOut } = useStore();
  return (
    <View style={{ flex: 1, backgroundColor: C.black, paddingTop: top + 8, paddingBottom: bottom, paddingHorizontal: 20 }}>
      <StatusBar style="light" />
      <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: onClose ? 'flex-start' : 'flex-end' }}>
        {onClose ? <IconBtn dark name="close" label="Close" onPress={onClose} /> : <Link label="Log out" color={C.white} onPress={logOut} />}
      </View>
      <PinPad title={title} sub={sub} onFull={async (v) => { const why = await checkPin(v); if (!why) onOk(v); return why; }} />
    </View>
  );
}
