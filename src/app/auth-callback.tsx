import { Redirect } from 'expo-router';

/** Google sign-in comes back here on phones; the session is handled in lib/googleAuth, so just go home. */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
