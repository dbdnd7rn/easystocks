/**
 * Google and Apple sign-in on the website. Their own scripts draw or run the sign-in.
 * Nothing loads until the server has a client ID. Inside the Android and iPhone apps this needs each company's own library, so it is off there for now.
 */
import { api, Proof } from './api';
import { NATIVE } from './theme';

type W = Window & {
  google?: { accounts: { id: { initialize: (o: object) => void; renderButton: (el: HTMLElement, o: object) => void } } };
  AppleID?: { auth: { init: (o: object) => void; signIn: () => Promise<{ authorization: { id_token: string }; user?: { name?: { firstName?: string } } }> } };
};
export const SOCIAL = !NATIVE;
const loading: Record<string, Promise<void>> = {};
const script = (src: string) => (loading[src] ??= new Promise<void>((ok, no) => {
  const s = document.createElement('script');
  s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => { delete loading[src]; s.remove(); no(new Error('blocked')); };
  document.head.appendChild(s);
}));
/** Google insists on drawing its own button, so this fills an empty box with it. */
export async function googleButton(el: HTMLElement, id: string, width: number, done: (p: Proof) => void) {
  const n = await api.nonce();
  if (!n.ok) throw new Error('offline');
  await script('https://accounts.google.com/gsi/client');
  const g = (window as W).google!.accounts.id;
  g.initialize({ client_id: id, nonce: n.nonce, ux_mode: 'popup', callback: (r: { credential?: string }) => { if (r.credential) done({ provider: 'google', token: r.credential }); } });
  el.replaceChildren();
  g.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(400, Math.floor(width)) });
}
export async function appleSignIn(id: string): Promise<Proof | null> {
  try {
    const n = await api.nonce();
    if (!n.ok) return null;
    await script('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js');
    const a = (window as W).AppleID!.auth;
    a.init({ clientId: id, scope: 'name email', redirectURI: window.location.origin, usePopup: true, nonce: n.nonce });
    const r = await a.signIn();
    return { provider: 'apple', token: r.authorization.id_token, name: r.user?.name?.firstName };
  } catch { return null; }
}
