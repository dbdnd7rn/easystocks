/** Checks sign-in tokens from Google and Apple. Each one is off until its client ID is set in the environment. */
import { createPublicKey, randomBytes, verify } from 'node:crypto';

const { GOOGLE_CLIENT_ID = '', APPLE_CLIENT_ID = '', GOOGLE_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs', APPLE_KEYS_URL = 'https://appleid.apple.com/auth/keys' } = process.env as Record<string, string | undefined>;
export type Provider = 'google' | 'apple';
const P = {
  google: { id: GOOGLE_CLIENT_ID, keys: GOOGLE_KEYS_URL, iss: ['https://accounts.google.com', 'accounts.google.com'] },
  apple: { id: APPLE_CLIENT_ID, keys: APPLE_KEYS_URL, iss: ['https://appleid.apple.com'] },
};
export const providers = () => ({ google: P.google.id || null, apple: P.apple.id || null });

/** Every sign-in starts with a one-time number from here, so a stolen token can't be used a second time. */
const nonces = new Map<string, number>();
export function newNonce() {
  const now = Date.now();
  for (const [k, t] of nonces) if (t < now || nonces.size > 5000) nonces.delete(k);
  const n = randomBytes(18).toString('base64url');
  nonces.set(n, now + 10 * 60_000);
  return n;
}
type Jwk = { kid: string; kty: string; n: string; e: string };
const kept: Partial<Record<Provider, { at: number; keys: Jwk[] }>> = {};
async function key(p: Provider, kid: string) {
  const c = kept[p], hit = c?.keys.find((k) => k.kid === kid);
  if (hit && Date.now() - c!.at < 6 * 3600_000) return hit;
  if (c && Date.now() - c.at < 60_000) return hit;
  const r = await fetch(P[p].keys, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error('keys');
  const keys = ((await r.json()) as { keys: Jwk[] }).keys;
  kept[p] = { at: Date.now(), keys };
  return keys.find((k) => k.kid === kid);
}
export type Someone = { sub: string; email: string | null; name: string };
/** Null means the token can't be trusted, for any reason. */
export async function checkToken(p: Provider, token: unknown): Promise<Someone | null> {
  if (!P[p]?.id || typeof token !== 'string' || token.length > 5000) return null;
  const [h, b, s, extra] = token.split('.');
  if (!h || !b || !s || extra !== undefined) return null;
  try {
    const head = JSON.parse(Buffer.from(h, 'base64url').toString()), x = JSON.parse(Buffer.from(b, 'base64url').toString());
    if (head.alg !== 'RS256' || typeof head.kid !== 'string') return null;
    const jwk = await key(p, head.kid);
    if (!jwk || !verify('RSA-SHA256', Buffer.from(`${h}.${b}`), createPublicKey({ key: jwk as never, format: 'jwk' }), Buffer.from(s, 'base64url'))) return null;
    const now = Date.now() / 1000;
    if (x.aud !== P[p].id || !P[p].iss.includes(x.iss) || !(x.exp > now - 60) || !(x.iat < now + 300)) return null;
    if (typeof x.nonce !== 'string' || !((nonces.get(x.nonce) ?? 0) > Date.now())) return null;
    nonces.delete(x.nonce);
    if (typeof x.sub !== 'string' || !x.sub || x.sub.length > 255) return null;
    const sure = x.email_verified === true || x.email_verified === 'true';
    return { sub: x.sub, email: sure && typeof x.email === 'string' && x.email.length <= 120 ? x.email.toLowerCase() : null, name: typeof x.name === 'string' ? x.name : '' };
  } catch { return null; }
}
