import type { Ref } from 'react';
import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = TextInputProps & {
  label: string;
  /** What's wrong with the answer. Shown once they've left the field, or when `showError` is set. */
  problem?: string | null;
  showError?: boolean;
  prefix?: string;
  ref?: Ref<TextInputInstance>;
};

export function Field({ label, problem, showError, prefix, style, ref, ...input }: Props) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [left, setLeft] = useState(false);
  const error = problem && (showError || (left && !focused && !!input.value)) ? problem : null;

  return (
    <View style={[styles.field, style]}>
      <ThemedText type="small">{label}</ThemedText>
      <View
        style={[
          styles.box,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: error ? theme.danger : focused ? theme.text : theme.backgroundElement,
          },
        ]}>
        {prefix && <ThemedText color="textSecondary">{prefix}</ThemedText>}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.accent}
          autoCorrect={false}
          {...input}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setLeft(true);
          }}
          style={[styles.input, { color: theme.text }]}
        />
      </View>
      {error && (
        <ThemedText type="small" color="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  box: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderWidth: 2,
    borderRadius: 12,
    borderCurve: 'continuous',
  },
  input: { flex: 1, minHeight: 52, fontSize: 17 },
});
