import { Alert as RNAlert, Platform, type AlertButton } from 'react-native';

export type AlertRequest = { title: string; message?: string; buttons?: AlertButton[] };

// On the website, dialogs are drawn in the app by <AlertHost> (src/components/ConfirmDialog.tsx).
let host: ((r: AlertRequest) => void) | null = null;

/** Called by <AlertHost> when it mounts; returns the unmount cleanup. */
export function setAlertHost(fn: (r: AlertRequest) => void) {
  host = fn;
  return () => {
    if (host === fn) host = null;
  };
}

/**
 * Fallback when no host is mounted: the browser's alert/confirm. One action button → alert(); OK/Cancel → confirm().
 * Some browsers and in-app web views block these silently, which is why the in-app host is preferred.
 */
function browserAlert(title: string, message?: string, buttons?: AlertButton[]) {
  const text = [title, message].filter(Boolean).join('\n\n');
  const cancel = buttons?.find((b) => b.style === 'cancel');
  const actions = (buttons ?? []).filter((b) => b !== cancel);
  if (!buttons || actions.length === 0 || (actions.length === 1 && !cancel)) {
    window.alert(text);
    actions[0]?.onPress?.();
    return;
  }
  // Several actions: ask about each in turn until one is accepted.
  for (const a of actions) {
    const label = actions.length > 1 ? `${text}\n\n${a.text}?` : text;
    if (window.confirm(label)) {
      a.onPress?.();
      return;
    }
  }
  cancel?.onPress?.();
}

/** Same call shape as React Native's Alert.alert (RN's Alert does nothing on web). */
export const Alert = {
  alert: (title: string, message?: string, buttons?: AlertButton[]) => {
    if (Platform.OS !== 'web') return RNAlert.alert(title, message, buttons);
    if (host) return host({ title, message, buttons });
    browserAlert(title, message, buttons);
  },
};
