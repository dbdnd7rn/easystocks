/** Identity check, shown the way the live app would do it. Nothing is collected: the ID photo is a drawing. */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { note } from '../account';
import { useNav } from '../nav';
import { useAccount, useStore } from '../store';
import { C, ms } from '../theme';
import { Bar, cheer, Choose, Fact, Icon, MorphButton, Page, T, Tick } from '../ui';

const same = (xs: string[]) => xs.map((x) => [x, x] as [string, string]);
const DISTRICTS = ['Blantyre', 'Lilongwe', 'Mzuzu', 'Zomba', 'Mangochi', 'Kasungu', 'Salima', 'Karonga', 'Somewhere else'];

export default function Verify() {
  const nav = useNav(), a = useAccount(), { edit } = useStore();
  const [step, setStep] = useState(0);
  const [adult, setAdult] = useState<string | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [work, setWork] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [doc, setDoc] = useState<string | null>(null);
  const [photo, setPhoto] = useState(false);
  const [before, setBefore] = useState<string | null>(null);
  const [drop, setDrop] = useState<string | null>(null);
  const [truth, setTruth] = useState(false);
  const [busy, setBusy] = useState(false);
  const minor = adult === 'No';
  const ready = [!!place && !!work && !!source && adult === 'Yes', !!doc && photo, !!before && !!drop, truth][step];
  const next = () => {
    if (step < 3) return setStep(step + 1);
    setBusy(true);
    setTimeout(() => {
      edit((x) => note({ ...x, verified: true }, Date.now(), 'Identity verified', 'You can now withdraw money. This was a demo check, so no ID was collected.'));
      cheer(); nav.goBack();
    }, ms(1500));
  };
  if (a.verified && !busy) return (
    <Page title="You're verified" sub="Demo check, no ID was collected" onBack={() => nav.goBack()}>
      <T>You can add, invest and withdraw. The live app would ask you to renew this when your ID expires.</T>
    </Page>
  );
  return (
    <Page key={step} title={['About you', 'Your ID', 'You and investing', 'Check and send'][step]} sub={`Step ${step + 1} of 4`} onBack={() => (step ? setStep(step - 1) : nav.goBack())}
      foot={<MorphButton label={step < 3 ? 'Continue' : 'Send for checking'} disabled={!ready} busy={busy} onPress={next} />}>
      <Bar v={(step + 1) / 4} h={6} />
      {step === 0 && <>
        <Choose label="Are you 18 or older?" options={same(['Yes', 'No'])} value={adult} onChange={setAdult} />
        {minor && <T size={15} color={C.down} style={{ marginTop: 10 }}>You need to be 18 to invest. You can still use the lessons.</T>}
        <Choose label="Where do you live?" options={same(DISTRICTS)} value={place} onChange={setPlace} />
        <Choose label="What do you do?" options={same(['Employed', 'Own business', 'Farming', 'Student', 'Not working', 'Retired'])} value={work} onChange={setWork} />
        <Choose label="Where will the money come from?" options={same(['Salary', 'Business', 'Farming', 'Savings', 'Family'])} value={source} onChange={setSource} />
      </>}
      {step === 1 && <>
        <Choose label="Which ID will you use?" options={same(['National ID', 'Passport', "Driver's licence"])} value={doc} onChange={(d) => { setDoc(d); setPhoto(false); }} />
        <View style={st.card}>
          {photo ? <>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={st.face}><Icon name="person" size={34} color={C.mute} /></View>
              <View style={{ flex: 1, gap: 8 }}><T w="s">{doc ?? ''}</T><View style={[st.bar, { width: '80%' }]} /><View style={[st.bar, { width: '55%' }]} /><View style={[st.bar, { width: '68%' }]} /></View>
            </View>
            <T size={14} color={C.mute} style={{ marginTop: 14 }}>Sample picture</T>
          </> : <View style={{ alignItems: 'center', gap: 10, paddingVertical: 18 }}><Icon name="id" size={40} color={C.mute} /><T color={C.mute} style={{ textAlign: 'center' }}>{doc ? 'Keep all four corners inside the frame' : 'Choose an ID first'}</T></View>}
        </View>
        <MorphButton label={photo ? 'Use another sample' : 'Use a sample picture'} disabled={!doc} onPress={() => setPhoto(true)} style={{ marginTop: 14 }} />
        <T size={14} color={C.mute} style={{ marginTop: 12 }}>The live app would open your camera here. This demo never asks for a real ID.</T>
      </>}
      {step === 2 && <>
        <Choose label="Have you bought shares before?" options={same(['Never', 'A few times', 'Often'])} value={before} onChange={setBefore} />
        <Choose label="Your $100 drops to $80 in a month. What would you do?" options={same(['Sell everything', 'Wait and see', 'Buy more', "I'm not sure"])} value={drop} onChange={setDrop} />
        {(drop === 'Sell everything' || drop === "I'm not sure") && <T size={15} color={C.mute} style={{ marginTop: 16 }}>That's a fair answer. Falls like this do happen, so read "Why prices fall" and start with an amount you can leave alone.</T>}
      </>}
      {step === 3 && <View style={{ marginTop: 14 }}>
        <Fact k="Name" v={a.name} /><Fact k="Home" v={place ?? ''} /><Fact k="Work" v={work ?? ''} /><Fact k="Money from" v={source ?? ''} /><Fact k="ID" v={doc ?? ''} /><Fact k="Experience" v={before ?? ''} last />
        <View style={{ marginTop: 18 }}><Tick on={truth} label="These answers are true and the money is mine" onPress={() => setTruth(!truth)}><T>These answers are true, and the money I invest is mine.</T></Tick></View>
        <T size={14} color={C.mute} style={{ marginTop: 16 }}>These answers stay on this screen. The demo does not save or send them.</T>
      </View>}
    </Page>
  );
}
const st = StyleSheet.create({
  card: { marginTop: 20, borderRadius: 18, borderWidth: 1.5, borderColor: '#CFCBC5', borderStyle: 'dashed', padding: 18 },
  face: { width: 76, height: 92, borderRadius: 10, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 9, borderRadius: 5, backgroundColor: C.line },
});
