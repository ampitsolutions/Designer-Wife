import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View, type AlertButton } from 'react-native';
import { setAlertHost, type AlertRequest } from '@/lib/alert';
import { C, F, R } from '@/theme';
import { Button } from './ui';

/**
 * In-app dialog (title, message, buttons) that looks the same on phones and the website.
 * Used instead of the browser's confirm(), which some browsers and in-app web views block silently.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  buttons,
  busy,
  onClose,
}: {
  visible: boolean;
  title: string;
  message?: string;
  buttons: AlertButton[];
  busy?: boolean;
  onClose: () => void;
}) {
  const cancel = buttons.find((b) => b.style === 'cancel');
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {
        if (busy) return;
        cancel?.onPress?.();
        onClose();
      }}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityRole="alert">
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.note}>{message}</Text> : null}
          <View style={styles.row}>
            {buttons.map((b, n) => (
              <Button
                key={`${b.text}-${n}`}
                title={b.text ?? 'OK'}
                variant={b.style === 'cancel' ? 'secondary' : b.style === 'destructive' ? 'danger' : 'primary'}
                busy={busy && b.style !== 'cancel'}
                disabled={busy}
                onPress={() => {
                  onClose();
                  b.onPress?.();
                }}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Shows `Alert.alert(...)` calls as in-app dialogs. Mounted once at the root on the website. */
export function AlertHost() {
  const [queue, setQueue] = useState<AlertRequest[]>([]);
  useEffect(() => setAlertHost((r) => setQueue((q) => [...q, r])), []);
  const current = queue[0];
  return (
    <ConfirmDialog
      visible={!!current}
      title={current?.title ?? ''}
      message={current?.message}
      buttons={current?.buttons?.length ? current.buttons : [{ text: 'OK' }]}
      onClose={() => setQueue((q) => q.slice(1))}
    />
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: C.overlay, justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: C.card, borderRadius: R.lg, padding: 20, gap: 12, width: '100%', maxWidth: 420, alignSelf: 'center' },
  title: { fontSize: 20, fontFamily: F.display, color: C.ink },
  note: { color: C.muted, fontFamily: F.body, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
