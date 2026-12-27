import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Answer, LineData, say } from './ask';
import { monthName } from './real';
import { C } from './theme';
import { move, T } from './ui';

const TONE: Record<LineData['tone'], { c: string; w: number; dash?: string }> = {
  main: { c: C.black, w: 2.6 }, alt: { c: '#B0651A', w: 2.2 }, alt2: { c: '#3C6E9C', w: 2.2 }, high: { c: C.up, w: 2 }, low: { c: C.down, w: 2 }, put: { c: '#8D8983', w: 1.8, dash: '5 5' },
};
const short = (v: number) => (v >= 1e9 ? `${+(v / 1e9).toFixed(1)}bn` : v >= 1e6 ? `${+(v / 1e6).toFixed(1)}m` : v >= 1e4 ? `${Math.round(v / 1e3)}k` : v >= 1000 ? `${+(v / 1e3).toFixed(1)}k` : v >= 10 ? String(Math.round(v)) : v.toFixed(1));

/** Several lines on one chart. Drag across it to read any month. */
export function Trend({ a, w, h = 200 }: { a: Extract<Answer, { kind: 'sum' }>; w: number; h?: number }) {
  const n = a.lines[0].v.length, [i, setI] = useState<number | null>(null), at = i ?? n - 1, cur = a.q.cur, lw = w - 8;
  const cover = useRef(new Animated.Value(0)).current;
  useEffect(() => { move(cover, 1, 900, 150).start(); }, [cover]);
  const { paths, y, ticks } = useMemo(() => {
    const step = Math.max(1, Math.floor(n / 180)), idx = Array.from({ length: n }, (_, k) => k).filter((k) => k % step === 0 || k === n - 1);
    let top = 0, low = Infinity;
    for (const l of a.lines) for (const v of l.v) { if (v > top) top = v; if (v < low) low = v; }
    const base = low > top * 0.6 ? low - (top - low) * 0.15 : 0; // long stories start at zero, so growth isn't exaggerated
    const Y = (v: number) => h - 6 - ((v - base) / (top - base || 1)) * (h - 22), X = (k: number) => 2 + (k / Math.max(1, n - 1)) * (lw - 6);
    const raw = (top - base) / 2.4, mag = 10 ** Math.floor(Math.log10(raw)), nice = ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
    return { y: Y, paths: a.lines.map((l) => idx.map((k, j) => `${j ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(l.v[k]).toFixed(1)}`).join('')), ticks: [1, 2, 3].map((k) => Math.ceil(base / nice) * nice + (k - (base ? 1 : 0)) * nice).filter((v) => v > base && v < top) };
  }, [a, n, h, lw]);
  const x = (k: number) => 2 + (k / Math.max(1, n - 1)) * (lw - 6), pick = (px: number) => setI(Math.max(0, Math.min(n - 1, Math.round((px / lw) * (n - 1)))));
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8, marginBottom: 12 }}>
        {a.lines.map((l) => <View key={l.name} style={{ minWidth: 96 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Svg width={16} height={8}><Path d="M0 4H16" stroke={TONE[l.tone].c} strokeWidth={3} strokeDasharray={TONE[l.tone].dash ? '4 3' : undefined} /></Svg><T size={13} color={C.mute}>{l.name}</T></View>
          <T w="s" size={15.5}>{say(l.v[at], cur)}</T></View>)}
      </View>
      <View style={{ width: w, height: h, overflow: 'hidden', touchAction: 'pan-y' } as object} accessibilityLabel={`Chart from ${monthName(a.from)} to ${monthName(a.from + n - 1)}. Drag to read any month.`}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => i === null}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)} onResponderMove={(e) => pick(e.nativeEvent.locationX)} onResponderRelease={() => setI(null)} onResponderTerminate={() => setI(null)}>
        <Svg width={w} height={h} pointerEvents="none">
          <Defs><LinearGradient id="tr" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={C.black} stopOpacity={0.1} /><Stop offset="1" stopColor={C.black} stopOpacity={0} /></LinearGradient></Defs>
          {ticks.map((v) => <Path key={v} d={`M0 ${y(v)}H${w}`} stroke={C.line} strokeWidth={1} />)}
          {a.lines[0].tone === 'main' && <Path d={`${paths[0]}L${x(n - 1)} ${h}L2 ${h}Z`} fill="url(#tr)" />}
          {[...a.lines.keys()].reverse().map((k) => { const t = TONE[a.lines[k].tone]; return <Path key={k} d={paths[k]} stroke={t.c} strokeWidth={t.w} strokeDasharray={t.dash} fill="none" strokeLinejoin="round" strokeLinecap="round" />; })}
          {i !== null && <Path d={`M${x(i)} 0V${h}`} stroke={C.mute} strokeWidth={1} strokeDasharray="3 4" />}
          {a.lines.map((l) => l.tone !== 'put' && <Circle key={l.name} cx={x(at)} cy={y(l.v[at])} r={4.5} fill={TONE[l.tone].c} stroke={C.white} strokeWidth={2} />)}
        </Svg>
        {ticks.map((v) => <T key={v} size={11.5} color={C.mute} style={{ position: 'absolute', left: 0, top: y(v) - 17, backgroundColor: 'rgba(255,255,255,0.75)', paddingRight: 4 }}>{`${cur === 'USD' ? '$' : 'MK '}${short(v)}`}</T>)}
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, backgroundColor: C.white, transform: [{ translateX: cover.interpolate({ inputRange: [0, 1], outputRange: [0, w + 2] }) }] }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        {i === null ? <><T size={13} color={C.mute}>{monthName(a.from)}</T><T size={13} color={C.mute}>{a.q.mode === 'past' && n > 14 ? 'Drag to look back' : ''}</T><T size={13} color={C.mute}>{monthName(a.from + n - 1)}</T></> : <T size={13} w="s" style={{ flex: 1, textAlign: 'center' }}>{monthName(a.from + i)}</T>}
      </View>
    </View>
  );
}
