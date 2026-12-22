import { Stack, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import { OnboardingProvider, stepsFor, useOnboarding, type Step } from '@/lib/onboarding';

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack
        screenOptions={{
          title: '',
          headerShadowVisible: false,
          headerTransparent: true,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      <Progress />
    </OnboardingProvider>
  );
}

/** Sits above the screens, so it moves smoothly while they slide. */
function Progress() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { draft } = useOnboarding('role');
  const last = usePathname().split('/').pop();
  const steps = stepsFor(draft.role);
  const current = Math.max(0, steps.indexOf(last as Step)) + 1;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current} of ${steps.length}`}
      pointerEvents="none"
      style={[styles.track, { top: insets.top + 20, backgroundColor: theme.backgroundElement }]}>
      <Animated.View
        style={[styles.fill, { backgroundColor: theme.text, width: `${(current / steps.length) * 100}%` }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { position: 'absolute', left: 124, right: 124, height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 2,
    transitionProperty: 'width',
    transitionDuration: '300ms',
    transitionTimingFunction: 'ease-out',
  },
});
