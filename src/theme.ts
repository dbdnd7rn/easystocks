import { Platform, AccessibilityInfo } from 'react-native';

export const C = {
  black: '#000000',
  raised: '#1D1C1B',
  paper: '#F3F1EE',
  white: '#FFFFFF',
  ink: '#0A0A0A',
  mute: '#6B6864',
  muteOnBlack: '#A3A09B',
  line: '#ECEAE6',
  up: '#0B7A4B',
  down: '#C0301C',
  upOnBlack: '#4CC38A',
  downOnBlack: '#FF8570',
};
export const F = {
  r: 'InstrumentSans_400Regular',
  m: 'InstrumentSans_500Medium',
  s: 'InstrumentSans_600SemiBold',
};
export const NATIVE = Platform.OS !== 'web';

/** Phones set to "reduce motion" get near-instant animations. */
let reduced = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduced = v; }).catch(() => {});
export const ms = (n: number) => (reduced ? 1 : n);
