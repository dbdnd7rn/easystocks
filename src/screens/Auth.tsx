import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { api, Proof } from '../api';
import { Social } from '../bits';
import { SOCIAL } from '../social';
import { TAGLINE } from '../config';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C, ms } from '../theme';
import { Cover, CURVE, Field, Link, MorphButton, move, T, Tick, useBottom, useFrame, useTop, Wordmark } from '../ui';

type Mode = 'in' | 'up' | 'forgot' | 'code' | 'resume';
const TITLE: Record<Mode, string> = { in: 'Log in', up: 'Create account', forgot: 'New password', code: 'Save this code', resume: 'Welcome back' };

export default function Auth() {
  const nav = useNav(), { w, h } = useFrame(), top = useTop(), bottom = useBottom();
  const { logIn, signUp, recover, startDemo, resume, resumeMine, social, info } = useStore();
  const [mode, setMode] = useState<Mode>(resume ? 'resume' : 'in');
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [invite, setInvite] = useState('');
  const [code, setCode] = useState('');   // typed when recovering
  const [saved, setSaved] = useState(''); // shown once after sign-up
  const [copied, setCopied] = useState(false);
  const [agree, setAgree] = useState(false);
  const [note, setNote] = useState('');
  const [slow, setSlow] = useState(false);
  const [busy, setBusy] = useState<'' | 'main' | 'demo'>('');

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
  useEffect(() => { alive.current = true; void api.wake(); return () => { alive.current = false; }; }, []);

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

  /** The black curve drops and the app opens behind it. */
  const open = () => Animated.parallel([move(y, h, 720, 0, Easing.in(Easing.cubic)), move(seen, 0, 300, 260), move(hello, 0, 200)])
    .start(() => { if (alive.current) nav.reset({ index: 0, routes: [{ name: 'Main' }] }); });
  const demo = () => { setNote(''); setBusy('demo'); setTimeout(() => { if (alive.current) { startDemo(); open(); } }, ms(900)); };
  const submit = async () => {
    if (busy) return;
    if (mode === 'code') { setBusy('main'); open(); return; }
    const digits = id.replace(/\D/g, '');
    if (mode === 'up' && !name.trim()) return setNote('Enter your name.');
    if (mode !== 'resume') {
      if (!/^\S+@\S+\.\S+$/.test(id.trim()) && digits.length < 9) return setNote('Enter an email or a phone number.');
      if (mode === 'forgot' && !code.trim()) return setNote('Enter your recovery code.');
      if (pw.length < 8) return setNote('The password needs at least 8 characters.');
      if (mode === 'up' && !invite.trim()) return setNote('Enter your invite code.');
      if (mode === 'up' && !agree) return setNote('Tick the box to agree before you continue.');
    }
    setNote(''); setBusy('main');
    const t = setTimeout(() => setSlow(true), 4000);
    const [r] = await Promise.all([
      mode === 'up' ? signUp({ name, login: id, password: pw, invite, agree }) : mode === 'forgot' ? recover(id, code, pw) : mode === 'resume' ? resumeMine() : logIn(id, pw),
      new Promise((ok) => setTimeout(ok, ms(900))),
    ]);
    clearTimeout(t);
    if (!alive.current) return;
    setSlow(false);
    if (!r.ok) { setBusy(''); setNote(r.why); return; }
    if (r.recovery) { setBusy(''); setSaved(r.recovery); setPw(''); swap('code'); return; }
    open();
  };
  const withSocial = async (p: Proof) => {
    if (mode === 'up' && !invite.trim()) return setNote('Enter your invite code first.');
    if (mode === 'up' && !agree) return setNote('Tick the box to agree before you continue.');
    setNote(''); setBusy('main');
    const r = await social({ ...p, name: name.trim() || p.name }, mode === 'up' ? { invite, agree } : undefined);
    if (!alive.current) return;
    if (!r.ok) { setBusy(''); if (r.kind === 'new') { setMode('up'); setNote('No account yet for that sign-in. Enter your invite code, tick the box, then press the button again.'); } else setNote(r.why); return; }
    if (r.recovery) { setBusy(''); setSaved(r.recovery); swap('code', true); return; }
    open();
  };
  const offered = SOCIAL && !!(info.google || info.apple) && (mode === 'in' || mode === 'up');
  const swap = (m: Mode, sure = false) => { if (busy && !sure) return; setNote(''); move(form, 0, 140).start(() => { setMode(m); move(form, 1, 300).start(); }); };
  const scale = logo.interpolate({ inputRange: [0, 1], outputRange: [1.35, 1] });
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingTop: formTop, paddingHorizontal: 24, paddingBottom: bottom + 8 }}>
          <Animated.View style={{ flexGrow: 1, opacity: form, transform: [{ translateY: form.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
            <T size={28} w="m" accessibilityRole="header">{mode === 'resume' ? `Hello ${resume ?? ''}` : TITLE[mode]}</T>
            {mode === 'code' && <>
              <T color={C.mute} style={{ marginTop: 8 }}>This is the only way back in if you forget your password. We can't show it again.</T>
              <View style={st.code}><T size={24} w="s" selectable style={{ letterSpacing: 1 }}>{saved}</T></View>
              <Link label={copied ? 'Copied' : 'Copy the code'} onPress={() => { Clipboard.setStringAsync(saved).then((v) => setCopied(v !== false)).catch(() => {}); }} />
            </>}
            {mode === 'up' && <Field label="Your name" value={name} onChangeText={setName} placeholder="First name" autoComplete="name" maxLength={40} />}
            {(mode === 'in' || mode === 'up' || mode === 'forgot') && <Field label="Email or phone number" value={id} onChangeText={setId} placeholder="0999 123 456" autoCapitalize="none" keyboardType="email-address" />}
            {mode === 'forgot' && <Field label="Recovery code" value={code} onChangeText={setCode} placeholder="ABCDE-FGHJK-MNPQR" autoCapitalize="characters" />}
            {(mode === 'in' || mode === 'up' || mode === 'forgot') && <Field label={mode === 'forgot' ? 'New password' : 'Password'} secure value={pw} onChangeText={setPw} placeholder="At least 8 characters" autoCapitalize="none" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} onSubmitEditing={mode === 'in' ? submit : undefined} />}
            {mode === 'up' && <>
              <Field label="Invite code" value={invite} onChangeText={setInvite} placeholder="From the person who invited you" autoCapitalize="characters" />
              <View style={{ marginTop: 18 }}><Tick on={agree} label="I agree to the terms and understand I can lose money" onPress={() => setAgree(!agree)}>
                <T size={15}>I agree to the terms, and to EasyStocks storing my details for this test.</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 10, marginTop: 8 }}>
                  <Link label="Terms" onPress={() => nav.navigate('Info', { id: 'terms' })} /><Link label="Risks" onPress={() => nav.navigate('Info', { id: 'risk' })} /><Link label="Privacy" onPress={() => nav.navigate('Info', { id: 'privacy' })} />
                </View></Tick></View></>}
            {mode === 'in' && <View style={{ alignItems: 'flex-end', marginTop: 10 }}><Link label="Forgot password" onPress={() => swap('forgot')} /></View>}
            <T size={14} color={note ? C.down : C.mute} style={{ marginTop: 10, marginBottom: 14 }} accessibilityLiveRegion="polite">
              {note || (slow ? 'Waking the test server. This can take a minute.' : !info.joining && mode === 'up' ? 'New accounts are closed for now.' : mode === 'up' ? "Virtual money only. Don't reuse your bank or mobile money password." : mode === 'forgot' ? 'You get a new recovery code afterwards.' : mode === 'code' ? 'Write it down or keep it somewhere safe.' : ' ')}
            </T>
            <MorphButton label={{ in: 'Log in', up: 'Create account', forgot: 'Save new password', code: "I've saved it", resume: 'Continue' }[mode]} busy={busy === 'main'} disabled={busy === 'demo'} onPress={() => void submit()} />
            {offered && busy !== 'main' && <View style={{ marginTop: 12 }}><Social info={info} w={w - 48} onProof={(p) => void withSocial(p)} /></View>}
            {(mode === 'in' || mode === 'resume') && <>
              <View style={st.or}><View style={st.rule} /><T size={14} color={C.mute}>Or</T><View style={st.rule} /></View>
              <MorphButton light label="Try the demo" busy={busy === 'demo'} disabled={busy === 'main'} onPress={demo} />
            </>}
            <View style={{ flex: 1, minHeight: 16 }} />
            {mode !== 'code' && <View style={st.foot}>
              <T size={14} color={C.mute}>{mode === 'in' ? 'Have an invite?' : mode === 'up' ? 'Have an account?' : mode === 'resume' ? 'Not you?' : 'Remembered it?'}</T>
              <Link label={mode === 'in' ? 'Create account' : 'Log in'} onPress={() => swap(mode === 'in' ? 'up' : 'in')} />
            </View>}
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
        <T size={15} color={C.muteOnBlack}>{mode === 'up' || mode === 'code' ? 'Start with $1' : 'Welcome back'}</T>
      </Animated.View>
    </View>
  );
}
const st = StyleSheet.create({
  code: { backgroundColor: C.white, borderRadius: 14, paddingVertical: 18, alignItems: 'center', marginTop: 16, marginBottom: 14 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 14 },
  rule: { flex: 1, height: 1, backgroundColor: '#DAD6D0' },
  foot: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', minHeight: 44 },
});
