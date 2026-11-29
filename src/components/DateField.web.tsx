import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { C, F } from '@/theme';

/** Web version: the browser's own date input. Value is "YYYY-MM-DD" or null. */
export function DateField({
  value,
  onChange,
  placeholder = 'Pick a date',
  minimumDate,
}: {
  value: string | null;
  onChange: (v: string) => void;
  placeholder?: string;
  minimumDate?: string | null;
}) {
  return (
    <View style={styles.field}>
      {createElement('input', {
        type: 'date',
        value: value ?? '',
        min: minimumDate ?? undefined,
        'aria-label': placeholder,
        onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
        style: {
          border: 0,
          outline: 'none',
          background: 'transparent',
          width: '100%',
          fontSize: 16,
          fontFamily: F.body,
          color: value ? C.ink : C.muted,
          colorScheme: 'light',
        },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderWidth: 1, borderColor: C.borderStrong, borderRadius: 10, padding: 12 },
});
