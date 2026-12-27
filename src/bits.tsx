/** Pieces of the account pages: the round photo, picking one, and the Google and Apple buttons. */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Info, Proof } from './api';
import { tr } from './lang';
import { appleSignIn, googleButton, SOCIAL } from './social';
import { C } from './theme';
import { MorphButton, T, tap } from './ui';

export const Face = ({ name, uri, size = 60, onPress }: { name: string; uri: string | null; size?: number; onPress?: () => void }) => (
  <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : 'image'} accessibilityLabel={tr(onPress ? 'Change your photo' : 'Profile photo')} onPress={() => { tap(); onPress?.(); }}
    style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: pressed ? 0.6 : 1 })}>
    {uri ? <Image source={{ uri }} style={{ width: size, height: size }} /> : <T size={size * 0.4} w="m" color={C.white}>{(name.trim()[0] ?? 'E').toUpperCase()}</T>}
  </Pressable>
);

/** Opens the phone's own photo picker, then cuts a small square. Saving it again as a JPEG drops the place and time stored in the original. */
export async function choosePhoto(): Promise<{ base64: string } | { why: string } | null> {
  try {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (r.canceled || !r.assets?.[0]) return null;
    const { uri, width, height } = r.assets[0], side = Math.min(width, height), c = ImageManipulator.manipulate(uri);
    if (side > 0 && width !== height) c.crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side });
    const out = await (await c.resize({ width: 320, height: 320 }).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    const base64 = (out.base64 ?? '').replace(/^data:[^,]*,/, '');
    return base64 ? { base64 } : { why: "That photo can't be used. Try another one." };
  } catch { return { why: "That photo can't be used. Try another one." }; }
}

/** Shows nothing until the server has been given the Google or Apple ID. */
export function Social({ info, w, onProof, only }: { info: Info; w: number; onProof: (p: Proof) => void; only?: { google: boolean; apple: boolean } }) {
  const g = SOCIAL && info.google && only?.google !== false ? info.google : null, a = SOCIAL && info.apple && only?.apple !== false ? info.apple : null;
  const box = useRef<React.ComponentRef<typeof View>>(null), done = useRef(onProof), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), [turn, setTurn] = useState(0);
  done.current = onProof;
  useEffect(() => {
    if (!g) return;
    let on = true;
    // A sign-in number lasts ten minutes and works once, so the button is made again after use and every nine minutes.
    const make = () => { const el = box.current as unknown as HTMLElement | null; if (el) googleButton(el, g, w, (p) => { if (on) { done.current(p); setTurn((t) => t + 1); } }).catch(() => { if (on) setBad("Google sign-in didn't load. Check your internet."); }); };
    make();
    const id = setInterval(make, 9 * 60_000);
    return () => { on = false; clearInterval(id); };
  }, [g, w, turn]);
  if (!g && !a) return null;
  return (
    <View style={{ gap: 10 }}>
      {g && <View ref={box} style={{ minHeight: 44, alignItems: 'center' }} />}
      {a && <MorphButton light label="Continue with Apple" busy={busy} onPress={() => { setBusy(true); setBad(''); void appleSignIn(a).then((p) => { setBusy(false); if (p) onProof(p); else setBad("Apple sign-in didn't finish."); }); }} />}
      {!!bad && <T size={14} color={C.down}>{bad}</T>}
    </View>
  );
}
