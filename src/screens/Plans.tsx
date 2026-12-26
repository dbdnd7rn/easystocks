import { RouteProp, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { Plan } from '../account';
import { day, mwk, usd } from '../format';
import { stock } from '../market';
import { Routes, useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { AskPin } from './AskPin';
import { cheer, Choose, Empty, Fact, Field, IconBtn, MorphButton, Page, Section, T, Tick, Tile } from '../ui';

export default function Plans() {
  const start = useRoute<RouteProp<Routes, 'Plans'>>().params?.sym;
  const nav = useNav(), a = useAccount(), { act, now } = useStore();
  const [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [making, setMaking] = useState(!!start);
  const [sym, setSym] = useState(start ?? 'VOO');
  const [amt, setAmt] = useState('5');
  const [every, setEvery] = useState<Plan['every']>('month');
  const [soon, setSoon] = useState(true);
  const cents = Math.round(Number(amt || 0) * 100), ok = /^\d+(\.\d{0,2})?$/.test(amt) && cents >= 100 && cents <= 1_000_000;
  const yearly = cents * (every === 'week' ? 52 : 12);
  const syms = [...new Set([sym, start ?? 'VOO', ...Object.keys(a.holdings), ...a.watch, 'VT', 'AAPL'])].slice(0, 9);
  const save = async (pin?: string) => {
    setAsk(false); setBusy(true); setErr('');
    const r = await act({ type: 'plan', sym, cents, every, soon }, pin);
    setBusy(false);
    if (r.ok) { cheer(); setMaking(false); } else setErr(r.why);
  };
  if (ask) return <AskPin sub={`${usd(cents)} every ${every}`} onOk={(p) => void save(p)} onClose={() => setAsk(false)} />;

  if (making) return (
    <Page title="New automatic buy" sub="Same amount, on a schedule" onBack={() => (start || !a.plans.length ? nav.goBack() : setMaking(false))} foot={<MorphButton label={ok ? `Start buying ${usd(cents)} every ${every}` : 'Enter $1 or more'} disabled={!ok} busy={busy} onPress={() => (a.pin ? setAsk(true) : void save())} />}>
      <Choose label="What to buy" options={syms.map((s) => [s, stock(s).name] as [string, string])} value={sym} onChange={setSym} />
      <Choose label="How much" options={['1', '2', '5', '10', '20'].map((n) => [n, `$${n}`] as [string, string])} value={amt} onChange={setAmt} />
      <Field soft label="Or type an amount" prefix="$" value={amt} onChangeText={(v) => setAmt(v.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" />
      <Choose label="How often" options={[['week', 'Every week'], ['month', 'Every month']]} value={every} onChange={setEvery} />
      <View style={{ marginTop: 22, marginBottom: 8 }}><Tick on={soon} label="Buy the first one now" onPress={() => setSoon(!soon)}><T>Buy the first one now</T></Tick></View>
      <Fact k="In a year you put in" v={ok ? `${usd(yearly)} (${mwk(yearly)})` : '$0.00'} />
      <Fact k="Cash you have now" v={usd(a.cash)} last />
      {!!err && <T color={C.down} style={{ marginTop: 8 }}>{err}</T>}
      <T size={14} color={C.mute} style={{ marginTop: 8 }}>Buys use your cash. If there isn't enough, that buy is skipped and we tell you. The normal fee applies.</T>
    </Page>
  );
  return (
    <Page title="Automatic buys" sub="A little, often" onBack={() => nav.goBack()} foot={<MorphButton label="New automatic buy" onPress={() => setMaking(true)} />}>
      {!a.plans.length && <Empty title="No automatic buys yet" body="Pick a share and an amount, and EasyStocks buys it for you every week or month." />}
      {a.plans.map((p) => (
        <View key={p.id} style={{ paddingBottom: 14, marginBottom: 14, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Tile sym={p.sym} />
            <View style={{ flex: 1 }}><T w="m" numberOfLines={1}>{stock(p.sym).name}</T><T size={14} color={C.mute}>{`${usd(p.cents)} every ${p.every}`}</T></View>
            <Switch accessibilityLabel={`${stock(p.sym).name} automatic buy`} value={p.on} onValueChange={(on) => void act({ type: 'planOn', id: p.id, on })} trackColor={{ true: C.black, false: '#CFCBC5' }} thumbColor={C.white} {...({ activeThumbColor: C.white } as object)} />
            <IconBtn name="trash" label="Remove" onPress={() => void act({ type: 'planDrop', id: p.id })} />
          </View>
          <T size={14} color={C.mute} style={{ marginTop: 8 }}>{!p.on ? 'Paused' : `Next buy: ${day(p.next, now)}${p.cents > a.cash ? '. Not enough cash yet' : ''}`}</T>
        </View>
      ))}
      <View style={{ marginTop: 14 }}><Section title="Cash for these buys" /><Fact k="Available" v={usd(a.cash)} last /><MorphButton light label="Add money" onPress={() => nav.navigate('Amount', { mode: 'add' })} style={{ borderWidth: 1.5, borderColor: C.black, borderRadius: 30, marginTop: 8 }} /></View>
    </Page>
  );
}
