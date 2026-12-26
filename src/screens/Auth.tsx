import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { TAGLINE } from '../config';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, ms } from '../theme';
import { Cover, CURVE, Field, Link, MorphButton, move, T, Tick, useBottom, useFrame, useTop, Wordmark } from '../ui';

export default function Auth() {
  const nav = useNav(), { w, h } = useFrame(), top = useTop(), bottom = useBottom();
  const { signIn, signUp } = useStore();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [id, setId] = useState('demo@example.com');
  const [pw, setPw] = useState('demo1234');
  const [agree, setAgree] = useState(false);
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
    if (mode === 'up' && !agree) return setNote('Tick the box to agree before you continue.');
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
            {mode === 'up' && <View style={{ marginTop: 18 }}><Tick on={agree} label="I agree to the terms and understand I can lose money" onPress={() => setAgree(!agree)}>
              <T size={15}>I agree to the terms and understand that I can lose money.</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 10, marginTop: 8 }}>
                <Link label="Terms" onPress={() => nav.navigate('Info', { id: 'terms' })} /><Link label="Risks" onPress={() => nav.navigate('Info', { id: 'risk' })} /><Link label="Privacy" onPress={() => nav.navigate('Info', { id: 'privacy' })} />
              </View></Tick></View>}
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
  foot: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', minHeight: 44 },
});
