import React, { useState } from 'react';
import { View } from 'react-native';
import { GLOSSARY } from '../info';
import { useNav } from '../nav';
import { C } from '../theme';
import { Empty, Field, Page, T } from '../ui';

export default function Glossary() {
  const nav = useNav(), [q, setQ] = useState(''), k = q.trim().toLowerCase();
  const list = GLOSSARY.filter(([w, d]) => `${w} ${d}`.toLowerCase().includes(k)).sort((a, b) => Number(b[0].toLowerCase().includes(k)) - Number(a[0].toLowerCase().includes(k)));
  return (
    <Page title="Word list" sub={`${GLOSSARY.length} money words, explained simply`} onBack={() => nav.goBack()}>
      <View style={{ marginTop: -14 }}><Field soft label="Find a word" value={q} onChangeText={setQ} placeholder="Dividend" /></View>
      {list.map(([w, d]) => <View key={w} style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line, gap: 3 }}><T size={17} w="s">{w}</T><T color="#3B3835">{d}</T></View>)}
      {!list.length && <Empty title={`No match for "${q.trim()}"`} body="Try a shorter word." />}
    </Page>
  );
}
