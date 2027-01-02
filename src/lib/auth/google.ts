// Google sign-in without Google's script: a full-page trip to Google's own
// account page and back to /auth/google with an ID token, which Supabase
// checks (signature, client ID and nonce). Nothing of Google's loads, and no
// Google cookie is kept, before somebody presses the button.

import { safeNextPath } from './callback';

/** Public by design: Google shows it in the address of its own page. */
const SKY_CRM_CLIENT_ID =
  '394011386888-vghgh0jndlucrsmkg04vn2s369tnsukj.apps.googleusercontent.com';

export const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || SKY_CRM_CLIENT_ID;

/** Where Google sends people back. Listed in the Google client, to the letter. */
export const GOOGLE_RETURN_PATH = '/auth/google';

const STORE = 'sky_crm_google';
const MAX_AGE_MS = 15 * 60_000;

interface Pending {
  state: string;
  nonce: string;
  next: string;
  at: number;
}

const random = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function googleUrl(options: {
  clientId: string;
  origin: string;
  state: string;
  hashedNonce: string;
  locale: string;
}): string {
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: options.clientId,
    redirect_uri: options.origin + GOOGLE_RETURN_PATH,
    response_type: 'id_token',
    scope: 'openid email profile',
    state: options.state,
    nonce: options.hashedNonce,
    prompt: 'select_account',
    hl: options.locale,
  })}`;
}

/** Leaves for Google. `next` is where to go once signed in. */
export async function startGoogle(next: string, locale: string): Promise<void> {
  const pending: Pending = { state: random(), nonce: random(), next, at: Date.now() };
  sessionStorage.setItem(STORE, JSON.stringify(pending));
  window.location.assign(
    googleUrl({
      clientId: GOOGLE_CLIENT_ID,
      origin: window.location.origin,
      state: pending.state,
      hashedNonce: await sha256(pending.nonce),
      locale,
    }),
  );
}

export type GoogleAnswer =
  | { kind: 'token'; token: string; nonce: string; next: string }
  | { kind: 'cancelled' | 'failed'; next: string };

/** Reads what Google put after the #, and only believes it if this tab asked. */
export function readGoogleAnswer(hash: string, stored: string | null, now = Date.now()): GoogleAnswer {
  let pending: Partial<Pending> = {};
  try {
    pending = (stored && JSON.parse(stored)) || {};
  } catch {
    // Not ours: treated as missing.
  }
  const next = safeNextPath(pending.next);
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (!pending.state || !pending.nonce || params.get('state') !== pending.state) {
    return { kind: 'failed', next };
  }
  if (!pending.at || now - pending.at > MAX_AGE_MS) return { kind: 'failed', next };
  if (params.get('error') === 'access_denied') return { kind: 'cancelled', next };
  const token = params.get('id_token');
  if (!token) return { kind: 'failed', next };
  return { kind: 'token', token, nonce: pending.nonce, next };
}

/** The answer in the address, once: the token and the secrets are dropped here. */
export function takeGoogleAnswer(): GoogleAnswer {
  const answer = readGoogleAnswer(window.location.hash, sessionStorage.getItem(STORE));
  sessionStorage.removeItem(STORE);
  window.history.replaceState(null, '', window.location.pathname);
  return answer;
}

/** The sign-in page again, keeping the invitation somebody came with. */
export function backToLogin(next: string, error?: 'google'): string {
  const query = new URLSearchParams();
  const invite = /^\/join\/([^/?#]+)$/.exec(next)?.[1];
  if (invite) query.set('invite', decodeURIComponent(invite));
  if (error) query.set('error', error);
  const text = query.toString();
  return text ? `/login?${text}` : '/login';
}
