import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  icon?: ReactNode;
  busy?: boolean;
  disabled?: boolean;
};

export function Button({ label, onPress, variant = 'primary', icon, busy, disabled }: Props) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  const primary = variant === 'primary';
  const inactive = busy || disabled;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: inactive }}
      disabled={inactive}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      pressRetentionOffset={16}>
      <Animated.View
        style={[
          styles.box,
          { backgroundColor: primary ? theme.text : theme.backgroundElement },
          disabled && !busy && styles.disabled,
          pressed && styles.pressed,
        ]}>
        {busy ? (
          <ActivityIndicator color={primary ? theme.background : theme.text} />
        ) : (
          <>
            {icon}
            <ThemedText type="button" color={primary ? 'background' : 'text'} style={styles.label}>
              {label}
            </ThemedText>
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 54,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 12,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    transform: [{ scale: 1 }],
    transitionProperty: 'transform',
    transitionDuration: '120ms',
    transitionTimingFunction: 'ease-out',
  },
  label: { flexShrink: 1 },
  pressed: { transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.4 },
});
