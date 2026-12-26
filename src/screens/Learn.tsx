import React from 'react';
import { View } from 'react-native';
import { INFO, LESSONS } from '../info';
import { useNav } from '../nav';
import { useAccount } from '../store';
import { Bar, Chev, Circ, Line, Page, Section, T } from '../ui';

export default function Learn() {
  const nav = useNav(), { lessons } = useAccount(), n = LESSONS.filter((x) => lessons.includes(x)).length;
  return (
    <Page title="Learn" sub="Short lessons, plain words" onBack={() => nav.goBack()}>
      <T w="m" style={{ marginBottom: 8 }}>{n === LESSONS.length ? 'All lessons done' : `${n} of ${LESSONS.length} lessons done`}</T>
      <Bar v={n / LESSONS.length} />
      <View style={{ marginTop: 18 }}>{LESSONS.map((id) => <Line key={id} left={<Circ name={lessons.includes(id) ? 'check' : 'book'} />} title={INFO[id].title} sub={lessons.includes(id) ? 'Done' : INFO[id].time} mid={Chev} onPress={() => nav.navigate('Info', { id })} />)}</View>
      <View style={{ marginTop: 26 }}><Section title="Tools" />
        <Line left={<Circ name="file" />} title="Word list" sub="What the money words mean" mid={Chev} onPress={() => nav.navigate('Glossary')} />
        <Line left={<Circ name="calc" />} title="How saving could grow" sub="Try amounts and years" mid={Chev} last onPress={() => nav.navigate('Grow')} /></View>
    </Page>
  );
}
