import { useHeaderHeight } from 'expo-router/react-navigation';
import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Miles } from '@/components/miles';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  title: string;
  subtitle: string;
  /** Leave out on longer forms. */
  pose?: ComponentProps<typeof Miles>['pose'];
  error?: string | null;
  action: ComponentProps<typeof Button>;
  children: ReactNode;
  /** Shown under the error, such as a resend link. */
  footer?: ReactNode;
};

/** One question per screen, with Miles leaning over the action bar. */
export function StepScreen({ title, subtitle, pose, error, action, children, footer }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const barPadding = Math.max(insets.bottom, Spacing.three);
  // Smaller with the envelope, so it still shows above the number pad.
  const milesWidth = pose === 'mail' ? 124 : 170;
  const hidden = pose === 'mail' ? 0.4 : 0.55;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      // The home-indicator gap isn't needed while the keyboard covers it.
      keyboardVerticalOffset={Spacing.three - barPadding}
      style={[styles.fill, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.content,
          { paddingTop: headerHeight + Spacing.two, paddingBottom: pose ? 0 : Spacing.four },
        ]}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled">
        <View style={styles.heading}>
          <ThemedText type="title" accessibilityRole="header">
            {title}
          </ThemedText>
          <ThemedText color="textSecondary">{subtitle}</ThemedText>
        </View>
        {children}
        {error && (
          <ThemedText type="small" color="danger" accessibilityLiveRegion="polite" selectable>
            {error}
          </ThemedText>
        )}
        {footer}
        {/* Clerk puts its bot check here when that protection is on. */}
        <View nativeID="clerk-captcha" />
        {pose && (
        <View style={styles.peek}>
          <Miles
            pose={pose}
            align="top"
            style={{ width: milesWidth, height: milesWidth * 1.51, marginBottom: -milesWidth * hidden }}
          />
        </View>
        )}
      </ScrollView>
      <View
        style={[
          styles.bar,
          { backgroundColor: theme.background, borderTopColor: theme.border, paddingBottom: barPadding },
        ]}>
        <Button {...action} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: Spacing.three + Spacing.one, gap: Spacing.three },
  heading: { gap: Spacing.one },
  // Shows his top half; the action bar hides the rest.
  peek: { flex: 1, minHeight: 140, justifyContent: 'flex-end', alignItems: 'flex-end', overflow: 'hidden' },
  bar: {
    paddingHorizontal: Spacing.three + Spacing.one,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
