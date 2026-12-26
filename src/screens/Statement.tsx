import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { View } from 'react-native';
import { statement } from '../account';
import { APP_NAME } from '../config';
import { day, mwk, usd } from '../format';
import { stock } from '../market';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C } from '../theme';
import { Empty, Fact, IconBtn, Line, MorphButton, Page, Section, T } from '../ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Statement() {
  const nav = useNav(), a = useAccount(), { now } = useStore();
  const [back, setBack] = useState(0);
  const [copied, setCopied] = useState('');
  const d = new Date(now); d.setDate(1); d.setMonth(d.getMonth() - back);
  const s = statement(a, d.getFullYear(), d.getMonth(), now), title = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const first = a.txs.length ? a.txs[a.txs.length - 1].t : now, more = s.from > first;
  const rows: [string, string][] = [['Balance at the start', usd(s.open.total)], ['Money added', usd(s.added)], ['Money withdrawn', usd(s.withdrawn)], ['Shares bought', usd(s.bought)], ['Shares sold', usd(s.sold)], ['Dividends, after US tax', usd(s.dividends)], ['Fees', usd(s.fees)], ['Change in value, after fees', usd(s.change, true)], [back ? 'Balance at the end' : 'Balance now', usd(s.close.total)]];
  const word = { buy: 'Bought', sell: 'Sold', add: 'Added', withdraw: 'Withdrew', dividend: 'Dividend from' };
  const copy = async () => {
    const text = [`${APP_NAME} statement, ${title}`, 'DEMO: virtual money and sample prices', `Name: ${a.name}`, '', ...rows.map(([k, v]) => `${k}: ${v}`), '', ...s.txs.map((x) => `${day(x.t, now)}  ${word[x.kind]} ${x.sym ? stock(x.sym).name : x.method}  ${usd(x.cents)}${x.fee ? ` (fee ${usd(x.fee)})` : ''}`)].join('\n');
    try { setCopied((await Clipboard.setStringAsync(text)) === false ? "Couldn't copy on this phone" : 'Copied. Paste it into WhatsApp, email or notes.'); } catch { setCopied("Couldn't copy on this phone"); }
  };
  return (
    <Page title="Statements" sub="Demo account, in US dollars" onBack={() => nav.goBack()} foot={<MorphButton label="Copy statement" onPress={copy} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <View style={{ opacity: more ? 1 : 0.25 }}><IconBtn name="back" label="Month before" onPress={() => { if (more) { setBack(back + 1); setCopied(''); } }} /></View>
        <T size={20} w="m">{title}</T>
        <View style={{ opacity: back ? 1 : 0.25 }}><IconBtn name="next" label="Month after" onPress={() => { if (back) { setBack(back - 1); setCopied(''); } }} /></View>
      </View>
      {rows.map(([k, v], i) => <Fact key={k} k={k} v={v} last={i === rows.length - 1} />)}
      <T size={14} color={C.mute}>{`In kwacha that is ${mwk(s.close.total)} at today's sample rate.`}</T>
      {!!copied && <T size={15} w="m" style={{ marginTop: 14 }} accessibilityLiveRegion="polite">{copied}</T>}
      <View style={{ marginTop: 28 }}><Section title="What happened" />
        {!s.txs.length && <Empty title="No activity this month" body="Your balance still moved with share prices." />}
        {s.txs.map((x, i) => <Line key={x.id} title={`${word[x.kind]} ${x.sym ? stock(x.sym).name : ''}`.trim()} sub={`${day(x.t, now)}${x.auto ? ', automatic' : ''}`} right={usd(x.kind === 'buy' || x.kind === 'withdraw' ? -x.cents : x.cents - x.fee - (x.tax ?? 0), true)} last={i === s.txs.length - 1} onPress={() => nav.navigate('Receipt', { id: x.id })} />)}</View>
    </Page>
  );
}
