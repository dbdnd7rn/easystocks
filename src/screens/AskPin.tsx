import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { View } from 'react-native';
import { useStore } from '../store';
import { C } from '../theme';
import { IconBtn, PinPad, useBottom, useTop } from '../ui';

/** Asks for the PIN before money moves. onOk gets the PIN so the server can check it again. */
export function AskPin({ sub, onOk, onClose }: { sub?: string; onOk: (pin: string) => void; onClose: () => void }) {
  const top = useTop(), bottom = useBottom(), { checkPin } = useStore();
  return (
    <View style={{ flex: 1, backgroundColor: C.black, paddingTop: top + 8, paddingBottom: bottom, paddingHorizontal: 20 }}>
      <StatusBar style="light" /><IconBtn dark name="close" label="Close" onPress={onClose} />
      <PinPad title="Enter your PIN" sub={sub} onFull={async (v) => { const why = await checkPin(v); if (!why) onOk(v); return why; }} />
    </View>
  );
}
