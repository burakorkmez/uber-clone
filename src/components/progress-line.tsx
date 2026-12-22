import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';

const sweep = { from: { transform: [{ translateX: '-100%' }] }, to: { transform: [{ translateX: '300%' }] } } as const;
const drain = { from: { transform: [{ translateX: '0%' }] }, to: { transform: [{ translateX: '-100%' }] } } as const;

/** A bar that keeps moving while we wait, or drains over `seconds` when there's a limit. Decorative. */
export function ProgressLine({ seconds }: { seconds?: number }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const waiting = seconds === undefined;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
      <Animated.View
        style={[
          styles.bar,
          { backgroundColor: theme.accent, width: waiting && !reduced ? '33%' : '100%' },
          !reduced && {
            animationName: waiting ? sweep : drain,
            animationDuration: waiting ? '1600ms' : `${seconds * 1000}ms`,
            animationTimingFunction: waiting ? 'ease-in-out' : 'linear',
            animationIterationCount: waiting ? 'infinite' : 1,
            animationFillMode: 'forwards',
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
});
