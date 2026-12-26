import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { TAGLINE } from '../config';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, F, ms } from '../theme';
import { Cover, CURVE, Icon, Link, MorphButton, move, T, useBottom, useFrame, useTop, Wordmark } from '../ui';

function Field({ label, secure, ...p }: React.ComponentProps<typeof TextInput> & { label: string; secure?: boolean }) {
  const [on, setOn] = useState(false);
  const [show, setShow] = useState(false);
  return (
    <View style={{ marginTop: 14 }}>
      <T size={14} w="m" style={{ marginBottom: 6 }}>{label}</T>
      <View style={[st.field, { borderColor: on ? C.black : C.white }]}>
        <TextInput {...p} accessibilityLabel={label} secureTextEntry={secure && !show} onFocus={() => setOn(true)} onBlur={() => setOn(false)}
          placeholderTextColor="#8C8984" autoCorrect={false} style={st.input} maxFontSizeMultiplier={1.3} />
        {secure && <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} style={st.eye}>
          <Icon name={show ? 'eye' : 'eyeOff'} size={20} color={C.mute} /></Pressable>}
      </View>
    </View>
  );
}

export default function Auth() {
  const nav = useNav(), { w, h } = useFrame(), top = useTop(), bottom = useBottom();
  const { signIn, signUp } = useStore();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [id, setId] = useState('demo@example.com');
  const [pw, setPw] = useState('demo1234');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const headTop = top + 26;
  const rest = Math.max(headTop + 28, h * 0.13);     // where the black settles above the form
  const formTop = rest + w * CURVE + 14;
  const y = useRef(new Animated.Value(h)).current;   // black covers the screen
  const logo = useRef(new Animated.Value(0)).current; // 0 centre, 1 header
  const seen = useRef(new Animated.Value(0)).current;
  const tag = useRef(new Animated.Value(0)).current;
  const hello = useRef(new Animated.Value(0)).current;
  const form = useRef(new Animated.Value(0)).current;
  const [lw, setLw] = useState(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    if (!lw) return;
    const io = Easing.inOut(Easing.cubic);
    Animated.sequence([
      move(seen, 1, 500), move(tag, 1, 400),
      Animated.delay(ms(650)), move(tag, 0, 220),
      Animated.parallel([move(y, rest, 900, 0, io), move(logo, 1, 800, 0, io), move(hello, 1, 400, 600), move(form, 1, 500, 520)]),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lw]);

  const submit = () => {
    const digits = id.replace(/\D/g, '');
    if (mode === 'up' && !name.trim()) return setNote('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(id.trim()) && digits.length < 9) return setNote('Enter an email or a phone number.');
    if (pw.length < 4) return setNote('The password needs at least 4 characters.');
    setNote(''); setBusy(true);
    setTimeout(() => {
      if (!alive.current) return;
      if (mode === 'up') signUp(name.trim()); else signIn();
      Animated.parallel([move(y, h, 720, 0, Easing.in(Easing.cubic)), move(seen, 0, 300, 260), move(hello, 0, 200)])
        .start(() => { if (alive.current) nav.reset({ index: 0, routes: [{ name: 'Main' }] }); });
    }, ms(1300));
  };
  const swap = (m: 'in' | 'up') => {
    setNote('');
    move(form, 0, 140).start(() => { setMode(m); setId(m === 'in' ? 'demo@example.com' : ''); setPw(m === 'in' ? 'demo1234' : ''); move(form, 1, 300).start(); });
  };
  const scale = logo.interpolate({ inputRange: [0, 1], outputRange: [1.35, 1] });
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: formTop, paddingHorizontal: 24, paddingBottom: bottom + 8 }}>
          <Animated.View style={{ flexGrow: 1, opacity: form, transform: [{ translateY: form.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
            <T size={28} w="m" accessibilityRole="header">{mode === 'in' ? 'Log in' : 'Create account'}</T>
            {mode === 'up' && <Field label="Your name" value={name} onChangeText={setName} placeholder="First name" autoComplete="name" />}
            <Field label="Email or phone number" value={id} onChangeText={setId} placeholder="0999 123 456" autoCapitalize="none" keyboardType="email-address" />
            <Field label="Password" secure value={pw} onChangeText={setPw} placeholder="At least 4 characters" autoCapitalize="none" autoComplete="off" onSubmitEditing={submit} />
            <T size={14} color={note ? C.down : C.mute} style={{ marginTop: 12, marginBottom: 16 }} accessibilityLiveRegion="polite">
              {note || "This is a demo, so don't use a real password."}
            </T>
            <MorphButton label={mode === 'in' ? 'Log in' : 'Create account'} busy={busy} onPress={submit} />
            <View style={{ flex: 1, minHeight: 20 }} />
            <View style={st.foot}>
              <T size={14} color={C.mute}>{mode === 'in' ? 'New here?' : 'Have an account?'}</T>
              <Link label={mode === 'in' ? 'Create account' : 'Log in'} onPress={() => swap(mode === 'in' ? 'up' : 'in')} />
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
      <Cover y={y} />
      <Animated.View pointerEvents="none" onLayout={(e) => setLw(e.nativeEvent.layout.width)} style={{
        position: 'absolute', left: 24, top: headTop, opacity: lw ? seen : 0,
        transform: [
          { translateX: logo.interpolate({ inputRange: [0, 1], outputRange: [(w - lw) / 2 - 24, 0] }) },
          { translateY: logo.interpolate({ inputRange: [0, 1], outputRange: [h * 0.45 - headTop, 0] }) }, { scale },
        ],
      }}><Wordmark size={26} /></Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 32, right: 32, top: h * 0.45 + 52, opacity: tag }}>
        <T size={15} color={C.muteOnBlack} style={{ textAlign: 'center' }}>{TAGLINE}</T>
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 24, right: w * 0.3, top: headTop + 42, opacity: hello }}>
        <T size={15} color={C.muteOnBlack}>{mode === 'in' ? 'Welcome back' : 'Start with $1'}</T>
      </Animated.View>
    </View>
  );
}
const st = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 14, backgroundColor: C.white, borderWidth: 1.5 },
  input: { flex: 1, minWidth: 0, height: '100%', paddingHorizontal: 15, fontFamily: F.r, fontSize: 16, color: C.ink, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  eye: { width: 48, height: 50, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', minHeight: 44 },
});
