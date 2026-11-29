import { Alert as RNAlert, Platform, type AlertButton } from 'react-native';

/**
 * Same call shape as React Native's Alert.alert. On web, RN's Alert does nothing, so this uses the
 * browser's alert/confirm: one action button → confirm(); OK/Cancel → runs the chosen button.
 */
function webAlert(title: string, message?: string, buttons?: AlertButton[]) {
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

export const Alert = {
  alert: (title: string, message?: string, buttons?: AlertButton[]) =>
    Platform.OS === 'web' ? webAlert(title, message, buttons) : RNAlert.alert(title, message, buttons),
};
