import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const supabaseUrl = url;
export const supabaseAnonKey = anonKey;

export const isConfigured = Boolean(url && anonKey);

// The page address before Supabase reads (and clears) any sign-in result from it. Used for Google errors on web.
export const initialWebUrl = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : '';

export const supabase = createClient(url || 'http://localhost', anonKey || 'missing', {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // PKCE: Google sign-in returns a one-time code. The website reads it from the URL on load.
    flowType: 'pkce',
    detectSessionInUrl: Platform.OS === 'web',
  },
});

// Refresh tokens only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
