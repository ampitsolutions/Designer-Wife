import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { GOOGLE_CALLBACK_PATH } from '@/config';
import { initialWebUrl, supabase, supabaseAnonKey, supabaseUrl } from './supabase';

/**
 * Google sign-in through Supabase Auth (free). Works for existing accounts only: sign-ups stay off,
 * and Supabase links the Google account to the user with the same email.
 *
 * Phone: opens Google in a secure in-app browser, comes back to the app, swaps the code for a session (PKCE).
 * Web: the whole page goes to Google and back; Supabase reads the code from the URL on load.
 */

/** True when Google is switched on in Supabase → Authentication → Providers. Hides the button until then. */
export async function isGoogleEnabled(): Promise<boolean> {
  if (!supabaseUrl || !supabaseAnonKey) return false;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } });
    if (!res.ok) return false;
    const json = (await res.json()) as { external?: Record<string, boolean> };
    return !!json.external?.google;
  } catch {
    return false;
  }
}

/** Where Google sends you back. Expo Go: exp://…/--/auth-callback · installed app: designerwife://auth-callback. */
export const googleRedirectUrl = () =>
  Platform.OS === 'web' ? webReturnUrl() : Linking.createURL(GOOGLE_CALLBACK_PATH);

// The website lives under a sub-path on GitHub Pages (e.g. /Designer-Wife/); come back to its home page.
function webReturnUrl() {
  const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
  return `${window.location.origin}${base}/`;
}

/** Turns Supabase/Google errors into something friendly. */
export function friendlyAuthError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('signup') || m.includes('sign up') || m.includes('not allowed'))
    return "That Google account isn't linked to Designer Wife. Use the Google account with the same email you sign in with.";
  if (m.includes('provider is not enabled')) return "Google sign-in isn't switched on yet.";
  return raw;
}

function paramsOf(url: string) {
  const out = new URLSearchParams();
  const [, query = ''] = url.split('?');
  const [q, hash = ''] = query.split('#');
  new URLSearchParams(q).forEach((v, k) => out.set(k, v));
  new URLSearchParams(url.includes('#') ? url.slice(url.indexOf('#') + 1) : hash).forEach((v, k) => out.set(k, v));
  return out;
}

/** Signs in with Google. Resolves when signed in (or on web, when the page is leaving for Google). Throws a friendly error. */
export async function signInWithGoogle(): Promise<'signed-in' | 'redirecting' | 'cancelled'> {
  const redirectTo = googleRedirectUrl();

  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw new Error(friendlyAuthError(error.message));
    return 'redirecting';
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data?.url) throw new Error(friendlyAuthError(error?.message ?? 'Could not start Google sign-in.'));

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return 'cancelled';

  const p = paramsOf(result.url);
  const err = p.get('error_description') || p.get('error');
  if (err) throw new Error(friendlyAuthError(err.replace(/\+/g, ' ')));

  const code = p.get('code');
  if (code) {
    const { error: ex } = await supabase.auth.exchangeCodeForSession(code);
    if (ex) throw new Error(friendlyAuthError(ex.message));
    return 'signed-in';
  }
  // Fallback if the project returns tokens directly.
  const access_token = p.get('access_token');
  const refresh_token = p.get('refresh_token');
  if (access_token && refresh_token) {
    const { error: se } = await supabase.auth.setSession({ access_token, refresh_token });
    if (se) throw new Error(friendlyAuthError(se.message));
    return 'signed-in';
  }
  throw new Error('Google sign-in did not finish. Try again.');
}

// Web: read any error Google/Supabase sent back as soon as the app loads, before the router changes the URL.
const initialWebError: string | null = (() => {
  if (!initialWebUrl) return null;
  const p = paramsOf(initialWebUrl);
  const err = p.get('error_description') || p.get('error');
  return err ? friendlyAuthError(err.replace(/\+/g, ' ')) : null;
})();
let webErrorTaken = false;

/** Web: if Google sent us back with an error, return it once. */
export function takeWebAuthError(): string | null {
  if (webErrorTaken) return null;
  webErrorTaken = true;
  return initialWebError;
}
