import * as Haptics from 'expo-haptics';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { APP_NAME } from './config';
import { tr } from './lang';
import { Point } from './market';
import { C, F, ms, NATIVE } from './theme';

/* ---------- layout ---------- */
export const Frame = createContext({ w: 390, h: 844 });
export const useFrame = () => useContext(Frame);
export const useTop = () => Math.max(useSafeAreaInsets().top, 14);
export const useBottom = () => Math.max(useSafeAreaInsets().bottom, 16);
export const tap = () => { if (NATIVE) Haptics.selectionAsync().catch(() => {}); };
export const cheer = () => { if (NATIVE) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
export const move = (v: Animated.Value, toValue: number, duration: number, delay = 0, easing = Easing.out(Easing.cubic)) =>
  Animated.timing(v, { toValue, duration: ms(duration), delay: ms(delay), easing, useNativeDriver: NATIVE });

/* ---------- text ---------- */
type TProps = TextProps & { size?: number; w?: 'r' | 'm' | 's'; color?: string; style?: StyleProp<TextStyle> };
export const T = ({ size = 16, w = 'r', color = C.ink, style, children, ...p }: TProps) => (
  <Text maxFontSizeMultiplier={1.3} {...p}
    style={[{ fontFamily: F[w], fontSize: size, lineHeight: Math.round(size * (size > 26 ? 1.15 : 1.4)), color, letterSpacing: size > 26 ? -0.6 : 0, fontVariant: ['tabular-nums'] }, style]}>{typeof children === 'string' ? tr(children) : children}</Text>
);

/* ---------- icons, drawn on a 24 grid ---------- */
const ICONS = {
  home: 'M4 11.2 12 4l8 7.2V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z',
  market: 'M4 17.5 9.5 11l4 3.5L20 6.5M15 6.5h5v5',
  activity: 'M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19',
  person: 'M12 11.5a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6zM4.8 20c.7-3.6 3.6-5.4 7.2-5.4s6.500 1.800 7.200 5.400',
  search: 'M10.800 17.600a6.800 6.800 0 1 0 0-13.600 6.800 6.800 0 0 0 0 13.600zM20 20l-4.300-4.300',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', back: 'M14.500 5.500 8 12l6.500 6.500', next: 'M9.500 5.500 16 12l-6.500 6.500',
  star: 'M12 4l2.500 5.100 5.600.8-4.050 3.950.95 5.600L12 16.800l-5 2.650.950-5.600L3.900 9.900l5.600-.8z',
  up: 'M7 17 17 7M8.500 7H17v8.500', down: 'M7 7l10 10M17 8.500V17H8.500', check: 'M5 12.500 10 17.500 19.500 7', close: 'M6 6l12 12M18 6 6 18',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 14.800a2.800 2.800 0 1 0 0-5.600 2.800 2.800 0 0 0 0 5.600z',
  eyeOff: 'M4 4l16 16M9.500 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-2.900 3.600M6 7.600A17 17 0 0 0 2.500 12S6 18.500 12 18.500c1.700 0 3.200-.5 4.500-1.200M10 10a2.800 2.800 0 0 0 4 4',
  swap: 'M8 4v16M8 4 4.500 7.500M8 4l3.500 3.500M16 20V4M16 20l3.500-3.500M16 20l-3.500-3.500',
  bell: 'M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 2H5zM10 20.500h4',
  repeat: 'M4.500 11V9.500A3.500 3.500 0 0 1 8 6h11M16 3l3 3-3 3M19.500 13v1.500A3.500 3.500 0 0 1 16 18H5M8 21l-3-3 3-3',
  target: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  pie: 'M12 3.500V12h8.500A8.500 8.500 0 1 1 12 3.500zM15.500 4.200a8.500 8.500 0 0 1 4.400 4.300h-4.400z',
  book: 'M12 6.500C10.500 5.200 8 4.700 4 4.700v13.500c4 0 6.500.5 8 1.800 1.500-1.300 4-1.800 8-1.800V4.700c-4 0-6.500.5-8 1.800zM12 6.500V20',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', shield: 'M12 3.500l7 2.500v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6zM9 12l2.200 2.200L15.200 10',
  file: 'M7 3.500h7l4 4v13H7zM14 3.500v4h4M10 12h5M10 15.500h5', help: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM9.700 9.500a2.400 2.400 0 1 1 3.500 2.200c-.8.400-1.200.900-1.200 1.800M12 16.500h.01',
  trash: 'M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7', copy: 'M9 9h10.500v11H9zM15 9V4.500H4.500v11H9', calc: 'M6 3.500h12v17H6zM9 7.500h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
  id: 'M3.500 6h17v12.500h-17zM8.500 12.500a1.800 1.800 0 1 0 0-3.600 1.800 1.800 0 0 0 0 3.600zM5.800 15.700c.4-1.200 1.400-1.800 2.700-1.800s2.300.6 2.700 1.800M14 10.500h3.500M14 13.500h3.500',
  chat: 'M4 5.500h16v11h-9l-4.500 3.500v-3.500H4zM8 9.500h8M8 12.500h5', ticket: 'M3.500 7h17v3.200a1.900 1.900 0 0 0 0 3.600V17h-17v-3.200a1.900 1.900 0 0 0 0-3.600zM14 7v2M14 11v2M14 15v2',
  sliders: 'M4 7.500h9M17 7.500h3M15 9.700a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400zM4 16.500h3M11 16.500h9M9 18.700a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z',
  erase: 'M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5.500-6zM11.500 9.500l5 5M16.500 9.500l-5 5',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 22, color = C.ink, fill = 'none', sw = 1.7 }: { name: IconName; size?: number; color?: string; fill?: string; sw?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
    <Path d={ICONS[name]} stroke={color} strokeWidth={sw} fill={fill} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
export const IconBtn = ({ name, label, onPress, dark, fill, color }: { name: IconName; label: string; onPress: () => void; dark?: boolean; fill?: string; color?: string }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={tr(label)} onPress={() => { tap(); onPress(); }}
    style={({ pressed }) => [st.iconBtn, { backgroundColor: dark ? C.raised : C.paper, opacity: pressed ? 0.6 : 1 }]}>
    <Icon name={name} size={20} color={color ?? (dark ? C.white : C.ink)} fill={fill} />
  </Pressable>
);

/* ---------- the mark: an E made of three chart bars ---------- */
const BARS = [0.62, 0.8, 1];
export const Mark = ({ size = 22, color = C.white }: { size?: number; color?: string }) => (
  <View style={{ width: size, height: size, justifyContent: 'space-between' }}>
    {BARS.map((b) => <View key={b} style={{ width: size * b, height: size * 0.23, borderRadius: size * 0.06, backgroundColor: color }} />)}
  </View>
);
export const Wordmark = ({ size = 24, color = C.white }: { size?: number; color?: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.42 }}>
    <Mark size={size * 0.82} color={color} />
    <T size={size} w="s" color={color} style={{ letterSpacing: -0.4 }}>{APP_NAME}</T>
  </View>
);
/** The same three bars, moving. Used wherever the app is working. */
function Loader({ color = C.white }: { color?: string }) {
  const v = useRef([0, 1, 2].map(() => new Animated.Value(0.35))).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.stagger(130, v.map((x) => Animated.sequence([
      Animated.timing(x, { toValue: 1, duration: 280, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(x, { toValue: 0.35, duration: 280, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
    ]))));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center' }}>
      {v.map((x, i) => <Animated.View key={i} style={{ width: 5, height: 20, borderRadius: 2, backgroundColor: color, transform: [{ scaleY: x }] }} />)}
    </View>
  );
}

/* ---------- buttons ---------- */
/** Full-width button that shrinks into the loader while busy. */
export function MorphButton({ label, onPress, busy, disabled, light, style }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; light?: boolean; style?: StyleProp<ViewStyle> }) {
  const [w, setW] = useState(0);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: busy ? 1 : 0, duration: ms(320), easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(); }, [busy, v]);
  const bg = light ? C.white : C.black, fg = light ? C.black : C.white;
  return (
    <View style={[{ alignItems: 'center' }, style]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Animated.View style={{ width: w ? v.interpolate({ inputRange: [0, 1], outputRange: [w, 96] }) : '100%' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr(label)} accessibilityState={{ disabled: !!disabled, busy: !!busy }} disabled={disabled || busy}
          onPress={() => { tap(); onPress(); }} style={({ pressed }) => [st.btn, { backgroundColor: bg, opacity: disabled ? 0.32 : pressed ? 0.8 : 1 }]}>
          {busy ? <Loader color={fg} /> : <T w="m" color={fg} numberOfLines={1}>{label}</T>}
        </Pressable>
      </Animated.View>
    </View>
  );
}
export const Pill = ({ label, on, onPress, dark }: { label: string; on?: boolean; onPress: () => void; dark?: boolean }) => (
  <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={() => { tap(); onPress(); }} hitSlop={4}
    style={[st.pill, { backgroundColor: on ? (dark ? C.white : C.black) : dark ? C.raised : C.paper }]}>
    <T size={14} w="m" color={on ? (dark ? C.black : C.white) : dark ? C.white : C.ink}>{label}</T>
  </Pressable>
);
export const Link = ({ label, onPress, color = C.ink }: { label: string; onPress: () => void; color?: string }) => (
  <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} hitSlop={12}><T size={14} w="m" color={color}>{label}</T></Pressable>
);

/* ---------- the black curve ---------- */
export const CURVE = 0.42; // curve depth, as a share of the width
/** y = where the flat part ends. y = h covers the screen, y < -curve hides it. Only transforms move, so it stays smooth on cheap phones. */
export function Cover({ y }: { y: Animated.Value }) {
  const { w, h } = useFrame();
  const H = h * 1.15, ch = w * CURVE;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: -H, width: w, height: H + ch, transform: [{ translateY: y }] }}>
      <View style={{ height: H + 1, backgroundColor: C.black }} />
      <Svg width={w} height={ch} viewBox="0 0 100 42" preserveAspectRatio="none" style={{ marginTop: -1 }}>
        <Path d="M0 0H100C93 9 82 25 66 34C52 42 34 43 20 36C11 31.500 5 27 0 26Z" fill={C.black} />
      </Svg>
    </Animated.View>
  );
}

/* ---------- charts ---------- */
function path(pts: Point[], w: number, h: number, pad: number) {
  const vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const xy = pts.map((p, i) => [(i / (pts.length - 1)) * w, hi === lo ? h / 2 : pad + (1 - (p.v - lo) / span) * (h - pad * 2)] as const);
  return { xy, d: xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') };
}
export const Spark = React.memo(function Spark({ pts, color, w = 60, h = 26, sw = 1.6 }: { pts: Point[]; color: string; w?: number; h?: number; sw?: number }) {
  return <Svg width={w} height={h} pointerEvents="none"><Path d={path(pts, w, h, 2).d} stroke={color} strokeWidth={sw} fill="none" strokeLinejoin="round" strokeLinecap="round" /></Svg>;
});
/** Line pressed into metal: a dark cut with a light lower edge. */
export const Engraved = ({ pts, w, h }: { pts: Point[]; w: number; h: number }) => {
  const { d, xy } = path(pts, w - 6, h, 6);
  const [x, y] = xy[xy.length - 1];
  return (
    <Svg width={w} height={h} pointerEvents="none">
      <Path d={d} transform="translate(0 1.500)" stroke="#fff" strokeOpacity={0.5} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
      <Path d={d} stroke="#22201E" strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={x} cy={y} r={4.5} fill="#22201E" />
    </Svg>
  );
};
/** Drag across it to read any point. */
export function Chart({ pts, color, h = 210, onPick }: { pts: Point[]; color: string; h?: number; onPick: (p: Point | null) => void }) {
  const { w } = useFrame();
  const [i, setI] = useState<number | null>(null);
  const lw = w - 12; // room for the dot at the end
  const { d, xy } = useMemo(() => path(pts, lw, h, 14), [pts, lw, h]);
  const pick = (x: number) => { const k = Math.max(0, Math.min(pts.length - 1, Math.round((x / lw) * (pts.length - 1)))); setI(k); onPick(pts[k]); };
  const end = () => { setI(null); onPick(null); };
  const at = xy[i ?? pts.length - 1];
  return (
    <View style={{ height: h, width: w }} accessibilityLabel="Price chart. Drag to read past prices."
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => pick(e.nativeEvent.locationX)} onResponderMove={(e) => pick(e.nativeEvent.locationX)}
      onResponderRelease={end} onResponderTerminate={end}>
      <Svg width={w} height={h} pointerEvents="none">
        <Defs><LinearGradient id="g" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0.16} /><Stop offset="1" stopColor={color} stopOpacity={0} /></LinearGradient></Defs>
        <Path d={`${d}L${lw} ${h}L0 ${h}Z`} fill="url(#g)" />
        <Path d={d} stroke={color} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
        {i !== null && <Path d={`M${at[0]} 0V${h}`} stroke={C.mute} strokeWidth={1} strokeDasharray="3 4" />}
        <Circle cx={at[0]} cy={at[1]} r={5} fill={color} stroke={C.white} strokeWidth={2} />
      </Svg>
    </View>
  );
}

/* ---------- small pieces ---------- */
export const Tile = ({ sym }: { sym: string }) => <View style={st.tile}><T size={sym.length > 4 ? 10.5 : 12} w="s">{sym}</T></View>;
export function Line({ left, title, sub, right, rsub, rcolor, rsubColor, mid, onPress, last }: {
  left?: React.ReactNode; title: string; sub?: string; right?: string; rsub?: string; rcolor?: string; rsubColor?: string; mid?: React.ReactNode; onPress?: () => void; last?: boolean;
}) {
  return (
    <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => [st.line, last && { borderBottomWidth: 0 }, pressed && { opacity: 0.55 }]}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T w="m" numberOfLines={1}>{title}</T>
        {!!sub && <T size={13.5} color={C.mute} numberOfLines={1}>{sub}</T>}
      </View>
      {mid}
      {(right || rsub) && <View style={{ alignItems: 'flex-end', minWidth: 74 }}>
        {!!right && <T w="m" color={rcolor}>{right}</T>}
        {!!rsub && <T size={13.5} color={rsubColor ?? C.mute}>{rsub}</T>}
      </View>}
    </Pressable>
  );
}
export const Section = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
  <View style={st.section}><T size={18} w="s">{title}</T>{action && onAction && <Link label={action} onPress={onAction} color={C.mute} />}</View>
);
export const Demo = ({ dark }: { dark?: boolean }) => (
  <T size={13} color={dark ? C.muteOnBlack : C.mute}>Demo with virtual money and sample prices</T>
);
export const Fact = ({ k, v, last, color }: { k: string; v: string; last?: boolean; color?: string }) => (
  <View style={[st.fact, last && { borderBottomWidth: 0 }]}><T size={15} color={C.mute}>{k}</T><T size={15} w="m" color={color} style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T></View>
);
/** Counts up to a number once, then follows it. */
export function useCount(target: number, on: boolean, from = 0.72) {
  const [v, set] = useState(on ? Math.round(target * from) : target);
  const run = useRef(on);
  useEffect(() => {
    if (!run.current) { set(target); return; }
    const a = new Animated.Value(0);
    const id = a.addListener(({ value }) => set(Math.round(target * (from + (1 - from) * value))));
    Animated.timing(a, { toValue: 1, duration: ms(1100), delay: ms(250), easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => { run.current = false; set(target); });
    return () => { a.removeListener(id); run.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.current ? 0 : target]);
  return v;
}

/* ---------- page and form pieces ---------- */
/** A sub-page: black header with a back button, white content under it. */
export function Page({ title, sub, onBack, children, foot, action }: { title: string; sub?: string; onBack: () => void; children: React.ReactNode; foot?: React.ReactNode; action?: React.ReactNode }) {
  const top = useTop(), bottom = useBottom();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.white }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: foot ? 24 : bottom + 28 }}>
        <View style={{ backgroundColor: C.black, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingTop: top + 8, paddingHorizontal: 20, paddingBottom: 26 }}>
          <View style={st.column}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><IconBtn dark name="back" label="Back" onPress={onBack} />{action}</View>
          <T size={32} w="m" color={C.white} accessibilityRole="header" style={{ marginTop: 26 }}>{title}</T>
          {!!sub && <T size={15} color={C.muteOnBlack} style={{ marginTop: 6 }}>{sub}</T>}
          </View>
        </View>
        <View style={{ paddingHorizontal: 20, paddingTop: 24 }}><View style={st.column}>{children}</View></View>
      </ScrollView>
      {foot && <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottom, borderTopWidth: 1, borderTopColor: C.line }}><View style={st.column}>{foot}</View></View>}
    </KeyboardAvoidingView>
  );
}
export function Field({ label, secure, soft, prefix, tall, ...p }: React.ComponentProps<typeof TextInput> & { label: string; secure?: boolean; soft?: boolean; prefix?: string; tall?: boolean }) {
  const [on, setOn] = useState(false);
  const [show, setShow] = useState(false);
  const bg = soft ? C.paper : C.white;
  return (
    <View style={{ marginTop: 14 }}>
      <T size={14} w="m" style={{ marginBottom: 6 }}>{label}</T>
      <View style={[st.field, { backgroundColor: bg, borderColor: on ? C.black : bg }, tall && { height: 110 }]}>
        {!!prefix && <T color={C.mute} style={{ paddingLeft: 15, marginRight: -8 }}>{prefix}</T>}
        <TextInput {...p} accessibilityLabel={label} secureTextEntry={secure && !show} onFocus={() => setOn(true)} onBlur={() => setOn(false)}
          placeholderTextColor="#77736E" autoCorrect={false} style={st.input} maxFontSizeMultiplier={1.3} {...(tall ? { textAlignVertical: 'top' as const, style: [st.input, { paddingTop: 13 }] } : {})} />
        {secure && <Pressable accessibilityRole="button" accessibilityLabel={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} style={{ width: 48, height: 50, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={show ? 'eye' : 'eyeOff'} size={20} color={C.mute} /></Pressable>}
      </View>
    </View>
  );
}
/** One choice from a few, as pills. */
export const Choose = <V extends string | number>({ label, options, value, onChange }: { label?: string; options: [V, string][]; value: V | null; onChange: (v: V) => void }) => (
  <View style={{ marginTop: 20 }}>
    {!!label && <T w="m" style={{ marginBottom: 10 }}>{label}</T>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map(([v, l]) => <Pill key={String(v)} label={l} on={v === value} onPress={() => onChange(v)} />)}</View>
  </View>
);
export const Tick = ({ on, onPress, children, label }: { on: boolean; onPress: () => void; children: React.ReactNode; label: string }) => (
  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} hitSlop={12} onPress={() => { tap(); onPress(); }}
      style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: C.black, backgroundColor: on ? C.black : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on && <Icon name="check" size={16} color={C.white} sw={2.6} />}
    </Pressable>
    <View style={{ flex: 1 }}>{children}</View>
  </View>
);
export const Bar = ({ v, color = C.black, h = 10 }: { v: number; color?: string; h?: number }) => (
  <View style={{ height: h, borderRadius: h / 2, backgroundColor: C.line, overflow: 'hidden' }}><View style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%`, height: h, borderRadius: h / 2, backgroundColor: color }} /></View>
);
export const Circ = ({ name }: { name: IconName }) => <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={20} /></View>;
export const Chev = <Icon name="next" size={18} color={C.mute} />;
export const Empty = ({ title, body }: { title: string; body: string }) => <View style={{ paddingVertical: 24, gap: 6 }}><T size={18} w="m">{title}</T><T color={C.mute}>{body}</T></View>;

/** Four-digit PIN on black. onFull returns a message to show, or nothing when it is accepted. */
export function PinPad({ title, sub, onFull }: { title: string; sub?: string; onFull: (pin: string) => string | void | Promise<string | void> }) {
  const [v, setV] = useState('');
  const [bad, setBad] = useState('');
  const [wait, setWait] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;
  const press = (k: string) => {
    if (wait || v.length === 4) return;
    tap(); setBad('');
    if (k === 'x') return setV(v.slice(0, -1));
    const n = (v + k).slice(0, 4);
    setV(n);
    if (n.length === 4) setTimeout(async () => {
      setWait(true);
      const why = await onFull(n);
      setWait(false); setV('');
      if (why) { setBad(why); shake.setValue(0); Animated.sequence([1, -1, 1, 0].map((x) => Animated.timing(shake, { toValue: x, duration: ms(60), useNativeDriver: NATIVE }))).start(); }
    }, 140);
  };
  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
        <T size={28} w="m" color={C.white} style={{ textAlign: 'center' }}>{title}</T>
        <T size={15} color={bad ? C.downOnBlack : C.muteOnBlack} style={{ marginTop: 8, textAlign: 'center' }} accessibilityLiveRegion="polite">{wait ? 'Checking' : bad || sub || ' '}</T>
        <Animated.View accessibilityLabel={`${v.length} of 4 digits entered`} style={{ flexDirection: 'row', gap: 18, marginTop: 28, transform: [{ translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-10, 10] }) }] }}>
          {[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: C.white, backgroundColor: i < v.length ? C.white : 'transparent' }} />)}
        </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].map((k, i) => k === '' ? <View key={i} style={{ width: '33.333%' }} /> : (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={k === 'x' ? 'Delete' : k} onPress={() => press(k)} style={({ pressed }) => ({ width: '33.333%', height: 66, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.raised : 'transparent' })}>
            {k === 'x' ? <Icon name="erase" size={26} color={C.white} /> : <T size={28} color={C.white}>{k}</T>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' }, // only matters in the wide admin pages
  field: { flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 14, borderWidth: 1.5 },
  input: { flex: 1, minWidth: 0, height: '100%', paddingHorizontal: 15, fontFamily: F.r, fontSize: 16, color: C.ink, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  btn: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  pill: { height: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 46, height: 46, borderRadius: 12, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.line },
});
