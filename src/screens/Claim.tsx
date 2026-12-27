import React, { useState } from 'react';
import { api } from '../api';
import { useNav } from '../nav';
import { useStore } from '../store';
import { C } from '../theme';
import { cheer, Field, MorphButton, Page, T } from '../ui';

/** Turns a real account into an admin with the code from the server settings. */
export default function Claim() {
  const nav = useNav(), { online, ask, refresh, logOut } = useStore();
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    const r = await ask(api.claim(code));
    if (r.ok) { await refresh(); cheer(); nav.replace('Admin'); return; }
    setBusy(false); setErr(r.why);
  };
  return (
    <Page title="I run EasyStocks" onBack={() => nav.goBack()}>
      {online ? <>
        <T color={C.mute}>Enter the admin code to open the admin section on this account.</T>
        <Field soft label="Admin code" value={code} onChangeText={(v) => { setCode(v); setErr(''); }} autoCapitalize="characters" autoCorrect={false} />
        {!!err && <T size={14} color={C.down} style={{ marginTop: 10 }} accessibilityLiveRegion="polite">{err}</T>}
        <MorphButton label="Turn on admin" busy={busy} disabled={!code.trim()} style={{ marginTop: 16 }} onPress={() => void go()} />
      </> : <>
        <T size={22} w="m">You're in the demo now</T>
        <T color={C.mute} style={{ marginTop: 6, marginBottom: 18 }}>Admin needs a real account. Leave the demo, then log in or tap "Create account" and use your invite code. Come back here afterwards.</T>
        <MorphButton label="Leave the demo" onPress={logOut} />
      </>}
    </Page>
  );
}
